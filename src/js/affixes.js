const AFFIX_CATEGORIES = ['weapons', 'trinkets'];
const MAX_AFFIXES_PER_ITEM = 4;
const AFFIX_LONG_PRESS_DELAY = 500;
const AFFIX_MOVE_THRESHOLD = 10;
const AFFIX_MENU_ID = 'affix-selector-menu';

// Affix selections are ephemeral build state, never deck state.
let affixSelections = createEmptyAffixSelections();
let affixMenuState = null;

function createEmptyAffixSelections() {
    return { weapons: {}, trinkets: {} };
}

function normalizeAffixKeys(keys) {
    if (!Array.isArray(keys)) return [];
    return [...new Set(keys.filter(key => typeof key === 'string' && key.length > 0))]
        .slice(0, MAX_AFFIXES_PER_ITEM);
}

function serializeAffixSelections() {
    const result = createEmptyAffixSelections();
    AFFIX_CATEGORIES.forEach(category => {
        (currentBuild[category] || []).forEach(item => {
            if (!item) return;
            const keys = getAffixKeys(category, item.key);
            if (keys.length > 0) result[category][item.key] = keys;
        });
    });
    return result;
}

function deserializeAffixSelections(selections) {
    const result = createEmptyAffixSelections();
    AFFIX_CATEGORIES.forEach(category => {
        const categorySelections = selections?.[category];
        if (!categorySelections || typeof categorySelections !== 'object') return;

        Object.entries(categorySelections).forEach(([itemKey, keys]) => {
            const normalized = normalizeAffixKeys(keys);
            if (normalized.length > 0) result[category][itemKey] = normalized;
        });
    });
    affixSelections = result;
}

function clearAffixSelections() {
    affixSelections = createEmptyAffixSelections();
}

function getAffixKeys(category, itemKey) {
    return [...(affixSelections[category]?.[itemKey] || [])];
}

function getAffixItem(category, itemKey) {
    return (categoryData[category] || []).find(item => item.key === itemKey) || null;
}

function isAffixCategory(category) {
    return AFFIX_CATEGORIES.includes(category);
}

function isAffixItemEquipped(category, item) {
    if (!isAffixCategory(category) || !item) return false;
    return (currentBuild[category] || []).some(equipped => equipped?.key === item.key);
}

function getAffixBindingNames(affix, category) {
    const field = category === 'weapons' ? 'GearWeapon' : 'GearTrinket';
    const binding = affix.raw?.[field];
    if (Array.isArray(binding)) return binding;
    return binding?.__array || [];
}

function getAffixBindingIndex(affix, category, item) {
    if (!affix || !item || !isAffixCategory(category)) return -1;
    const itemNames = new Set([item.key, item.name, item.raw?.Name].filter(Boolean));
    return getAffixBindingNames(affix, category).findIndex(name => itemNames.has(name));
}

function isAffixAvailableForItem(affix, category, item) {
    if (!affix || !item || !isAffixCategory(category)) return false;

    const version = getEffectiveSelectedVersion();
    if (appState.selectedVersion && version && !isItemAvailable(affix, version)) {
        return false;
    }

    return getAffixBindingIndex(affix, category, item) >= 0;
}

function getAffixCustomValue(affix, category, item) {
    const bindingIndex = getAffixBindingIndex(affix, category, item);
    if (bindingIndex < 0) return null;

    const field = category === 'weapons' ? 'CustomValueW' : 'CustomValueT';
    const customValues = affix.raw?.[field];
    const values = Array.isArray(customValues) ? customValues : customValues?.__array;
    if (!Array.isArray(values)) return null;
    return values[bindingIndex] ?? null;
}

function getAvailableAffixes(category, item) {
    return (categoryData.affixes || [])
        .filter(affix => isAffixAvailableForItem(affix, category, item));
}

function getSelectedAffixes(category, item) {
    if (!item) return [];
    const affixesByKey = new Map((categoryData.affixes || []).map(affix => [affix.key, affix]));
    return getAffixKeys(category, item.key)
        .map(key => affixesByKey.get(key))
        .filter(affix => isAffixAvailableForItem(affix, category, item));
}

function getSelectedAffixKeys(category, item) {
    return getSelectedAffixes(category, item).map(affix => affix.key);
}

function getAffixProvidedEffects(category, item) {
    const effects = [];
    getSelectedAffixes(category, item).forEach(affix => {
        (affix.deckOut || []).forEach(effect => effects.push(effect));
    });
    return effects;
}

function updateAffixCountIndicator(element, category, item) {
    const count = item ? getSelectedAffixes(category, item).length : 0;
    if (count > 0) element.dataset.affixCount = String(count);
    else delete element.dataset.affixCount;
}

function updateAffixCountIndicators() {
    document.querySelectorAll('[data-affix-category][data-affix-key]').forEach(element => {
        const category = element.dataset.affixCategory;
        const item = getAffixItem(category, element.dataset.affixKey);
        updateAffixCountIndicator(element, category, item);
    });
}

function refreshAffixUI() {
    updateAffixCountIndicators();
    if (elements.deckGrid) checkAllDeckEligibility();
    if (affixMenuState) updateAffixMenu(affixMenuState);
}

function updateAffixSelection(category, itemKey, keys) {
    if (!isAffixCategory(category)) return;
    const normalized = normalizeAffixKeys(keys);
    if (normalized.length > 0) affixSelections[category][itemKey] = normalized;
    else delete affixSelections[category][itemKey];

    refreshAffixUI();
}

function toggleAffixSelection(category, itemKey, affixKey) {
    const item = getAffixItem(category, itemKey);
    const affix = (categoryData.affixes || []).find(candidate => candidate.key === affixKey);
    if (!item || !affix || !isAffixItemEquipped(category, item) || !isAffixAvailableForItem(affix, category, item)) {
        return { changed: false, reason: 'unavailable' };
    }

    const keys = getSelectedAffixKeys(category, item);
    if (keys.includes(affixKey)) {
        const next = keys.filter(key => key !== affixKey);
        updateAffixSelection(category, itemKey, next);
        return { changed: true, keys: next };
    }

    if (keys.length >= MAX_AFFIXES_PER_ITEM) {
        return { changed: false, reason: 'limit' };
    }

    const next = [...keys, affixKey];
    updateAffixSelection(category, itemKey, next);
    return { changed: true, keys: next };
}

function clearAffixSelection(category, itemKey) {
    if (affixSelections[category]) delete affixSelections[category][itemKey];
}

function clearAffixSelectionForSlot(slotType, index) {
    if (slotType === 'backpack') {
        const item = currentBuild.backpack;
        if (item) clearAffixSelection(item.category, item.key);
        return;
    }
    const category = slotType === 'weapon' ? 'weapons' : slotType === 'trinket' ? 'trinkets' : null;
    if (!category) return;
    const item = currentBuild[category]?.[index];
    if (item) clearAffixSelection(category, item.key);
}

function cleanUpUnavailableAffixes() {
    AFFIX_CATEGORIES.forEach(category => {
        Object.keys(affixSelections[category] || {}).forEach(itemKey => {
            const item = getAffixItem(category, itemKey);
            if (!item || !isAffixItemEquipped(category, item)) {
                delete affixSelections[category][itemKey];
                return;
            }

            const validKeys = getAffixKeys(category, itemKey).filter(key => {
                const affix = (categoryData.affixes || []).find(candidate => candidate.key === key);
                return isAffixAvailableForItem(affix, category, item);
            });
            if (validKeys.length > 0) affixSelections[category][itemKey] = validKeys;
            else delete affixSelections[category][itemKey];
        });
    });
}

function clearAffixBuildSlot(element) {
    const state = element._affixSlotState;
    if (state) {
        clearTimeout(state.timer);
        state.timer = null;
        state.start = null;
        state.item = null;
        state.suppressClick = false;
    }

    delete element.dataset.affixCategory;
    delete element.dataset.affixKey;
    delete element.dataset.affixCount;
}

function consumeAffixClick(element) {
    const state = element._affixSlotState;
    if (!state?.suppressClick) return false;
    state.suppressClick = false;
    return true;
}

function initializeAffixBuildSlot(element) {
    if (element._affixSlotState) return element._affixSlotState;

    const state = { item: null, timer: null, start: null, suppressClick: false };
    element._affixSlotState = state;

    const clearTimer = () => {
        if (state.timer) clearTimeout(state.timer);
        state.timer = null;
    };

    element.addEventListener('pointerdown', e => {
        const current = state.item;
        if (!current || e.target.closest?.('.remove-slot-btn')) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        state.start = { x: e.clientX, y: e.clientY };
        state.suppressClick = false;
        clearTimer();
        state.timer = setTimeout(() => {
            state.timer = null;
            if (!state.start || !state.item) return;
            state.suppressClick = true;
            openAffixMenu(state.item.category, state.item.item, element);
        }, AFFIX_LONG_PRESS_DELAY);
    });

    element.addEventListener('pointermove', e => {
        if (!state.start) return;
        if (Math.hypot(e.clientX - state.start.x, e.clientY - state.start.y) > AFFIX_MOVE_THRESHOLD) {
            state.suppressClick = true;
            state.start = null;
            clearTimer();
        }
    });

    element.addEventListener('pointerup', () => {
        state.start = null;
        clearTimer();
        if (state.suppressClick) {
            setTimeout(() => { state.suppressClick = false; }, 350);
        }
    });
    element.addEventListener('pointercancel', () => {
        state.start = null;
        clearTimer();
    });
    element.addEventListener('pointerleave', () => {
        state.start = null;
        clearTimer();
    });

    return state;
}

function setupAffixBuildSlot(element, category, item) {
    if (!isAffixCategory(category)) return;
    const state = initializeAffixBuildSlot(element);
    clearTimeout(state.timer);
    state.timer = null;
    state.start = null;

    if (!item) {
        clearAffixBuildSlot(element);
        return;
    }

    state.item = { category, item };
    element.dataset.affixCategory = category;
    element.dataset.affixKey = item.key;
    updateAffixCountIndicator(element, category, item);
}

function positionAffixMenu(menu, trigger) {
    const rect = trigger.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const margin = 8;
    let left = rect.left;
    let top = rect.bottom + margin;

    if (top + menuRect.height > window.innerHeight - margin) {
        top = rect.top - menuRect.height - margin;
    }

    left = Math.max(margin, Math.min(left, window.innerWidth - menuRect.width - margin));
    top = Math.max(margin, Math.min(top, window.innerHeight - menuRect.height - margin));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
}

function getAffixDescription(affix, category, item) {
    const description = (affix.description || '').replace(/<br\s*\/?>/gi, ' ');
    const customValue = getAffixCustomValue(affix, category, item);
    if (customValue === null || customValue === undefined) return description;

    const value = String(customValue);
    return description
        .replace(/''x''/g, value)
        .replace(/\bx\b/g, value);
}

function updateAffixMenu(state) {
    if (!state || !affixMenuState) return;
    const item = getAffixItem(state.category, state.itemKey) || state.item;
    const selectedAffixes = getSelectedAffixes(state.category, item);
    const keys = selectedAffixes.map(affix => affix.key);

    state.count.textContent = `${keys.length}/${MAX_AFFIXES_PER_ITEM}`;
    state.selectedList.replaceChildren();

    for (let index = 0; index < MAX_AFFIXES_PER_ITEM; index++) {
        const affix = selectedAffixes[index];
        const selectedItem = document.createElement('div');
        selectedItem.className = 'affix-selected-item';

        if (!affix) {
            selectedItem.className += ' affix-selected-item-empty';
            const emptyDescription = document.createElement('span');
            emptyDescription.className = 'affix-selected-description affix-selected-description-empty';
            emptyDescription.textContent = '-';
            selectedItem.appendChild(emptyDescription);
            state.selectedList.appendChild(selectedItem);
            continue;
        }

        const descriptionText = getAffixDescription(affix, state.category, item);
        selectedItem.dataset.affixKey = affix.key;
        selectedItem.dataset.rarity = affix.raw?.Rarity || 'Common';

        const description = document.createElement('button');
        description.type = 'button';
        description.className = 'affix-selected-description affix-selected-description-button';
        description.dataset.affixKey = affix.key;
        description.title = descriptionText;
        description.textContent = descriptionText;
        description.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            toggleAffixSelection(state.category, state.itemKey, affix.key);
        });

        selectedItem.appendChild(description);
        state.selectedList.appendChild(selectedItem);
    }

    state.options.forEach(option => {
        const selected = keys.includes(option.dataset.affixKey);
        option.checked = selected;
        option.disabled = keys.length >= MAX_AFFIXES_PER_ITEM && !selected;
    });
}

function closeAffixMenu() {
    const state = affixMenuState;
    if (!state) return;
    affixMenuState = null;
    state.cleanup?.();
    state.menu.remove();
}

function openAffixMenu(category, item, trigger) {
    if (!isAffixCategory(category) || !item || !trigger || !isAffixItemEquipped(category, item)) return;
    closeAffixMenu();

    const menu = document.createElement('div');
    menu.id = AFFIX_MENU_ID;
    menu.className = 'affix-menu';
    menu.style.visibility = 'hidden';

    const state = {
        category,
        itemKey: item.key,
        item,
        trigger,
        menu,
        options: [],
        count: null,
        selectedList: null,
        selectedFooter: null,
        cleanup: null
    };
    affixMenuState = state;

    const sticky = document.createElement('div');
    sticky.className = 'affix-menu-sticky affix-menu-header-sticky';

    const header = document.createElement('div');
    header.className = 'affix-menu-header';
    const gearName = document.createElement('span');
    gearName.className = 'affix-gear-name';
    gearName.textContent = item.name;
    const count = document.createElement('span');
    count.className = 'affix-menu-count';
    state.count = count;
    header.appendChild(gearName);
    header.appendChild(count);
    sticky.appendChild(header);

    menu.appendChild(sticky);

    const optionsContainer = document.createElement('div');
    optionsContainer.className = 'affix-menu-options';
    menu.appendChild(optionsContainer);

    const selectedList = document.createElement('div');
    selectedList.className = 'affix-selected-list';
    state.selectedList = selectedList;

    const selectedFooter = document.createElement('div');
    selectedFooter.className = 'affix-menu-sticky affix-selected-footer';
    selectedFooter.appendChild(selectedList);
    state.selectedFooter = selectedFooter;
    menu.appendChild(selectedFooter);

    const availableAffixes = getAvailableAffixes(category, item);
    if (availableAffixes.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'affix-menu-empty';
        empty.textContent = 'No affixes available for this item.';
        optionsContainer.appendChild(empty);
    }

    availableAffixes.forEach(affix => {
        const descriptionText = getAffixDescription(affix, category, item);
        const row = document.createElement('label');
        row.className = 'affix-menu-option';

        const option = document.createElement('input');
        option.type = 'checkbox';
        option.className = 'affix-checkbox';
        option.dataset.affixKey = affix.key;
        option.dataset.rarity = affix.raw?.Rarity || 'Common';

        const description = document.createElement('span');
        description.className = 'affix-option-description';
        description.textContent = descriptionText;
        row.appendChild(option);
        row.appendChild(description);

        option.addEventListener('change', () => {
            toggleAffixSelection(category, item.key, affix.key);
            updateAffixMenu(state);
        });

        state.options.push(option);
        optionsContainer.appendChild(row);
    });

    const outsideHandler = e => {
        if (!menu.contains(e.target) && !trigger.contains(e.target)) closeAffixMenu();
    };
    state.cleanup = () => {
        document.removeEventListener('pointerdown', outsideHandler, true);
    };
    document.addEventListener('pointerdown', outsideHandler, true);

    document.body.appendChild(menu);
    positionAffixMenu(menu, trigger);
    menu.style.visibility = '';
    updateAffixMenu(state);
}

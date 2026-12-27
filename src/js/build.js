function getGiftSlotCount() {
    const baseSlots = isEndlessModeActive() ? 18 : 6;
    if (!chrysalisBonusActive || !hasChrysalis()) return baseSlots;
    if (chrysalisBonusExtra && isUncappedChrysalisAvailable()) return 105;
    return baseSlots + getChrysalisBonusAmount();
}

function getHexSlotCount() {
    if (!areDedicatedHexSlotsAvailable()) return 0;
    return isEndlessModeActive() ? 5 : 1;
}

function hasChrysalis() {
    return currentBuild.hexes.some(hex => hex && hex.name === CONFIG.CHRYSALIS_HEX_NAME)
        || currentBuild.gifts.some(gift => gift && gift.name === CONFIG.CHRYSALIS_HEX_NAME);
}

const placeIntoEmptySlots = (target, itemsToPlace) => {
    const next = [...target];
    itemsToPlace.forEach(hex => {
        const emptyIdx = next.indexOf(null);
        if (emptyIdx >= 0) next[emptyIdx] = hex;
        else next.push(hex);
    });
    return next;
};

function normalizeHexPlacement() {
    const dedicatedSlots = areDedicatedHexSlotsAvailable();
    const hexesInGifts = currentBuild.gifts.some(item => item?.category === 'hexes');
    const hexesInDedicatedSlots = currentBuild.hexes.some(item => item);

    if (dedicatedSlots && !hexesInGifts) return;
    if (!dedicatedSlots && !hexesInDedicatedSlots) return;

    if (dedicatedSlots) {
        const hexItems = [];
        currentBuild.gifts = currentBuild.gifts.map(item => {
            if (item?.category !== 'hexes') return item;
            hexItems.push(item);
            return null;
        });
        currentBuild.hexes = placeIntoEmptySlots(currentBuild.hexes, hexItems);
    } else {
        const hexItems = currentBuild.hexes.filter(item => item);
        currentBuild.gifts = placeIntoEmptySlots(currentBuild.gifts, hexItems);
        currentBuild.hexes = [];
    }
}

function generateFreshFileDeck() {
    closeAffixMenu();
    Object.keys(appState.selected).forEach(c => appState.selected[c] = new Set());

    chrysalisBonusActive = false;
    chrysalisBonusExtra = false;
    currentBuild = createEmptyBuild(getGiftSlotCount(), getHexSlotCount());
    clearAffixSelections();

    ['weapons', 'trinkets', 'magifishes', 'gifts'].forEach(cat => {
        const visibleItems = getVisibleItems(cat);

        visibleItems.forEach(item => {
            const req = item.raw?.Requirements;
            if (!req || req === 'Unlocked by default' || req === '') {
                appState.selected[cat].add(item.key);
            }
        });
    });

    renderAllTabs();
    rebuildBuildSection();
    updateDeckSummary();
    saveToStorage();
}

function getUsedItemKeys(includeBackpack = true) {
    const keys = new Set();
    Object.keys(currentBuild).forEach(cat => {
        if (cat === 'backpack' && (!includeBackpack || !isBackpackAvailable())) return;
        if (Array.isArray(currentBuild[cat])) {
            currentBuild[cat].forEach(item => {
                if (item) keys.add(item.key);
            });
        } else if (currentBuild[cat]) {
            keys.add(currentBuild[cat].key);
        }
    });
    return keys;
}

function addItemToBuild(item) {
    if (!item) return;
    // Backpack items can also be equipped in a build slot.
    if (getUsedItemKeys(false).has(item.key)) return;
    if (isAffixCategory(item.category)) clearAffixSelection(item.category, item.key);

    const slots = item.category === 'hexes' && !areDedicatedHexSlotsAvailable()
        ? currentBuild.gifts
        : currentBuild[item.category];
    let added = false;

    if (Array.isArray(slots)) {
        const index = slots.indexOf(null);
        if (index >= 0) {
            slots[index] = item;
            added = true;
        }
    } else if (isBackpackAvailable() && currentBuild.backpack === null) {
        currentBuild.backpack = item;
        added = true;
    }

    if (added) {
        renderBuildSlots();
        updateDeckSummary();

        if (item.name === CONFIG.CHRYSALIS_HEX_NAME) {
            rebuildBuildSection();
        }
    }
}

function removeFromBuildIfPresent(category, itemKey, deferRender = false) {
    if (isAffixCategory(category)) clearAffixSelection(category, itemKey);
    let removed = false;
    let wasChrysalis = false;
    const slots = currentBuild[category];

    if (Array.isArray(slots)) {
        const index = slots.findIndex(item => item && item.key === itemKey);
        if (index >= 0) {
            wasChrysalis = category === 'hexes' && slots[index]?.name === CONFIG.CHRYSALIS_HEX_NAME;
            slots[index] = null;
            removed = true;
        }
    }

    if (category === 'hexes' && Array.isArray(currentBuild.gifts)) {
        const index = currentBuild.gifts.findIndex(item =>
            item && item.category === 'hexes' && item.key === itemKey
        );
        if (index >= 0) {
            wasChrysalis = wasChrysalis || currentBuild.gifts[index]?.name === CONFIG.CHRYSALIS_HEX_NAME;
            currentBuild.gifts[index] = null;
            removed = true;
        }
    }

    if (currentBuild.backpack && currentBuild.backpack.key === itemKey) {
        wasChrysalis = wasChrysalis || currentBuild.backpack.name === CONFIG.CHRYSALIS_HEX_NAME;
        currentBuild.backpack = null;
        removed = true;
    }

    if (removed) {
        if (!deferRender) {
            renderBuildSlots();
            updateDeckSummary();
        }

        if (wasChrysalis) {
            chrysalisBonusActive = false;
            chrysalisBonusExtra = false;
            rebuildBuildSection(true);
        }
    }
}

function removeFromBuildBySlot(type, index) {
    if (type === 'backpack' && !isBackpackAvailable()) {
        currentBuild.backpack = null;
        return;
    }

    clearAffixSelectionForSlot(type, index);

    const slotCategories = {
        weapon: 'weapons',
        trinket: 'trinkets',
        magifish: 'magifishes',
        gift: 'gifts',
        hex: 'hexes'
    };
    const category = slotCategories[type];
    const slots = category ? currentBuild[category] : null;
    const item = type === 'backpack' ? currentBuild.backpack : slots?.[index];
    let wasChrysalis = false;

    if (item) {
        appState.selected[item.category].add(item.key);
        const card = document.querySelector(`#grid-${item.category} [data-key="${item.key}"]`);
        if (card) card.classList.add('selected');

        wasChrysalis = item.name === CONFIG.CHRYSALIS_HEX_NAME
            && (type === 'hex' || type === 'backpack' || item.category === 'hexes');

        if (type === 'backpack') {
            currentBuild.backpack = null;
        } else if (slots && index >= 0 && index < slots.length) {
            slots[index] = null;
        }
    }

    if (wasChrysalis) {
        chrysalisBonusActive = false;
        chrysalisBonusExtra = false;
        rebuildBuildSection(true);
    } else {
        renderBuildSlots();
    }
    updateDeckSummary();
}

function removeFromDeck(category, itemKey) {
    const selection = appState.selected[category];
    if (selection.has(itemKey)) {
        selection.delete(itemKey);
        
        const card = document.querySelector(`#grid-${category} [data-key="${itemKey}"]`);
        if (card) {
            card.classList.remove('selected');
        }
        
        removeFromBuildIfPresent(category, itemKey);
        updateDeckSummary();
    }
}

// === SPAWN ELIGIBILITY LOGIC ===

function getProvidedEffects() {
    const effects = new Set();

    const categoriesToScan = ['weapons', 'trinkets', 'magifishes', 'gifts', 'hexes'];

    categoriesToScan.forEach(cat => {
        const items = currentBuild[cat];
        if (!items) return;

        items.forEach(item => {
            if (!item) return;

            if (item.deckOut) {
                item.deckOut.forEach(effect => effects.add(effect));
            }
            if (isAffixCategory(cat)) {
                getAffixProvidedEffects(cat, item).forEach(effect => effects.add(effect));
            }
        });
    });

    return effects;
}

function isItemEligible(item) {
    // no DeckIn
    if (!item.deckIn || item.deckIn.length === 0) {
        return { eligible: true, requiredEffects: [] };
    }

    const providedEffects = getProvidedEffects();

    // required effect is provided (any?)
    const satisfiedEffect = item.deckIn.find(effect => providedEffects.has(effect));

    if (satisfiedEffect) {
        return { eligible: true, requiredEffects: item.deckIn };
    }

    // what would be required?
    const unsatisfied = item.deckIn.filter(effect => !providedEffects.has(effect));

    return { eligible: false, requiredEffects: unsatisfied };
}

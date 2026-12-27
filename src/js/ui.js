const TAP_MOVE_THRESHOLD = 10;
const TOOLTIP_LONG_PRESS_DELAY = 250;

document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    document.querySelectorAll('.item-tooltip.visible').forEach(tooltip => {
        tooltip.classList.remove('visible');
    });
}, true);

function attachLongPress(element, {
    delay,
    moveThreshold,
    shouldStart = () => true,
    canLongPress = () => true,
    shouldLongPress = () => true,
    requireStartOnLongPress = true,
    onLongPress,
    onClick,
    checkDragOnUp = true,
    clearStartOnMove = false,
    suppressOnCancel = true,
    resetSuppressAfter = 0
}) {
    let timer = null;
    let start = null;
    let suppressClick = false;

    const clearTimer = () => {
        if (timer) {
            clearTimeout(timer);
            timer = null;
        }
    };

    const cancel = () => {
        start = null;
        clearTimer();
    };

    const checkDrag = e => {
        if (!start) return;
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > moveThreshold) {
            suppressClick = true;
            clearTimer();
            if (clearStartOnMove) start = null;
        }
    };

    const consumeClick = () => {
        const shouldSuppress = suppressClick;
        suppressClick = false;
        return shouldSuppress;
    };

    element.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (!shouldStart(e)) return;

        start = { x: e.clientX, y: e.clientY };
        suppressClick = false;
        clearTimer();

        if (!canLongPress()) return;
        timer = setTimeout(() => {
            timer = null;
            if ((requireStartOnLongPress && !start) || !shouldLongPress()) return;
            suppressClick = true;
            onLongPress?.();
        }, delay);
    });

    element.addEventListener('pointermove', checkDrag);
    element.addEventListener('pointerup', e => {
        if (checkDragOnUp) checkDrag(e);
        cancel();
        if (suppressClick && resetSuppressAfter > 0) {
            setTimeout(() => { suppressClick = false; }, resetSuppressAfter);
        }
    });

    const cancelPointer = () => {
        if (suppressOnCancel && start) suppressClick = true;
        cancel();
    };
    element.addEventListener('pointercancel', cancelPointer);
    element.addEventListener('pointerleave', cancelPointer);

    if (onClick) {
        element.addEventListener('click', e => {
            const shouldSuppress = consumeClick();
            cancel();
            if (!shouldSuppress) onClick(e);
        });
    }

    return {
        consumeClick,
        cancel,
        reset: () => {
            cancel();
            suppressClick = false;
        }
    };
}

function sortCategoryItems(items, category) {
    const sorted = [...items];
    if (category !== 'gifts') {
        return sorted.sort((a, b) => a.name.localeCompare(b.name));
    }

    return sorted.sort((a, b) => {
        const typeA = a.raw?.Type || 'Uncategorized';
        const typeB = b.raw?.Type || 'Uncategorized';
        if (typeA === 'General' && typeB !== 'General') return -1;
        if (typeB === 'General' && typeA !== 'General') return 1;
        if (typeA !== typeB) return typeA.localeCompare(typeB);
        return a.name.localeCompare(b.name);
    });
}

function renderAllTabs() {
    Object.keys(CONFIG.categories).forEach(renderTab);
}

function renderTab(category) {
    const panel = document.getElementById(category);
    if (!panel) return;

    panel.innerHTML = '';

    const items = sortCategoryItems(getVisibleItems(category), category);

    const searchBox = document.createElement('div');
    searchBox.className = 'search-box';
    searchBox.innerHTML = `
        <input type="text" placeholder="Search..." id="search-${category}">
        <button type="button" class="toggle-all-button" id="toggle-all-${category}" aria-pressed="false">Select all</button>
    `;
    panel.appendChild(searchBox);

    searchBox.querySelector('input').addEventListener('input', (e) => filterItems(category, e.target.value));
    searchBox.querySelector('.toggle-all-button').addEventListener('click', () => toggleAllItems(category));

    const grid = document.createElement('div');
    grid.className = 'item-grid';
    grid.id = `grid-${category}`;

    if (category === 'gifts') {
        const types = [...new Set(items.map(item => item.raw?.Type || 'Uncategorized'))];
        types.forEach(type => {
            const header = document.createElement('div');
            header.className = 'section-header';
            header.textContent = type;
            grid.appendChild(header);

            const typeItems = items.filter(item => (item.raw?.Type || 'Uncategorized') === type);
            typeItems.forEach(item => {
                grid.appendChild(createCard(category, item));
            });
        });
    } else {
        items.forEach(item => {
            grid.appendChild(createCard(category, item));
        });
    }

    panel.appendChild(grid);
    updateToggleAllButtons();
}

function createCard(category, item) {
    const card = document.createElement('div');
    card.className = 'item-card' + (isSelected(category, item.key) ? ' selected' : '');
    card.dataset.key = item.key;
    card.dataset.name = item.name.toLowerCase();
    card.dataset.category = category;

    const iconWrap = document.createElement('div');
    iconWrap.className = 'item-icon-wrapper';

    if (item.imageUrl) {
        const img = document.createElement('img');
        img.src = item.imageUrl;
        img.alt = item.name;
        img.loading = 'lazy';

        const tooltip = document.createElement('div');
        tooltip.className = 'item-tooltip';

        const tooltipName = document.createElement('div');
        tooltipName.className = 'tooltip-name';
        tooltipName.textContent = item.name;

        const tooltipDesc = document.createElement('div');
        tooltipDesc.className = 'tooltip-desc';
        tooltipDesc.innerHTML = item.description;

        tooltip.appendChild(tooltipName);
        tooltip.appendChild(tooltipDesc);
        iconWrap.appendChild(tooltip);

        let touchStart = null;
        let tooltipTimer = null;

        const positionTooltip = (x, y, isTouch = false) => {
            const rect = tooltip.getBoundingClientRect();
            const margin = 8;
            const offset = 15;
            const headerHeight = 40; 

            let left, top;

            if (isTouch) {
                left = x - rect.width / 2;
                top = y - rect.height - 24;
                if (top < headerHeight + margin) {
                    top = y + 24; 
                }
            } else {
                left = x + offset;
                if (left + rect.width > window.innerWidth - margin) {
                    left = x - rect.width - offset;
                }
                top = y - rect.height / 2;
            }

            left = Math.max(margin, Math.min(left, window.innerWidth - rect.width - margin));
            top = Math.max(headerHeight + margin, Math.min(top, window.innerHeight - rect.height - margin));

            tooltip.style.left = `${left}px`;
            tooltip.style.top = `${top}px`;
        };

        const hideTooltip = () => tooltip.classList.remove('visible');

        const endTouch = (keepVisible = false) => {
            clearTimeout(tooltipTimer);
            tooltipTimer = null;
            touchStart = null;
            if (!keepVisible) hideTooltip();
        };

        iconWrap.addEventListener('pointerenter', e => {
            if (e.pointerType !== 'mouse') return;
            positionTooltip(e.clientX, e.clientY);
            tooltip.classList.add('visible');
        });

        iconWrap.addEventListener('pointermove', e => {
            if (e.pointerType === 'mouse') {
                positionTooltip(e.clientX, e.clientY);
                return;
            }
            if (touchStart && Math.hypot(e.clientX - touchStart.x, e.clientY - touchStart.y) > TAP_MOVE_THRESHOLD) {
                endTouch();
            }
        });

        iconWrap.addEventListener('pointerdown', e => {
            if (e.pointerType === 'mouse') return;
            touchStart = { x: e.clientX, y: e.clientY };
            hideTooltip();
            clearTimeout(tooltipTimer);
            tooltipTimer = setTimeout(() => {
                tooltipTimer = null;
                if (!touchStart) return;
                positionTooltip(touchStart.x, touchStart.y);
                tooltip.classList.add('visible');
            }, TOOLTIP_LONG_PRESS_DELAY);
        });

        iconWrap.addEventListener('pointerup', () => {
            if (!touchStart) return;
            endTouch(tooltip.classList.contains('visible'));
        });
        iconWrap.addEventListener('pointercancel', () => {
            if (touchStart) endTouch();
        });
        iconWrap.addEventListener('pointerleave', e => {
            if (e.pointerType === 'mouse') hideTooltip();
            else if (touchStart) endTouch();
        });

        iconWrap.appendChild(img);
    }

    card.appendChild(iconWrap);

    const info = document.createElement('div');
    info.className = 'item-info';
    const name = document.createElement('div');
    name.className = 'item-name';
    name.textContent = item.name;
    info.appendChild(name);
    card.appendChild(info);

    card.onclick = (e) => {
        if (!e.target.closest('.item-tooltip')) {
            toggleItem(category, item.key);
        }
    };

    return card;
}

function updateDeckSummary() {
    let total = 0;
    const selectedItemList = [];

    Object.keys(CONFIG.categories).forEach(cat => {
        const count = appState.selected[cat]?.size || 0;
        const config = CONFIG.categories[cat];
        total += count;

        const tabBtn = document.querySelector(`button[data-tab="${cat}"]`);
        if (tabBtn) {
            tabBtn.classList.toggle('valid', config.min == null || count >= config.min);
            tabBtn.querySelector('.tab-info').textContent = config.min == null ? `${count}` : `${count}/${config.min}`;
        }

        const catItems = [];
        appState.selected[cat]?.forEach(key => {
            const item = categoryData[cat].find(i => i.key === key);
            if (item) {
                catItems.push({ ...item, category: cat });
            }
        });

        selectedItemList.push(...sortCategoryItems(catItems, cat));
    });

    if (CONFIG.globalMinTotal == null) {
        elements.globalTotal.style.display = 'none';
    } else {
        elements.globalTotal.style.display = '';
        elements.globalTotal.textContent = `${total}/${CONFIG.globalMinTotal} minimum`;
        elements.globalTotal.className = total >= CONFIG.globalMinTotal ? 'global-total valid' : 'global-total error';
    }

    renderDeckGrid(selectedItemList);

    // Re-check eligibility 
    checkAllDeckEligibility();
    updateToggleAllButtons();
}

function renderDeckGrid(items) {
    elements.deckGrid.innerHTML = '';

    if (items.length === 0) {
        elements.deckGrid.innerHTML = '<div style="grid-column:1/-1;padding:1rem;color:#999;text-align:center;font-size:0.75rem;">No items selected</div>';
        return;
    }

    const LONG_PRESS_DELAY = 500;

    items.forEach(item => {
        const deckItem = document.createElement('div');
        deckItem.className = 'deck-item';
        deckItem.dataset.key = item.key;
        deckItem.dataset.category = item.category;

        if (item.imageUrl) {
            const img = document.createElement('img');
            img.src = item.imageUrl;
            img.alt = item.name;
            img.title = item.name;
            deckItem.appendChild(img);
        }

        attachLongPress(deckItem, {
            delay: LONG_PRESS_DELAY,
            moveThreshold: TAP_MOVE_THRESHOLD,
            canLongPress: () => buildMode && isBackpackAvailable(),
            requireStartOnLongPress: false,
            onLongPress: () => {
                if (isBackpackAvailable() && currentBuild.backpack === null) {
                    currentBuild.backpack = item;
                    renderBuildSlots();
                    updateDeckSummary();
                    deckItem.style.transform = 'scale(1.15)';
                    setTimeout(() => deckItem.style.transform = '', 150);
                }
            },
            onClick: () => {
                if (buildMode) {
                    addItemToBuild(item);
                } else {
                    removeFromDeck(item.category, item.key);
                }
            }
        });

        elements.deckGrid.appendChild(deckItem);
    });
}

function renderBuildSlots() {
    normalizeHexPlacement();
    const hexCount = getHexSlotCount();
    const giftCount = getGiftSlotCount();
    const backpackAvailable = isBackpackAvailable();
    if (!backpackAvailable) {
        currentBuild.backpack = null;
    }
    
    if (currentBuild.hexes.length !== hexCount) {
        const preservedHexes = currentBuild.hexes.filter(h => h !== null).slice(0, hexCount);
        currentBuild.hexes = Array(hexCount).fill(null);
        preservedHexes.forEach((h, i) => currentBuild.hexes[i] = h);
    }
    if (currentBuild.gifts.length !== giftCount) {
        const preservedGifts = currentBuild.gifts.filter(g => g !== null).slice(0, giftCount);
        currentBuild.gifts = Array(giftCount).fill(null);
        preservedGifts.forEach((g, i) => currentBuild.gifts[i] = g);
    }
    
    renderSlotGroup('build-weapons', currentBuild.weapons, 'weapon');
    renderSlotGroup('build-trinkets', currentBuild.trinkets, 'trinket');
    renderSlotGroup('build-magifishes', currentBuild.magifishes, 'magifish');
    if (backpackAvailable) {
        renderSingleSlot('build-backpack', currentBuild.backpack, 'backpack');
    }
    renderSlotGroup('build-hexes', currentBuild.hexes, 'hex');
    renderSlotGroup('build-gifts', currentBuild.gifts, 'gift');
    updateAffixCountIndicators();
}

function renderSlot(slot, item, slotType, index) {
    const existingImg = slot.querySelector('img:not([class*="icon"])');
    if (existingImg) existingImg.remove();
    const removeBtn = slot.querySelector('.remove-slot-btn');
    if (removeBtn) removeBtn.remove();
    slot.classList.remove('filled');

    if (slotType === 'weapon' || slotType === 'trinket') {
        setupAffixBuildSlot(slot, slotType === 'weapon' ? 'weapons' : 'trinkets', item || null);
    }

    if (item && item.imageUrl) {
        slot.classList.add('filled');

        const img = document.createElement('img');
        img.src = item.imageUrl;
        img.alt = item.name;
        img.title = item.name;
        if (slotType === 'backpack') {
            img.style.zIndex = '2';
        }
        slot.appendChild(img);

        slot.onclick = (e) => {
            e.stopPropagation();
            if (consumeAffixClick(slot)) return;
            removeFromBuildBySlot(slotType, index);
        };

        const removeButton = document.createElement('button');
        removeButton.className = 'remove-slot-btn';
        removeButton.textContent = '×';
        removeButton.addEventListener('click', (e) => {
            e.stopPropagation();
            if (consumeAffixClick(slot)) return;
            removeFromBuildBySlot(slotType, index);
        });

        slot.appendChild(removeButton);
    } else {
        slot.onclick = null;
    }
}

function renderSlotGroup(containerId, items, slotType) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.querySelectorAll('.build-slot').forEach(slot => {
        const index = parseInt(slot.dataset.index);
        renderSlot(slot, items[index], slotType, index);
    });
}

function renderSingleSlot(containerId, item, slotType) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const slot = container.querySelector('.build-slot');
    if (!slot) return;
    renderSlot(slot, item, slotType, parseInt(slot.dataset.index));
}

function switchTab(tab) {
    appState.currentTab = tab;
    elements.tabs.forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    elements.panels.forEach(p => p.classList.toggle('active', p.id === tab));
    saveToStorage();
}

function isSelected(category, itemKey) {
    return appState.selected[category]?.has(itemKey) || false;
}

function toggleAllItems(category) {
    const selection = appState.selected[category];
    if (!selection) return;

    const items = getVisibleItems(category);
    if (items.length === 0) return;

    const shouldRemove = items.every(item => selection.has(item.key));

    if (shouldRemove) {
        const equippedKeys = getUsedItemKeys();
        Array.from(selection).forEach(itemKey => {
            selection.delete(itemKey);
            if (equippedKeys.has(itemKey)) {
                removeFromBuildIfPresent(category, itemKey, true);
            }
        });
    } else {
        items.forEach(item => selection.add(item.key));
    }

    saveToStorage();

    document.querySelectorAll(`#grid-${category} .item-card`).forEach(card => {
        card.classList.toggle('selected', selection.has(card.dataset.key));
    });

    if (shouldRemove) {
        renderBuildSlots();
    }
    updateDeckSummary();
}

function updateToggleAllButtons() {
    Object.keys(CONFIG.categories).forEach(category => {
        const button = document.getElementById(`toggle-all-${category}`);
        if (!button) return;

        const items = getVisibleItems(category);
        const selection = appState.selected[category];
        const allSelected = items.length > 0 && items.every(item => selection?.has(item.key));
        const label = CONFIG.categories[category].label;

        button.disabled = items.length === 0;
        button.setAttribute('aria-pressed', String(allSelected));
        button.textContent = items.length === 0 ? 'No items' : allSelected ? 'Remove all' : 'Select all';
        button.title = items.length === 0
            ? `No ${label} available for the selected version`
            : `${allSelected ? 'Remove' : 'Select'} all version-available ${label.toLowerCase()}`;
    });
}

function toggleItem(category, itemKey) {
    const selection = appState.selected[category];
    
    if (selection.has(itemKey)) {
        selection.delete(itemKey);
        removeFromBuildIfPresent(category, itemKey);
    } else {
        selection.add(itemKey);
    }
    
    saveToStorage();
    
    const card = document.querySelector(`#grid-${category} [data-key="${itemKey}"]`);
    if (card) {
        card.classList.toggle('selected');
    }
    
    updateDeckSummary();
}

function checkAllDeckEligibility() {
    const deckItems = elements.deckGrid.querySelectorAll('.deck-item');

    deckItems.forEach(deckItem => {
        const key = deckItem.dataset.key;
        const category = deckItem.dataset.category;

        const item = categoryData[category]?.find(i => i.key === key);
        if (!item) return;

        if (category !== 'gifts' && category !== 'hexes') return;

        const eligibility = isItemEligible(item);
        const isIneligible = !eligibility.eligible;

        deckItem.classList.toggle('ineligible', isIneligible);

        if (isIneligible) {
            const hint = eligibility.requiredEffects.join(', ');
            deckItem.dataset.requirementHint = hint;
            deckItem.title = `${item.name}\nRequires: ${hint}`;
        } else {
            delete deckItem.dataset.requirementHint;
            deckItem.title = item.name;
        }
    });
}


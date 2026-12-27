function saveToStorage() {
    const state = {
        selected: {},
        currentTab: appState.currentTab,
        endless: isEndlessModeActive(),
        selectedVersion: appState.selectedVersion
    };
    Object.keys(appState.selected).forEach(c => {
        state.selected[c] = Array.from(appState.selected[c]);
    });
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(state));
}

function loadFromStorage() {
    const stored = localStorage.getItem(CONFIG.storageKey);
    if (!stored) return;
    try {
        const state = JSON.parse(stored);
        Object.keys(state.selected || {}).forEach(c => {
            if (Array.isArray(state.selected[c])) {
                appState.selected[c] = new Set(state.selected[c]);
            }
        });
        if (state.currentTab) appState.currentTab = state.currentTab;
        appState.selectedVersion = normalizeVersionSelection(state.selectedVersion || appState.selectedVersion);
        selectedVersionParsed = parseVersion(appState.selectedVersion);
        applyVersionConfig();
        if (typeof state.endless === 'boolean') {
            endlessMode = state.endless;
        }
        clearAffixSelections();
        cleanUpUnavailableItems();
        document.body.classList.toggle('endless-mode-active', endlessMode);

        const select = document.getElementById('version-select');
        if (select && appState.selectedVersion) select.value = appState.selectedVersion;
        
        renderAllTabs();
        updateDeckSummary();
        if (elements.tabs) switchTab(appState.currentTab);
    } catch (err) {}
}

function exportDeck() {
    const data = {
        version: 2,
        gameVersion: appState.selectedVersion,
        timestamp: new Date().toISOString(),
        endless: isEndlessModeActive(),
        deck: {},
        build: {}
    };
    Object.keys(CONFIG.categories).forEach(c => {
        data.deck[c] = Array.from(appState.selected[c] || []);
    });
    
    data.build.weapons = currentBuild.weapons.map(i => i ? i.key : null);
    data.build.trinkets = currentBuild.trinkets.map(i => i ? i.key : null);
    data.build.magifishes = currentBuild.magifishes.map(i => i ? i.key : null);
    data.build.backpack = isBackpackAvailable() && currentBuild.backpack ? currentBuild.backpack.key : null;
    data.build.hexes = currentBuild.hexes.map(i => i ? i.key : null);
    data.build.gifts = currentBuild.gifts.map(i => i ? i.key : null);

    // const baseGifts = endlessMode ? 18 : 6;
    // chrysalisBonusActive = isChrysalisBonusAvailable()
    //     && hasChrysalis()
    //     && currentBuild.gifts.length > baseGifts;
    data.build.affixes = serializeAffixSelections();
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'deck.json';
    a.click();
    URL.revokeObjectURL(url);
}

function validateImport(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('Invalid deck file');
    }

    const deck = data.deck || {};
    if (typeof deck !== 'object' || Array.isArray(deck)) {
        throw new Error('Invalid deck categories');
    }

    Object.entries(deck).forEach(([category, keys]) => {
        if (!Object.keys(CONFIG.categories).includes(category) || !Array.isArray(keys)) {
            throw new Error(`Invalid deck category: ${category}`);
        }

        const validKeys = new Set((categoryData[category] || []).map(item => item.key));
        if (keys.some(key => typeof key !== 'string' || !validKeys.has(key))) {
            throw new Error(`Invalid item in ${category}`);
        }
    });

    if (data.build) {
        if (typeof data.build !== 'object' || Array.isArray(data.build)) {
            throw new Error('Invalid build');
        }

        ['weapons', 'trinkets', 'magifishes', 'hexes', 'gifts'].forEach(category => {
            const keys = data.build[category];
            if (keys != null && !Array.isArray(keys)) {
                throw new Error(`Invalid build category: ${category}`);
            }
        });
    }
}

function importDeck(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const data = JSON.parse(reader.result);
            validateImport(data);
            closeAffixMenu();

            Object.keys(appState.selected).forEach(c => appState.selected[c] = new Set());
            Object.keys(data.deck || {}).forEach(c => {
                data.deck[c].forEach(k => appState.selected[c].add(k));
            });

            appState.selectedVersion = normalizeVersionSelection(data.gameVersion || appState.selectedVersion);
            selectedVersionParsed = parseVersion(appState.selectedVersion);
            applyVersionConfig(appState.selectedVersion);
            const select = document.getElementById('version-select');
            if (select) select.value = appState.selectedVersion;

            if (typeof data.endless === 'boolean') {
                endlessMode = data.endless && isEndlessModeAvailable();
            }
            chrysalisBonusActive = false;
            clearAffixSelections();

            if (data.build) {
                currentBuild.weapons = (data.build.weapons || []).map(key =>
                    categoryData.weapons.find(i => i.key === key) || null
                );
                currentBuild.trinkets = (data.build.trinkets || []).map(key =>
                    categoryData.trinkets.find(i => i.key === key) || null
                );
                currentBuild.magifishes = (data.build.magifishes || []).map(key =>
                    categoryData.magifishes.find(i => i.key === key) || null
                );
                currentBuild.backpack = categoryData.weapons.find(i => i.key === data.build.backpack) ||
                                       categoryData.trinkets.find(i => i.key === data.build.backpack) ||
                                       categoryData.magifishes.find(i => i.key === data.build.backpack) ||
                                       categoryData.gifts.find(i => i.key === data.build.backpack) ||
                                       categoryData.hexes.find(i => i.key === data.build.backpack) ||
                                       null;
                currentBuild.hexes = (data.build.hexes || []).map(key => key ? categoryData.hexes.find(i => i.key === key) || null : null);
                currentBuild.gifts = (data.build.gifts || []).map(key => {
                    if (!key) return null;
                    return categoryData.gifts.find(i => i.key === key)
                        || categoryData.hexes.find(i => i.key === key)
                        || null;
                });
                deserializeAffixSelections(data.build.affixes);
            }

            if (!isBackpackAvailable()) {
                currentBuild.backpack = null;
            }

            cleanUpUnavailableItems();
            cleanUpUnavailableAffixes();

            if (data.build) {
                const baseGifts = isEndlessModeActive() ? 18 : 6;
                chrysalisBonusActive = isChrysalisBonusAvailable()
                    && hasChrysalis()
                    && currentBuild.gifts.length > baseGifts;
            }

            rebuildBuildSection();
            renderAllTabs();
            updateDeckSummary();
            saveToStorage();
        } catch (err) {
            alert('Invalid file');
        }
        e.target.value = '';
    };
    reader.readAsText(file);
}

function resetAll() {
    if (!confirm('Reset deck?')) return;
    closeAffixMenu();

    Object.keys(appState.selected).forEach(c => appState.selected[c] = new Set());

    endlessMode = false;
    chrysalisBonusActive = false;
    currentBuild = createEmptyBuild(getGiftSlotCount(), getHexSlotCount());
    clearAffixSelections();

    saveToStorage();
    renderAllTabs();
    rebuildBuildSection();
    updateDeckSummary();
}

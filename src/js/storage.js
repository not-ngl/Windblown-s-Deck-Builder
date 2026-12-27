function getStoredTheme() {
    try {
        const stored = localStorage.getItem(CONFIG.storageKey);
        if (!stored) return 'dark';
        const state = JSON.parse(stored);
        return state.theme === 'light' ? 'light' : 'dark';
    } catch {
        return 'dark';
    }
}

function applyTheme(theme) {
    const normalized = theme === 'light' ? 'light' : 'dark';
    const isLight = normalized === 'light';
    appState.theme = normalized;

    document.documentElement.classList.toggle('view-dark', !isLight);
    document.documentElement.classList.toggle('view-light', isLight);

    const darkIcon = document.getElementById('theme-dark-icon');
    const lightIcon = document.getElementById('theme-light-icon');
    const logo = document.getElementById('site-logo');
    if (darkIcon) {
        darkIcon.setAttribute('src', isLight
            ? './assets/wiki/Cataclysmic_Off_Icon_Old.png'
            : './assets/wiki/Cataclysmic_Icon_Old.png');
        darkIcon.classList.toggle('is-active', !isLight);
    }
    if (lightIcon) {
        lightIcon.setAttribute('src', isLight
            ? './assets/wiki/Clear_Sky_Icon_Old.png'
            : './assets/wiki/Clear_Sky_Off_Icon_Old.png');
        lightIcon.classList.toggle('is-active', isLight);
    }
    if (logo) {
        logo.setAttribute('src', isLight
            ? './assets/wdb-logo-light.png'
            : './assets/wdb-logo-dark.png');
    }

    const toggle = document.getElementById('theme-toggle');
    if (toggle) toggle.setAttribute('aria-pressed', String(isLight));
}

function saveToStorage() {
    try {
        const state = {
            selected: {},
            currentTab: appState.currentTab,
            endless: isEndlessModeActive(),
            selectedVersion: appState.selectedVersion,
            theme: appState.theme
        };
        Object.keys(appState.selected).forEach(c => {
            state.selected[c] = Array.from(appState.selected[c]);
        });
        localStorage.setItem(CONFIG.storageKey, JSON.stringify(state));
    } catch {}
}

function loadFromStorage() {
    try {
        const stored = localStorage.getItem(CONFIG.storageKey);
        if (!stored) return;
        const state = JSON.parse(stored);
        Object.keys(state.selected || {}).forEach(c => {
            if (Array.isArray(state.selected[c])) {
                appState.selected[c] = new Set(state.selected[c]);
            }
        });
        if (state.currentTab) appState.currentTab = state.currentTab;
        const versionToRestore = isEmbedMode ? null : state.selectedVersion;
        appState.selectedVersion = normalizeVersionSelection(versionToRestore || appState.selectedVersion);
        selectedVersionParsed = parseVersion(appState.selectedVersion);
        applyVersionConfig();
        if (!isEmbedMode && (state.theme === 'light' || state.theme === 'dark')) {
            applyTheme(state.theme);
        }
        if (typeof state.endless === 'boolean') {
            endlessMode = state.endless;
        }
        cleanUpUnavailableItems();
        document.body.classList.toggle('endless-mode-active', endlessMode);

        updateVersionSelectorUI();
        
        renderAllTabs();
        updateDeckSummary();
        if (elements.tabs) switchTab(appState.currentTab);
    } catch {}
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
            updateVersionSelectorUI();

            if (typeof data.endless === 'boolean') {
                endlessMode = data.endless && isEndlessModeAvailable();
            }
            chrysalisBonusActive = false;
            chrysalisBonusExtra = false;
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
                chrysalisBonusExtra = chrysalisBonusActive
                    && isUncappedChrysalisAvailable()
                    && (currentBuild.gifts.length - baseGifts) > getChrysalisBonusAmount();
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
    chrysalisBonusExtra = false;
    currentBuild = createEmptyBuild(getGiftSlotCount(), getHexSlotCount());
    clearAffixSelections();

    saveToStorage();
    renderAllTabs();
    rebuildBuildSection();
    updateDeckSummary();
}

const DEFAULT_ADDED_IN_VERSION = 'Version 0.1';
const IGNORED_VERSIONS = new Set(['Version 1.0']);

function isVersionIgnored(versionStr) {
    return IGNORED_VERSIONS.has(versionStr);
}

function normalizeVersionSelection(versionStr) {
    if (!isVersionIgnored(versionStr)) return versionStr;
    return availableVersionsList[availableVersionsList.length - 1] || DEFAULT_ADDED_IN_VERSION;
}

function getEffectiveSelectedVersion() {
    if (isVersionIgnored(appState.selectedVersion)) {
        return parseVersion(normalizeVersionSelection(appState.selectedVersion));
    }
    return typeof selectedVersionParsed !== 'undefined' ? selectedVersionParsed : null;
}

function setupVersionSelector() {
    const select = document.getElementById('version-select');
    if (!select) return;
    
    select.innerHTML = '';
    
    availableVersionsList.forEach(version => {
        const option = document.createElement('option');
        const display = version.replace('Version ', '');
        option.value = version;
        option.textContent = display;
        select.appendChild(option);
    });
    
    if (appState.selectedVersion) {
        appState.selectedVersion = normalizeVersionSelection(appState.selectedVersion);
        select.value = appState.selectedVersion;
        selectedVersionParsed = parseVersion(appState.selectedVersion);
    } else if (availableVersionsList.length > 0) {
        appState.selectedVersion = availableVersionsList[availableVersionsList.length - 1];
        select.value = appState.selectedVersion;
        selectedVersionParsed = parseVersion(appState.selectedVersion);
    }
    applyVersionConfig();
    select.addEventListener('change', handleVersionChange);
}

function handleVersionChange(e) {
    const newVersion = e.target.value;
    if (newVersion === appState.selectedVersion) return;
    
    closeAffixMenu();
    appState.selectedVersion = newVersion;
    selectedVersionParsed = parseVersion(newVersion);
    applyVersionConfig(newVersion);
    
    cleanUpUnavailableItems();
    cleanUpUnavailableAffixes();
    saveToStorage();
    
    renderAllTabs();
    updateDeckSummary();
    checkAllDeckEligibility();
    renderBuildSlots();
}

function cleanUpUnavailableItems() {
    let removedCount = 0;
    
    Object.keys(appState.selected).forEach(category => {
        const visibleItems = getVisibleItems(category);
        const visibleKeys = new Set(visibleItems.map(i => i.key));
        
        const toRemove = [];
        appState.selected[category].forEach(key => {
            if (!visibleKeys.has(key)) {
                toRemove.push(key);
            }
        });
        
        toRemove.forEach(key => {
            appState.selected[category].delete(key);
            removeFromBuildIfPresent(category, key);
            removedCount++;
            
            const card = document.querySelector(`#grid-${category} [data-key="${key}"]`);
            if (card) {
                card.classList.remove('selected');
            }
        });
    });
    
    ['weapons', 'trinkets', 'magifishes', 'gifts', 'hexes'].forEach(cat => {
        if (Array.isArray(currentBuild[cat])) {
            currentBuild[cat].forEach((item, idx) => {
                if (item && !getVisibleItems(cat).some(i => i.key === item.key)) {
                    const oldItem = currentBuild[cat][idx];
                    appState.selected[cat].add(oldItem.key);
                    const card = document.querySelector(`#grid-${cat} [data-key="${oldItem.key}"]`);
                    if (card) card.classList.add('selected');
                    clearAffixSelection(cat, oldItem.key);
                    currentBuild[cat][idx] = null;
                }
            });
        }
    });
    
    if (currentBuild.backpack) {
        const category = currentBuild.backpack.category;
        if (!getVisibleItems(category).some(i => i.key === currentBuild.backpack.key)) {
            appState.selected[category].add(currentBuild.backpack.key);
            const card = document.querySelector(`#grid-${category} [data-key="${currentBuild.backpack.key}"]`);
            if (card) card.classList.add('selected');
            clearAffixSelection(category, currentBuild.backpack.key);
            currentBuild.backpack = null;
        }
    }
    
    if (chrysalisBonusActive && !hasChrysalis()) {
        chrysalisBonusActive = false;
        const checkbox = document.getElementById('chrysalis-bonus-checkbox');
        if (checkbox) checkbox.checked = false;
        rebuildBuildSection(true);
    }
}

function parseVersion(versionStr) {
    if (!versionStr || typeof versionStr !== 'string') return null;
    const match = versionStr.match(/Version\s+(\d+)\.(\d+)/i);
    if (!match) return null;
    return {
        original: versionStr,
        major: parseInt(match[1], 10),
        minor: parseInt(match[2], 10)
    };
}

function compareVersions(v1, v2) {
    if (v1.major !== v2.major) {
        return v1.major - v2.major;
    }
    return v1.minor - v2.minor;
}

function isItemAvailable(item, selectedVersionParsed) {
    if (!selectedVersionParsed) return true;

    // Missing AddedIn means the item has existed since Version 0.1.
    const addedIn = parseVersion(item.raw?.AddedIn) || parseVersion(DEFAULT_ADDED_IN_VERSION);
    const removedIn = parseVersion(item.raw?.RemovedIn);
    const addedBack = parseVersion(item.raw?.AddedBack);

    if (compareVersions(addedIn, selectedVersionParsed) > 0) {
        return false;
    }

    if (removedIn && addedBack) {
        const inGap = compareVersions(selectedVersionParsed, removedIn) >= 0
                   && compareVersions(selectedVersionParsed, addedBack) < 0;
        if (inGap) return false;
        return compareVersions(selectedVersionParsed, addedIn) >= 0;
    }

    if (removedIn && compareVersions(removedIn, selectedVersionParsed) <= 0) {
        return false;
    }

    return true;
}

function deriveAvailableVersions() {
    const versions = new Set([DEFAULT_ADDED_IN_VERSION]);
    Object.keys(categoryData).forEach(cat => {
        categoryData[cat].forEach(item => {
            if (item.raw?.AddedIn) versions.add(item.raw.AddedIn);
            if (item.raw?.RemovedIn) versions.add(item.raw.RemovedIn);
            if (item.raw?.AddedBack) versions.add(item.raw.AddedBack);
        });
    });

    const parsed = Array.from(versions)
        .filter(version => !isVersionIgnored(version))
        .map(v => parseVersion(v))
        .filter(p => p !== null)
        .sort(compareVersions);

    return parsed.map(p => p.original);
}

function getVisibleItems(category) {
    const items = categoryData[category] || [];
    const version = getEffectiveSelectedVersion();
    if (!appState.selectedVersion || !version) {
        return items;
    }
    return items.filter(item => isItemAvailable(item, version));
}

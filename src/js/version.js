const DEFAULT_ADDED_IN_VERSION = 'Version 0.1';
const IGNORED_VERSIONS = new Set(['Version 1.0']);
const BACKPACK_MIN_VERSION = { major: 0, minor: 7 };
const ENDLESS_MIN_VERSION = { major: 0, minor: 3 };
const DEDICATED_HEX_SLOTS_MIN_VERSION = { major: 0, minor: 6 };
const CHRYSALIS_BONUS_MIN_VERSION = { major: 0, minor: 6 };
const CHRYSALIS_TWO_SLOT_MAX_VERSION = { major: 0, minor: 8 };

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
    return selectedVersionParsed;
}

function isBackpackAvailable() {
    const version = getEffectiveSelectedVersion();
    return !version || compareVersions(version, BACKPACK_MIN_VERSION) >= 0;
}

function isEndlessModeAvailable() {
    const version = getEffectiveSelectedVersion();
    return !version || compareVersions(version, ENDLESS_MIN_VERSION) >= 0;
}

function isEndlessModeActive() {
    return endlessMode && isEndlessModeAvailable();
}

function areDedicatedHexSlotsAvailable() {
    const version = getEffectiveSelectedVersion();
    return !version || compareVersions(version, DEDICATED_HEX_SLOTS_MIN_VERSION) >= 0;
}

function getChrysalisBonusAmount() {
    const version = getEffectiveSelectedVersion();

    // Unknown versions retain the current six-slot behavior.
    if (!version) return 6;
    if (compareVersions(version, CHRYSALIS_BONUS_MIN_VERSION) < 0) return 0;
    if (compareVersions(version, CHRYSALIS_TWO_SLOT_MAX_VERSION) <= 0) return 2;
    return 6;
}

function isChrysalisBonusAvailable() {
    return getChrysalisBonusAmount() > 0;
}

function isUncappedChrysalisAvailable() {
    const version = getEffectiveSelectedVersion();
    return !!version && version.major === 0 && version.minor === 9 && hasChrysalis();
}

function updateVersionSelectorUI() {
    const label = document.getElementById('version-label');
    if (label && appState.selectedVersion) {
        label.textContent = appState.selectedVersion.replace('Version ', '');
    }

    document.querySelectorAll('#version-dropdown .version-option').forEach(option => {
        option.setAttribute('aria-selected', String(option.dataset.version === appState.selectedVersion));
    });
}

function setVersionDropdownOpen(open) {
    const button = document.getElementById('version-btn');
    const dropdown = document.getElementById('version-dropdown');
    if (!button || !dropdown) return;

    dropdown.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
}

function setupVersionSelector() {
    const button = document.getElementById('version-btn');
    const dropdown = document.getElementById('version-dropdown');
    if (!button || !dropdown) return;

    dropdown.innerHTML = '';

    [...availableVersionsList].reverse().forEach(version => {
        const option = document.createElement('button');
        const display = version.replace('Version ', '');
        option.type = 'button';
        option.className = 'version-option';
        option.dataset.version = version;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        option.textContent = display;
        dropdown.appendChild(option);
    });

    if (appState.selectedVersion) {
        appState.selectedVersion = normalizeVersionSelection(appState.selectedVersion);
        selectedVersionParsed = parseVersion(appState.selectedVersion);
    } else if (availableVersionsList.length > 0) {
        appState.selectedVersion = availableVersionsList[availableVersionsList.length - 1];
        selectedVersionParsed = parseVersion(appState.selectedVersion);
    }
    updateVersionSelectorUI();
    applyVersionConfig();

    button.addEventListener('click', e => {
        e.stopPropagation();
        setVersionDropdownOpen(dropdown.hidden);
    });

    dropdown.addEventListener('click', e => {
        const option = e.target.closest('.version-option');
        if (!option || !dropdown.contains(option)) return;

        e.stopPropagation();
        handleVersionChange(option.dataset.version);
        setVersionDropdownOpen(false);
        button.focus();
    });

    document.addEventListener('click', e => {
        const toggle = document.getElementById('version-toggle');
        if (!dropdown.hidden && toggle && !toggle.contains(e.target)) {
            setVersionDropdownOpen(false);
        }
    });

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !dropdown.hidden) {
            setVersionDropdownOpen(false);
            button.focus();
        }
    });
}

function handleVersionChange(newVersion) {
    if (!newVersion || newVersion === appState.selectedVersion) return;

    closeAffixMenu();
    appState.selectedVersion = newVersion;
    selectedVersionParsed = parseVersion(newVersion);
    applyVersionConfig(newVersion);
    updateVersionSelectorUI();

    cleanUpUnavailableItems();
    cleanUpUnavailableAffixes();
    saveToStorage();

    renderAllTabs();
    rebuildBuildSection();
    updateDeckSummary();
}

function cleanUpUnavailableItems() {
    if (!isEndlessModeAvailable()) {
        endlessMode = false;
    }

    const visibleKeys = {};
    Object.keys(CONFIG.categories).forEach(category => {
        visibleKeys[category] = new Set(getVisibleItems(category).map(item => item.key));
    });

    Object.keys(appState.selected).forEach(category => {
        const selection = appState.selected[category];
        const availableKeys = visibleKeys[category] || new Set();
        if (!selection) return;

        Array.from(selection).forEach(key => {
            if (!availableKeys.has(key)) {
                selection.delete(key);
                clearAffixSelection(category, key);
            }
        });
    });

    Object.keys(CONFIG.categories).forEach(category => {
        const items = currentBuild[category];
        if (!Array.isArray(items)) return;

        items.forEach((item, index) => {
            if (!item) return;
            const itemCategory = item.category || category;
            if (!visibleKeys[itemCategory]?.has(item.key)) {
                clearAffixSelection(itemCategory, item.key);
                items[index] = null;
            }
        });
    });

    if (!isBackpackAvailable()) {
        currentBuild.backpack = null;
    } else if (currentBuild.backpack) {
        const { category, key } = currentBuild.backpack;
        if (!visibleKeys[category]?.has(key)) {
            clearAffixSelection(category, key);
            currentBuild.backpack = null;
        }
    }

    if (chrysalisBonusActive && (!isChrysalisBonusAvailable() || !hasChrysalis())) {
        chrysalisBonusActive = false;
        chrysalisBonusExtra = false;
    }
    if (chrysalisBonusExtra && !isUncappedChrysalisAvailable()) {
        chrysalisBonusExtra = false;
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

function deriveAvailableVersions(data = categoryData, fetchedVersions = null) {
    const hasFetchedVersions = Array.isArray(fetchedVersions) && fetchedVersions.length > 0;
    const versions = new Set(hasFetchedVersions ? fetchedVersions : [DEFAULT_ADDED_IN_VERSION]);

    if (!hasFetchedVersions) {
        Object.keys(data).forEach(cat => {
            data[cat].forEach(item => {
                if (item.raw?.AddedIn) versions.add(item.raw.AddedIn);
                if (item.raw?.RemovedIn) versions.add(item.raw.RemovedIn);
                if (item.raw?.AddedBack) versions.add(item.raw.AddedBack);
            });
        });
    }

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
        return [...items];
    }
    return items.filter(item => isItemAvailable(item, version));
}

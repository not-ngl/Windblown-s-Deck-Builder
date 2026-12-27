const isEmbedMode = new URLSearchParams(window.location.search).get('embed') === '1';

let buildLayoutObserver = null;
let buildLayoutCollapsePending = false;

function updateBuildSectionLayout() {
    const section = document.getElementById('current-build-section');
    if (!section || (buildLayoutCollapsePending && section.classList.contains('build-collapsed'))) return;

    const root = document.documentElement;
    const collapsedHeight = parseFloat(
        getComputedStyle(root).getPropertyValue('--build-collapsed-height')
    ) || 44;
    const visibleHeight = section.classList.contains('build-collapsed')
        ? collapsedHeight
        : section.offsetHeight;

    root.style.setProperty('--build-visible-height', `${visibleHeight}px`);
}

function setupBuildSectionLayout() {
    buildLayoutCollapsePending = false;
    updateBuildSectionLayout();

    const section = document.getElementById('current-build-section');
    if (!section) return;

    const finishTransition = event => {
        if (event.target !== section) return;
        buildLayoutCollapsePending = false;
        updateBuildSectionLayout();
    };
    section.addEventListener('transitionend', finishTransition);
    section.addEventListener('transitioncancel', finishTransition);
    if (typeof ResizeObserver === 'undefined') return;

    if (!buildLayoutObserver) {
        buildLayoutObserver = new ResizeObserver(updateBuildSectionLayout);
    }

    buildLayoutObserver.disconnect();
    buildLayoutObserver.observe(section);
}

function setupElements() {
    elements.tabs = document.querySelectorAll('.tab-btn');
    elements.panels = document.querySelectorAll('.category-panel');
    elements.btnReset = document.getElementById('btn-reset');
    elements.btnExport = document.getElementById('btn-export');
    elements.btnImport = document.getElementById('btn-import');
    elements.btnFreshFile = document.getElementById('btn-fresh-file');
    elements.themeToggle = document.getElementById('theme-toggle');
    elements.importFile = document.getElementById('import-file');
    elements.deckGrid = document.getElementById('deck-grid');
    elements.globalTotal = document.getElementById('global-total');
}

function initBuildSection() {
    normalizeHexPlacement();
    const endlessActive = isEndlessModeActive();
    const noDedicatedHexSlots = getHexSlotCount() === 0;
    document.body.classList.toggle('endless-mode-active', endlessActive);

    const buildSection = document.createElement('div');
    buildSection.id = 'current-build-section';
    buildSection.className = 'build-collapsed'
        + (endlessActive ? ' build-endless' : '')
        + (noDedicatedHexSlots ? ' build-no-hexes' : '');

    buildSection.innerHTML = buildBuildSectionHTML();

    document.body.appendChild(buildSection);

    document.getElementById('build-toggle-btn').addEventListener('click', toggleBuildSection);
    document.getElementById('endless-checkbox')?.addEventListener('change', toggleEndlessMode);

    document.getElementById('chrysalis-bonus-checkbox')?.addEventListener('change', (e) => {
        chrysalisBonusExtra = false;
        chrysalisBonusActive = e.target.checked && isChrysalisBonusAvailable() && hasChrysalis();
        
        saveToStorage();
        rebuildBuildSection(true);
        
        const newSection = document.getElementById('current-build-section');
        if (newSection && newSection.classList.contains('build-expanded')) {
            updateDeckSummary();
        }
    });

    const chrysalisBonus = buildSection.querySelector('.chrysalis-bonus');
    if (chrysalisBonus) {
        const longPress = attachLongPress(chrysalisBonus, {
            delay: 650,
            moveThreshold: 10,
            canLongPress: () => isUncappedChrysalisAvailable(),
            onLongPress: () => {
                chrysalisBonusExtra = !chrysalisBonusExtra;
                chrysalisBonusActive = chrysalisBonusExtra;
                saveToStorage();
                rebuildBuildSection(true);
                updateDeckSummary();
            }
        });
        chrysalisBonus.addEventListener('click', e => {
            if (longPress.consumeClick()) {
                e.preventDefault();
                e.stopPropagation();
            }
        });
    }

    setupBuildSectionLayout();
}

function buildBackpackHTML() {
    if (!isBackpackAvailable()) return '';

    return `
        <div class="build-category-group" id="group-backpack">
            <div class="build-category" id="build-backpack">
                <div class="build-slot" data-slot-type="backpack" data-index="0"></div>
            </div>
        </div>
    `;
}

function buildEquipmentRowHTML() {
    return `
        <div class="build-equipment-row">
            <div class="build-category-group" id="group-weapons">
                <div class="build-category" id="build-weapons">
                    <div class="build-slot" data-slot-type="weapon" data-index="0"></div>
                    <div class="build-slot" data-slot-type="weapon" data-index="1"></div>
                </div>
            </div>

            <div class="build-category-group" id="group-trinkets">
                <div class="build-category" id="build-trinkets">
                    <div class="build-slot" data-slot-type="trinket" data-index="0"></div>
                    <div class="build-slot" data-slot-type="trinket" data-index="1"></div>
                </div>
            </div>

            <div class="build-category-group" id="group-magifishes">
                <div class="build-category" id="build-magifishes">
                    <div class="build-slot" data-slot-type="magifish" data-index="0"></div>
                </div>
            </div>

            ${buildBackpackHTML()}
        </div>
    `;
}

function buildSlotsHTML(slotType, count, extraClass = '') {
    const className = extraClass ? `build-slot ${extraClass}` : 'build-slot';
    let html = '';
    for (let i = 0; i < count; i++) {
        html += `<div class="${className}" data-slot-type="${slotType}" data-index="${i}"></div>`;
    }
    return html;
}

function buildHexGroupHTML(hexCount) {
    if (hexCount === 0) return '';

    return `
        <div class="build-category-group" id="group-hexes">
            <div class="build-category" id="build-hexes">
                ${buildSlotsHTML('hex', hexCount)}
            </div>
        </div>`;
}

function buildBuildSectionNormalHTML(uncappedActive = false) {
    const hexCount = getHexSlotCount();
    const giftCount = getGiftSlotCount();
    const giftRows = Math.ceil(giftCount / 6);

    const giftSlotsHTML = buildSlotsHTML('gift', giftCount, 'gift-slot');

    return `
        <div class="build-slots-wrapper">
            <div class="build-slots-container">
                ${buildEquipmentRowHTML()}

                ${buildHexGroupHTML(hexCount)}

                <div class="build-category-group" id="group-gifts">
                    <div class="build-category" id="build-gifts" data-rows="${giftRows}" ${uncappedActive ? 'data-uncapped="true"' : ''}>
                        ${giftSlotsHTML}
                    </div>
                </div>
            </div>
        </div>
    `;
}

function buildBuildSectionEndlessHTML(uncappedActive = false) {
    const hexCount = getHexSlotCount();
    const giftCount = getGiftSlotCount();
    const giftRows = Math.ceil(giftCount / 6);

    const giftSlotsHTML = buildSlotsHTML('gift', giftCount, 'gift-slot');

    return `
        <div class="build-slots-wrapper">
            <div class="build-slots-container">
                ${buildEquipmentRowHTML()}

                <div class="build-box-left">
                    <div class="build-row">
                        ${buildHexGroupHTML(hexCount)}
                    </div>
                </div>

                <div class="build-box-right">
                    <div class="build-category-group" id="group-gifts">
                        <div class="build-category" id="build-gifts" data-rows="${giftRows}" ${uncappedActive ? 'data-uncapped="true"' : ''}>
                            ${giftSlotsHTML}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function buildBuildSectionHTML() {
    const endlessAvailable = isEndlessModeAvailable();
    const endlessActive = isEndlessModeActive();
    const endlessToggleHTML = endlessAvailable ? `
            <label class="endless-toggle">
                <input type="checkbox" id="endless-checkbox" ${endlessActive ? 'checked' : ''}>
                <span class="endless-label">Endless</span>
            </label>` : '';

    const bonusAmount = getChrysalisBonusAmount();
    const bonusSupported = bonusAmount > 0;
    const bonusAvailable = bonusSupported && hasChrysalis();
    const bonusChecked = chrysalisBonusActive && bonusAvailable;
    const bonusDisabled = !bonusAvailable;
    const uncappedActive = bonusChecked && chrysalisBonusExtra && isUncappedChrysalisAvailable();
    const displayedBonus = uncappedActive ? (isEndlessModeActive() ? 87 : 99) : bonusAmount;
    const bonusText = uncappedActive ? `Gain ${displayedBonus} Gifts?!` : `Gain ${displayedBonus} Gifts?`;

    const bonusTitle = bonusAvailable
        ? `Enable +${bonusAmount} gift slots from Random Chrysalis Hex`
        : 'Add Random Chrysalis Hex to enable';
    const chrysalisBonusHTML = bonusSupported ? `
            <label class="chrysalis-bonus${uncappedActive ? ' is-uncapped' : ''}" title="${bonusTitle}">
                <input type="checkbox" id="chrysalis-bonus-checkbox" ${bonusChecked ? 'checked' : ''} ${bonusDisabled ? 'disabled' : ''}>
                <span class="bonus-label">${bonusText}</span>
            </label>` : '';

    return `
        <div class="build-header">
            <button id="build-toggle-btn" class="build-toggle-btn" aria-label="Toggle build section">
                <span class="build-arrow">▲</span>Build Mode
            </button>
            ${endlessToggleHTML}
            ${chrysalisBonusHTML}
        </div>
        ${endlessActive ? buildBuildSectionEndlessHTML(uncappedActive) : buildBuildSectionNormalHTML(uncappedActive)}
    `;
}

function rebuildBuildSection(preserveExpansion = true) {
    const oldSection = document.getElementById('current-build-section');
    const wasExpanded = preserveExpansion && oldSection && oldSection.classList.contains('build-expanded');

    if (oldSection) {
        oldSection.remove();
    }

    initBuildSection();
    renderBuildSlots();

    const newSection = document.getElementById('current-build-section');
    if (wasExpanded && newSection) {
        newSection.classList.remove('build-collapsed');
        newSection.classList.add('build-expanded');
        const arrow = newSection.querySelector('.build-arrow');
        if (arrow) arrow.textContent = '▼';
    }

    buildMode = !!newSection && newSection.classList.contains('build-expanded');
    updateBuildSectionLayout();
}

function toggleEndlessMode(e) {
    if (!isEndlessModeAvailable()) {
        e.target.checked = false;
    }
    endlessMode = e.target.checked;
    saveToStorage();
    rebuildBuildSection();
    updateDeckSummary();
}

function toggleBuildSection() {
    const section = document.getElementById('current-build-section');
    const arrow = document.querySelector('.build-arrow');
    const isCollapsed = section.classList.contains('build-collapsed');
    
    buildMode = isCollapsed;
    buildLayoutCollapsePending = !isCollapsed;
    
    if (isCollapsed) {
        section.classList.remove('build-collapsed');
        section.classList.add('build-expanded');
        arrow.textContent = '▼';
    } else {
        section.classList.add('build-collapsed');
        section.classList.remove('build-expanded');
        arrow.textContent = '▲';
    }

    // Avoid overlapping the columns while the bar is collapsing.
    if (isCollapsed) {
        updateBuildSectionLayout();
    }
}

function toggleTheme() {
    applyTheme(appState.theme === 'dark' ? 'light' : 'dark');
    saveToStorage();
}

function setupEventListeners() {
    elements.tabs.forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    elements.btnReset?.addEventListener('click', resetAll);
    elements.btnExport?.addEventListener('click', exportDeck);
    elements.btnImport?.addEventListener('click', () => elements.importFile.click());
    elements.btnFreshFile?.addEventListener('click', generateFreshFileDeck);
    elements.importFile?.addEventListener('change', importDeck); 
}

async function init() {
    if (isEmbedMode) {
        document.documentElement.classList.add('embed-mode');
        document.body.classList.add('embed-mode');
    }

    window.addEventListener('message', event => {
        if (event.data?.type === 'wdb-theme'
            && (event.data.theme === 'light' || event.data.theme === 'dark')) {
            applyTheme(event.data.theme);

            if (isEmbedMode && event.data.vars && typeof event.data.vars === 'object') {
                Object.entries(event.data.vars).forEach(([prop, value]) => {
                    if (prop.startsWith('--') && typeof value === 'string' && value) {
                        document.documentElement.style.setProperty(prop, value);
                    }
                });
            }
        }
    });

    Object.keys(CONFIG.categories).forEach(cat => {
        appState.selected[cat] = new Set();
    });
    appState.currentTab = Object.keys(CONFIG.categories)[0];
    
    setupElements();
    elements.themeToggle?.addEventListener('click', toggleTheme);
    applyTheme(isEmbedMode ? 'dark' : getStoredTheme());
    if (!(await loadData())) return;
    setupVersionSelector();
    setupEventListeners();
    renderAllTabs();
    loadFromStorage();
    initBuildSection();
    switchTab(appState.currentTab);
    renderBuildSlots();
    updateDeckSummary();
    updateBuildSectionLayout();
    window.addEventListener('resize', updateBuildSectionLayout);
}

document.addEventListener('DOMContentLoaded', init);

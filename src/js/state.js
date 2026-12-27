let appState = {
    selected: {},
    currentTab: null,
    selectedVersion: null,
    theme: 'dark'
};

function createEmptyBuild(giftCount = 6, hexCount = 1) {
    return {
        weapons: [null, null],
        trinkets: [null, null],
        magifishes: [null],
        backpack: null,
        gifts: Array(giftCount).fill(null),
        hexes: Array(hexCount).fill(null)
    };
}

let currentBuild = createEmptyBuild();

let buildMode = false;
let endlessMode = false;
let chrysalisBonusActive = false;
let chrysalisBonusExtra = false;

const elements = {};
let categoryData = {};
let availableVersionsList = [];
let selectedVersionParsed = null;

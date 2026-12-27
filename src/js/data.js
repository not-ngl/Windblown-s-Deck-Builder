function getWikiArray(value) {
    if (Array.isArray(value)) return [...value];
    if (Array.isArray(value?.__array)) return [...value.__array];
    return [];
}

async function loadData() {
    const loadedData = {};

    try {
        const fetchedVersionsPromise = (async () => {
            try {
                const res = await fetch('./data/versions.json');
                if (!res.ok) return null;

                const versionsJson = await res.json();
                const versions = versionsJson?.versions;
                return Array.isArray(versions)
                    && versions.length > 0
                    && versions.every(version => typeof version === 'string' && version.trim().length > 0)
                    ? versions
                    : null;
            } catch {
                return null;
            }
        })();

        const promises = [...Object.keys(CONFIG.categories), 'affixes'].map(async (cat) => {
            const res = await fetch(`./data/${cat}.json`);
            if (!res.ok) {
                throw new Error(`Failed to load ${cat}: ${res.status} ${res.statusText}`);
            }

            const json = await res.json();
            const name = cat.charAt(0).toUpperCase() + cat.slice(1);
            const data = json?.[name];
            if (!data || typeof data !== 'object' || Array.isArray(data)) {
                throw new Error(`Invalid data for ${cat}`);
            }

            loadedData[cat] = Object.entries(data).map(([key, item]) => {
                const deckOut = getWikiArray(item.DeckOut);

                // augment DeckOut for Trinkets/Magifishes
                if (cat === 'trinkets' && !deckOut.includes('Trinket')) {
                    deckOut.push('Trinket');
                } else if (cat === 'magifishes' && !deckOut.includes('Magifish')) {
                    deckOut.push('Magifish');
                }

                return {
                    key,
                    category: cat,
                    name: item.Name || key,
                    description: item.Description ? cleanWikiText(item.Description) : '',
                    imageUrl: item.LocalImage || (item.Image
                        ? `${CONFIG.gameWikiBase}/images/${item.Image.replace(/ /g, '_')}?format=original`
                        : null),
                    raw: item,
                    deckIn: getWikiArray(item.DeckIn),
                    deckOut
                };
            });
        });
        await Promise.all(promises);
        const fetchedVersions = await fetchedVersionsPromise;

        const versions = deriveAvailableVersions(loadedData, fetchedVersions);
        categoryData = loadedData;
        availableVersionsList = versions;
        return true;
    } catch (err) {
        console.error('Load failed:', err);
        return false;
    }
}

function cleanWikiText(text) {
  let result = text;
  result = result.replace(/<(?!br\/?>)[^>]*>/gi, '');
  result = result.replace(/<br\s*\/?>/gi, '<br>');
  result = result.replace(/\[\[File:[^\]]+\]\]/gi, '');

  let prevLength = -1;
  let iterations = 0;
  const maxIterations = 20;

  while (prevLength !== result.length && iterations < maxIterations) {
    prevLength = result.length;
    iterations++;
    result = result.replace(/\{\{CustomTooltip\|([^|{}]+?)(?:\|[^}]*)?\}\}/g, '$1');
    result = result.replace(/\{\{color\|[^|{}]+?\|([^}]*)\}\}/g, '$1');
    result = result.replace(/\{{(\w*Link)\|([^|{}]*)\|([^}{}]*)\}\}/g, (m, name, arg1, arg2) => arg2.trim());
    result = result.replace(/\{\{(\w*Link)\|([^}{}]*)\}\}/g, '$2');
    result = result.replace(/\(\s*capped[^)]*\)/gi, '');
    result = result.replace(/\bper level\b/gi, '');
  }

  result = result.replace(/\{[^}]*$/g, '').replace(/^\{[^}]*\}/g, '').replace(/\}/g, '');
  return result.trim();
}

function filterItems(category, searchTerm) {
    const term = searchTerm.toLowerCase().trim();
    const grid = document.getElementById(`grid-${category}`);
    if (!grid) return;

    const cards = grid.querySelectorAll('.item-card');

    cards.forEach(card => {
        const name = card.dataset.name || '';

        if (term === '' || name.includes(term)) {
            card.style.display = '';
        } else {
            card.style.display = 'none';
        }
    });

    grid.querySelectorAll('.section-header').forEach(header => {
        let hasVisibleCard = false;
        let sibling = header.nextElementSibling;

        while (sibling && !sibling.classList.contains('section-header')) {
            if (sibling.classList.contains('item-card') && sibling.style.display !== 'none') {
                hasVisibleCard = true;
                break;
            }
            sibling = sibling.nextElementSibling;
        }

        header.style.display = hasVisibleCard ? '' : 'none';
    });
}

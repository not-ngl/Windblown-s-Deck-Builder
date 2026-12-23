# Windblown's Deck Builder

A web-based deck builder tool for the game Windblown. Plan, validate, and export your builds with real-time eligibility checking and slot visualization.

## Live Demo
[Just here](https://not-ngl.github.io/Windblown-s-Deck-Builder/).

## Features
### Core Functionality
- **Deck Planning**: Select items across all categories (Weapons, Trinkets, Magifishes, Gifts, Hexes)
- **Build Visualization**: Visual slot representation for Weapons (2), Trinkets (2), Magifishes (1), Backpack (1), Hexes (1-5), and Gifts (6-18+)
- **Eligibility Checking**: Automatic check if Gift/Hex can generate with the current build
- **Build-scoped Affix Support**: Select up to four affixes on equipped Weapons and Trinkets, including their DeckOut effects in eligibility checks
- **Mode Support**: Toggle between Normal and Endless modes
- **Random Chrysalis Hex**: +6 gift slots if equipped and checked with this bonus
- **Import/Export**: Save and share decks via JSON files

### Category Minimums per versions!
| Category | Minimum (0.1-0.4) | Minimum (0.5-0.10) | Minimum (0.99 onwards) |
|----------|-------------------|--------------------|------------------------|
| Weapons | - | 8 | 15 |
| Trinkets | - | 8 | 12 |
| Magifishes | - |  2 | 3 | 
| Gifts | - | 35 | 65 |
| Hexes | - | 8 | 12 |
| Global Minimum | - | 80 | - |

### Slot Configuration
| Mode | Hex Slots | Gift Slots |
|------|-----------|------------|
| Normal | 1 | 6 |
| Endless | 5 | 18 |
| Random Chrysalis Hex | - | +6 |

## Data Sources
All game data is fetched from the Windblown Wiki:

| Source | Wiki Page |
|--------|--------------|
| Weapons | [Module:Weapons/Data](https://windblown.wiki.gg/wiki/Module:Weapons/Data) |
| Trinkets | [Module:Trinkets/Data](https://windblown.wiki.gg/wiki/Module:Trinkets/Data) |
| Magifishes | [Module:Magifishes/Data](https://windblown.wiki.gg/wiki/Module:Magifishes/Data) |
| Gifts | [Module:Gifts/Data](https://windblown.wiki.gg/wiki/Module:Gifts/Data) |
| Hexes | [Module:Hexes/Data](https://windblown.wiki.gg/wiki/Module:Hexes/Data) |
| Affixes | [Module:Affixes/Data](https://windblown.wiki.gg/wiki/Module:Affixes/Data) |

Icons and metadata are sourced from the [Windblown Wiki](https://windblown.wiki.gg/) and processed during the build process.
- Weapon Icons: [Category:Weapon Icon Images](https://windblown.wiki.gg/wiki/Category:Weapon_Icon_Images)
- Trinket Icons: [Category:Trinket Icon Images](https://windblown.wiki.gg/wiki/Category:Trinket_Icon_Images)
- Magifish Icons: [Category:Magifish Icon Images](https://windblown.wiki.gg/wiki/Category:Magifish_Icon_Images)
- Gift Icons: [Category:Gift Icon Images](https://windblown.wiki.gg/wiki/Category:Gift_Icon_Images)
- Hex Icons: [Category:Hex Icon Images](https://windblown.wiki.gg/wiki/Category:Hex_Icon_Images)

## Design & Assets
### Icons
All icons are served from the Windblown Wiki or bundled locally:

- **Icon Frames**: Color-coded frames for each category (Red=Weapons, Purple=Trinkets/Magifishes, Blue=Gifts/Hexes)
- **Slot Backgrounds**: Dedicated backgrounds for Backpack, Hex, and Gift slots
- **Logo**: [Custom WDB logo](https://windblown-logo-generator.vercel.app/?text=Deck+builder&font=LT+Museum&style=normal&offset=2&gc=%235100ff&gs=10&c1=%231ddcff&a1=1&c2=%23ff2dff&a2=1&c3=%23ffffff&a3=1&c4=%23b3ddf3&a4=1)

### Styling
CSS variables and theme design copy-pasted from [Windblown Wiki Common.css](https://windblown.wiki.gg/wiki/MediaWiki:Common.css).

## Usage
### Building a Deck
1. Click items in the category panels to select them for your deck
2. Toggle **Build Mode** to move items from deck to build slots
3. Use **long-press** in build mode for backpack assignment
4. Long-press a weapon or trinket in its build slot to select up to four affixes. Affixes reset when the item leaves the build and are never stored on deck items.
5. Watch eligibility indicators: grayed out = cannot spawn with the current build and selected affix effects

### Exporting
Click **Export** to download your deck as JSON. Share the file with others who can **Import** it to load your build. Build affixes are stored under `build.affixes`; deck entries do not contain affix selections.

## Contributing
Feel free to submit issues or enhancement requests via GitHub Issues.

## How It Works
### Data Pipeline
- Run `npm run fetch-data` to sync game data from the Windblown Wiki via MediaWiki API
- Lua modules are fetched, parsed, and converted to JSON for client-side consumption
- Affix entries support `AddedIn`, `RemovedIn`, and `AddedBack` version filtering; missing `AddedIn` defaults to Version 0.1
- Referenced icons and the wiki background are downloaded into `src/assets/wiki/` and served locally; existing files are reused on later fetches. Use `npm run fetch-data -- --force-assets` to refresh them
- Wiki requests are spaced by five second by default. HTTP 429 responses are retried with bounded exponential backoff and honor `Retry-After`

### Data Structure
Wiki's Modules handle:
- Name
- Icon Name
- Type (for Gifts)
- Description
- **DeckIn** attribute: which effect does this item need in order to spawn? (added only for this tool!)
- **DeckOut** attribute: which effect does this item provide when equipped? (added only for this tool!)

This permits to organize properly the Deck as the one provided in-game, with the same requirements. The DeckIn/DeckOut attributes allows to go even further than the in-game version by showing the cascade of items that cannot generate with the build.

## License
Tool code: [MIT License](LICENSE)  
Game assets & icons: © Motion Twin  
Wiki data: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

---

*This is an unofficial fan tool. Not affiliated with Windblown developers or publishers.*

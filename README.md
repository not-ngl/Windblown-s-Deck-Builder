# Windblown's Deck Builder

Plan, validate, and share your builds for **Windblown** with real-time spawn eligibility checking for Gifts and Hexes, build-scoped affixes, and full support for **Endless mode** and historical game patches.

## Live Demo
[Just here](https://not-ngl.github.io/Windblown-s-Deck-Builder/).

## Features

- **Deck & Build Planner**: Select items across Weapons, Trinkets, Magifishes, Gifts, and Hexes, then equip them in **Build Mode**.
- **Real-Time Eligibility**: Automatically dims Gifts and Hexes whose `DeckIn` spawn requirements aren't met by your equipped gear and affixes (`DeckOut`).
- **Build-Scoped Affixes**: Long-press an equipped Weapon or Trinket to configure up to 4 affixes, including their `DeckOut` effects and item-specific custom values.
- **Light / Dark Theme Toggle**: Switch between *Clear Sky* (Light) and *Cataclysmic* (Dark) themes matching the Windblown Wiki palette.
- **Version Fidelity**: Available versions are automatically discovered from the Windblown Wiki's `Version_*` pages, and item pools, affixes, deck minimums, and slot layouts adapt to the selected game patch:
  - **0.1-0.2**: No Endless mode, no dedicated Hex slots, no Backpack, no deck minimums.
  - **0.3+**: Unlocks **Endless** mode (more Gifts slots: 18 total).
  - **0.5+**: Enforces deck minimums (8 Weapons, 8 Trinkets, 2 Magifishes, 35 Gifts, 8 Hexes; 80 total).
  - **0.6+**: Adds dedicated Hex slots (1 Normal / 5 Endless) and **Random Chrysalis Hex** bonus (`+2` Gift slots in 0.6-0.8, `+6` from 0.9+).
  - **0.7+**: Unlocks the **Backpack** slot (long-press a deck item in Build Mode).
  - **0.99+**: Updates category minimums (15 Weapons, 12 Trinkets, 3 Magifishes, 65 Gifts, 12 Hexes; no global minimum).
- **JSON Import/Export**: Save and share complete decks, builds, and affixes.

## Affixes

- **Selection**: Long-press any equipped Weapon or Trinket in Build Mode to select up to **4 affixes**.
- **Item & Patch Filtering**: Only affixes bound to that specific gear (`GearWeapon` / `GearTrinket`) and active in the selected game version are shown, with item-specific custom values resolved automatically.
- **Eligibility Impact**: Selected affixes contribute their `DeckOut` tags to real-time Gift and Hex spawn checks.
- **Lifecycle**: Affixes reset when an item is unequipped and are stored under `build.affixes` on export.

## Usage

1. Click items in each tab to add them to your deck (or use **Fresh File** for starter unlocks).
2. Open **Build Mode** at the bottom to equip items into build slots.
3. **Long-press** a deck item in Build Mode to place it in the Backpack (`0.7+`), or **long-press** an equipped Weapon/Trinket to configure its affixes.
4. Use **Export** / **Import** to share builds as JSON.

## Data & Sync

Game data and icons are synced from the [Windblown Wiki](https://wiki.gg) (`Module:Weapons/Data`, `Trinkets`, `Magifishes`, `Gifts`, `Hexes`, `Affixes`) enriched with custom `DeckIn` / `DeckOut` dependency tags:

```bash
npm run fetch-data                 # Sync wiki modules and cache missing assets
npm run fetch-data -- --force-assets # Re-download all icons and backgrounds
```

## Credits

- **Wiki data, icons & theme palette**: [Windblown Wiki](https://wiki.gg): source for game item/affix modules, icons, backgrounds, and light/dark theme stylesheets.
- **Header logos**: [Windblown Logo Generator](https://vercel.app) by emoman generated `wdb-logo-dark.png` and `wdb-logo-light.png`: [Light logo preset](https://windblown-logo-generator.vercel.app/?text=Deck+Builder&font=LT+Museum&style=normal&offset=1.5&gc=%2306d8f9&gs=10&c1=%2320dcdf&a1=1&c2=%23ffa8ff&a2=1&c3=%23ffffff&a3=1&c4=%23b3ddf3&a4=1) · [Dark logo preset](https://windblown-logo-generator.vercel.app/?text=Deck+Builder&font=LT+Museum&style=normal&offset=2&gc=%235100ff&gs=10&c1=%231ddcff&a1=1&c2=%23ff2dff&a2=1&c3=%23ffffff&a3=1&c4=%23b3ddf3&a4=1).
- Merci à [404err0r](https://windblown.wiki.gg/fr/wiki/Utilisateur:404err0r) de m'avoir poussé dans cette *petite* quête secondaire !

## License
Tool code: [MIT License](LICENSE)  
Game assets & icons: © Motion Twin  
Wiki data: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

---

*This is an unofficial fan tool. Not affiliated with Windblown developers or publishers.*

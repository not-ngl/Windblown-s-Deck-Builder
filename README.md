# Windblown's Deck Builder

Plan, validate, and share your builds for **Windblown** with real-time spawn eligibility checking and patch-accurate rules.

## Live Demo
[Just here](https://not-ngl.github.io/Windblown-s-Deck-Builder/).

## Features

- **Deck & Build Planner**: Select items across Weapons, Trinkets, Magifishes, Gifts, and Hexes, then equip them in **Build Mode**.
- **Real-Time Eligibility**: Automatically dims Gifts and Hexes whose `DeckIn` spawn requirements aren't met by your equipped gear and affixes (`DeckOut`).
- **Build-Scoped Affixes**: Long-press an equipped Weapon or Trinket to configure up to 4 affixes, including their `DeckOut` effects and item-specific custom values.
- **Version Fidelity**: Adapts item pools, affixes, deck minimums, and slot layouts to the selected game patch:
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

## License
Tool code: [MIT License](LICENSE)  
Game assets & icons: © Motion Twin  
Wiki data: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

---

*This is an unofficial fan tool. Not affiliated with Windblown developers or publishers.*

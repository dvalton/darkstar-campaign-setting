# Darkstar Campaign Setting

A Foundry VTT module for the **Starfinder Second Edition** system (`sf2e`) that turns a world into the Darkstar setting of **2526**: a human Solar System of twenty-six billion people, the Darkstar Collective, and something coming.

**Install** — manifest URL:

```
https://github.com/dvalton/darkstar-campaign-setting/releases/latest/download/module.json
```

Requires Foundry VTT v14 and the sf2e system 1.7 or later. Pairs with [Darkstar: Solar Line](https://github.com/dvalton/darkstar-solar-line).

## Contents

| Compendium | What's inside |
|---|---|
| Darkstar Ancestries | Baseline, Stellar, Enhanced, Cyber-Augmented and Martian humans; 16 heritages; ancestry features |
| Darkstar Feats | 36 human ancestry feats (1st–17th); DSC archetypes Black File Courier, Null-Breach Specialist, Pattern Analyst and Vanguard Interdictor (8 feats each, up to 18th); DSC class feats for soldier, envoy and solarian |
| Darkstar Spells | Probability Scour, Divergence Window, Quietus Ward, Communion of the Last Horizon, Systems Overwatch, Kill-Switch Cascade |
| Darkstar Equipment | DSC Needlecarbine, Breachblade Baton, neural interfaces, spacer survival kit, void-fashion, crash couch harness and more |
| Darkstar Effects | Gravity environments, feat and spell effects |
| Darkstar Backgrounds | 12 backgrounds of 2526 |
| Darkstar Philosophies | Cosmism, Dataism, Void Mysticism |
| Darkstar NPCs | 33 people of 2526 (levels 9–19) |
| Darkstar Hazards | Explosive decompression, suit breach, radiation wash, sealed-compartment fire, High-G burn (levels 8, 12, 16) |
| Darkstar Journals | Setting guide, DSC Field Agent Guide, mission retrieval, everyday life, phrasebook |
| Darkstar Macros | Light-lag calculator, mission retrieval, ancestry migration, setup, scene gravity |

## Automation

- **World setup** — on first load the GM is offered: Kesuun as the common language and the 27 other languages of 2526 with their rarities (alien languages unavailable); and **humans only** (players can't see the system's ancestry and heritage compendiums or add non-Darkstar ancestries). Undo from *Game Settings → Darkstar Setup*.
- **Scene gravity** — a button in the token controls sets Standard, Low, Zero or High gravity for the scene. Every creature receives the matching Environment effect; in zero gravity, creatures without a fly Speed, magboots or a zero-g ability become untethered. Ancestry and archetype feats react to the environment automatically.
- **Rule elements** on feats, heritages, spells, weapons and effects: bonuses, toggles, resistances, senses, speeds, strikes and degree-of-success adjustments.
- **Contact Index** — the people the party knows, in a 2526 intelligence-terminal window. Four clearance levels reveal profile, whereabouts and signal delay, contact channel, what each person can do for the party (with Will and Perception DCs), motives and secrets; anything above the party's clearance is redacted and never sent to players. Contact status (Active, Missing, Deceased, Detained, Compromised, Turned), private and group notes, characters who know someone better, a Tactical Net tab with a GM-set slot limit, chat announcements, export/import, and private NPC packs. The 33 setting NPCs are preloaded at *Heard of*, the Act III adventure NPCs at *Unknown* (off the players' list until you raise them; their stat blocks are in a GM-only compendium); add more by dragging actors in. Open it from the token controls, the Journal sidebar, the macro, `Shift+C` or `game.modules.get("darkstar-campaign-setting").api.contacts.open()`. With the **Darkstar System Map** active, whereabouts and the party's place can name a map site, the map shows each contact there live, whereabouts get a **View on map** link, and signal delay uses the map's exact orbits.
- **Light-lag calculator** — signal delay and flip-and-burn travel time between places of the Solar System for the current game date (Simple Calendar Reborn or the core calendar). With the Darkstar System Map active it uses the map's exact orbits and sites, and opens the map's light ruler (View on map).
- **DSC Quartermaster** — one requisition window shared by the cell. The GM authorises a mission (name, codename, DSC Intelligence for the players, budget percentage, uncommon access, cleared items, cell leader); each player drags items onto their character, checked for rarity, level and budget and charged to that character's share. Over a share, the cell leader authorises the item and the excess comes equally from the others; if the cell can't pay, Command refuses it. The leader signs the authorisation and the items go to each sheet, with a requisition order in chat. Retrieval budget per party level and size, extended to level 20.
- **Ancestry migration** — converts a character built with the Player's Guide reskins (shirren, vesk, android, lashunta) to a Darkstar ancestry, replacing ancestry feats one by one.

## Conversion notes

The DSC Field Agent Guide used some Starfinder First Edition terms; they were converted (Mysticism → Occultism, Physical Science → Crafting, Analyse Data → Access Infosphere, schools removed, solarian attunement). Where sources disagree on dates, the later date is used (Alignment Crisis and IACA: 2047; first Mars independence protests: 2520).

## Development

`npm run build` generates the compendium sources from `content/*.py` (references to system content are resolved against the built sf2e 1.7.2 packs in `tools/sf2e-index.json`) and compiles them; `npm test` validates every link, rule element and benchmark.

## License

Code MIT. Game mechanics under the ORC License (see `LICENSE`). The Darkstar setting is Reserved Material.

## Pathbuilder / Starbuilder

`pathbuilder/darkstar-pathbuilder-pack.json` is a Pathbuilder custom pack with the Darkstar character options: the four new human ancestries and their heritages, all ancestry feats, the DSC archetypes and class feats, the DSC spells and weapons, and the twelve backgrounds. Import it in Pathbuilder (Starbuilder) under *Menu → Custom Packs → Import*. Regenerate it with `python3 tools/build_pathbuilder.py`.

Pathbuilder can't hold Darkstar's languages, scene gravity, conditional bonuses or toggles; those stay in the descriptions. Baseline humans use Starbuilder's own Human.

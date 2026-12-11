# Changelog

## 1.13.1

- Contact cards are no longer buttons, so Foundry's button style can't squeeze them: long names, callsigns and roles keep the clearance bars inside the card. Cards still open with a click, Enter or Space.

## 1.13.0

- **Sort the contact list** by clearance (default), name, recently updated, faction or status. Each user's choice is remembered. The GM's clearance filter also offers *Unknown*.
- **Contact cards no longer break** in Foundry: the core button style was forcing their height, pushing the clearance bars out of the card.
- The placeholder **James** from Act III is withdrawn (the campaign's own James is already in the index). Worlds that received it lose it on update, unless you edited its role.

## 1.12.0

**DSC Quartermaster**: the Mission Retrieval window becomes one requisition shared by the whole cell.

- **Command opens the mission**: name, codename, *DSC Intelligence* shown to the players, party level, budget percentage, uncommon access, characters and cell leader (Mac by default). Until then players see *No authorised mission*. Items dropped on *Cleared by Command* are allowed past rarity and level.
- **Each player drags items** onto their character. Rarity, level and budget are checked on the GM's side, and the item is charged to that character's share.
- **Over a share**, the cell leader authorises or declines. The excess comes equally from the other shares; if the cell can't cover it, Command refuses it. The leader's own overruns need no request. Returning an item refunds everyone who paid for it.
- **The leader signs the authorisation**: each item goes to its character's sheet (with quantity, and marked with the order), and a requisition order is posted in chat. Unspent credits expire.
- The guide's soft limits (one permanent item each, two top-level items, consumables at most half) are shown as notes.
- Open it from the token controls, `Shift+Q`, the *DSC Quartermaster* macro, the Solar Line menu (Quartermaster Drop) or `api.quartermaster()`. A GM must be connected.

## 1.11.0

- **Act III, Adventure 1 NPCs** in the module: Renata Quaresma, Ivo Maranhão, Teo Alvarenga, Adaeze Brandt and Jennifer, with portraits, plus the Corvo Team Operative for Brandt's encounter. Stat blocks are in the new **Darkstar Adventure NPCs (GM)** compendium, which players can't open.
- **Unknown clearance.** Below *Heard of* there is now *Unknown* (the crossed eye before the clearance segments): the contact isn't on the players' list at all. Raising it to *Heard of* shows it. This replaces the separate hide button; contacts that were hidden become Unknown.
- The adventure contacts arrive as Unknown in existing worlds when the module updates, without touching the contacts already there (a contact you deleted doesn't come back).

## 1.10.0

- Contact Index: **private NPC packs**. Import now also accepts a pack with stat blocks and portraits. Portraits are uploaded to the world folder, actors are created in a GM-only *Darkstar: Private NPCs* folder, and contacts arrive as the pack sets them (usually hidden). Importing again replaces the pack's actors and keeps notes, who-knows-whom and the record. Adventure NPCs and their secrets never ship in the public module.
- The GM dossier has a **Stat block** button that opens the contact's actor.

## 1.9.0

- **Contact cards for the other Darkstar windows.** New `api.contacts.cards()`: the Contact Index's own cards, exactly as each user sees them there (portrait and attitude ring, name, callsign, role, status, faction, tactical net, trust). The System Map 1.1 shows them in its site dossiers; a click opens the Contact Index on that contact. The card styles now work outside the Contact Index window.

## 1.8.1

- **Safer Contact Index storage.** Same safeguard as the System Map 1.0.2: the GM's contact list is looked up once at a time, and if a world ever ended up with two copies, the one with the contacts (most recently saved) is used.

## 1.8.0

- **English only.** The Portuguese translation of the Contact Index and the other windows is gone: they appear in English for everyone, whatever language each player's Foundry uses. (The interface of Foundry itself and of the Starfinder system follows each player's own language setting.)
- **International English spelling** in the setting's text (journals, backgrounds, NPCs, contacts): organisation, civilisation, rumour, labour, defence… Starfinder rule terms keep the system's spelling (Maneuver in Flight, Critical Specialization). Every compendium id and image stays the same, so links and items already in a world keep working. Contacts already in a world keep the text they were seeded with.

## 1.7.0

More of the Darkstar System Map (Astrogation 0.2.0) in the campaign tools. Without the map, everything works as before.

- **View on map** in the Contact Index: a contact's whereabouts open the map on that site or world.
- **Exact signal delay.** With the map active, the Contact Index and the Tactical Net measure delay with the map's orbits, sites included. Contacts at a site among the planets (the Helios O'Neill Habitat) now get a delay too.
- **Photon Clock** (light-delay calculator): with the map, it offers the map's sites, uses exact orbits (travel aims at where the target will be) and gets a **View on map** button that opens the map's light ruler between the two places.
- **Helios O'Neill Habitat**, between Earth and Mars, replaces "Helios Habitat (Venus traffic web)" in the Photon Clock and the contact editor, with its own orbit for the estimate when the map is off.

## 1.6.0

Ready for the **Darkstar System Map** (Astrogation), the new 3D map of the Solar System.

- **Contact whereabouts can name a map site.** With the System Map active, the place list in the contact editor starts with the map's sites (Mars Central Station, Luna One, Helious O'Neill Habitat…); picking one stores the site, so the map shows the contact right there and updates the moment you change it. Without the map, nothing changes.
- **One party position for all three modules.** The party's place can now be a map site. Moving the party on the map updates the Contact Index (signal delay, tactical net) at once, and the Contact Index's own party selector offers the map's sites too.
- New API: `api.party.get()` and `api.party.set({ label, body, site })` (GM).
- For sites among the planets (an O'Neill habitat on its own orbit), the Contact Index can't measure signal delay yet; the System Map does. This arrives in the Contact Index with the next update.


## 1.5.0

Revision of the four DSC archetypes, so none of their feats is a trap option.

- **All dedications** now make you trained in a skill (expert at 7th level): Stealth (Black File Courier), Athletics or Piloting (Null-Breach Specialist), Computers, Occultism or Crafting (Pattern Analyst), Athletics or Intimidation (Vanguard Interdictor).
- **Also skill feats**: Compartment Case, Seal the Record, Cutout Network, Baseline Deviation and Correlate Evidence can be taken in place of a skill feat.
- **Black File Courier**: Courier's Seal is replaced by **Hand-Off** (pass or take an item without triggering reactions). Compartment Case draws an item as a free action once per round and gains the old Black File upgrade at 18th level. Ghost Transit lets you and an ally reposition when you roll Stealth or Deception for initiative. Cutout Network gains the old Dead Drop Mastery upgrade at 12th level. Seal the Record moves to 4th level. New: **Slip the Net** (10), **Cover the Package** (12) and **Package Secured** (18). Dead Drop Mastery and Black File are removed.
- **Null-Breach Specialist**: Hull-Walker also stops you being untethered while touching a surface (applied automatically by scene gravity). Emergency Sealant Drill now uses the hazard rules (Disable a Device with Crafting or Athletics, +2) with no frequency. Ignore the Sirens now helps you, not your enemies. Hard Insertion works in any round. Breach Anchor shares your bonus against hazards with adjacent allies. Last Seal makes the drill a single action and fully disables a hazard once per day.
- **Pattern Analyst**: once per scene instead of once per hour. **Read the Pattern** (6) replaces Forecast Thread: Recall Knowledge each round to give allies +1 to saves (and AC on a critical success) against a target. Correlate Evidence is limited to once per day per subject. Controlled Briefing gives +2 to the first initiative. Predictive Model upgrades Read the Pattern successes to critical successes.
- **Vanguard Interdictor**: Hold the Threshold gives allies behind you standard cover. Shock Entry applies only to the first Strike after a 10-foot Stride. Extraction Wall is a half-Speed Stride that stops the enemy's reactions against your ally. Dominant Position's toggle switches itself off after one roll. Breach Breaker deals collision damage.
- Characters who already have these feats keep the old versions until you replace them from the compendium.

## 1.4.0

- Contact Index: the contact list and the dossier now scroll independently, so long dossiers can be read to the end.
- Contact status: Active, Missing, Deceased, Detained, Compromised (exposed or burned) and Turned (working for the other side). Each has its own badge and portrait treatment, can be filtered, and is shown to players from *Heard of*. Changing it adds a line to the contact's record; Missing, Deceased and Detained contacts leave the tactical net and can't rejoin until their status changes.

## 1.3.0

- **Contact Index**: the party's contacts in a new window styled as a DSC intelligence terminal, in English and Brazilian Portuguese.
  - Four clearance levels (Heard of, Known, Close, Active). Anything above the party's clearance is shown redacted and is never sent to players: the full records live in a GM-only compendium.
  - Dossiers with public profile, affiliations, whereabouts and signal delay from the party's location, contact channel, what each contact can do, Will and Perception DCs, motives, secrets (revealed one by one) and a record of what the party learned.
  - Private notes for each player and shared group notes; characters can know a contact better than the rest of the party.
  - Tactical Net tab: the field team and up to N contacts on the net (GM setting), with live, delayed or down status.
  - GM tools: clearance and attitude at a click, early reveals, hidden contacts, full editor, player preview, drag an actor in (or use *Add to Contact Index* on actor sheets and the Actors sidebar), chat announcements, export and import.
  - The 33 setting NPCs are preloaded at *Heard of* with portraits, from the Player's Guide and the DSC Field Agent Guide.
  - Open it from the token controls, the Journal sidebar, the new *Contact Index* macro, `Shift+C` or the module API (`api.contacts`).

## 1.2.0

- Custom art across the module, in the Darkstar style: portraits and tokens for all 33 NPCs, art for the five ancestries (shared by their heritages, features and feats), the four DSC archetypes (shared by all their feats), the six class feats, twelve backgrounds, three philosophies, five hazards (with tokens), four gravity effects, the weapons and gear, and new art for the six spells.
- Documents already imported into a world keep their old image; re-import them from the compendium to get the new art.

## 1.1.0

- Custom icons for the six DSC spells and their spell effects.
- Pathbuilder/Starbuilder custom pack (`pathbuilder/`).

## 1.0.0

- First release.
- Five human ancestries (Baseline, Stellar, Enhanced, Cyber-Augmented, Martian) with 16 heritages, 6 ancestry features and 36 ancestry feats (levels 1–17).
- The 28 languages of 2526 (Kesuun as the common tongue) and a phrasebook.
- DSC Field Agent Guide: four archetypes (32 feats, including new feats at 12th, 14th and 18th level), six class feats, six spells, two weapons and their effects.
- Everyday life: scene gravity (standard, low, zero, high) with automatic effects and untethered handling, five space hazards at levels 8, 12 and 16, and daily gear.
- Twelve backgrounds, three philosophies and 33 NPC stat blocks (levels 9–19).
- Tools: world setup (languages, humans only), light-lag calculator, mission retrieval budget and checker (to level 20), ancestry migration.
- Setting journals: the world of 2526, organisations, secret societies, people, places, timeline, curiosities, culture, classes, the DSC Field Agent Guide, mission retrieval, everyday life and the phrasebook.

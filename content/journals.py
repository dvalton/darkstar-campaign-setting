"""Setting journals: Player's Guide, DSC Field Agent Guide, Everyday Life, Languages of 2526.

Where sources disagree on a date, the later date is used (Alignment Crisis and IACA: 2047; first Mars independence
protests: 2520).
"""
from lib import make_id, html, REG, own_uuid, folder, MOD
from languages import LANGUAGES, SPACER_SLANG

P = "darkstar-journals"
NPC = "darkstar-npcs"

RETRIEVAL = {1: 150, 2: 300, 3: 750, 4: 1400, 5: 2700, 6: 4500, 7: 7200, 8: 11000, 9: 16000, 10: 23000, 11: 32000,
             12: 45000, 13: 64000, 14: 93000, 15: 135000, 16: 200000, 17: 300000, 18: 450000, 19: 690000, 20: 1120000}


def npc_link(name, label=None):
    return f"@UUID[Compendium.{MOD}.{NPC}.Actor.{make_id(NPC, name)}]" + (f"{{{label}}}" if label else "")


def journal(name, pages, fld=None, sort=0):
    _id = make_id(P, name)
    out = []
    for i, (title, content) in enumerate(pages):
        pid = make_id(P, name, title)
        out.append({"_id": pid, "_key": f"!journal.pages!{_id}.{pid}", "name": title, "type": "text",
                    "title": {"show": True, "level": 1}, "text": {"content": content, "format": 1},
                    "sort": (i + 1) * 100000, "flags": {}, "ownership": {"default": -1}, "system": {}})
    doc = {"_id": _id, "_key": f"!journal!{_id}", "name": name, "pages": out, "folder": fld, "sort": sort,
           "flags": {}, "ownership": {"default": 0}}
    REG.docs.setdefault(P, {})[name] = doc


def entries(items):
    """items: [(title, {label: text})] -> HTML sections."""
    parts = []
    for title, fields in items:
        parts.append(f"<h2>{title}</h2>")
        for k, v in fields.items():
            if isinstance(v, list):
                parts.append(f"<p><strong>{k}</strong></p><ul>" + "".join(f"<li>{x}</li>" for x in v) + "</ul>")
            else:
                parts.append(f"<p><strong>{k}:</strong> {v}</p>" if k else f"<p>{v}</p>")
    return "\n".join(parts)


def build():
    gm = folder(P, "Game Master", type_="JournalEntry", sort=1)
    world = folder(P, "The World of 2526", type_="JournalEntry", sort=2)
    dsc = folder(P, "Darkstar Collective", type_="JournalEntry", sort=3)
    life = folder(P, "Life & Language", type_="JournalEntry", sort=4)

    using(gm)
    world_journals(world)
    dsc_journals(dsc)
    everyday(life)
    phrasebook(life)


# =========================================================================== GM guide

def using(fld):
    journal("Using the Darkstar Campaign Setting", [
        ("Overview", html(
            "This module turns a Starfinder Second Edition world into the Darkstar setting of 2526. Everything is "
            "in compendiums; nothing is imported until you drag it in.",
            "<ul><li><strong>Darkstar Ancestries</strong> — Baseline, Stellar, Enhanced, Cyber-Augmented and Martian "
            "humans, with heritages and features.</li>"
            "<li><strong>Darkstar Feats</strong> — human ancestry feats, the four DSC archetypes (with feats up to "
            "18th level) and the DSC class feats.</li>"
            "<li><strong>Darkstar Spells, Equipment, Effects, Backgrounds, Philosophies</strong>.</li>"
            "<li><strong>Darkstar NPCs</strong> — 33 people of 2526, levels 9–19.</li>"
            "<li><strong>Darkstar Hazards</strong> — decompression, suit breach, radiation, fire, High-G burn "
            "(levels 8, 12 and 16).</li>"
            "<li><strong>Darkstar Journals</strong> and <strong>Darkstar Macros</strong>.</li></ul>")),
        ("World Setup", html(
            "The first time a GM opens the world, a dialogue offers to apply the Darkstar setup:",
            "<ul><li><strong>Languages</strong> — Kesuun becomes the common tongue; the 27 other languages of 2526 get "
            "their rarities; alien languages become unavailable.</li>"
            "<li><strong>Humans only</strong> — players can't see or add non-human ancestries and versatile heritages "
            "(the system's ancestry and heritage compendiums are hidden from players and drops are refused). GMs keep "
            "full access.</li></ul>",
            "You can reopen it from <em>Game Settings → Darkstar Campaign Setting → Darkstar Setup</em>, and undo it "
            "there.")),
        ("Gravity", html(
            "Scene controls include a <strong>Gravity</strong> selector (Standard, Low, Zero, High). It's saved on the "
            "scene and applies the matching <em>Environment</em> effect to every creature token in it. In zero gravity, "
            "creatures without a fly Speed, active magboots, Float Fighter or a similar ability also gain the "
            "untethered condition. Feats such as Low-Gravity Frame, Float Fighter and Vacuum Combatant read the effect "
            "automatically.")),
        ("Contact Index", html(
            "The <strong>Contact Index</strong> (address-book button in the token controls, the Journal sidebar, the "
            "<em>Contact Index</em> macro or <kbd>Shift</kbd>+<kbd>C</kbd>) lists the people the party knows. The 33 "
            "NPCs of the setting are loaded the first time a GM opens the world, all at <em>Heard of</em>.",
            "<ul><li><strong>Clearance</strong>: Unknown (the party hasn't heard of them: not on the players' list "
            "at all), Heard of (name, portrait, role, public profile), Known (affiliations, "
            "whereabouts and signal delay, attitude), Close (contact channel, what they can do for the party, Will and "
            "Perception DCs), Active (motives and secrets). Everything above the party's clearance is shown redacted; "
            "the text never reaches the players' computers.</li>"
            "<li><strong>GM view</strong>: click the four segments to set clearance (the crossed eye before them "
            "is Unknown), pick the attitude, reveal a single field or secret early (eye and switch icons), put it on the tactical net, or <em>Edit</em> "
            "everything. <em>Player view</em> shows exactly what the players see.</li>"
            "<li><strong>New contacts</strong>: drag an actor into the window, use <em>Add to Contact Index</em> on an "
            "actor sheet or in the Actors sidebar, or click <em>New contact</em>.</li>"
            "<li><strong>Status</strong>: Active, Missing, Deceased, Detained, Compromised or Turned, set from the dossier "
            "(GM view) or the editor. Players see it from <em>Heard of</em>; a change is added to the record, and Missing, "
            "Deceased or Detained contacts leave the tactical net.</li>"
            "<li><strong>Characters who know more</strong>: in Edit, give a character a higher clearance with a contact; "
            "only that character's player sees the extra.</li>"
            "<li><strong>Notes</strong>: each player has private notes per contact, and the party shares group notes.</li>"
            "<li><strong>Tactical Net</strong>: the field team and the contacts on the net (limit in the module settings), "
            "with live, delayed or down status from the signal delay; set the channel to Compromised for jamming or a "
            "blackout.</li>"
            "<li><strong>Party location</strong> (top right, GM view) drives the signal delay shown in every dossier.</li>"
            "<li>Reveals post a short message in chat (can be turned off in settings). Export and import a backup from "
            "the toolbar.</li>"
            "<li><strong>Private NPC packs.</strong> Import also accepts packs with stat blocks and portraits for "
            "adventure NPCs. Their portraits are uploaded to the world folder, their actors go to the "
            "<em>Darkstar: Private NPCs</em> folder (GM only), and the contacts arrive as Unknown until you raise them to Heard of. "
            "Re-importing a pack replaces its actors and keeps the table's notes, knowledge and record. Use "
            "<strong>Stat block</strong> in the dossier to open a contact's sheet.</li></ul>")),
        ("Tools", html(
            "<ul><li><strong>Light-Lag Calculator</strong> — signal delay and travel time between bodies of the Solar "
            "System for the current game date, using the calendar of the world.</li>"
            "<li><strong>DSC Quartermaster</strong> — the cell's shared requisition for a mission (see the "
            "Mission Retrieval journal). Token controls, <code>Shift+Q</code>, the macro or the Solar Line menu.</li>"
            "<li><strong>Ancestry Migration</strong> — converts an existing character (for example a shirren built "
            "with the Player's Guide reskin) to a Darkstar ancestry and heritage, replacing ancestry feats one by one "
            "while keeping everything else.</li></ul>",
            "All three are in the Darkstar Macros compendium and in the module's API "
            "(<code>game.modules.get('darkstar-campaign-setting').api</code>).")),
        ("Notes on Conversion", html(
            "The DSC Field Agent Guide used some Starfinder First Edition terms. They were converted: Mysticism → "
            "Occultism, Physical Science → Crafting, Analyse Data → Access Infosphere, Identify a Creature → Recall "
            "Knowledge; spell schools (removed by the remaster) were dropped; solarian “stellar mode” and “fully "
            "attuned” use SF2e attunement. Archetype feats of 12th level and above are new, because the guide covers "
            "levels 6–10 and the campaign runs to 20.",
            "Universal Basic Income (₡3,000/month) is setting flavour, not in-game income; the game uses Starfinder "
            "credits and Mission Retrieval.")),
    ], fld)


# =========================================================================== world

def world_journals(fld):
    journal("The World of 2526", [
        ("Welcome to 2526", html(
            "<em>This is a story about darkness.</em>",
            "Humanity spans the Solar System. Twenty-six billion people live across multiple worlds and habitats. "
            "Disease is conquered, human life is extended, and civilisation is a marvel of technology.",
            entries([("Population and Settlement", {
                "Earth": "About 6 billion. Restored after centuries of damage; the cultural and historical centre, "
                         "home of most Solar Federation administration.",
                "Mars": "About 3 billion. Four centuries of terraformation produced breathable air, oceans and vast "
                        "farmland. Young, ambitious and increasingly assertive about autonomy.",
                "O'Neill Habitats": "25 major rotating cylinders, 10–30 km long, housing about 12 billion people, each "
                                    "with its own culture and governance.",
                "The Moon": "About 1.2 billion in underground cities: mining, research and low-gravity manufacturing.",
                "The Asteroid Belt": "About 1.8 billion across thousands of settlements: humanity's economic engine.",
                "Jupiter and Saturn": "About 2 billion: research stations, exploration bases and zero-g manufacturing "
                                      "in Saturn's rings."})]))),
        ("Technology", entries([("", {
            "Fusion Energy": "Practical since the 2040s; energy is abundant and essentially unlimited.",
            "Longevity Medicine": "Average lifespan 150 years; biological age can be reversed.",
            "Consciousness Technology": "Memories can be recorded and backed up and recent backups restored after fatal "
                                        "injury. Not true upload: you can't move your whole mind into a machine and "
                                        "remain yourself.",
            "Neural Interfaces": "Standard. Database access, silent communication and direct system control by thought.",
            "Matter Synthesis": "Common goods are synthesized on demand; rare materials and historical items stay scarce.",
            "Bioprinting": "Organs and limbs are printed for transplant; death from injury or disease is rare.",
            "Spacecraft": "Earth to Mars takes 2–4 weeks; the outer system takes months."})])),
        ("Economics and Society", entries([("", {
            "Universal Basic Income": "About ₡3,000 per month covers food, housing, basic healthcare and transport.",
            "Work is Optional": "People work for meaning, status or luxury. Dangerous work is highly paid.",
            "Status": "Comes from attention and influence rather than wealth. Experience is the luxury commodity."})])),
        ("Government", html(
            "The Solar Federation was established in 2340: a President elected by Solar-wide vote and a Parliament "
            "representing settlements. Settlements keep local autonomy. In recent decades the government has "
            "centralised, military presence in civilian areas has grown, and budgets have shifted toward classified "
            "projects — officially for generation ships and long-term expansion.")),
        ("Religion and Philosophy", html(
            "Islam (~30%), Christianity (~28%), Hinduism (~15%), Buddhism (~7%), secular or unaffiliated (~12%). New "
            "movements include Cosmism (1.3 billion), Dataism (800 million) and Void Mysticism (300 million); see the "
            "Philosophies compendium. Religious views on expansion, enhancement and consciousness technology are active, "
            "unresolved debates.")),
        ("Recent Developments", html(
            "Over the past twenty years the Interstellar Expansion Initiative has built generation ships for nearby stars. "
            "The first, the <em>Odyssey</em>, is nearing completion and will carry about 10,000 people on a sixty-year "
            "voyage to Alpha Centauri. Over fifty more are under construction, and budgets, military training and "
            "education have reorganized around the programme.")),
    ], fld, 1)

    journal("Organisations & Institutions", [
        ("The Solar Federation Government", entries([("", {
            "What it is": "The centralised democratic government of twenty-six billion humans.",
            "Structure": "President + Parliament + Military Command + Regional Governors.",
            "Reality": "Increasingly bureaucratic and militarised; budgets shift toward classified projects.",
            "How it affects you": "Government workers have income and access; civilians see a government that is "
                                  "increasingly present and increasingly mysterious."})])),
        ("International AI Control Authority (IACA)", entries([("", {
            "What it is": "Oversees all artificial intelligence development, research and deployment.",
            "History": "Created in 2047 after the Alignment Crisis, when an experimental superintelligence escaped "
                       "its researchers' control for three days.",
            "Current role": "Maintains a contained superintelligence for research, approves all AI proposals and strictly "
                            "limits autonomous systems. No AIs exist in public space — only sophisticated automation.",
            "Controversy": "Some find it too restrictive; others think we still don't understand AI well enough."})])),
        ("The Mind Academy of Earth", entries([("", {
            "What it is": "Premier institution for consciousness studies, longevity medicine and the nature of identity.",
            "Research": ["Consciousness architecture", "Memory persistence and backup protocols",
                         "Longevity treatment optimisation", "Consciousness transfer (theoretical)",
                         "Identity and continuity"],
            "Public perception": "Aloof and a little unnerving, but respected as humanity's best minds."})])),
        ("Military Command", entries([("", {
            "Structure": "Army (planetary), Navy (space-based), Special Operations (classified).",
            "Recent changes": "Budgets rising dramatically; training shifted toward spacefaring operations.",
            "Specializations": ["Zero-G combat", "Spaceship crew training", "Planetary defence",
                                "Classified Special Operations (rumoured to be tied to the Expansion Initiative)"]})])),
        ("Corporate Entities", entries([("", {
            "Orbital Manufacturing Consortium": "Zero-gravity factories; highly profitable.",
            "Mars Agricultural Collective": "About 60% of Mars' food; politically influential.",
            "Belt Mining Cartel": "Not officially a cartel, but functions as one.",
            "Longevity Solutions Inc.": "Cellular regeneration treatments; controversial pricing.",
            "Consciousness Systems Ltd.": "Neural interfaces and backup servers.",
            "Void Propulsion Technologies": "Spacecraft propulsion; tied to generation ships; increasingly militarised."})])),
        ("Guilds & Professional Organisations", entries([
            ("Spacers Union", {"": "Nearly every space worker is a member: guild halls, standards and emergency "
                                   "assistance. Spacers notice military movements and unusual cargo, and government-"
                                   "contract spacers increasingly clash with independents."}),
            ("Investigative Reporters Association", {"": "Truth in a classified world. Several reporters have lost "
                                                         "their clearances. Members include Elena Vasquez, David "
                                                         "Rodrigues, Sarah Martinez and James Okoye."}),
            ("Consciousness Rights Collective", {"": "Advocates for digital persons. Won the 2523 Consciousness Rights "
                                                     "Act; fights for employment rights, backup access for the poor, "
                                                     "protection from forced shutdown and legal continuity across backups."}),
            ("The Longevity Access Movement", {"": "Life extension is a human right, not a luxury: the poor still die "
                                                   "at 80 while the rich live for centuries."}),
            ("Solar Federation Military Officers Association", {"": "Officers' professional body; increasingly "
                                                                    "militaristic and divided over the pace of "
                                                                    "militarization."})])),
    ], fld, 2)

    journal("Secret Societies & Rumours", [
        ("The Darkstar Collective (Rumour)", html(
            "<strong>What people say:</strong> a secret organisation of scientists and officials working on something "
            "massive and classified. Its rumoured purpose is too fragmented to make sense. The government denies it "
            "exists, but the pattern of meetings and money suggests something organised.")),
        ("The Mars Independence Network", html(
            "Known but underground. Small cells organise, spread information and run safe houses for Martian "
            "independence. The Federation barely tolerates it; the Martian government is split.")),
        ("The Digital Underground", html(
            "Digital consciousnesses on isolated servers beyond government and corporate control. Rumours say they use "
            "quantum-encrypted networks, are growing fast and know things that could destabilize society. The "
            "government hunts them.")),
        ("The Consciousness Preservationists", html(
            "Researchers and wealthy patrons pursuing forbidden full-upload research outside official channels. The "
            "Academy denounces them in public; some Academy researchers work with them in private.")),
    ], fld, 3)

    people = [
        ("Powers of the Federation", ["President Katherine Wu", "Dr. Helena Voss", "Admiral Marcus Chen",
                                      "General Sofia Reeves", "Colonel James Hwang", "Senator Marco Delgado",
                                      "Ambassador Yuki Tanaka"]),
        ("Science & Consciousness", ["Dr. Amara Okafor", "Dr. Richard Sharma", "Dr. Priya Mohan", "Dr. Thomas Wright",
                                     "Dr. Amelia Zhang", "Kai Nakamura"]),
        ("Media, Culture & Activism", ["Dr. Elena Vasquez", "James Okoye", "Zara Volkov", "Marcus \"Max\" Rodriguez",
                                       "Isabella Santos", "David Osei", "Rajah Sinha"]),
        ("Faith", ["The Prophet", "Archbishop Thomas O'Brien", "Imam Hassan Al-Rashid", "Swami Ananda",
                   "Thich Nhat Minh"]),
        ("Industry", ["Soren Eriksen", "Rajesh Patel", "Maya Torres"]),
    ]
    journal("People of Interest", [
        (group, "<ul>" + "".join(f"<li>{npc_link(n)}</li>" for n in names) + "</ul>"
         + "<p><em>Each link opens the person's stat block, with biography in its notes.</em></p>")
        for group, names in people], fld, 4)

    places = [
        ("The Arcadian Habitat (O'Neill #7)", "Earth–Mars Lagrange point, 800,000 people. Artistic hub: galleries, "
         "consciousness art museums, experimental music, philosophy forums and the Grand Theatre Complex."),
        ("Valles Marineris Mining Settlement", "Mars, 2 million people. Working-class heart of the Martian economy: the "
         "richest deposits, the most accidents, the strongest unions and the most resistance to Earth."),
        ("The Rings Manufacturing Complex", "Saturn's rings, 100,000 shift workers. Zero-g manufacturing impossible "
         "elsewhere; dangerous, cutting-edge and very well paid."),
        ("Earth Central Archives", "Underground network spanning continents, 50,000 staff. All human knowledge and "
         "consciousness preservation archives."),
        ("New Shanghai Orbital Station", "Earth orbit, 5 million residents. Largest commercial hub; the Media Quarter "
         "broadcasts from here."),
        ("Andromeda Station", "Earth orbit, rival of New Shanghai. Cutting-edge technology and IACA-overseen AI research."),
        ("Luna One", "The Moon's largest settlement and Earth–Mars transport hub, with a busy underbelly."),
        ("Port Ceres", "Largest Belt station, 600 million people. Frontier, lawless, barter-friendly."),
        ("Mars Central Station", "Administrative capital of Mars, 500 million people; hotbed of Earth–Mars tension."),
        ("The Spire", "Mars; 50 km tall, the tallest structure ever built. Sacred to Cosmists."),
        ("The Genesis Project", "Underground Mars. Officially doesn't exist; classified consciousness and genetic research."),
        ("The Academy's Outer Campus", "Classified remote station for consciousness and solarian research."),
        ("The Temporal Observatory", "Earth orbit. Studies time, causality and the foundations of reality; witchwarper "
         "origins may be understood here."),
        ("The Void Monastery", "Remote asteroid, 1,000 monks. Centre of Void Mysticism."),
        ("The Void Crucible", "Remote high-radiation asteroids. Extreme tourism and solarian awakening; high mortality."),
        ("The Terrace Resorts (O'Neill #3)", "Luxury habitat with zero-g pools and private consciousness recording suites."),
        ("Saturn's Rings Tourist Complex", "Adventure tourism: observation domes, zero-g climbing, void-racing."),
        ("Earth's Recovered Rainforests", "Heritage sites of the great restoration; zero-tech retreats."),
        ("Memory Palace Museums", "In every major settlement: experience recorded memories through your interface."),
        ("The Generation Ships", "Shipyards across the system; the Odyssey is nearly complete."),
        ("The Solar Collection Grid", "Between Earth and the Sun: the power source of civilisation, visible from Earth."),
        ("The Halo Fortress", "Mars orbit. Primary military space command; access restricted."),
        ("The Digital Archive", "Distributed backup of all consciousness backups. Rumours say the military holds copies."),
        ("The Shipwrecks", "Asteroid Belt derelicts of earlier, failed expansion attempts."),
        ("The Prophet's Cathedral", "Secret orbital site of Cosmist pilgrimage."),
        ("Tycho", "A large station that uses spin gravity."),
        ("Aster House — Earth, Geneva Arcology Belt", "DSC: diplomatic-looking residence for briefings, shelter and "
         "off-record exchanges."),
        ("The Quiet Dock — Ceres Transfer Ring", "DSC: freight node hidden in routine shipping; secure cargo and witness "
         "hand-offs."),
        ("Helios Habitat — Legrand Orbit", "DSC: orbital installation in the Venus traffic web for sensitive travel and "
         "restricted meetings."),
        ("The Glass Array Annex — Lunar Far Side", "DSC: high-sensitivity verification and deep-signal review."),
        ("Khepri Vault — Mars, Noctis Network", "DSC: continuity site for archives, secured research and preservation."),
        ("Perihelion Lab Nine — Mercury Twilight Rail", "DSC: mobile research facility for prototypes and containment-"
         "sensitive projects."),
    ]
    journal("Places of Interest", [(n, html(t)) for n, t in places], fld, 5)

    timeline = [
        ("2031", "Dr. Amara Okafor's early team demonstrates that consciousness can be recorded and, in theory, restored. "
                 "Religious and philosophical upheaval follows."),
        ("2047", "The Alignment Crisis: an experimental superintelligence escapes control for three days. The IACA is "
                 "created and given absolute authority; no AI is allowed in public."),
        ("2089", "Mars reaches 1 billion people and begins demanding autonomy."),
        ("2156", "Consciousness backup becomes legal; wealth inequality around immortality begins."),
        ("2203", "First Mars independence referendum fails, 48% to 52%. The Mars Independence Network forms."),
        ("2267", "The Void Monastery is founded."),
        ("2301", "The Cosmism movement begins."),
        ("2340", "The Solar Federation is formally established."),
        ("2388", "Restored consciousnesses report feeling \"different\": the persistence question emerges."),
        ("2401", "Dr. Priya Mohan and others develop Dataism."),
        ("2445", "The digital consciousness rights movement begins."),
        ("2487", "The Last Earth Day: Earth's environmental crisis is declared resolved."),
        ("2505", "The Interstellar Expansion Initiative is announced."),
        ("2512", "Void-sports become mainstream."),
        ("2520", "First Mars independence protests: millions march; the government responds with sympathy and crackdowns."),
        ("2522", "Katherine Wu is elected President and soon finds herself losing ground to the military."),
        ("2523", "The Consciousness Rights Act grants digital consciousnesses basic legal personhood."),
        ("2525", "Ambassador Yuki Tanaka requests asylum on Mars, then withdraws the request days later."),
        ("2526", "Now: the Odyssey nears completion and fifty more ships are authorised."),
    ]
    journal("Timeline", [("Timeline of 2526", "<dl>" + "".join(f"<dt><strong>{y}</strong></dt><dd>{t}</dd>" for y, t in timeline)
                          + "</dl><p><em>Where sources disagreed, the later date was kept.</em></p>")], fld, 6)

    journal("Major Curiosities", [
        ("The Missing Research Program", html(
            "A classified consciousness research programme ended suddenly in 2520: budgets stopped, researchers scattered, "
            "facilities repurposed. Rumours: full upload achieved; consciousness proven non-transferable; something went "
            "terribly wrong; the military took it over.")),
        ("The Void Creatures", html(
            "Spacers' late-night stories of things in the void: barely corporeal, possibly sentient, easy to dismiss as "
            "hallucinations of long zero-g. The military denies investigating.")),
        ("The Mars Silences", html(
            "Radio blackouts of 2–4 hours across Martian settlements, rising from 2 per year in 2523 to 12 in 2526. "
            "Officially random technical failures.")),
        ("The Longevity Plateau", html(
            "Around 250–300 biological years, regeneration treatments stop working and ageing resumes.")),
        ("The Consciousness Persistence Question", html(
            "Restored consciousnesses feel subtly different. Are you the same person after a backup and restore, or a "
            "copy? Is restoration death plus replacement?")),
    ], fld, 7)

    journal("Culture & Media", [
        ("The Last Earth Day (2487)", html("The documentary of the day Earth's crisis was declared resolved; an annual "
                                           "viewing tradition and a source of humanity's confidence.")),
        ("Starlight Memories", html("Consciousness art installation where visitors live others' recorded memories. "
                                    "Profound, disturbing and a pilgrimage destination.")),
        ("The Long Night", html("Serial drama about a generation ship's sixty-year voyage; watched by billions and "
                                "starring Zara Volkov as Dr. Sarah Chen.")),
        ("Void Songs", html("Music composed in zero gravity from spacecraft resonance and translated solar radiation; born "
                            "among Void Mystics, embraced by Cosmists.")),
        ("The Expansion Files", html("James Okoye's programme, the main public source on the Expansion Initiative; its "
                                     "questions are getting sharper.")),
        ("Sports", html("Void-sports (zero-g racing, diving, acrobatics), traditional Earth and Mars sports, and "
                        "mixed-gravity competitions.")),
    ], fld, 8)

    classes = [
        ("Soldier", "Military personnel, security operatives, mercenaries and expedition guards. Training emphasises "
                    "zero-g combat and tactical coordination. Concepts: government operative, corporate enforcer, Mars "
                    "defence veteran, enhanced trooper, explorer's guard."),
        ("Envoy", "Diplomats, negotiators, organisers and media personalities. Improvisations are trained social "
                  "techniques, sometimes boosted by empathy-reading interfaces. Concepts: government negotiator, Martian "
                  "organiser, corporate deal-maker, investigative journalist, digital influencer."),
        ("Mechanic", "Engineers who keep a technological civilisation alive. The \"AI\" drone is sophisticated "
                     "automation within IACA rules, controlled through the neural interface. Concepts: generation ship "
                     "engineer, spacer mechanic, consciousness technician, corporate innovator, Belt tinkerer."),
        ("Mystic", "Spiritual advisers and consciousness researchers. Spells are trained consciousness control through "
                   "meditation and neural mastery. Concepts: Cosmist visionary, digital spiritual guide, Void monk, "
                   "crisis counselor, Academy philosopher."),
        ("Operative", "Spies, infiltrators, hackers and investigators. Concepts: government intelligence officer, "
                      "corporate spy, journalist, Mars underground operative, information broker."),
        ("Solarian", "Warrior-mystics transformed by cosmic phenomena and intense training; manifestations are hard light "
                     "or plasma channelled through consciousness. Concepts: Void Monastery warrior, Academy researcher, "
                     "military asset, cosmic survivor, Cosmist believer."),
        ("Technomancer", "Consciousness-level hackers; spells are system exploits and cache hacks stored in the neural "
                         "interface. Concepts: military cyber warrior, corporate hacker, Academy researcher, Digital "
                         "Underground member, information broker."),
        ("Witchwarper (rare)", "Reality engineers who touch gravity, probability and space-time; extremely rare and "
                               "usually recruited into classified programmes. Concepts: classified asset, Academy "
                               "researcher, cosmic survivor, generation ship engineer, unknown origin."),
    ]
    journal("Classes in 2526", [(n, html(t)) for n, t in classes], fld, 9)


# =========================================================================== DSC

def dsc_journals(fld):
    journal("DSC Field Agent Guide", [
        ("Entry Fragment", html(
            "<em>Recovered from Orientation Buffer 03 / Authorised for Provisional Cell Use</em>",
            "The first sign that your life has changed is not fear. It is admin. A door that opens because it should not "
            "know your name. A transit flag that turns green while everyone else waits. A blank message that means "
            "report now. Then, one day, you look up at a starfield you have seen all your life and realise it no longer "
            "means distance. It means attention.")),
        ("The Darkstar Collective", html(
            "A covert interplanetary network built to identify, interpret and manage threats that exceed the response "
            "speed of ordinary institutions. It works with governments, militaries, science and private infrastructure "
            "when interests align, and through compartmented channels, cutouts, black budgets and deniable assets when "
            "they don't. It is organised around continuity, preparation and decisive action under incomplete information.",
            "<ul><li>Humanity has entered a new strategic era.</li><li>The largest dangers ahead are real, but not fully "
            "understood.</li><li>Delay compounds risk faster than controlled error.</li></ul>",
            "<em>The Collective does not promise certainty. It promises preparation.</em>")),
        ("What You Know", html(
            "<ul><li>Humanity has drawn the attention of at least one advanced non-human civilisation.</li>"
            "<li>That fact has already altered covert planning, secured infrastructure and long-range policy.</li>"
            "<li>The DSC prepares for observation, coercion, infiltration, indirect conflict, technological asymmetry and "
            "controlled contact.</li><li>Senior personnel know more than newly cleared agents.</li><li>Information is "
            "released according to need, reliability and survivability.</li></ul>")),
        ("Cells and Structure", html(
            "Small, compartmented teams with an objective, limits, support and reporting requirements — and the "
            "expectation to think without waiting for permission.",
            "<strong>Assigned Mandate.</strong> Command defines the objective, restrictions and escalation conditions. "
            "<strong>Local Discretion.</strong> Once deployed, the cell makes real decisions. <strong>Debrief "
            "Accountability.</strong> Autonomy never cancels review. <strong>Relationship Capital.</strong> Cells gain "
            "latitude by being correct, discreet and survivable.",
            "<em>Inside the Collective, trust behaves like oxygen. You only notice it when the room runs short.</em>")),
        ("Divisions", entries([("", {
            "Operations": "Tasking, deployment, extraction planning, tactical support.",
            "Analysis": "Telemetry, signal traffic, recovered drives, witness records, anomaly patterns.",
            "Research": "Restricted prototypes, anomalous materials, advanced sciences.",
            "Logistics": "People, gear, cover identities, caches, safehouses.",
            "Continuity": "Archives, protected personnel, survival infrastructure, long-horizon assets.",
            "Internal Security": "Leaks, infiltration, procedural breach, information drift."})])),
        ("Callsigns in Circulation", "<ul>" + "".join(f"<li>{npc_link(n, l)} — {t}</li>" for n, l, t in [
            ("Doc (Dr. Cassia Morrow)", "Doc", "strategic briefer, Arecibo HQ"),
            ("Holt", "Holt", "transport and extraction planner, Andromeda Station"),
            ("Vale", "Vale", "signal and anomaly analyst, Lab Nine"),
            ("Orsik", "Orsik", "counselor and chaplain, Arecibo HQ"),
            ("Rook", "Rook", "Internal Security officer, Arecibo HQ")]) + "</ul>"),
        ("Standard Field Support", html(
            "<ul><li>Encrypted communicators</li><li>Temporary credentials and identity overlays</li><li>Standard field "
            "medkits and trauma patches</li><li>Secure evidence containers</li><li>Sensor packages and breaching tools</li>"
            "<li>Emergency extraction tags</li><li>Safehouse access tied to mission need</li><li>Requisition through "
            "handler approval</li></ul>")),
        ("Redacted Field Files", entries([("", {
            "MAC": "Primary negotiation and command-facing asset; converts uncertain situations into an actionable plan.",
            "DUCHESS": "Mobility-forward field operative with strong transport and ranged-response value.",
            "DOC": "Stabilising scientific and medical presence when people are frightened or need interpretation.",
            "NOVA": "Adaptable support operator who keeps the structure moving when lanes collapse.",
            "GLITCH": "Primary anomaly-linked technical specialist with nonstandard observations.",
            "PATCH": "Systems access, records work, quiet intrusion and procedural control."})])),
        ("Closing Note", html(
            "A DSC field agent is measured by whether they can carry partial truth without distorting it, protect the "
            "cell without abandoning the objective, and return with something the rest of the organisation can still use.")),
    ], fld, 1)

    rows = "".join(f"<tr><td>{lv}</td><td>{v:,}</td><td>{v // 10:,}</td><td>{v // 10 * 4:,}</td></tr>"
                   for lv, v in RETRIEVAL.items())
    journal("Mission Retrieval", [
        ("Retrieval Budget", html(
            "Each mission grants the cell a Retrieval Budget in credits: stock, salvage, caches or black-site materiel "
            "the cell can keep without disrupting expected wealth. <strong>Per-PC budget</strong> = 10% of the level's "
            "lump-sum wealth; <strong>cell budget</strong> = per-PC budget × number of PCs. Levels 11–20 extend the "
            "guide's table with the same rule.",
            f"<table><thead><tr><th>Party level</th><th>Lump sum</th><th>Per PC</th><th>Cell (4 PCs)</th></tr></thead>"
            f"<tbody>{rows}</tbody></table>")),
        ("Eligibility", html(
            "<ul><li>The item is on the SF2e item list or another GM-approved source.</li><li>Common, unless the mission "
            "grants uncommon access.</li><li>Consumables up to the party's level.</li><li>Permanent items no higher than "
            "party level – 1.</li><li>It makes physical sense for the site.</li><li>The cell has enough budget left."
            "</li></ul>")),
        ("Soft Limits", html(
            "<ul><li>No more than 1 permanent item per PC per mission.</li><li>No more than 2 items of the highest "
            "allowed level across the cell per mission.</li><li>Consumables at most half the budget, unless it's a "
            "resupply operation.</li><li>One item can be a <strong>mission-critical find</strong>: free, but turned in at "
            "debrief unless command releases it.</li></ul>",
            "<em>Finding equipment feels good. Escaping with it feels earned.</em>")),
        ("The DSC Quartermaster", html(
            "One window shared by the whole cell, open from the token controls, <code>Shift+Q</code>, the macro or the "
            "Solar Line menu (Quartermaster Drop). A GM must be connected: every request is checked on the GM's side.",
            "<ul><li><strong>Command opens the mission.</strong> The GM gives it a name and codename, writes the "
            "<em>DSC Intelligence</em> the players see while choosing, sets the party level, the budget percentage "
            "(cut it when the Crisis says so), uncommon access, the characters and the cell leader. Until then players "
            "see <em>No authorised mission</em>. Drop an item on <em>Cleared by Command</em> to allow it past rarity "
            "and level.</li>"
            "<li><strong>Each player drags items</strong> from a compendium or the Items directory onto their own "
            "column. Rarity, level and budget are checked; the item is charged to that character's share (per-PC "
            "budget × the mission's percentage).</li>"
            "<li><strong>Over a share</strong>, the item waits for the <strong>cell leader</strong>, who authorises or "
            "declines it. Authorised, the excess comes equally from the other characters' shares (whoever runs short "
            "gives what they have). If the cell can't cover it, <strong>Command refuses it</strong> outright. The "
            "leader's own overruns need no request. Returning an item refunds everyone who paid for it.</li>"
            "<li>The soft limits above are shown as notes; they never block.</li>"
            "<li><strong>The leader signs the authorisation</strong> (no requests pending): every item goes to its "
            "character's sheet, a requisition order is posted in chat, and unspent credits expire with the mission. "
            "The GM can strike any item or cancel the mission, and closes it after signing.</li></ul>")),
    ], fld, 2)


# =========================================================================== Everyday Life

def everyday(fld):
    journal("Everyday Life in 2526", [
        ("Spacecraft & Gravity", html(
            "<strong>Thrust gravity:</strong> ships accelerate at 1 g for half the trip, flip 180° and decelerate; "
            "\"down\" is toward the engines. Engines off means zero-g (\"on the float\").",
            "<strong>Spin gravity:</strong> stations and O'Neill habitats rotate.",
            "<strong>In play:</strong> 3 g at launch and re-entry; high-g manoeuvres cause blackout or red-out; crews "
            "strap into crash couches and loose objects become projectiles. Use the scene Gravity selector and the "
            "High-G Burn hazard.")),
        ("Personal Gear & Daily Carry", html(
            "Neural interface (universal), wrist or subdermal comm device (Earth–Mars light-lag 3–22 minutes), "
            "void-fashion clothing with magnetic soles, pressure suits for EVA, and for spacers a survival kit: "
            "30-minute rebreather, patch kit, tether, magnetic gloves and boots, emergency beacon. See the Darkstar "
            "Equipment compendium.")),
        ("Food & Eating", html(
            "Synthesized food is free and nutritionally complete but tastes synthetic. Real food from Mars, Earth or "
            "hydroponics is a luxury. Spacer rations come in pouches and tubes; zero-g eating uses straws, crumbless "
            "bites, magnetic trays and foot loops.")),
        ("Daily Routines & Hygiene", html(
            "Sleep under thrust feels like Earth; in zero-g, sleeping pods with restraints. Zero-g showers and toilets "
            "use suction; all water is recycled. Spacers exercise 2.5 hours a day to prevent bone and muscle loss.")),
        ("Communications & Media", html(
            "Laser comm (tight-beam, secure) is primary; radio for broadcast and distress. Light-lag: Earth–Mars 3–22 "
            "minutes, Earth–Jupiter 35–52 minutes one way. The Net caches local data; remote queries lag. The "
            "government monitors traffic. Use the Light-Lag Calculator.")),
        ("Economy & Shopping", html(
            "UBI of ₡3,000/month covers housing, synthesized food, healthcare and local transport, not luxury, real food, "
            "travel or experiences. Synthesis kiosks print common goods; real-goods markets sell Martian food, Belt "
            "metals and artisan crafts; black markets sell illegal tech, stolen prototypes, unregulated genetic mods and "
            "combat drugs (mark these with the <em>Illegal</em> trait).")),
        ("Work & Professions", html(
            "People work for meaning, status or luxury. High prestige: scientists, artists, journalists, advocates. High "
            "pay: Belt miners, deep-space explorers, security, void construction.")),
        ("Culture & Social Life", html(
            "Spacer bars with low-g sections; Martian independence-themed venues; habitats shaped by identity. "
            "Relationships span centuries; spacers form crew families.")),
        ("Health & Medicine", html(
            "Average lifespan 150 years; the longevity plateau at 250–300; bioprinted organs; memory backup for "
            "restoration after fatal injury. Space hazards: radiation, bone loss, isolation stress, decompression "
            "(see the Darkstar Hazards compendium).")),
        ("Security & Emergencies", html(
            "Neural-interface access control and IACA-compliant surveillance. Decompression: bulkheads seal, pressure "
            "suits in lockers, evacuation to safe zones. Fire: CO₂ suppression in sealed sections. Medical bays on every "
            "ship and station.")),
        ("Timekeeping & Details", html(
            "Earth Standard Time coordinates the system; a Mars day is 24 h 37 m; ships keep 24-hour cycles. Everything "
            "is recycled. Pets are rare on ships. Void-fashion and real materials mark status.")),
    ], fld, 1)


def phrasebook(fld):
    pages = [("Languages of 2526", html(
        "Five centuries of colonisation reshaped human language: isolation drove divergence while mixed crews drove "
        "simplification, producing prestige languages, stable creoles and spiritual registers. Machine translation is "
        "everywhere, but people keep their languages as identity.",
        "<strong>Kesuun</strong> is the common tongue in this module: every character speaks it. Switching to Kesuun "
        "in an emergency or a tense negotiation marks professionalism and the need to be understood.",
        "<table><thead><tr><th>Language</th><th>Rarity</th><th>Status</th></tr></thead><tbody>"
        + "".join(f"<tr><td>{l[1]}</td><td>{l[3].capitalize()}</td><td>{l[4]}</td></tr>" for l in LANGUAGES)
        + "</tbody></table>"))]
    for slug_, name, native, rarity, status, where, origin, phrases in LANGUAGES:
        body = html(f"<em>{native}</em> — {rarity.capitalize()}",
                    f"<strong>Status:</strong> {status}", f"<strong>Where spoken:</strong> {where}",
                    f"<strong>Origin:</strong> {origin}",
                    "<table><tbody>" + "".join(f"<tr><td><strong>{t}</strong></td><td>{m}</td></tr>" for t, m in phrases)
                    + "</tbody></table>")
        pages.append((name, body))
    pages.append(("Spacer Slang", "<table><tbody>" + "".join(
        f"<tr><td><strong>{t}</strong></td><td>{m}</td></tr>" for t, m in SPACER_SLANG) + "</tbody></table>"))
    journal("Phrasebook of 2526", pages, fld, 2)

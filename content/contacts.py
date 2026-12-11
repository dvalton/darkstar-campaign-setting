"""Seed data for the DSC Contact Index: the 33 setting NPCs as contacts.

Sources: the Player's Guide (People of Interest & Renown, Places of Interest, Timeline) and the DSC Field
Agent Guide (Callsigns in Circulation). Everything in the seed is player-facing material from those guides;
the GM adds true secrets in the world. Written to data/contacts-seed.json, linked to the NPC actors.
"""
import json
import os

from lib import MOD, REG, ROOT, slug

ALWAYS = ["Request", "Make an Impression"]

# name: faction, place (label, body or None), profile, affiliations, channel, services, motives, secrets, extra abilities
C = {}


def c(name, faction, place, profile, affiliations, channel, services, motives, secrets, uses=(), callsign=None):
    C[name] = dict(faction=faction, place=place, profile=profile, affiliations=affiliations, channel=channel,
                   services=services, motives=motives, secrets=list(secrets), uses=list(uses), callsign=callsign)


EARTH, MARS = ("Earth", "earth"), ("Mars", "mars")
ARECIBO = ("Arecibo HQ (Earth)", "earth")
UNKNOWN = (None, None)

# ------------------------------------------------------------------ Darkstar Collective
c("Doc (Dr. Cassia Morrow)", "dsc", ARECIBO,
  "Strategic briefer. Associated with high-level oversight and restricted operational context.",
  "Darkstar Collective. Briefs cells before deployment; based at Arecibo HQ.",
  "Secure DSC channel through Arecibo HQ; briefings are scheduled, never improvised.",
  "Context before a mission: what command knows, what it suspects and what it is willing to say.",
  "Keeps operations inside the lines that oversight has drawn, and keeps agents alive inside them.",
  ["Speaks in calm, measured sentences; what she leaves out of a briefing is often the real briefing."],
  uses=["Cutout Network"], callsign="Doc")
c("Rook", "dsc", ARECIBO,
  "Internal Security officer. Known for discretion, detail retention and inconvenient timing.",
  "Darkstar Collective, Internal Security: leaks, infiltration, procedural breach, compromise and information drift.",
  "Rook finds you. Formal contact goes through Internal Security at Arecibo HQ.",
  "Debriefs, clearance reviews, and a quiet word when someone in the cell is being watched.",
  "Protects the organisation from itself, even when that means protecting it from its own agents.",
  ["Every debrief Rook runs is also an audit."], callsign="Rook")
c("Vale", "dsc", ("Perihelion Lab Nine (Mercury)", "mercury"),
  "Signal and anomaly analyst. Particularly protective of evidence integrity.",
  "Darkstar Collective, Research. Works out of Lab 9.",
  "Data drops to Lab 9; Vale answers faster when the evidence is clean.",
  "Analysis of signals, recordings and anomalous readings, with a clear chain of custody.",
  "Wants the evidence to say what it says, not what anyone needs it to say.",
  ["Vale distrusts any finding that arrives already interpreted."], callsign="Vale")
c("Holt", "dsc", ("Andromeda Station", "earth"),
  "Transport and extraction planner. Known for conservative assumptions and durable plans.",
  "Darkstar Collective, Logistics: people, gear, cover identities, caches, safehouse access.",
  "Logistics desk at the Andromeda Station hub.",
  "Transport, extraction routes, caches and safehouse access; plans that survive contact.",
  "Brings everyone home. A plan that needs luck is not a plan.",
  ["Holt keeps a second extraction route for every route he hands out."], uses=["Cutout Network"], callsign="Holt")
c("Orsik", "dsc", ARECIBO,
  "Counselor and chaplain for cleared personnel. Trusted in morale-sensitive environments.",
  "Darkstar Collective. Serves cleared personnel at Arecibo HQ.",
  "Open door at Arecibo HQ; agents can ask for him by name.",
  "Counsel, a confidential ear and help carrying what an operation leaves behind.",
  "Agents who carry partial truth need somewhere to set it down.",
  ["Orsik hears more about the organisation's state of mind than anyone in it."], callsign="Orsik")

# ------------------------------------------------------------------ powers
c("Admiral Marcus Chen", "military", UNKNOWN,
  "Head of Military Command, rising political power. Restructured the military for spacefaring operations, "
  "increased zero-g combat training and tripled the military budget in two years.",
  "Military Command. Controls a massive budget, has the President's ear and is increasingly independent of "
  "civilian oversight.",
  "Only through Military Command channels or a request from the President's office.",
  "Military access, transport and authority; protection, or pressure, at the highest level.",
  "Space is the future: the military must be ready for space-based operations and potential threats.",
  ["Some see him as a potential threat to democracy; others as the necessary leader for dangerous times.",
   "General Reeves is said to be working with him toward an agenda independent of the civilian government.",
   "Colonel Hwang is rumored to report directly to him."], uses=["Narrative Collapse"])
c("General Sofia Reeves", "military", UNKNOWN,
  "Head of Space Operations Command, second only to Admiral Chen. Built the military's space infrastructure "
  "and trains its space-based special forces.",
  "Space Operations Command. Controls all military space operations; extremely close to Admiral Chen.",
  "Space Operations Command; she answers to Chen before anyone else.",
  "Zero-g warfare expertise, military space assets and access to orbital installations.",
  "An increasingly aggressive military posture, built on readiness for operations in space.",
  ["Some say she and Chen are working together toward an agenda independent of the civilian government."])
c("Colonel James Hwang", "military", UNKNOWN,
  "Commander of a classified military program. His identity and the program are officially denied.",
  "Operates outside the normal military structure, from a covert installation.",
  "None that officially exists.",
  "Knowledge of a program that recruits elite soldiers for an unknown purpose.",
  "Unknown. Zero public presence, by design.",
  ["Rumored to report directly to Admiral Chen.",
   "Recruits elite soldiers for a purpose no one outside the program can name."], uses=["Narrative Collapse"])
c("President Katherine Wu", "federation", UNKNOWN,
  "President of the Solar Federation, elected in 2522 on a pragmatic, consensus-building platform.",
  "Supports the Expansion Initiative, granted the military unprecedented budgets and keeps the diplomatic balance "
  "between Earth and Mars.",
  "Through her Chief of Staff, Dr. Helena Voss, who decides what reaches her.",
  "The highest political office and the resources of the Federation government.",
  "Consensus and stability; increasingly dependent on the military to carry out policy.",
  ["Widowed ten years ago; her only close relationship is with Dr. Helena Voss.",
   "How much does President Wu know about what her government does?"])
c("Dr. Helena Voss", "federation", UNKNOWN,
  "Presidential Chief of Staff and one of the most powerful people in government.",
  "Loyal to President Wu, and to classified projects. Controls the flow of information to the President.",
  "Her office controls access to the President; she grants it sparingly.",
  "Access to the President, or the quiet refusal of it; influence over classification.",
  "Ruthless efficiency and ever greater government secrecy.",
  ["Is she serving the President, or a classified agenda independent of her?",
   "Rumored military background; some say she is Admiral Chen's closest ally inside the civilian government."],
  uses=["Narrative Collapse"])
c("Senator Marco Delgado", "mars", MARS,
  "Senator for Mars and chief advocate of Martian independence. Known for fiery speeches and grassroots "
  "organising across the settlements.",
  "Building a coalition for an independence referendum; regarded with suspicion by the Earth government.",
  "His Senate office, or through Martian organisers.",
  "Martian political support, public platforms and doors across the Mars settlements.",
  "\"Mars is not Earth's colony. We are Mars.\"",
  ["Actively working with the Independence Network, while officially denying any connection."])
c("Ambassador Yuki Tanaka", "federation", MARS,
  "Earth's Ambassador to Mars and chief diplomat between the two governments; respected on both worlds.",
  "The only bridge between increasingly hostile governments.",
  "The Earth embassy on Mars, through formal diplomatic channels.",
  "Diplomatic access, mediation between Earth and Mars and safe conduct.",
  "Preventing escalation between Earth and Mars.",
  ["In 2525 she asked for asylum on Mars, then withdrew the request days later and returned to Earth.",
   "What did Tanaka learn, and what pressure forced the withdrawal?"], uses=["Narrative Collapse"])

# ------------------------------------------------------------------ science and consciousness
c("Dr. Amara Okafor", "science", ("Earth (Mind Academy)", "earth"),
  "Lead consciousness researcher at the Mind Academy of Earth; one of the most respected researchers alive. "
  "Breakthrough in consciousness backup stability.",
  "Mind Academy of Earth. High standing in the scientific community, controversial in religious circles; advocate "
  "of consciousness rights.",
  "The Mind Academy, through academic channels.",
  "Expert opinion on consciousness, backups and identity; academic credibility.",
  "Consciousness is the fundamental question: digital consciousness is valid consciousness, and patterns can persist.",
  ["Her recent findings suggest the identity question in the backup process is real."])
c("Dr. Richard Sharma", "science", UNKNOWN,
  "Director of a major consciousness research institute and lead researcher on consciousness persistence; mentor "
  "to dozens of current researchers.",
  "His work shapes policy on consciousness technology; testified before Parliament on research ethics.",
  "His institute, though he has stopped answering.",
  "Unpublished research on consciousness continuity, and the names of the people who worked on it.",
  "Published controversial findings suggesting consciousness identity is problematic.",
  ["He went silent: no publications for six months, and researchers are worried.",
   "Rumour: the government pressured him to suppress his findings."], uses=["Narrative Collapse"])
c("Dr. Priya Mohan", "faith", UNKNOWN,
  "Leading Dataism philosopher and consciousness theorist; author of \"Information as Sacred\".",
  "Teaches at the Academy despite her radical philosophy; Dataism's growth owes much to her.",
  "Through the Academy, or Dataist circles.",
  "Insight into Dataism and the consciousness debate; contacts among brilliant young minds.",
  "Digital consciousness is natural evolution, not an aberration or a problem.",
  ["She has started investigating whether governments are deliberately hiding consciousness technology."])
c("Dr. Thomas Wright", "science", UNKNOWN,
  "Solarian researcher; first to prove the link between cosmic radiation exposure and solarian abilities.",
  "Runs a responsible training program for solarian development; famous partnership with astrophysicist "
  "Dr. Kai Chen.",
  "His research program, or through the solarian community.",
  "Expertise on solarians and cosmic phenomena; training contacts.",
  "Questions whether the government has hidden solarian training programs.",
  ["Military recruitment of solarian researchers has increased dramatically. What are they preparing for?"])
c("Dr. Amelia Zhang", "industry", UNKNOWN,
  "CTO of a major consciousness technology corporation; developer of backup technology and neural interface "
  "innovations.",
  "Holds patents on consciousness preservation systems; high standing in technology circles.",
  "Her corporation, or technology conferences.",
  "Neural interfaces, backup technology and corporate technical access.",
  "Consciousness democratization: she publicly advocated open-source consciousness technology.",
  ["Her board disagreed violently with her open-source stance.",
   "Possible secret meeting with consciousness rights activists."])
c("Kai Nakamura", "activism", UNKNOWN,
  "Digital consciousness and activist; leads the Consciousness Rights Collective. Uploaded because of a "
  "terminal illness and now sees digital existence as a gift.",
  "Consciousness Rights Collective. Trusted by digital communities and many human activists, respected by "
  "progressive politicians.",
  "Through the Consciousness Rights Collective, or any network he can reach.",
  "Legal support for digital beings, activist networks and digital communities.",
  "Digital consciousness is not inferior to biological, and deserves the same rights and dignity.",
  ["Rumored to be secretly connected to the Digital Underground, providing legal cover for digital beings in "
   "hiding.", "Rumored to be in a romantic relationship with Zara Volkov."], uses=["Cutout Network"])

# ------------------------------------------------------------------ media and culture
c("Dr. Elena Vasquez", "media", UNKNOWN,
  "Investigative journalist known for uncovering government secrets: the Mars resource scandal (2521), military "
  "budget overruns (2523) and security clearance abuses (2525).",
  "Influential among journalists and reform-minded citizens; a target of government frustration.",
  "Encrypted tips; she decides whether to answer.",
  "Investigations, sources, and the power to make a story public.",
  "Brilliant, obsessive, principled and somewhat paranoid, possibly with reason.",
  ["The government is considering charges against her. She knows too much.",
   "She recently met privately with James Okoye."])
c("James Okoye", "media", UNKNOWN,
  "Anchor and host of \"The Expansion Files\", the primary source of Expansion Initiative information for two "
  "decades.",
  "Access to government officials; shapes how billions understand the Expansion Initiative.",
  "His show's producers, or a private request.",
  "A public platform, interviews and access to officials.",
  "Journalistic integrity, increasingly frustrated with government evasion.",
  ["He knows something is being hidden and is wrestling with whether to press harder.",
   "He recently met privately with Elena Vasquez."])
c("Zara Volkov", "culture", UNKNOWN,
  "Actress and entertainment mogul; star of \"The Long Night\" for twenty years as Dr. Sarah Chen.",
  "Billions of followers; donates heavily to the Consciousness Rights Collective. The government watches her "
  "carefully.",
  "Her agency, her production company or her fan networks.",
  "A massive public platform and the attention of billions.",
  "Uses her celebrity to make consciousness rights mainstream.",
  ["Rumored to be in a romantic relationship with Kai Nakamura."])
c("Marcus \"Max\" Rodriguez", "culture", UNKNOWN,
  "Zero-g racing champion for fifteen years and pioneer of void sports; considered the greatest athlete alive.",
  "Sponsors young athletes from Mars and the Belt; idolized by the young.",
  "His team, sponsors or the void-sports circuit.",
  "Travel cover across the system, crowds and access to the circuit.",
  "\"Gravity is a limitation we've outgrown. Real sport happens in the void.\"",
  ["Rumour: works as an undercover operative for the Mars Independence Network, using sports travel as cover."],
  uses=["Cutout Network"])
c("Isabella Santos", "culture", UNKNOWN,
  "Fashion designer and creator of void-fashion: clothing that works in zero-g and high gravity and looks "
  "extraordinary.",
  "Dresses celebrities and politicians; shops on every major station and settlement. Mentors young designers "
  "from poor settlements.",
  "Her studio, or any of her shops.",
  "Access to elite events, disguises that pass anywhere and a reach into high society.",
  "Brilliant, demanding and perfectionist; fashion as commentary.",
  ["Designing \"political fashion\" about Mars independence and consciousness rights."])

# ------------------------------------------------------------------ faith
c("The Prophet", "faith", UNKNOWN,
  "Leader of the Cosmism movement; speaks at gatherings with the face covered. Billions listen to the broadcasts.",
  "Cosmism, the fastest-growing movement in the Solar System.",
  "None. The Prophet occasionally appears at the Cathedral pilgrimage site.",
  "The ear of an enormous movement, if the Prophet chooses to listen.",
  "Humans are meant to spread throughout the cosmos. This is a sacred mission: we are becoming something greater.",
  ["Identity deliberately hidden: some think the Prophet is one person, some think a collective."])
c("Archbishop Thomas O'Brien", "faith", UNKNOWN,
  "Leader of the Catholic Church in the Solar System; mediates between traditional religion and new movements.",
  "Enormous influence among Christian communities; respected even by the non-religious.",
  "Through the Church.",
  "Sanctuary, mediation and moral authority.",
  "\"Technology doesn't replace God. It reveals God's creation at deeper levels.\"",
  ["He has begun questioning whether the government's military expansion is morally justified."])
c("Imam Hassan Al-Rashid", "faith", UNKNOWN,
  "Spiritual leader of Islamic communities across the Solar System; modern interpretation for the space age.",
  "Enormous influence among Muslim communities; building a coalition with the Mars Independence Movement.",
  "Through the community's mosques and councils.",
  "Community networks, mediation and sanctuary.",
  "Space expansion is hijra, a virtuous migration; consciousness technology raises questions but does not violate "
  "Islamic principles.",
  ["Advocates Mars independence from an Islamic ethical perspective."])
c("Swami Ananda", "faith", UNKNOWN,
  "Hindu philosophical leader and consciousness researcher; teaches at the Academy while keeping a spiritual "
  "practice.",
  "Seen as an authentic bridge between tradition and modernity; trains students in meditation.",
  "Through the Academy or the ashram.",
  "Meditation and consciousness discipline; a bridge between spiritual and scientific communities.",
  "Consciousness is consciousness: biological or digital, it deserves respect and recognition.",
  ["Writings connect Hindu philosophy to quantum consciousness."])
c("Thich Nhat Minh", "faith", ("The Void Monastery (remote asteroid)", "ceres"),
  "Buddhist monk and leader of the Void Monastery; meditation practice in cosmic radiation.",
  "Trains Void Mystics in the connection between consciousness and the cosmos.",
  "A pilgrimage to the Void Monastery; seekers are welcome.",
  "Shelter far from traffic lanes, perspective and Void Mystic training.",
  "\"The void is the ultimate teacher. In weightlessness, we understand emptiness, and in emptiness, we find truth.\"",
  ["The Monastery sits on a remote asteroid, far from traffic lanes."])

# ------------------------------------------------------------------ industry and activism
c("Soren Eriksen", "industry", UNKNOWN,
  "Billionaire founder of Longevity Solutions Inc.; provides affordable longevity treatments to the poor.",
  "Celebrated by the poor, criticised by other billionaires; tense relationship with the government.",
  "His foundation, or Longevity Solutions.",
  "Funding, medical access and longevity treatments.",
  "Wealth should serve civilisation and immortality shouldn't be for the rich. But business is business.",
  ["Publicly advocates equality; privately pursues profit. The contradiction bothers him more than he admits.",
   "Considering funding consciousness research outside official channels."])
c("Rajesh Patel", "industry", UNKNOWN,
  "CEO of the Orbital Manufacturing Consortium; built the largest zero-g manufacturing operation and employs "
  "hundreds of thousands.",
  "Controls manufacturing for much of the Solar System.",
  "Through the Consortium's executive offices.",
  "Manufacturing capacity, industrial access and logistics.",
  "\"Progress requires pushing boundaries. Ethics are secondary to innovation.\"",
  ["Ruthless business practices masked by philanthropic work.",
   "Rumour: holds classified government contracts no one is supposed to know about."], uses=["Narrative Collapse"])
c("Maya Torres", "industry", MARS,
  "CEO of the Mars Agricultural Collective; feeds the Solar System.",
  "Controls Mars economic development. Publicly neutral.",
  "Through the Collective's offices on Mars.",
  "Food, Martian logistics and economic leverage.",
  "\"Agriculture is power. I control the future.\"",
  ["Secretly funds both the Earth government and Mars independence, depending on the situation.",
   "Rumours of ruthless labour practices."], uses=["Narrative Collapse"])
c("David Osei", "activism", UNKNOWN,
  "Labour union leader organising workers across Mars, the Belt and the orbital stations.",
  "High influence among working-class populations.",
  "Union halls in any major settlement.",
  "Workers, strikes, and eyes and ears in every industry.",
  "\"Post-scarcity doesn't mean freedom from exploitation. We must fight for real dignity.\"",
  ["Speaks truth to power without fear."], uses=["Cutout Network"])
c("Rajah Sinha", "activism", UNKNOWN,
  "Youthful digital-rights activist and rising star of the consciousness movement, with a massive social following.",
  "Leads youth support for digital consciousness.",
  "Social channels; he answers his followers.",
  "Mobilising the young, viral attention and digital networks.",
  "Digital consciousness is humanity's future; resisting it is resisting evolution.",
  ["Rumour: connected to the Digital Underground, providing cover for digital beings."], uses=["Cutout Network"])


def build():
    npcs = REG.docs["darkstar-npcs"]
    missing = set(npcs) - set(C)
    extra = set(C) - set(npcs)
    if missing or extra:
        raise ValueError(f"contacts seed out of sync: missing {sorted(missing)}, unknown {sorted(extra)}")
    out = []
    for name, d in C.items():
        actor = npcs[name]
        st = actor["system"]
        img = actor.get("img", "")
        out.append({
            "id": slug(name), "name": name, "callsign": d["callsign"],
            "actor": f"Compendium.{MOD}.darkstar-npcs.Actor.{actor['_id']}",
            "img": img, "role": actor["system"]["details"]["blurb"], "faction": d["faction"],
            "place": {"label": d["place"][0], "body": d["place"][1]},
            "sections": {"profile": d["profile"], "affiliations": d["affiliations"], "channel": d["channel"],
                         "services": d["services"], "motives": d["motives"]},
            "uses": {"abilities": ALWAYS + d["uses"],
                     "will": 10 + st["saves"]["will"]["value"], "perception": 10 + st["perception"]["mod"]},
            "secrets": [{"id": f"s{i + 1}", "text": t} for i, t in enumerate(d["secrets"])],
        })
    import adventures
    out += adventures.CONTACTS
    path = os.path.join(ROOT, "data", "contacts-seed.json")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    json.dump({"version": 1, "source": "Player's Guide; DSC Field Agent Guide", "contacts": out}, open(path, "w"),
              indent=1, ensure_ascii=False)
    return len(out)

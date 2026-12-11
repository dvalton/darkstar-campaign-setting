"""NPC stat blocks for the people of 2526.

Statistics follow the GM Core "building creatures" benchmarks by level (extreme/high/moderate/low), chosen per
role. The party is 11th level and the campaign runs to 20th: the most powerful figures sit at 16–20 so their
weight in the setting is also mechanical. Public figures without a combat profile get social stat blocks: strong
Perception, Will and social skills, weak attacks.
"""
from lib import make_id, html, MIGRATION, PUB, REG, slug, folder, sys_link, cond

P = "darkstar-npcs"


# ------------------------------------------------------------------ benchmarks (approximate GM Core tables)

def ac(level, tier):
    high = round(15 + 1.5 * level)
    return {"extreme": high + 3, "high": high, "moderate": high - 2, "low": high - 4}[tier]


def save(level, tier):
    high = round(4.5 + 1.5 * level)
    return {"extreme": high + 3, "high": high, "moderate": high - 3, "low": high - 6, "terrible": high - 9}[tier]


def skill(level, tier):
    high = round(5 + 1.5 * level)
    return {"extreme": high + 4, "high": high, "moderate": high - 3, "low": high - 6}[tier]


def hp(level, tier):
    mod = 155 + 20 * (level - 10)
    return {"high": round(mod * 1.18), "moderate": mod, "low": round(mod * 0.78)}[tier]


def attack(level, tier):
    high = round(6 + 1.5 * level)
    return {"extreme": high + 2, "high": high, "moderate": high - 3, "low": high - 6}[tier]


def damage(level, tier, die=10):
    avg = {"extreme": 2.6 * level + 6, "high": 2.2 * level + 3, "moderate": 1.8 * level + 2, "low": 1.3 * level + 1}[tier]
    dice = max(1, min(6, round(level / 4)))
    flat_ = max(0, round(avg - dice * (die + 1) / 2))
    return f"{dice}d{die}+{flat_}"


def spell_dc(level, tier="high"):
    high = round(14 + 1.5 * level)
    return {"extreme": high + 3, "high": high, "moderate": high - 3}[tier]


# ------------------------------------------------------------------ roles

ROLES = {
    # ac, hp, fort, ref, will, perception, attack, damage
    "commander": ("high", "moderate", "high", "moderate", "extreme", "high", "high", "moderate"),
    "soldier": ("high", "high", "extreme", "moderate", "moderate", "high", "extreme", "high"),
    "operative": ("high", "moderate", "moderate", "extreme", "moderate", "extreme", "high", "high"),
    "investigator": ("moderate", "moderate", "moderate", "high", "high", "extreme", "moderate", "moderate"),
    "social": ("low", "low", "low", "moderate", "extreme", "high", "low", "low"),
    "scholar": ("low", "low", "low", "moderate", "high", "high", "low", "low"),
    "mystic": ("moderate", "moderate", "moderate", "moderate", "extreme", "high", "moderate", "moderate"),
    "digital": ("moderate", "low", "low", "high", "extreme", "extreme", "moderate", "moderate"),
    "athlete": ("high", "moderate", "high", "extreme", "moderate", "high", "high", "moderate"),
}


def item_key(actor_id, item_id):
    return f"!actors.items!{actor_id}.{item_id}"


def npc(name, level, role, *, title, bio, attrs, skills, abilities=(), strikes=None, langs=("kesuun",),
        speed=25, traits=("human", "humanoid"), extra_notes="", senses=(), fld=None, resist=None, immun=None, pack=P):
    t = ROLES[role]
    _id = make_id(pack, name)
    items = []

    def add(item):
        iid = make_id(pack, name, item["name"])
        item.update({"_id": iid, "_key": item_key(_id, iid), "img": item.get("img") or "systems/sf2e/icons/default-icons/action.svg",
                     "sort": len(items) * 100000, "effects": [], "flags": {}})
        item["system"].setdefault("publication", dict(PUB))
        item["system"].setdefault("rules", [])
        item["system"].setdefault("slug", slug(item["name"]))
        item["system"]["_migration"] = dict(MIGRATION)
        items.append(item)

    for s in strikes or [("Sidearm", "ranged", "piercing", ["tech"], 60)]:
        sname, kind, dtype, straits, rng = s
        add({"name": sname, "type": "melee", "img": "systems/sf2e/icons/default-icons/melee.svg", "system": {
            "action": "strike", "area": None, "attackEffects": {"value": []},
            "bonus": {"value": attack(level, t[6]) - (0 if kind == "melee" else 1)},
            "damageRolls": {make_id(name, sname)[:16]: {"damage": damage(level, t[7], 8 if kind == "ranged" else 10),
                                                        "damageType": dtype}},
            "description": {"value": ""},
            "range": {"increment": rng, "max": rng * 10} if kind == "ranged" else None,
            "subjectToMAP": True,
            "traits": {"config": {}, "value": list(straits) + ([] if kind == "melee" else [f"range-increment-{rng}"])}}})

    for a in abilities:
        aname, kind, desc = a[0], a[1], a[2]
        traits_ = a[3] if len(a) > 3 else []
        n = None
        if kind in ("1", "2", "3"):
            at, n = "action", int(kind)
        else:
            at = kind
        add({"name": aname, "type": "action", "system": {
            "actionType": {"value": at}, "actions": {"value": n},
            "category": "offensive" if at != "passive" else "interaction",
            "description": {"value": desc}, "traits": {"value": list(traits_)}}})

    sk = {}
    for k, tier in skills.items():
        if k.endswith("-lore"):
            continue
        sk[k] = {"base": skill(level, tier), "special": []}
    lore_items = [k for k in skills if k.endswith("-lore")]
    for lk in lore_items:
        lname = " ".join(w.capitalize() for w in lk.replace("-lore", "").split("-")) + " Lore"
        add({"name": lname, "type": "lore", "img": "systems/sf2e/icons/default-icons/lore.svg",
             "system": {"description": {"value": ""}, "mod": {"value": skill(level, skills[lk])},
                        "proficient": {"value": 0}, "variants": {}}})

    doc = {
        "_id": _id, "_key": f"!actors!{_id}", "name": name, "type": "npc", "folder": fld, "flags": {},
        "img": "systems/sf2e/icons/default-icons/npc.svg", "effects": [], "items": items,
        "prototypeToken": {"name": name, "actorLink": True, "disposition": 0},
        "system": {
            "abilities": {k: {"mod": v} for k, v in attrs.items()},
            "attributes": {"ac": {"details": "", "value": ac(level, t[0])}, "allSaves": {"value": ""},
                           "hp": {"details": "", "max": hp(level, t[1]), "temp": 0, "value": hp(level, t[1])},
                           "speed": {"otherSpeeds": [], "value": speed},
                           "immunities": [{"type": i} for i in (immun or [])],
                           "resistances": [{"type": r, "value": v} for r, v in (resist or {}).items()]},
            "details": {"blurb": title, "languages": {"details": "", "value": list(langs)},
                        "level": {"value": level}, "privateNotes": extra_notes, "publicNotes": bio,
                        "publication": dict(PUB)},
            "initiative": {"statistic": "perception"},
            "perception": {"details": "", "mod": save(level, t[5]) + 1, "senses": list(senses)},
            "resources": {},
            "saves": {"fortitude": {"saveDetail": "", "value": save(level, t[2])},
                      "reflex": {"saveDetail": "", "value": save(level, t[3])},
                      "will": {"saveDetail": "", "value": save(level, t[4])}},
            "skills": sk,
            "traits": {"rarity": "unique", "size": {"value": "med"}, "value": list(traits)},
            "_migration": dict(MIGRATION),
        },
    }
    REG.docs.setdefault(pack, {})[name] = doc
    return doc


def build():
    top = folder(P, "Powers of the Federation", type_="Actor", sort=1)
    dsc = folder(P, "Darkstar Collective", type_="Actor", sort=2)
    inf = folder(P, "Figures of Influence", type_="Actor", sort=3)
    fai = folder(P, "Faith & Philosophy", type_="Actor", sort=4)
    biz = folder(P, "Industry", type_="Actor", sort=5)

    dc = lambda lvl, tier="high": spell_dc(lvl, tier)

    # ------------------------------------------------------------------ powers
    npc("Admiral Marcus Chen", 19, "commander", fld=top, title="Head of Military Command",
        bio=html("Age 156 (biological 38). Restructured the military for spacefaring operations, tripled its budget in "
                 "two years and has the President's ear. Efficient, secretive and increasingly independent of civilian "
                 "oversight."),
        attrs={"str": 4, "dex": 5, "con": 5, "int": 7, "wis": 6, "cha": 7},
        skills={"diplomacy": "high", "intimidation": "extreme", "society": "high", "piloting": "high",
                "military-lore": "extreme", "athletics": "moderate"},
        strikes=[("Command Pistol", "ranged", "piercing", ["tech", "agile"], 80)],
        langs=("kesuun", "huoxinghua", "orbitali"),
        abilities=[
            ("Fleet Authority", "passive", html("Chen can't be flanked while he can communicate with his staff, and allied "
                                                "military creatures within 60 feet gain a +1 status bonus to attack rolls and saves "
                                                "against fear.")),
            ("Calculated Order", "1", html(f"Up to three allies within 60 feet who can hear Chen can immediately Step or "
                                          "Strike as a reaction. Chen can use Calculated Order once per round."), ["auditory"]),
            ("Contingency Protocol", "reaction", html("<strong>Trigger</strong> An enemy Chen can see succeeds at a check against him "
                                                      "or an ally within 60 feet.<hr />Chen reveals he planned for it: the result is "
                                                      "reduced by one degree of success. Once per day.")),
            ("Unassailable Position", "passive", html(f"Chen gains a +2 circumstance bonus to Will DC against Deception, Diplomacy "
                                                      f"and Intimidation, and is immune to being "
                                                      f"{cond('Frightened', 'frightened')} by creatures of lower level.")),
        ])
    npc("General Sofia Reeves", 18, "soldier", fld=top, title="Head of Space Operations Command",
        bio=html("Age 164 (biological 38). Built the military's space infrastructure and trains its space-based special "
                 "forces. Zero-g warfare is her art, and she is Admiral Chen's closest ally."),
        attrs={"str": 7, "dex": 6, "con": 6, "int": 4, "wis": 4, "cha": 4},
        skills={"athletics": "extreme", "acrobatics": "high", "intimidation": "high", "piloting": "high",
                "military-lore": "high"},
        strikes=[("Breachblade Baton", "melee", "bludgeoning", ["agile", "shove", "tech"], 0),
                 ("Heavy Assault Rifle", "ranged", "piercing", ["tech", "automatic"], 100)],
        langs=("kesuun", "rus-kas"), speed=30,
        abilities=[
            ("Zero-G Mastery", "passive", html("Reeves is never untethered, ignores difficult terrain from zero or high gravity, "
                                               "and can Push Off as part of any Stride.")),
            ("Suppressing Volley", "2", html(f"Reeves fires in a 30-foot cone. Creatures in the area attempt a "
                                             f"@Check[reflex|dc:{dc(18)}|basic] save against @Damage[(6d8+12)[piercing]] damage; "
                                             "those that fail are suppressed until the start of her next turn.")),
            ("Breach and Clear", "3", html("Reeves Strides twice and makes a melee Strike; if the Strike hits, the target is "
                                           "knocked prone. This movement doesn't trigger reactions from creatures she ends adjacent to.")),
        ])
    npc("The Prophet", 18, "mystic", fld=fai, title="Masked leader of Cosmism",
        bio=html("Identity deliberately hidden. The Prophet's broadcasts reach billions and drive Cosmism's growth. Some "
                 "believe the Prophet is one person; others, a collective."),
        attrs={"str": 0, "dex": 3, "con": 3, "int": 5, "wis": 8, "cha": 8},
        skills={"diplomacy": "extreme", "religion": "extreme", "occultism": "high", "deception": "high",
                "performance": "high", "cosmism-lore": "extreme"},
        strikes=[("Resonant Word", "ranged", "mental", ["magical"], 60)],
        langs=("kesuun", "kulshaan", "huoxinghua", "voidkesh"),
        abilities=[
            ("Aura of Conviction", "passive", html(f"30 feet. Enemies in the aura take a –2 status penalty to Will saves, and "
                                                   f"Cosmists in the aura can't become frightened.")),
            ("Voice of the Zenith", "2", html(f"Every creature within 60 feet that can hear the Prophet attempts a "
                                              f"@Check[will|dc:{dc(18, 'extreme')}] save. On a failure it's fascinated by the Prophet "
                                              "for 1 round; on a critical failure it's also stupefied 2 for 1 minute."),
             ["auditory", "emotion", "mental"]),
            ("Unknown Face", "passive", html("Attempts to identify the Prophet through records, magic or technology fail unless "
                                             "the effect's counteract rank is 10 or higher.")),
        ])

    npc("Dr. Helena Voss", 17, "social", fld=top, title="Presidential Chief of Staff",
        bio=html("Age 167 (biological 39). Controls what President Wu sees, hears and decides. Ruthlessly efficient; "
                 "rumoured to have a military background and to be Admiral Chen's closest ally inside the civilian government."),
        attrs={"str": 1, "dex": 3, "con": 2, "int": 7, "wis": 6, "cha": 7},
        skills={"deception": "extreme", "diplomacy": "extreme", "society": "extreme", "intimidation": "high",
                "solar-federation-lore": "extreme"},
        langs=("kesuun", "huoxinghua", "francite-orbite", "deutech"),
        abilities=[
            ("Gatekeeper", "passive", html("Voss can Delay or redirect any request to the President's office. Creatures that "
                                           "try to bypass her take a –4 circumstance penalty to Society and Diplomacy checks "
                                           "within the government until they gain her favour.")),
            ("Classified", "reaction", html("<strong>Trigger</strong> A creature attempts to Recall Knowledge, Gather Information "
                                            f"or Access Infosphere about Voss or a programme she protects.<hr />The creature "
                                            f"must succeed at a @Check[will|dc:{dc(17)}] save or the check critically fails, "
                                            "returning a plausible falsehood.")),
            ("Cold Assessment", "1", html(f"Voss Senses Motive with a +4 circumstance bonus; on a success she learns the "
                                         "target's current goal and one thing it fears losing.")),
        ])
    npc("Colonel James Hwang", 17, "commander", fld=top, title="Commander of a programme that doesn't exist",
        bio=html("Age 91 (biological 54). Runs a covert military installation and recruits elite soldiers for an "
                 "unknown purpose. Officially denied; rumoured to report directly to Admiral Chen."),
        attrs={"str": 5, "dex": 6, "con": 5, "int": 5, "wis": 5, "cha": 4},
        skills={"stealth": "extreme", "intimidation": "high", "athletics": "high", "computers": "high",
                "military-lore": "extreme"},
        strikes=[("Suppressed Carbine", "ranged", "piercing", ["tech"], 90),
                 ("Combat Knife", "melee", "slashing", ["agile", "finesse"], 0)],
        langs=("kesuun", "hanguk-void"),
        abilities=[
            ("Black Site", "passive", html("While Hwang is on ground he has prepared, enemies are off-guard to him during the "
                                           "first round of combat, and he can't be detected by automated sensors.")),
            ("Silent Kill", "2", html("Hwang Strikes an off-guard creature twice; both Strikes count as one attack for his "
                                      "multiple attack penalty. If both hit, the target must succeed at a "
                                      f"@Check[fortitude|dc:{dc(17)}] save or be unable to speak or call for help for 1 round.")),
            ("Exfiltrate", "reaction", html("<strong>Trigger</strong> Hwang is reduced below half his Hit Points.<hr />He Strides "
                                            "twice; this movement doesn't trigger reactions. Once per encounter.")),
        ])
    npc("Kai Nakamura", 16, "digital", fld=inf, title="Digital consciousness; leader of the Consciousness Rights Collective",
        bio=html("Age 156 (biological 42 when uploaded). Uploaded due to terminal illness and now sees digital existence as "
                 "a gift. Leads the Consciousness Rights Collective; rumoured to give legal cover to digital beings in "
                 "hiding. Stat block for his presence in a networked body or hard-light projection."),
        attrs={"str": 0, "dex": 4, "con": 3, "int": 7, "wis": 5, "cha": 7},
        skills={"computers": "extreme", "diplomacy": "extreme", "society": "high", "deception": "high",
                "consciousness-rights-lore": "extreme", "law-lore": "high"},
        strikes=[("Feedback Spike", "ranged", "electricity", ["tech"], 60)],
        langs=("kesuun", "ulnaari-len", "nihongo-sora", "orbitali"), traits=("humanoid", "tech"),
        immun=["bleed", "disease", "poison"], resist={"mental": 10},
        abilities=[
            ("Distributed Self", "passive", html("When Kai's current body or projection is destroyed, he isn't killed: he "
                                                 "re-instances in a networked device within 1 mile after 1d4 rounds.")),
            ("Network Ghost", "1", html("Kai moves his presence into any networked device within 120 feet, teleporting to "
                                        "its location. He can't do so if the device is in a Faraday-shielded area.")),
            ("Legal Firewall", "reaction", html("<strong>Trigger</strong> Kai or an ally within 30 feet is targeted by a Hack or "
                                                f"a tech effect.<hr />The attacker attempts a @Check[will|dc:{dc(16)}] save; on a "
                                                "failure the effect fails and the attacker's device glitches 1.")),
        ])

    # ------------------------------------------------------------------ Darkstar Collective
    npc("Doc (Dr. Cassia Morrow)", 15, "scholar", fld=dsc, title="DSC strategic briefer, Arecibo HQ",
        bio=html("Strategic briefer associated with high-level oversight and restricted operational context. Speaks in calm "
                 "sentences about impossible things and expects answers like it's a normal Tuesday."),
        attrs={"str": 0, "dex": 2, "con": 2, "int": 7, "wis": 6, "cha": 5},
        skills={"society": "extreme", "diplomacy": "high", "occultism": "high", "computers": "high", "medicine": "moderate",
                "dsc-lore": "extreme", "xenology-lore": "high"},
        langs=("kesuun", "sabihaat", "huoxinghua", "francite-orbite"),
        abilities=[
            ("Briefing", "passive", html("After a 10-minute briefing from Doc, the cell gains a +2 circumstance bonus to the "
                                         "first Recall Knowledge check about the mission's subject and to initiative in the "
                                         "first encounter of the mission.")),
            ("Need to Know", "reaction", html("<strong>Trigger</strong> A creature attempts to learn something from Doc that "
                                              f"exceeds its clearance.<hr />The creature attempts a @Check[will|dc:{dc(15)}] save. "
                                              "On a failure, it leaves the conversation believing it learned something useful.")),
        ])
    npc("Rook", 16, "investigator", fld=dsc, title="DSC Internal Security officer",
        bio=html("Internal Security officer known for discretion, detail retention and inconvenient timing. Every debrief "
                 "with Rook goes into the file."),
        attrs={"str": 2, "dex": 4, "con": 3, "int": 6, "wis": 7, "cha": 3},
        skills={"society": "extreme", "deception": "high", "intimidation": "high", "computers": "high", "stealth": "high",
                "dsc-lore": "extreme"},
        strikes=[("Sidearm", "ranged", "piercing", ["tech", "agile"], 60)],
        langs=("kesuun", "deutech", "rus-kas"),
        abilities=[
            ("Debrief", "passive", html(f"When Rook debriefs a creature, it must attempt a Deception or Diplomacy check "
                                        f"against Rook's Perception DC ({10 + save(16, 'extreme') + 1}). On a failure, Rook notes "
                                        "an inconsistency; on a critical failure, he learns the creature is concealing something "
                                        "specific.")),
            ("Total Recall", "passive", html("Rook never forgets a face, a voice or a statement. He can't be fooled twice by the "
                                             "same lie, disguise or cover identity.")),
            ("Inconvenient Timing", "reaction", html("<strong>Trigger</strong> A creature Rook can see attempts to Lie, Hide or "
                                                     "Conceal an Object.<hr />The creature takes a –2 circumstance penalty to the "
                                                     "check. Once per round.")),
        ])
    npc("Vale", 13, "investigator", fld=dsc, title="DSC signal and anomaly analyst, Lab Nine",
        bio=html("Signal and anomaly analyst, particularly protective of evidence integrity."),
        attrs={"str": 0, "dex": 3, "con": 2, "int": 7, "wis": 5, "cha": 1},
        skills={"computers": "extreme", "occultism": "high", "crafting": "high", "society": "moderate",
                "signals-lore": "extreme"},
        langs=("kesuun", "sabihaat", "finnvoid"),
        abilities=[
            ("Clean Chain", "passive", html("Evidence Vale has handled can't be altered without Vale noticing; Vale gains a +4 "
                                            "circumstance bonus to checks to detect forgeries and tampering.")),
            ("Signal Lock", "2", html(f"Vale identifies the origin of a transmission within 1 mile on a @Check[computers|dc:{dc(13)}] "
                                      "check, and tags it; allies gain a +1 status bonus to checks against the source for 1 hour.")),
        ])
    npc("Holt", 12, "operative", fld=dsc, title="DSC transport and extraction planner, Andromeda Station",
        bio=html("Transport and extraction planner known for conservative assumptions and durable plans."),
        attrs={"str": 2, "dex": 5, "con": 3, "int": 5, "wis": 4, "cha": 2},
        skills={"piloting": "extreme", "athletics": "moderate", "computers": "high", "society": "moderate",
                "logistics-lore": "extreme"},
        strikes=[("Sidearm", "ranged", "piercing", ["tech"], 60)],
        langs=("kesuun", "jamaa-lugha", "beltere"),
        abilities=[
            ("Plan B, C and D", "passive", html("Once per mission, Holt reveals a pre-arranged route, vehicle or cache that "
                                                "resolves one transport or extraction problem.")),
            ("Hard Burn", "2", html("Holt Pilots with a +2 circumstance bonus and moves the vehicle twice its Speed; passengers "
                                    "strapped in suffer no High-G Burn effects this round.")),
        ])
    npc("Orsik", 11, "mystic", fld=dsc, title="DSC counselor and chaplain, Arecibo HQ",
        bio=html("Counselor and chaplain for cleared personnel. Trusted in morale-sensitive environments."),
        attrs={"str": 1, "dex": 2, "con": 3, "int": 3, "wis": 6, "cha": 5},
        skills={"diplomacy": "high", "medicine": "high", "religion": "high", "occultism": "moderate", "dsc-lore": "moderate"},
        langs=("kesuun", "ummah-rim", "helenikos-neo"),
        abilities=[
            ("Steady Presence", "passive", html("Allies within 30 feet of Orsik gain a +2 status bonus to saves against fear "
                                                "and emotion effects.")),
            ("Counsel", "3", html("Orsik removes the frightened condition from one creature and reduces its stupefied condition "
                                  "by 1. A creature can benefit once per hour.")),
        ])

    # ------------------------------------------------------------------ figures of influence
    def social(name, level, title, bio, skills, langs, abil, attrs=None, fld=inf, role="social"):
        npc(name, level, role, fld=fld, title=title, bio=html(bio), langs=langs,
            attrs=attrs or {"str": 0, "dex": 2, "con": 2, "int": 4, "wis": 5, "cha": 6}, skills=skills,
            strikes=[("Unarmed", "melee", "bludgeoning", ["agile", "nonlethal"], 0)], abilities=abil)

    social("President Katherine Wu", 14, "President of the Solar Federation",
           "Age 178 (biological 52). Elected in 2522 on a pragmatic, consensus-building platform. Supports the "
           "Expansion Initiative and granted the military unprecedented budgets; increasingly dependent on them.",
           {"diplomacy": "extreme", "society": "extreme", "deception": "high", "solar-federation-lore": "extreme"},
           ("kesuun", "huoxinghua", "orbitali"),
           [("Office of the President", "passive", html("Creatures of the Solar Federation start at least indifferent and can't "
                                                        "be Coerced to act against her openly.")),
            ("Consensus", "3", html(f"Wu Makes an Impression on up to 20 officials at once; on a success their attitude "
                                    "toward one proposal improves by one step."))])
    social("Senator Marco Delgado", 13, "Senator for Mars; voice of independence",
           "Age 142 (biological 38). Fiery speeches, a growing coalition for an independence referendum and an officially "
           "denied link to the Mars Independence Network.",
           {"diplomacy": "extreme", "performance": "high", "society": "high", "mars-lore": "extreme"},
           ("kesuun", "huoxinghua", "lusofonia-nova"),
           [("Rally", "2", html(f"Martians within 60 feet who can hear him become helpful toward Delgado for 1 minute; hostile "
                                f"creatures must succeed at a @Check[will|dc:{dc(13)}] save or become frightened 1."), ["auditory", "emotion"])],
           attrs={"str": 2, "dex": 2, "con": 3, "int": 3, "wis": 4, "cha": 7})
    social("Ambassador Yuki Tanaka", 13, "Earth's Ambassador to Mars",
           "Age 95 (biological 52). The only bridge between increasingly hostile governments. In 2525 she asked for asylum "
           "on Mars, then withdrew the request days later.",
           {"diplomacy": "extreme", "society": "extreme", "deception": "high", "mars-lore": "high"},
           ("kesuun", "huoxinghua", "nihongo-sora", "ummah-rim"),
           [("Diplomatic Immunity", "passive", html("Officials on Earth and Mars must succeed at a Will save against her Diplomacy "
                                                    "DC to detain or search her."))])
    social("Dr. Amara Okafor", 14, "Lead consciousness researcher, Mind Academy",
           "Age 203 (biological 67). Breakthroughs in backup stability; her findings suggest the consciousness persistence "
           "question is real.",
           {"medicine": "extreme", "occultism": "high", "society": "high", "consciousness-technology-lore": "extreme"},
           ("kesuun", "sabihaat", "hausa-net"),
           [("Mind Mapping", "3", html("Okafor determines whether a creature's mind has been backed up, restored, copied or "
                                       "tampered with, given access to its neural interface."))], role="scholar")
    social("Dr. Richard Sharma", 13, "Director of a consciousness research institute",
           "Age 201 (biological 64). Groundbreaking research on continuity through backup and restoration. Went silent "
           "six months ago; colleagues are worried.",
           {"medicine": "high", "occultism": "extreme", "society": "moderate", "consciousness-technology-lore": "extreme"},
           ("kesuun", "hindiri", "sabihaat"), [], role="scholar")
    social("Dr. Elena Vasquez", 12, "Investigative journalist",
           "Age 187 (biological 45). Exposed the Mars resource scandal (2521), military budget overruns (2523) and "
           "clearance abuses (2525). The government is considering charges.",
           {"society": "extreme", "computers": "high", "deception": "high", "journalism-lore": "extreme"},
           ("kesuun", "lusofonia-nova", "jamaa-lugha"),
           [("Source Network", "passive", html("Once per day Vasquez learns one piece of non-classified information about any "
                                               "public figure or institution."))], role="investigator")
    social("James Okoye", 11, "Host of The Expansion Files",
           "Age 134 (biological 41). Two decades hosting the main public source on the Expansion Initiative. His questions "
           "have become sharper; he recently met Elena Vasquez in private.",
           {"diplomacy": "high", "performance": "extreme", "society": "high", "journalism-lore": "extreme"},
           ("kesuun", "hausa-net", "orbitali"), [])
    social("Soren Eriksen", 12, "Founder of Longevity Solutions Inc.",
           "Age 89 (biological 51). Affordable longevity for the poor, aggressive business practice for everyone else. "
           "Considering funding consciousness research outside official channels.",
           {"diplomacy": "extreme", "society": "high", "deception": "high", "corporate-lore": "extreme"},
           ("kesuun", "orbitali"), [], fld=biz)
    social("Zara Volkov", 10, "Star of The Long Night",
           "Age 112 (biological 34). Played Dr. Sarah Chen across 200+ episodes; billions of followers; donates heavily to "
           "the Consciousness Rights Collective; rumoured to be romantically involved with Kai Nakamura.",
           {"performance": "extreme", "diplomacy": "high", "deception": "high"}, ("kesuun", "rus-kas", "francite-orbite"), [])
    npc("Marcus \"Max\" Rodriguez", 11, "athlete", fld=inf, title="Zero-G racing champion",
        bio=html("Age 78 (biological 45). Dominated zero-g racing for fifteen years and invented void-sports. Rumoured to "
                 "work for the Mars Independence Network using sports travel as cover."),
        attrs={"str": 4, "dex": 6, "con": 4, "int": 1, "wis": 3, "cha": 5},
        skills={"acrobatics": "extreme", "athletics": "high", "performance": "high", "piloting": "high"},
        strikes=[("Unarmed", "melee", "bludgeoning", ["agile", "finesse"], 0)], langs=("kesuun", "lusofonia-nova"),
        speed=30, abilities=[("Void Racer", "passive", html("Max is never untethered and has a fly Speed of 40 feet in zero "
                                                            "gravity."))])
    social("Isabella Santos", 9, "Creator of void-fashion",
           "Age 89 (biological 51). Her clothing works in zero-g and high-g and looks extraordinary; now designing "
           "\"political fashion\" about Mars independence and consciousness rights.",
           {"crafting": "extreme", "diplomacy": "high", "society": "high", "fashion-lore": "extreme"},
           ("kesuun", "lusofonia-nova", "orbitali"), [], fld=biz)
    social("Dr. Priya Mohan", 12, "Leading Dataism philosopher",
           "Age 156 (biological 44). Author of \"Information as Sacred\"; teaches at the Academy; now investigating "
           "whether governments hide consciousness technology.",
           {"occultism": "extreme", "computers": "high", "society": "high", "dataism-lore": "extreme"},
           ("kesuun", "hindiri", "ulnaari-len"), [], fld=fai, role="scholar")
    npc("Dr. Thomas Wright", 13, "mystic", fld=inf, title="Solarian researcher",
        bio=html("Age 147 (biological 40). Proved the link between cosmic radiation exposure and solarian abilities; runs a "
                 "responsible training programme; asks whether the government hides its own."),
        attrs={"str": 5, "dex": 4, "con": 4, "int": 6, "wis": 4, "cha": 3},
        skills={"occultism": "high", "athletics": "high", "medicine": "moderate", "solarian-lore": "extreme"},
        strikes=[("Solar Weapon", "melee", "fire", ["magical"], 0)], langs=("kesuun", "francite-orbite"),
        abilities=[("Solar Flare", "2", html(f"30-foot line, @Damage[(5d6)[fire]] damage, @Check[reflex|dc:{dc(13)}|basic] save."))])
    social("Archbishop Thomas O'Brien", 12, "Leader of the Catholic Church in the Solar System",
           "Age 184 (biological 55). Engages thoughtfully with technology and consciousness rights; has begun questioning "
           "whether the military expansion is morally justified.",
           {"religion": "extreme", "diplomacy": "high", "society": "high"}, ("kesuun", "orbitali", "francite-orbite"), [], fld=fai)
    social("Imam Hassan Al-Rashid", 12, "Spiritual leader of Islamic communities",
           "Age 96 (biological 54). Interprets space expansion as hijra; advocates for Mars independence from an Islamic "
           "ethical perspective; building a coalition with the movement.",
           {"religion": "extreme", "diplomacy": "high", "society": "high"}, ("kesuun", "ummah-rim", "jamaa-lugha"), [], fld=fai)
    social("Swami Ananda", 13, "Hindu philosopher and consciousness researcher",
           "Age 198 (biological 65). Teaches at the Academy and bridges Hindu philosophy and quantum consciousness; "
           "advocates recognition of digital consciousness.",
           {"religion": "extreme", "occultism": "high", "medicine": "moderate"}, ("kesuun", "hindiri", "sabihaat"), [],
           fld=fai, role="mystic")
    npc("Thich Nhat Minh", 15, "mystic", fld=fai, title="Leader of the Void Monastery",
        bio=html("Age 167 (biological 42). Meditates in cosmic radiation and teaches that the void reveals emptiness, and in "
                 "emptiness truth."),
        attrs={"str": 3, "dex": 5, "con": 5, "int": 3, "wis": 8, "cha": 4},
        skills={"occultism": "extreme", "acrobatics": "high", "religion": "high", "void-mysticism-lore": "extreme"},
        strikes=[("Open Palm", "melee", "bludgeoning", ["agile", "finesse", "nonlethal"], 0)],
        langs=("kesuun", "voidkesh", "viet-luu", "helenikos-neo"), resist={"cold": 15},
        abilities=[("Mu-Void", "passive", html("Thich Nhat Minh is immune to fear and to radiation, and is never untethered.")),
                   ("Stillness", "2", html(f"Creatures within 20 feet attempt a @Check[will|dc:{dc(15)}] save or become slowed 1 "
                                           "for 1 round as they feel the silence of the void."), ["mental"])])
    social("Rajesh Patel", 13, "CEO of the Orbital Manufacturing Consortium",
           "Age 168 (biological 42). Built the largest zero-g manufacturing operation; ruthless practices masked by "
           "philanthropy; rumoured to hold classified government contracts.",
           {"diplomacy": "high", "society": "extreme", "deception": "high", "corporate-lore": "extreme"},
           ("kesuun", "hindiri", "huoxinghua"), [], fld=biz)
    social("Maya Torres", 13, "CEO of the Mars Agricultural Collective",
           "Age 79 (biological 49). Controls most of Mars' food production; publicly neutral, privately funding both Earth "
           "and the independence movement as it suits her.",
           {"diplomacy": "high", "society": "extreme", "deception": "extreme", "agriculture-lore": "extreme"},
           ("kesuun", "huoxinghua", "lusofonia-nova"), [], fld=biz)
    social("Dr. Amelia Zhang", 12, "CTO of a consciousness technology corporation",
           "Age 126 (biological 37). Backup technology, neural interfaces and patents; publicly advocated open-source "
           "consciousness technology against her board.",
           {"computers": "extreme", "crafting": "high", "society": "high", "consciousness-technology-lore": "extreme"},
           ("kesuun", "huoxinghua", "sabihaat"), [], fld=biz, role="scholar")
    social("David Osei", 10, "Labour union leader",
           "Age 58. Organises workers across Mars, the Belt and orbital stations: post-scarcity doesn't mean freedom from "
           "exploitation.",
           {"diplomacy": "extreme", "intimidation": "high", "society": "high", "labor-lore": "extreme"},
           ("kesuun", "jamaa-lugha", "hausa-net", "beltere"), [])
    social("Rajah Sinha", 9, "Youth digital-rights activist",
           "Age 21. Rising star of the consciousness movement with a massive following; rumoured to provide cover for "
           "digital beings.",
           {"diplomacy": "high", "computers": "high", "performance": "high", "consciousness-rights-lore": "high"},
           ("kesuun", "hindiri", "ulnaari-len"), [])

"""Backgrounds of 2526, built to the Starfinder Player Core pattern.

Each grants two attribute boosts (one from a pair, one free), one trained skill, one Lore skill and one
1st-level skill feat that requires exactly that trained skill, so the feat is usable from 1st level.
"""
from lib import base, html, sys_uuid, sys_link, make_id, folder

P = "darkstar-backgrounds"
ALL = ["str", "dex", "con", "int", "wis", "cha"]
NAMES = {"str": "Strength", "dex": "Dexterity", "con": "Constitution", "int": "Intelligence", "wis": "Wisdom",
         "cha": "Charisma"}
SKILL = {"society": "Society", "intimidation": "Intimidation", "athletics": "Athletics", "piloting": "Piloting",
         "crafting": "Crafting", "computers": "Computers", "diplomacy": "Diplomacy", "occultism": "Occultism",
         "medicine": "Medicine", "deception": "Deception"}

BACKGROUNDS = [
    ("Government Operative", ("int", "cha"), "society", "Solar Federation Lore", "Management Material",
     "You worked inside the Solar Federation's administration — a ministry, a governor's office or a classified "
     "programme. You know how forms, budgets and clearances really move, and you're increasingly troubled by what "
     "they hide."),
    ("Corporate Enforcer", ("str", "cha"), "intimidation", "Corporate Lore", "Quick Coercion",
     "You protected facilities, shipments and executives for one of the specialised corporations of 2526. You were "
     "well paid and seldom asked who benefited."),
    ("Mars Defence Veteran", ("str", "con"), "athletics", "Military Lore", "Combat Climber",
     "You served in Martian planetary defence, fighting across canyon walls, dome scaffolds and orbital platforms. "
     "You're skilled, experienced and quietly sympathetic to Martian independence."),
    ("Spacers Union Hand", ("dex", "con"), "piloting", "Spacers Union Lore", "Quick Starter",
     "You crewed haulers, shuttles and tugs as a card-carrying member of the Spacers Union. You've noticed military "
     "movements and unusual cargo that the government would prefer nobody saw."),
    ("Belt Tinkerer", ("int", "con"), "crafting", "Mining Lore", "Junk Cobbler",
     "You grew up on a Belt outpost where every broken part was a resource. You keep equipment running through "
     "improvisation, salvage and stubbornness."),
    ("Investigative Journalist", ("int", "cha"), "computers", "Journalism Lore", "Open-Source Research",
     "You belong to the Investigative Reporters Association, tracking budget anomalies and classified projects "
     "through the Net. Your clearance may have been revoked; your sources have not."),
    ("Martian Organiser", ("cha", "wis"), "diplomacy", "Mars Lore", "Group Impression",
     "You built coalitions in the domes of Mars, speaking to crowds, negotiating with authorities and keeping "
     "movements together under pressure."),
    ("Void Monastery Initiate", ("wis", "con"), "occultism", "Void Mysticism Lore", "Oddity Identification",
     "You trained among the Void Mystics on a remote asteroid, meditating in microgravity and cosmic radiation. You "
     "returned to civilisation with a cosmic perspective and difficult questions."),
    ("Academy Consciousness Researcher", ("int", "wis"), "medicine", "Consciousness Technology Lore",
     "Nanomedical Safeguards",
     "You studied at the Mind Academy of Earth: neural interfaces, backups and the nature of identity. The "
     "consciousness persistence question is not abstract to you."),
    ("Generation Ship Engineer", ("int", "str"), "crafting", "Expansion Initiative Lore", "Repair Expert",
     "You helped build the Odyssey or one of the fifty ships that follow it. Some design specifications never matched "
     "the stated purpose, and you noticed."),
    ("Information Broker", ("int", "cha"), "deception", "Underworld Lore", "Without a Trace",
     "You buy and sell intelligence on Port Ceres, Luna One or New Shanghai. Discretion is your survival, and you "
     "know how to leave no trail."),
    ("Consciousness Rights Activist", ("cha", "int"), "diplomacy", "Consciousness Rights Lore", "No Cause for Alarm",
     "You marched, lobbied and kept protests calm for the Consciousness Rights Collective. You know digital people "
     "personally, and you know how quickly a crowd turns."),
]


def build():
    fld = folder(P, "Backgrounds of 2526")
    for name, pair, skill, lore, feat_name, text in BACKGROUNDS:
        uuid = sys_uuid("feats", feat_name)
        desc = html(
            text,
            f"Choose two attribute boosts. One must be to <strong>{NAMES[pair[0]]}</strong> or "
            f"<strong>{NAMES[pair[1]]}</strong>, and one is a free attribute boost.",
            f"You're trained in the {SKILL[skill]} skill and the {lore} skill. You gain the "
            f"@UUID[{uuid}] skill feat.")
        system = {
            "boosts": {"0": {"value": list(pair)}, "1": {"value": ALL}},
            "description": {"value": desc},
            "items": {make_id(name, feat_name)[:5]: {"img": "systems/sf2e/icons/default-icons/feats-sf2e.webp",
                                                      "level": 1, "name": feat_name, "uuid": uuid}},
            "trainedSkills": {"lore": [lore], "value": [skill]},
            "traits": {"rarity": "common", "value": []},
        }
        base(P, name, "background", system, folder=fld)

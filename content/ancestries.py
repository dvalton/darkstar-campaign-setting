"""The five humans of 2526.

Baseline Human reuses the SF2e Human (ORC) with Darkstar languages. The four other ancestries are
new: each keeps *why* the Player's Guide pointed at an alien ancestry (Shirren, Vesk, Android,
Lashunta) and expresses it as human adaptation instead of alien biology.
"""
import json
import os
from lib import (ROOT, base, feat, effect, html, header, flat, toggle, rank, grant, note, own_uuid, own_link,
                 sys_link, sys_uuid, act, cond, folder, make_id, slug, MIGRATION, REG)
from languages import COMMON_SLUGS

P = "darkstar-ancestries"
F = "darkstar-feats"
ALL_ATTR = ["str", "dex", "con", "int", "wis", "cha"]

ZERO_G = "environment:gravity:zero"
STANDARD_G = "environment:gravity:standard"
HIGH_G = "environment:gravity:high"
LOW_G = "environment:gravity:low"


def ancestry(name, trait, hp, speed, boosts, flaw, desc, features, skills, vision="normal", rules=()):
    b = {"0": {"value": boosts[0]}, "1": {"value": boosts[1]}, "2": {"value": ALL_ATTR}}
    items = {}
    for i, fname in enumerate(features):
        key = make_id(name, fname)[:5]
        items[key] = {"img": "systems/sf2e/icons/default-icons/feats-sf2e.webp", "level": 1, "name": fname,
                      "uuid": own_uuid(P, fname)}
    system = {
        "additionalLanguages": {"count": 1, "custom": "", "value": COMMON_SLUGS},
        "boosts": b,
        "flaws": {"0": {"value": flaw}},
        "description": {"value": desc},
        "hands": 2,
        "hp": hp,
        "items": items,
        "languages": {"custom": "", "value": ["common"]},
        "reach": 5,
        "rules": [{"key": "ActiveEffectLike", "mode": "override", "path": "flags.system.standardizedAncestryFeats",
                   "priority": 10, "value": {"ancestralSkills": {"skillOne": skills[0], "skillTwo": skills[1]}}},
                  *rules],
        "size": "med",
        "speed": speed,
        "traits": {"rarity": "common", "value": ["humanoid", "human", trait] if trait else ["humanoid", "human"]},
        "vision": vision,
    }
    return base(P, name, "ancestry", system, img="systems/sf2e/icons/ancestries/human.webp")


def heritage(anc, name, desc, rules=(), fld=None):
    system = {
        "ancestry": {"name": anc, "slug": slug(anc), "uuid": own_uuid(P, anc)},
        "description": {"value": desc},
        "rules": list(rules),
        "traits": {"rarity": "common", "value": []},
    }
    return base(P, name, "heritage", system, folder=fld)


def feature(name, trait, desc, rules=(), fld=None):
    return feat(P, name, 0, "ancestryfeature", [trait] if trait else [], desc, rules=list(rules), folder=fld)


def afeat(trait, name, level, desc, rules=(), **kw):
    return feat(F, name, level, "ancestry", [trait] + kw.pop("extra_traits", []), desc, rules=list(rules),
                folder=FEAT_FOLDERS[trait], **kw)


FEAT_FOLDERS = {}


def build():
    fa = folder(P, "Ancestries", sort=1)
    fh = folder(P, "Heritages", sort=2)
    ff = folder(P, "Ancestry Features", sort=3)
    froot = folder(F, "Ancestry Feats", sort=1)
    for t, label in [("stellar", "Stellar Human"), ("enhanced", "Enhanced Human"),
                     ("cyber-augmented", "Cyber-Augmented Human"), ("martian", "Martian Human")]:
        FEAT_FOLDERS[t] = folder(F, label, parent=froot)

    baseline_human(fa, fh)
    stellar(fa, fh, ff)
    enhanced(fa, fh, ff)
    cyber(fa, fh, ff)
    martian(fa, fh, ff)


# =========================================================================== Baseline Human

def baseline_human(fa, fh):
    """Copy of the SF2e Human (ORC) so the original pack can be hidden from players."""
    human = json.load(open(os.path.join(ROOT, "tools", "human.json")))
    doc = ancestry(
        "Baseline Human", None, 8, 25,
        [ALL_ATTR, ALL_ATTR], [],
        html("<em>Genetically unmodified, born of Earth, the old Martian settlements or the first O'Neill habitats. "
             "Baseline humans carry five centuries of human history in their biology.</em>",
             "Baseline humans use the rules of the Starfinder Player Core human: two free attribute boosts, "
             "8 Hit Points, Speed 25 feet and access to every human ancestry feat.",
             "<strong>Character concepts</strong> historian, diplomat, cultural professional, explorer, "
             "someone with deep family roots."),
        [], ["diplomacy", "society"])
    doc["system"]["publication"] = {"license": "ORC", "remaster": True, "title": "Starfinder Player Core"}
    doc["folder"] = fa
    doc["system"]["boosts"] = human["boosts"]
    doc["system"]["flaws"] = human["flaws"]

    def h(name, desc, rules):
        d = heritage("Baseline Human", name, desc, rules, fh)
        d["system"]["publication"] = {"license": "ORC", "remaster": True, "title": "Starfinder Player Core"}

    h("Skilled Baseline Human",
      html("Your ingenuity lets you train in a wide variety of skills. You become trained in one skill of your choice. "
           "At 5th level, you become an expert in the chosen skill."),
      [{"choices": {"config": "skills"}, "flag": "skill", "key": "ChoiceSet", "prompt": "PF2E.SpecificRule.Prompt.Skill"},
       {"key": "ActiveEffectLike", "mode": "upgrade", "path": "system.skills.{item|flags.system.rulesSelections.skill}.rank",
        "value": "ternary(gte(@actor.level,5),2,1)"}])
    h("Versatile Baseline Human",
      html("Humanity spread across the Solar System because it adapts. Select a 1st-level general feat of your choice "
           "for which you meet the prerequisites (as with your ancestry feat, you can select it at any point during "
           "character creation)."),
      [{"adjustName": False, "choices": {"filter": ["item:level:1", "item:trait:general"], "itemType": "feat"},
        "flag": "versatileHeritage", "key": "ChoiceSet", "prompt": "PF2E.SpecificRule.GeneralTraining.Prompt"},
       {"key": "GrantItem", "uuid": "{item|flags.system.rulesSelections.versatileHeritage}"}])
    h("Arcology Baseline Human",
      html("You grew up in a dense arcology, a megaplex or a crowded station deck. You ignore difficult terrain and "
           "lesser cover caused by crowds. You become trained in a Lore skill for one specific settlement of your "
           "choice (for example, New Shanghai Lore or Geneva Arcology Lore)."), [])
    h("Pioneer Baseline Human",
      html("You might be the child of surveyors, frontier settlers or diplomats stationed far from home. Choose cold "
           "or heat; for the chosen element, environmental effects are one step less extreme for you. You become "
           f"trained in Survival (or another skill of your choice if you already were) and gain the "
           f"{sys_link('feats', 'Terrain Expertise')} skill feat."),
      [rank("survival"), grant(sys_uuid("feats", "Terrain Expertise"))])


# =========================================================================== Stellar Human

def stellar(fa, fh, ff):
    t = "stellar"
    ancestry(
        "Stellar Human", t, 8, 25, [["con"], ["wis"]], ["str"],
        html("<em>Born in an O'Neill cylinder or a station ring, many stellar humans have never stood under a planet's "
             "sky. Generations in spin gravity and free fall produced lighter bones, sharper senses and an instinct "
             "for moving where there is no up.</em>",
             "The Player's Guide built stellar humans on the shirren because both are born to space, live in tight "
             "communal habitats and survive through acute awareness of their surroundings. This ancestry keeps those "
             "reasons and makes them human.",
             "<strong>Attributes</strong> Constitution, Wisdom, one free boost; flaw in Strength. "
             "<strong>Hit Points</strong> 8. <strong>Speed</strong> 25 feet. "
             "<strong>Languages</strong> Kesuun and one more common language of 2526 (typically Orbitali, "
             "Jama'a Lugha or Belteré).",
             "<strong>Character concepts</strong> habitat worker, spacer, pilot, zero-g engineer, someone who finds "
             "planets oppressive."),
        ["Void-Adapted"], ["acrobatics", "piloting"])["folder"] = fa

    feature("Void-Adapted", t, html(
        f"Your body expects free fall. In zero gravity you don't gain the clumsy and off-guard conditions that normally "
        f"accompany {cond('Untethered', 'untethered')}, and when you {act('Push Off')} you can move up to your Speed "
        f"instead of the normal distance.",
        "You were raised behind thin hulls. You gain a +1 circumstance bonus to saving throws against radiation, and "
        "cold resistance equal to half your level (minimum 1)."),
        [flat("saving-throw", 1, predicate=["item:trait:radiation"], label="Void-Adapted"),
         {"key": "Resistance", "type": "cold", "value": "max(1,floor(@actor.level/2))"},
         {"key": "RollOption", "domain": "all", "option": "self:void-adapted"}], ff)

    heritage("Stellar Human", "Habitat-Born Stellar Human", html(
        "You grew up in a habitat where a pressure alarm is a matter of life and death, and your attention never fully "
        "rests. You gain a +1 circumstance bonus to initiative rolls and to Perception checks to notice hazards, "
        "malfunctions and environmental warnings."),
        [flat("initiative", 1, label="Habitat-Born"),
         flat("perception", 1, predicate=[{"or": ["item:type:hazard", "check:type:hazard", "action:seek"]}],
              label="Habitat-Born (hazards)")], fh)
    heritage("Stellar Human", "Station-Born Stellar Human", html(
        "Your family worked the docks, the shuttles and the transfer rings. You become trained in Piloting and in "
        "Spacers Union Lore. If you would automatically become trained in Piloting from your background or class, "
        "you instead become trained in a skill of your choice."),
        [rank("piloting"), {"key": "ActiveEffectLike", "mode": "upgrade", "path": "system.skills.spacers-union-lore.rank",
                            "value": 1}], fh)
    heritage("Stellar Human", "Void-Touched Stellar Human", html(
        "You were born on a remote station or a long-haul vessel, far from any star's comfort. You gain low-light "
        "vision, and the cold resistance from Void-Adapted increases to your level."),
        [{"key": "Sense", "selector": "low-light-vision"},
         {"key": "Resistance", "type": "cold", "value": "max(1,ceil(@actor.level/2))"}], fh)

    afeat(t, "Stellar Lore", 1, html(
        "You know the habitats, the docks and the unwritten rules of life in space. You become trained in Acrobatics "
        "and Piloting; if you would automatically become trained in one of them, you instead become trained in a skill "
        f"of your choice. You also gain the {sys_link('feats', 'Additional Lore')} general feat for Spacer Lore."),
        [rank("acrobatics"), rank("piloting"), grant(sys_uuid("feats", "Additional Lore"))])
    afeat(t, "Microgravity Acrobat", 1, html(
        "You move through free fall the way others walk. In zero gravity, you gain a +1 circumstance bonus to "
        "Acrobatics checks and to checks to Maneuver in Flight, and you can Push Off as part of a Stride."),
        [flat("acrobatics", 1, predicate=[ZERO_G], label="Microgravity Acrobat")])
    afeat(t, "Crew Bond", 1, html(
        "Habitat life taught you that nobody survives alone. When you critically succeed at Aiding an ally, that ally "
        "also gains a +1 circumstance bonus to AC until the start of your next turn."),
        [], extra_traits=[])
    afeat(t, "Float Fighter", 5, html(
        "You fight as naturally in free fall as on a deck. In zero gravity, you gain a fly Speed equal to your land "
        "Speed (you push, drift and kick off surfaces), and you're never untethered while you can touch a surface or "
        "creature within your reach."),
        [{"key": "BaseSpeed", "selector": "fly", "value": "@actor.attributes.speed.value", "predicate": [ZERO_G]}],
        prereqs=["Microgravity Acrobat"])
    afeat(t, "Radiation-Hardened", 5, html(
        "Long exposure has toughened your cells. Your bonus to saving throws against radiation from Void-Adapted "
        "increases to +2, and when you would become drained by a radiation effect, reduce the drained value by 1."),
        [flat("saving-throw", 1, predicate=["item:trait:radiation"], label="Radiation-Hardened")])
    afeat(t, "Hull Sense", 9, html(
        "You feel the life of a ship through its decks. While you're in contact with the floor, walls or hull of a "
        "vessel or station, you gain imprecise tremorsense with a range of 30 feet."),
        [toggle("hull-sense", "Touching a hull, deck or bulkhead", default=True),
         {"key": "Sense", "selector": "tremorsense", "acuity": "imprecise", "range": 30, "predicate": ["hull-sense"]}])
    afeat(t, "Vacuum Endurance", 9, html(
        "You trained to survive a breach. You can hold your breath for up to 10 minutes, and when exposed to vacuum "
        "without environmental protection, you can act normally for 1 round per level before suffering its effects. "
        "You gain a +2 circumstance bonus to saving throws against decompression."),
        [flat("saving-throw", 2, predicate=[{"or": ["item:slug:decompression", "item:tag:decompression"]}],
              label="Vacuum Endurance")])
    afeat(t, "Void Ballet", 13, html(
        "Once per round, when you Push Off or Fly in zero gravity, that movement doesn't trigger reactions."),
        [], prereqs=["Float Fighter"], frequency="once per round")
    afeat(t, "Child of the Void", 17, html(
        "The void is your home. You always have basic environmental protections. In zero gravity your fly Speed from "
        "Float Fighter increases by 10 feet and you can't become untethered."),
        [{"key": "BaseSpeed", "selector": "fly", "value": "@actor.attributes.speed.value + 10", "predicate": [ZERO_G]}],
        prereqs=["Float Fighter"])


# =========================================================================== Enhanced Human

def enhanced(fa, fh, ff):
    t = "enhanced"
    ancestry(
        "Enhanced Human", t, 10, 25, [["str"], ["con"]], ["wis"],
        html("<em>Genetic packages and implants built bodies for war, for heavy labour and for places that kill "
             "the unmodified. Many enhanced humans were made for a purpose before they were old enough to choose it.</em>",
             "The Player's Guide built enhanced humans on the vesk for their strength, their durability, a natural "
             "weapon and their military conditioning. Here the natural weapon is an implant and the ferocity is "
             "training.",
             "<strong>Attributes</strong> Strength, Constitution, one free boost; flaw in Wisdom. "
             "<strong>Hit Points</strong> 10. <strong>Speed</strong> 25 feet. "
             "<strong>Languages</strong> Kesuun and one more common language of 2526.",
             "<strong>Character concepts</strong> military professional, security specialist, worker in a lethal "
             "environment, someone examining their own origin."),
        ["Combat Augments"], ["athletics", "intimidation"])["folder"] = fa

    feature("Combat Augments", t, html(
        "Subdermal plating and reinforced bones turn your body into a weapon. You gain an implant strike unarmed "
        "attack that deals 1d6 bludgeoning damage; it's in the brawling group and has the shove and unarmed traits.",
        "Your augments resist breakdown: you gain a +1 circumstance bonus to saving throws against effects that would "
        "make you fatigued or enfeebled."),
        [{"key": "Strike", "category": "unarmed", "damage": {"base": {"damageType": "bludgeoning", "dice": 1, "die": "d6"}},
          "group": "brawling", "label": "Implant Strike", "slug": "implant-strike", "traits": ["shove", "unarmed"],
          "img": "icons/skills/melee/unarmed-punch-fist.webp"},
         flat("saving-throw", 1, predicate=[{"or": ["inflicts:fatigued", "inflicts:enfeebled"]}], label="Combat Augments")], ff)

    heritage("Enhanced Human", "Military-Grade Enhanced Human", html(
        "Your augments came from a defence programme. Your implant strike deals 1d8 damage instead of 1d6 and gains "
        "the deadly d8 trait; you can choose slashing or bludgeoning damage each time you Strike with it."),
        [{"key": "DamageDice", "selector": "implant-strike-damage", "override": {"upgrade": True}},
         {"key": "AdjustStrike", "mode": "add", "property": "weapon-traits", "value": "deadly-d8",
          "definition": ["item:slug:implant-strike"]},
         {"key": "AdjustStrike", "mode": "add", "property": "weapon-traits", "value": "versatile-s",
          "definition": ["item:slug:implant-strike"]}], fh)
    heritage("Enhanced Human", "Labor-Frame Enhanced Human", html(
        "You were engineered for heavy work in the Belt or the canyons of Mars. You gain 12 Hit Points from your "
        "ancestry instead of 10, and your maximum and encumbered Bulk limits increase by 1."),
        [{"key": "ActiveEffectLike", "mode": "override", "path": "system.attributes.ancestryhp", "value": 12},
         {"key": "ActiveEffectLike", "mode": "add", "path": "inventory.bulk.encumberedAfterAddend", "value": 1},
         {"key": "ActiveEffectLike", "mode": "add", "path": "inventory.bulk.maxAddend", "value": 1}], fh)
    heritage("Enhanced Human", "Weapon-Mount Enhanced Human", html(
        "One of your forearms houses a hardpoint. During your daily preparations, you can mount one one-handed weapon "
        "of 1 Bulk or less on it. While mounted, the weapon can't be disarmed, you can draw or stow it as a free "
        "action, and it doesn't occupy your hand when stowed."),
        [toggle("weapon-mount", "Mounted weapon drawn")], fh)

    afeat(t, "Augment Lore", 1, html(
        "You know your own hardware and the people who build it. You become trained in Athletics and Medicine; if you "
        "would automatically become trained in one of them, you instead become trained in a skill of your choice. You "
        f"also gain the {sys_link('feats', 'Additional Lore')} general feat for Augmentation Lore."),
        [rank("athletics"), rank("medicine"), grant(sys_uuid("feats", "Additional Lore"))])
    afeat(t, "Combat Conditioning", 1, html(
        "You were drilled to keep fighting. You avoid being knocked out and remain at 1 Hit Point, and your wounded "
        "condition increases by 1."),
        [], actions="reaction", frequency="once per day",
        trigger="You would be reduced to 0 Hit Points but not immediately killed.")
    afeat(t, "Reinforced Skeleton", 1, html(
        "Your bones are laced with polymer. You gain a +1 circumstance bonus to Fortitude and Reflex DCs against "
        "attempts to Shove or Trip you, and you take no damage from falling 20 feet or less."),
        [flat(["fortitude-dc", "reflex-dc"], 1, predicate=[{"or": ["action:shove", "action:trip"]}],
              label="Reinforced Skeleton")])
    afeat(t, "Targeting Overlay", 5, html(
        "An ocular implant tags threats for you. Once per round, when you Seek, you can designate one creature you "
        "detect; your first Strike against it before the end of your turn ignores the target's lesser cover."),
        [], frequency="once per round")
    afeat(t, "Adrenal Booster", 5, html(
        "A gland implant floods you with stimulants. You gain temporary Hit Points equal to your level and a +10-foot "
        "status bonus to your Speed until the end of your next turn."),
        [], actions=1, frequency="once per hour", extra_traits=["concentrate"],
        self_effect="Effect: Adrenal Booster")
    effect("Effect: Adrenal Booster", html(f"Granted by {own_link(F, 'Adrenal Booster')}."),
           [flat("land-speed", 10, type_="status", label="Adrenal Booster"),
            {"key": "TempHP", "value": "@actor.level"}], duration=("rounds", 1, "turn-end"))
    afeat(t, "Enhanced Endurance", 9, html(
        "Your augments shrug off strain. You gain the Diehard feat. When you would become fatigued, you can attempt a "
        "DC 11 flat check; on a success, you aren't fatigued."),
        [grant(sys_uuid("feats", "Diehard"))])
    afeat(t, "Overclocked Reflexes", 9, html(
        "Your nervous system was rebuilt for speed. You gain a +1 circumstance bonus to initiative rolls, and once per "
        "encounter you can Step as a free action when you roll initiative."),
        [flat("initiative", 1, label="Overclocked Reflexes")])
    afeat(t, "Unbreakable Frame", 13, html(
        "You gain resistance to physical damage equal to half your level against the first Strike that hits you each "
        "round."),
        [{"key": "Resistance", "type": "physical", "value": "floor(@actor.level/2)", "predicate": ["first-hit-this-round"]},
         toggle("first-hit-this-round", "First Strike against you this round", default=True)])
    afeat(t, "Apex Augmentation", 17, html(
        "You represent the most advanced enhancement programme ever approved. Your implant strike gains the "
        "reach 10 feet property when you choose (extending a telescoping limb), and Combat Conditioning can be used "
        "once per hour instead of once per day."),
        [], prereqs=["Combat Conditioning"])


# =========================================================================== Cyber-Augmented Human

def cyber(fa, fh, ff):
    t = "cyber-augmented"
    ancestry(
        "Cyber-Augmented Human", t, 8, 25, [["int"], ["dex"]], ["cha"],
        html("<em>After an injury, an illness or a choice, much of your body was rebuilt in alloy and code. Your neural "
             "interface is not an accessory: it is the way you think.</em>",
             "The Player's Guide built cyber-augmented humans on the android because both are reconstructed bodies "
             "with direct digital connection, a talent for technology and emotions processed through systems. This "
             "ancestry keeps those reasons and stays human.",
             "<strong>Attributes</strong> Intelligence, Dexterity, one free boost; flaw in Charisma. "
             "<strong>Hit Points</strong> 8. <strong>Speed</strong> 25 feet. <strong>Low-light vision</strong>. "
             "<strong>Languages</strong> Kesuun and one more common language of 2526.",
             "<strong>Character concepts</strong> systems specialist, hacker, someone rebuilt after an accident, "
             "deep-cover operative."),
        ["Neural Uplink", "Augmented Body", "Flat Affect"], ["computers", "crafting"],
        vision="low-light-vision")["folder"] = fa

    feature("Neural Uplink", t, html(
        f"You interface with technology by thought. You gain a +1 circumstance bonus to Computers checks to "
        f"{act('Hack')} and to {act('Access Infosphere')}, and you can Interact with a networked device within 30 feet "
        "as if you were touching it."),
        [flat("computers", 1, predicate=[{"or": ["action:hack", "action:access-infosphere"]}], label="Neural Uplink")], ff)
    feature("Augmented Body", t, html(
        "Your rebuilt body is resistant to biological threats. You gain a +1 circumstance bonus to saving throws "
        "against diseases and poisons."),
        [flat("saving-throw", 1, predicate=[{"or": ["item:trait:disease", "item:trait:poison"]}], label="Augmented Body")], ff)
    feature("Flat Affect", t, html(
        "Your emotions pass through a filter before they reach your face. You gain a +1 circumstance bonus to saving "
        "throws against emotion effects, and creatures take a –2 circumstance penalty to Sense Motive checks against you."),
        [flat("saving-throw", 1, predicate=["item:trait:emotion"], label="Flat Affect")], ff)

    heritage("Cyber-Augmented Human", "Reconstructed Cyber-Augmented Human", html(
        "Most of your body was replaced after catastrophic trauma. You gain 10 Hit Points from your ancestry instead of "
        f"8 and the {sys_link('feats', 'Diehard')} feat."),
        [{"key": "ActiveEffectLike", "mode": "override", "path": "system.attributes.ancestryhp", "value": 10},
         grant(sys_uuid("feats", "Diehard"))], fh)
    heritage("Cyber-Augmented Human", "Deep-Interface Cyber-Augmented Human", html(
        "Your interface runs deep into your cortex. You become trained in Computers (or a skill of your choice if you "
        "already were). At 5th level, you become an expert in Computers."),
        [rank("computers", "ternary(gte(@actor.level,5),2,1)")], fh)
    heritage("Cyber-Augmented Human", "Firewalled Cyber-Augmented Human", html(
        "Hardened partitions protect your mind. You gain mental resistance equal to half your level (minimum 1), and "
        "a +1 circumstance bonus to saving throws against effects with the linguistic or mental trait that would "
        "control your actions."),
        [{"key": "Resistance", "type": "mental", "value": "max(1,floor(@actor.level/2))"},
         flat("saving-throw", 1, predicate=["item:trait:mental", {"or": ["inflicts:controlled", "inflicts:confused"]}],
              label="Firewalled")], fh)

    afeat(t, "Augmented Lore", 1, html(
        "You know your hardware and the industry that builds it. You become trained in Computers and Crafting; if you "
        "would automatically become trained in one of them, you instead become trained in a skill of your choice. You "
        f"also gain the {sys_link('feats', 'Additional Lore')} general feat for Consciousness Technology Lore."),
        [rank("computers"), rank("crafting"), grant(sys_uuid("feats", "Additional Lore"))])
    afeat(t, "Silent Channel", 1, html(
        "You can send text to anyone with a neural interface or comm unit within 1 mile without making a sound. This "
        "communication has the subtle trait for you."), [])
    afeat(t, "Diagnostic Subroutine", 1, html(
        "Your interface monitors your vitals and repairs. You gain a +1 circumstance bonus to Medicine checks to "
        "Treat Wounds on yourself and to Crafting checks to Repair your own gear."),
        [flat(["medicine", "crafting"], 1, predicate=[{"or": ["action:treat-wounds", "action:repair"]}],
              label="Diagnostic Subroutine")])
    afeat(t, "Predictive Processing", 5, html(
        "Your co-processor models the next few seconds. When you roll initiative, you can roll twice and take the "
        "higher result. This is a fortune effect."),
        [toggle("predictive-processing", "Use Predictive Processing on this initiative"),
         {"key": "RollTwice", "selector": "initiative", "keep": "higher", "predicate": ["predictive-processing"]}], frequency="once per hour",
        extra_traits=["fortune"])
    afeat(t, "Neural Firewall", 5, html(
        "You gain a +2 circumstance bonus to saving throws against effects that would make you glitching or that "
        "target your implants and cybernetics."),
        [flat("saving-throw", 2, predicate=[{"or": ["inflicts:glitching", "item:tag:cybernetics"]}],
              label="Neural Firewall")])
    afeat(t, "Remote Override", 9, html(
        f"You reach into a device through your interface. You attempt to {act('Hack')} a device within 60 feet "
        "without needing to touch it or have a hacking toolkit, though a critical failure also makes you "
        f"{cond('Stupefied', 'stupefied 1')} for 1 minute."),
        [], actions=2, extra_traits=["concentrate"], prereqs=["trained in Computers"])
    afeat(t, "Backup Instance", 9, html(
        "A recent backup of your mind keeps you anchored. Once per day, when you fail a saving throw against an effect "
        "that would make you confused, controlled or stupefied, you can reroll the saving throw and use the second "
        "result. This is a fortune effect."),
        [], actions="free", frequency="once per day", extra_traits=["fortune"],
        trigger="You fail a saving throw against an effect that would make you confused, controlled or stupefied.")
    afeat(t, "Distributed Mind", 13, html(
        "Parts of your cognition run on external nodes. You can Sustain one effect each turn as a free action, once "
        "per round."),
        [], frequency="once per round")
    afeat(t, "Full Integration", 17, html(
        "The line between you and your systems is gone. You're permanently quickened while you're in a networked "
        "environment; you can use the extra action only to Interact with a device, Hack or Access Infosphere."),
        [toggle("networked-environment", "In a networked environment", default=True)])


# =========================================================================== Martian Human

def martian(fa, fh, ff):
    t = "martian"
    ancestry(
        "Martian Human", t, 8, 30, [["cha"], ["int"]], ["con"],
        html("<em>Born under Mars' 0.38 g, Martians grow tall and lean, and they carry the pride of a world that turned "
             "a dead desert into oceans. Increasingly, they ask why Earth still governs them.</em>",
             "The Player's Guide built Martian humans on the lashunta because both are tall, culturally proud and "
             "scholarly, and their bodies reflect the world that shaped them. Here, that world is low gravity.",
             "<strong>Attributes</strong> Charisma, Intelligence, one free boost; flaw in Constitution. "
             "<strong>Hit Points</strong> 8. <strong>Speed</strong> 30 feet (25 feet in standard or high gravity). "
             "<strong>Languages</strong> Kesuun and one more common language of 2526 (typically Huǒxīnghuà or "
             "Ummah'Rim).",
             "<strong>Character concepts</strong> Martian settler, independence advocate, terraformation specialist, "
             "someone bridging Martian and Solar identity."),
        ["Low-Gravity Frame"], ["diplomacy", "society"])["folder"] = fa

    feature("Low-Gravity Frame", t, html(
        "Your long-limbed body evolved for Mars. Your Speed is 30 feet, but you take a –5-foot penalty to all Speeds in "
        "standard (1 g) or high gravity. You gain a +1 circumstance bonus to Athletics checks to High Jump and Long "
        "Jump, and in low gravity you can Leap 5 feet farther."),
        [flat("all-speeds", -5, type_="untyped", predicate=[{"or": [STANDARD_G, HIGH_G]}], label="Low-Gravity Frame"),
         flat("athletics", 1, predicate=[{"or": ["action:high-jump", "action:long-jump"]}], label="Low-Gravity Frame")], ff)

    heritage("Martian Human", "Dome-Born Martian Human", html(
        "You grew up in a pressurised dome where politics happens in the corridors. You become trained in Society and "
        f"gain the {sys_link('feats', 'Group Impression')} skill feat."),
        [rank("society"), grant(sys_uuid("feats", "Group Impression"))], fh)
    heritage("Martian Human", "Canyon-Born Martian Human", html(
        "You come from the mining towns of Valles Marineris, where bodies are built by work. You gain 10 Hit Points "
        "from your ancestry instead of 8, and a +1 circumstance bonus to Athletics checks to Force Open, Shove or Trip."),
        [{"key": "ActiveEffectLike", "mode": "override", "path": "system.attributes.ancestryhp", "value": 10},
         flat("athletics", 1, predicate=[{"or": ["action:force-open", "action:shove", "action:trip"]}],
              label="Canyon-Born")], fh)
    heritage("Martian Human", "Highland Martian Human", html(
        "You were raised on Tharsis or near the Spire, under a thin sky and an immense horizon. You gain low-light "
        "vision and a +1 circumstance bonus to Perception checks to Seek creatures or objects more than 30 feet away."),
        [{"key": "Sense", "selector": "low-light-vision"},
         toggle("highland-far-seek", "Seeking something more than 30 feet away"),
         flat("perception", 1, predicate=["action:seek", "highland-far-seek"], label="Highland")], fh)

    afeat(t, "Martian Lore", 1, html(
        "You know Mars, its domes and its politics. You become trained in Diplomacy and Society; if you would "
        "automatically become trained in one of them, you instead become trained in a skill of your choice. You also "
        f"gain the {sys_link('feats', 'Additional Lore')} general feat for Mars Lore."),
        [rank("diplomacy"), rank("society"), grant(sys_uuid("feats", "Additional Lore"))])
    afeat(t, "Red Planet Pride", 1, html(
        "Your conviction steadies you. You gain a +1 circumstance bonus to saving throws against fear effects, and to "
        "Will DC against attempts to Coerce or Demoralize you."),
        [flat("saving-throw", 1, predicate=["item:trait:fear"], label="Red Planet Pride"),
         flat("will-dc", 1, predicate=[{"or": ["action:coerce", "action:demoralize"]}], label="Red Planet Pride")])
    afeat(t, "Long Stride", 1, html(
        "You learned to move efficiently in any gravity. You ignore the –5-foot penalty from Low-Gravity Frame when you "
        "Stride or Step as your first action on your turn."),
        [])
    afeat(t, "Dust-Storm Survivor", 5, html(
        "You crossed the surface during the great storms. You gain a +1 circumstance bonus to saving throws against "
        "inhaled and environmental effects, and you ignore concealment caused by dust, smoke or fog for creatures "
        "within 10 feet."),
        [flat("saving-throw", 1, predicate=[{"or": ["item:trait:inhaled", "item:trait:environmental"]}],
              label="Dust-Storm Survivor")])
    afeat(t, "Independence Network", 5, html(
        "You have friends in the Mars Independence Network. Once per day while on Mars or in a Martian community "
        "elsewhere, you can call on a contact for a safehouse for one night, a forged pass or a rumour; the GM "
        "determines what is available."),
        [], frequency="once per day")
    afeat(t, "Thin-Air Lungs", 9, html(
        "You can breathe thin atmospheres that would suffocate others, and you can hold your breath for 5 minutes. "
        "You aren't fatigued by high altitude."), [])
    afeat(t, "Gravity Shift", 9, html(
        "You adapt quickly to changes in gravity. You no longer take the speed penalty from Low-Gravity Frame, and you "
        "don't become untethered in zero gravity as long as you have one free hand."),
        [{"key": "ActiveEffectLike", "mode": "override", "path": "flags.darkstar-campaign-setting.gravityShift",
          "value": True},
         flat("all-speeds", 5, type_="untyped", predicate=[{"or": [STANDARD_G, HIGH_G]}], label="Gravity Shift")],
        prereqs=["Long Stride"])
    afeat(t, "Voice of Mars", 13, html(
        "When you speak for Mars, others listen. You can Make an Impression on up to 10 creatures at once in "
        "1 minute, and creatures that share your cause are at least indifferent to you."),
        [], prereqs=["Martian Lore"])
    afeat(t, "Spire Walker", 17, html(
        "You have stood on the apex of the Spire. You gain a fly Speed equal to your land Speed in low gravity, and "
        "you can't be frightened while you can see the sky."),
        [{"key": "BaseSpeed", "selector": "fly", "value": "@actor.attributes.speed.value", "predicate": [LOW_G]}])

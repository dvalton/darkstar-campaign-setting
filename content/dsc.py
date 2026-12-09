"""DSC Field Agent Guide: archetypes, class feats, spells, weapons, effects.

Faithful to the guide's text, with these conversions to SF2e terms:
  Mysticism -> Occultism, Physical Science -> Crafting, Analyze Data -> Access Infosphere,
  Identify a Creature -> Recall Knowledge, "stellar mode / fully attuned" -> SF2e solarian attunement,
  Abjuration/Divination traits (removed by the remaster) -> no school trait.
Feats at 12th level and above are new: the guide covers levels 6–10 and the campaign runs to 20.
"""
from lib import (base, feat, effect, html, header, flat, toggle, rank, grant, note, own_uuid, own_link,
                 sys_link, sys_uuid, act, cond, folder, slug, FREQ)

F = "darkstar-feats"
S = "darkstar-spells"
E = "darkstar-equipment"
FX = "darkstar-effects"
ZERO_G = "environment:gravity:zero"


def action_item(name, actions, desc, traits=(), rules=(), trigger=None, frequency=None, self_effect=None, fld=None):
    if actions in ("reaction", "free"):
        at, n = actions, None
    else:
        at, n = "action", actions
    system = {"actionType": {"value": at}, "actions": {"value": n}, "category": "offensive",
              "description": {"value": header(trigger=trigger, frequency=frequency) + desc},
              "rules": list(rules), "traits": {"value": list(traits)}}
    if frequency:
        system["frequency"] = {"max": 1, "per": FREQ[frequency]}
    if self_effect:
        system["selfEffect"] = {"name": self_effect, "uuid": own_uuid(FX, self_effect)}
    return base(F, name, "action", system, folder=fld)


def arch(fld, name, level, desc, rules=(), dedication=False, prereqs=None, archetype="", skill_feat=False, **kw):
    traits = ["archetype", "dedication"] if dedication else ["archetype"]
    if skill_feat:
        traits.append("skill")
    pre = prereqs if prereqs is not None else ([] if dedication else [f"{archetype} Dedication"])
    if dedication:
        desc += html("---", f"<strong>Special</strong> You can't select another dedication feat until you have gained "
                            f"two other feats from the {archetype} archetype.")
    if skill_feat:
        desc += html("<strong>Special</strong> This feat is also a skill feat: you can take it in place of a skill feat.")
    return feat(F, name, level, "skill" if skill_feat else "class", traits, desc, rules=list(rules), prereqs=pre,
                folder=fld, **kw)


EXPERT_AT_7 = "ternary(gte(@actor.level,7),2,1)"


def training(skills, flag):
    """Dedication training: one skill (or a choice of skills), trained, expert at 7th level."""
    if len(skills) == 1:
        return [rank(skills[0], EXPERT_AT_7)]
    return [{"key": "ChoiceSet", "flag": flag, "prompt": "Choose a skill to become trained in",
             "choices": [{"label": sk.capitalize(), "value": sk} for sk in skills]},
            {"key": "ActiveEffectLike", "mode": "upgrade", "path": f"system.skills.{{item|flags.pf2e.rulesSelections.{flag}}}.rank",
             "value": EXPERT_AT_7}]


def training_text(skills):
    names = " or ".join(sk.capitalize() for sk in skills) if len(skills) < 3 else \
        ", ".join(sk.capitalize() for sk in skills[:-1]) + f" or {skills[-1].capitalize()}"
    lead = f"You become trained in {names}" + (" (your choice)" if len(skills) > 1 else "")
    return (f"{lead}; if you were already trained, you become trained in another skill of your choice. At 7th level, "
            "you become an expert in the skill this feat trained.")


def build():
    root = folder(F, "DSC Archetypes", sort=2)
    cf = folder(F, "Class Feats", sort=3)
    ef = folder(FX, "DSC", sort=1)
    courier(folder(F, "Black File Courier", parent=root), ef)
    null_breach(folder(F, "Null-Breach Specialist", parent=root), ef)
    pattern(folder(F, "Pattern Analyst", parent=root), ef)
    vanguard(folder(F, "Vanguard Interdictor", parent=root), ef)
    class_feats(cf, ef)
    spells(ef)
    weapons()


# =========================================================================== Black File Courier

CARGO = "mission-cargo"


def courier(fld, ef):
    A = "Black File Courier"
    action_item("Hand-Off", 1, html(
        "You Interact to pass an item of 1 Bulk or less that you're holding to an adjacent ally who has a hand free, or "
        "to take such an item from an adjacent ally who's willing to give it. This Interact doesn't trigger reactions.",
        "Until the start of your next turn, attempts to identify the item at a glance, notice that it's unusual, or "
        f"{act('Recall Knowledge')} about its significance take a –2 circumstance penalty."),
        traits=["manipulate"], fld=fld)
    arch(fld, "Black File Courier Dedication", 2, html(
        "<em>Black File Couriers move sensitive data, biological samples, restricted devices and living witnesses "
        "through unstable environments, trained in chain of custody, low-signature movement and denial of hostile "
        "interpretation.</em>",
        training_text(["stealth"]),
        f"You gain the {own_link(F, 'Hand-Off')} action.",
        f"While carrying 1 Bulk or less of mission-critical gear (the mission cargo), you gain a +1 circumstance bonus "
        f"to checks to {act('Conceal an Object')}, to {act('Create a Diversion')} involving carried cargo, and to "
        f"{act('Sneak')}."),
        [*training(["stealth"], "courierSkill"), grant(own_uuid(F, "Hand-Off")),
         toggle(CARGO, "Carrying the mission cargo (1 Bulk or less of mission-critical gear)"),
         flat(["stealth", "deception"], 1, predicate=[CARGO, {"or": ["action:conceal-an-object", "action:create-a-diversion", "action:sneak"]}],
              label="Black File Courier")],
        dedication=True, prereqs=["trained in Computers or Thievery"], archetype=A)
    arch(fld, "Compartment Case", 4, html(
        "During your daily preparations, designate a reinforced case, courier sling or sealable container you're "
        "carrying. You can store up to 2 Bulk of items in it. Casual inspection and non-specialized scans take a –2 "
        "circumstance penalty to detect those items. As a 1-minute activity, you can lock the container; opening it "
        "without your permission requires a successful Thievery or Computers check against your class DC.",
        "Once per round, you can Interact to draw an item from the case as a free action.",
        "At 18th level, the case holds 4 Bulk, non-specialized scans can't detect its contents at all, and a "
        "specialized scan reveals them only if its check result meets or exceeds your class DC."),
        archetype=A, skill_feat=True)
    arch(fld, "Seal the Record", 4, html(
        "When you succeed at a Computers or Thievery check to encrypt, erase, disable or spoof records tied to your "
        "current mission, you get a critical success instead. If you already critically succeeded, the time required "
        "is halved."),
        [toggle("seal-the-record", "Encrypting, erasing, disabling or spoofing mission records"),
         {"key": "AdjustDegreeOfSuccess", "selector": ["computers", "thievery"], "predicate": ["seal-the-record"],
          "adjustment": {"success": "one-degree-better"}}], archetype=A, skill_feat=True)
    arch(fld, "Ghost Transit", 6, html(
        "When you roll Stealth or Deception for initiative, at the start of your first turn you and one ally adjacent "
        f"to you can each {act('Step')} or {act('Stride')} as a free action. You don't need to act before your "
        "enemies to do so."),
        [note("initiative", "<strong>Ghost Transit</strong> If you rolled Stealth or Deception, at the start of your "
              "first turn you and one adjacent ally can each Step or Stride as a free action.")], archetype=A)
    arch(fld, "Cutout Network", 8, html(
        "During an urban, station or settlement mission, you declare that you prepared a cutout contact or dead-drop "
        "chain in advance. The GM determines the exact form, but it can do one of the following without a roll: hold "
        "a Small or smaller package for up to 24 hours, relay a brief secure message, or provide a temporary civilian "
        "route that bypasses one obvious checkpoint.",
        "At 12th level, your chains run deeper: you can use Cutout Network twice per day, the package can be Medium or "
        "smaller, and the civilian route can bypass up to two obvious checkpoints."),
        frequency="once per day", archetype=A, skill_feat=True)
    arch(fld, "Slip the Net", 10, html(
        f"You {act('Stride')} twice. If you're carrying the mission cargo, this movement doesn't trigger reactions, and "
        "you can move through the space of one enemy during it."),
        actions=2, archetype=A)
    arch(fld, "Cover the Package", 12, html(
        "You put yourself between the shot and the cargo. You become the target of the triggering Strike instead of "
        "your ally. If you aren't a valid target for it, this reaction has no effect."),
        actions="reaction", trigger="An ally adjacent to you who is carrying the mission cargo is targeted by a Strike.",
        archetype=A)
    arch(fld, "Ghost Protocol", 14, html(
        "Once per day, you scrub a team from the system. For 1 hour, you and up to five allies don't appear on "
        "automated surveillance, sensors or logs that aren't actively operated by a creature, and creatures take a "
        "–2 circumstance penalty to checks to find you through records, cameras or transit data."),
        frequency="once per day", prereqs=["Seal the Record"], archetype=A)
    arch(fld, "Package Secured", 18, html(
        f"The cargo doesn't stay behind. You {act('Stride')} up to your Speed to the cargo, {act('Interact')} to take "
        f"it, and {act('Stride')} up to your Speed again. None of this movement triggers reactions."),
        actions="reaction", frequency="once per day",
        trigger="You or an ally within 30 feet who is carrying the mission cargo is reduced to 0 Hit Points.",
        archetype=A)


# =========================================================================== Null-Breach Specialist

def null_breach(fld, ef):
    A = "Null-Breach Specialist"
    env = {"or": ["item:trait:environmental", "environmental-hazard"]}
    arch(fld, "Null-Breach Specialist Dedication", 2, html(
        "<em>Null-Breach Specialists are trained for shipboard entries, failed habitats, decompression zones, radiation "
        "wash and collapsed infrastructure, where the environment is as dangerous as the opposition.</em>",
        training_text(["athletics", "piloting"]),
        "You gain a +1 circumstance bonus to checks and saving throws against environmental hazards caused by vacuum, "
        "decompression, failing gravity, radiation leaks or unstable architecture. You also reduce forced movement "
        "caused by such hazards by 5 feet."),
        [*training(["athletics", "piloting"], "nullBreachSkill"),
         toggle("environmental-hazard", "Facing an environmental hazard (vacuum, decompression, gravity, radiation, collapse)"),
         flat(["saving-throw", "skill-check"], 1, predicate=[env], label="Null-Breach Specialist")],
        dedication=True, prereqs=["trained in Athletics or Piloting"], archetype=A)
    arch(fld, "Hull-Walker", 4, html(
        "You gain a climb Speed equal to half your Speed while in zero gravity, on compromised surfaces or on a "
        "vessel's exterior. If you already have a climb Speed, it increases by 10 feet in those situations.",
        "In zero gravity, you aren't untethered while you're in contact with a surface: a hull, wall, deck or ceiling."),
        [toggle("hull-walker", "Zero gravity, compromised surface or vessel exterior"),
         {"key": "BaseSpeed", "selector": "climb", "value": "floor(@actor.attributes.speed.value/2)",
          "predicate": [{"or": ["hull-walker", ZERO_G]}]}], archetype=A)
    arch(fld, "Emergency Sealant Drill", 6, html(
        f"You attempt to {act('Disable a Device')} against an environmental hazard adjacent to you (a breach, failing "
        "seal, venting line or similar), using Crafting or Athletics instead of Thievery, with a +2 circumstance bonus. "
        "On a success, the hazard also can't act or deal damage on its next turn, in addition to the normal progress "
        "toward disabling it.",
        "The door, panel, hatch or console you sealed gains a +2 circumstance bonus to AC and saving throws until the "
        "end of the encounter."),
        [toggle("sealant-drill", "Emergency Sealant Drill"),
         flat(["crafting", "athletics"], 2, predicate=["sealant-drill"], label="Emergency Sealant Drill")],
        actions=2, archetype=A)
    arch(fld, "Ignore the Sirens", 8, html(
        "While in an area affected by alarms, emergency lighting, smoke, decompression, low gravity or lockdown "
        "warnings, you gain a +1 status bonus to Perception and initiative, and the flat check to target a creature "
        "that's concealed by those effects is DC 3 for you instead of DC 5."),
        [toggle("sirens", "Alarms, emergency lighting, smoke, decompression, low gravity or lockdown"),
         flat(["perception", "initiative"], 1, type_="status", predicate=["sirens"], label="Ignore the Sirens")],
        archetype=A)
    arch(fld, "Hard Insertion", 10, html(
        "When you Force Open, Leap, Fly or Pilot through a breach, a forced door or a hazard, you gain a +2 "
        "circumstance bonus to the relevant check. Whatever the result, one ally within 30 feet can Stride up to half "
        "their Speed as a reaction to follow you in."),
        [toggle("hard-insertion", "Going through a breach, forced door or hazard"),
         flat(["athletics", "acrobatics", "piloting"], 2, predicate=["hard-insertion"], label="Hard Insertion")],
        archetype=A)
    effect("Effect: Breach Anchor", html(
        f"Granted by {own_link(F, 'Breach Anchor')} while adjacent to the specialist. +1 circumstance bonus to checks "
        "and saving throws against environmental hazards."),
        [toggle("environmental-hazard", "Facing an environmental hazard", default=True),
         flat(["saving-throw", "skill-check"], 1, predicate=["environmental-hazard"], label="Breach Anchor")],
        duration=("unlimited", -1, "turn-start"), folder=ef)
    arch(fld, "Breach Anchor", 12, html(
        "You and allies adjacent to you can't be moved by decompression, explosive venting or failing gravity unless "
        "you choose to be, and you can attach or release a tether as a free action once per round. Allies adjacent to "
        "you also gain your dedication's +1 circumstance bonus against environmental hazards. "
        f"{own_link(FX, 'Effect: Breach Anchor')}"), archetype=A, prereqs=["Hull-Walker"])
    arch(fld, "Vacuum Combatant", 14, html(
        "You have fought in more breaches than most soldiers have seen. In zero gravity you don't become clumsy or "
        "off-guard from being untethered, and you gain a +1 circumstance bonus to attack rolls in zero gravity and in "
        "areas with failing atmosphere."),
        [toggle("failing-atmosphere", "Area with failing atmosphere"),
         flat("attack-roll", 1, predicate=[{"or": [ZERO_G, "failing-atmosphere"]}], label="Vacuum Combatant")],
        archetype=A)
    arch(fld, "Last Seal", 18, html(
        "Emergency Sealant Drill takes you 1 action instead of 2. Once per day, when you use it, you can disable the "
        "hazard completely instead of rolling, if the hazard's level is equal to or lower than yours."),
        prereqs=["Emergency Sealant Drill"], archetype=A)


# =========================================================================== Pattern Analyst

def pattern(fld, ef):
    A = "Pattern Analyst"
    arch(fld, "Pattern Analyst Dedication", 2, html(
        "<em>Pattern Analysts bridge field work and signal review. They correlate fragments, identify false narratives "
        "and produce action from partial evidence before a room has reached consensus.</em>",
        training_text(["computers", "occultism", "crafting"]),
        f"Once per scene, when you attempt to {act('Recall Knowledge')}, {act('Seek')} or "
        f"{act('Access Infosphere')} related to a clue, transmission, scene or device, you gain a +1 circumstance bonus "
        "to the roll. On a success, you also gain one additional narrow but useful inference chosen by the GM."),
        [*training(["computers", "occultism", "crafting"], "patternSkill"),
         toggle("pattern-analyst", "Use Pattern Analyst (once per scene)"),
         flat(["skill-check", "perception"], 1,
              predicate=["pattern-analyst", {"or": ["action:recall-knowledge", "action:seek", "action:access-infosphere"]}],
              label="Pattern Analyst")],
        dedication=True, prereqs=["trained in Computers, Occultism or Crafting"], archetype=A)
    arch(fld, "Baseline Deviation", 4, html(
        "You can attempt a Perception check in place of a specialized analysis skill or Lore to determine whether a "
        "scene, object or transmission has been manipulated. On a success, you know it isn't normal, even if you don't "
        "yet know how it was altered."), archetype=A, skill_feat=True)
    effect("Effect: Read the Pattern", html(
        f"Granted by {own_link(F, 'Read the Pattern')}. +1 circumstance bonus to saving throws against the read "
        "creature's or hazard's effects until the start of the analyst's next turn."),
        [toggle("read-the-pattern", "The save is against the read target", default=True),
         flat("saving-throw", 1, predicate=["read-the-pattern"], label="Read the Pattern")],
        duration=("rounds", 1, "turn-start"), folder=ef)
    effect("Effect: Read the Pattern (Critical)", html(
        f"Granted by {own_link(F, 'Read the Pattern')} on a critical success, or a success with "
        f"{own_link(F, 'Predictive Model')}. +1 circumstance bonus to saving throws against the read target's effects "
        "and to AC against its attacks until the start of the analyst's next turn."),
        [toggle("read-the-pattern", "Against the read target", default=True),
         flat(["saving-throw", "ac"], 1, predicate=["read-the-pattern"], label="Read the Pattern")],
        duration=("rounds", 1, "turn-start"), folder=ef)
    arch(fld, "Read the Pattern", 6, html(
        f"You {act('Recall Knowledge')} about a creature or hazard you can see, reading how it's about to act.",
        "<ul><li><strong>Critical Success</strong> As success, and your allies also gain a +1 circumstance bonus to AC "
        f"against the target's attacks. {own_link(FX, 'Effect: Read the Pattern (Critical)')}</li>"
        "<li><strong>Success</strong> Until the start of your next turn, you and your allies gain a +1 circumstance "
        f"bonus to saving throws against the target's effects. {own_link(FX, 'Effect: Read the Pattern')}</li>"
        "<li><strong>Failure</strong> No effect.</li></ul>"),
        [toggle("reading-the-pattern", "Next Recall Knowledge is Read the Pattern", removeAfterRoll=True)],
        actions=1, frequency="once per round", archetype=A)
    arch(fld, "Correlate Evidence", 8, html(
        "<strong>Frequency</strong> once per day for each subject",
        "After 10 minutes studying two or more clues, witness accounts or data fragments tied to the same subject, ask "
        "the GM one of the following questions. The GM answers truthfully, though the answer can be brief or incomplete.",
        "<ul><li>Which of these is the deliberate lie?</li><li>What important connection are we overlooking?</li>"
        "<li>What kind of event best explains all of this?</li></ul>"), archetype=A, skill_feat=True)
    effect("Effect: Controlled Briefing", html(
        f"Granted by {own_link(F, 'Controlled Briefing')}. +2 status bonus to initiative in the first encounter tied to "
        "the briefed subject (remove that bonus after rolling it) and +1 status bonus to Recall Knowledge about the "
        "subject until the end of the day."),
        [toggle("briefing-initiative", "First encounter tied to the briefed subject", default=True),
         flat("initiative", 2, type_="status", predicate=["briefing-initiative"], label="Controlled Briefing"),
         flat("skill-check", 1, type_="status", predicate=["action:recall-knowledge"], label="Controlled Briefing")],
        duration=("days", 1, "turn-start"), folder=ef)
    arch(fld, "Controlled Briefing", 10, html(
        "You spend 1 minute briefing allies on a target, scene or mission. Choose up to four willing creatures. Each "
        "gains a +2 status bonus to initiative in the first encounter tied to that subject, and a +1 status bonus to "
        f"Recall Knowledge about it until the end of the day. {own_link(FX, 'Effect: Controlled Briefing')}"),
        archetype=A)
    arch(fld, "Narrative Collapse", 12, html(
        "Once per day, after using Correlate Evidence, the GM also tells you one exploitable weakness, fear or "
        "dependency of the subject. Your next check to Sense Motive, Recall Knowledge or Influence against the subject "
        "that day gains a +2 circumstance bonus."), frequency="once per day", prereqs=["Correlate Evidence"],
        archetype=A)
    arch(fld, "Predictive Model", 14, html(
        "When you use Read the Pattern and succeed, you get the effect of a critical success instead."),
        [{"key": "AdjustDegreeOfSuccess", "selector": "skill-check", "predicate": ["reading-the-pattern", "action:recall-knowledge"],
          "adjustment": {"success": "one-degree-better"}}],
        prereqs=["Read the Pattern"], archetype=A)
    arch(fld, "Total Picture", 18, html(
        "Correlate Evidence takes you 1 minute instead of 10, and each time you use it you can ask two of its "
        "questions instead of one."), prereqs=["Correlate Evidence"], archetype=A)


# =========================================================================== Vanguard Interdictor

def vanguard(fld, ef):
    A = "Vanguard Interdictor"
    arch(fld, "Vanguard Interdictor Dedication", 2, html(
        "<em>Vanguard Interdictors are front-line combat agents trained to hold extraction lanes, dominate confined "
        "ground and force hostile movement into bad choices.</em>",
        training_text(["athletics", "intimidation"]),
        "When you're adjacent to a creature, that creature takes a –5-foot circumstance penalty to Speeds it uses to "
        "move away from you. This penalty doesn't stack with other penalties to movement from the same trigger.",
        f"You also gain a +1 circumstance bonus to checks to {act('Grapple')}, {act('Shove')} or {act('Force Open')} "
        "in enclosed spaces such as corridors, lifts, airlocks, catwalks, or rooms no larger than a 20-foot burst."),
        [*training(["athletics", "intimidation"], "vanguardSkill"),
         toggle("enclosed-space", "In an enclosed space (corridor, lift, airlock, catwalk, small room)"),
         flat("athletics", 1, predicate=["enclosed-space", {"or": ["action:grapple", "action:shove", "action:force-open"]}],
              label="Vanguard Interdictor")],
        dedication=True, prereqs=["trained in Athletics or Intimidation"], archetype=A)
    effect("Effect: Hold the Threshold", html(
        f"Granted by {own_link(F, 'Hold the Threshold')}. Standard cover (+2 circumstance bonus to AC) against attacks "
        "that pass through the Vanguard's position, until the Vanguard moves."),
        [toggle("hold-the-threshold", "The attack passes through the Vanguard's position", default=True),
         flat("ac", 2, predicate=["hold-the-threshold"], label="Cover (Hold the Threshold)")],
        duration=("unlimited", -1, "turn-start"), folder=ef)
    arch(fld, "Hold the Threshold", 4, html(
        f"When you {act('Take Cover')} adjacent to a doorway, hatch, gantry rail or similar narrow passage, allies "
        "behind you gain standard cover (+2 circumstance bonus to AC) against attacks that pass through your position, "
        f"until you move. {own_link(FX, 'Effect: Hold the Threshold')}"), archetype=A)
    effect("Effect: Shock Entry", html(
        f"Granted by {own_link(F, 'Shock Entry')}. –1 circumstance penalty to attack rolls until the start of its next turn."),
        [flat("attack-roll", -1, label="Shock Entry")], duration=("rounds", 1, "turn-start"), folder=ef)
    arch(fld, "Shock Entry", 6, html(
        f"Once per turn, after you {act('Stride')} at least 10 feet, the target of your next Strike that turn is "
        f"{cond('Off-Guard', 'off-guard')} against it. If that Strike hits, the target also takes a –1 circumstance "
        f"penalty to attack rolls until the start of its next turn. {own_link(FX, 'Effect: Shock Entry')}"),
        [toggle("shock-entry", "Strode at least 10 feet this turn (next Strike only)", removeAfterRoll=True),
         {"key": "EphemeralEffect", "selectors": ["strike-attack-roll"], "uuid": sys_uuid("conditions", "Off-Guard"),
          "affects": "target", "predicate": ["shock-entry"]}], archetype=A)
    arch(fld, "Extraction Wall", 8, html(
        f"You {act('Stride')} up to half your Speed toward that enemy. If you end adjacent to it, your ally's movement "
        "doesn't trigger reactions from that enemy."),
        actions="reaction", trigger="An ally within 15 feet uses a move action to leave an enemy's reach.", archetype=A)
    arch(fld, "Dominant Position", 10, html(
        "While you're adjacent to at least one enemy and at least one ally is behind you relative to that enemy, you "
        "gain resistance equal to half your level against physical damage from that enemy's first successful Strike "
        "each round."),
        [toggle("dominant-position", "This is the enemy's first successful Strike this round (adjacent, ally behind you)",
                removeAfterRoll=True),
         {"key": "Resistance", "type": "physical", "value": "floor(@actor.level/2)", "predicate": ["dominant-position"]}],
        archetype=A)
    arch(fld, "Lane Keeper", 12, html(
        "Squares adjacent to you are difficult terrain for enemies, and an enemy that starts its turn adjacent to you "
        "can't Step away from you unless it first succeeds at an Acrobatics check against your class DC."),
        prereqs=["Hold the Threshold"], archetype=A)
    arch(fld, "Breach Breaker", 14, html(
        "When you successfully Shove an enemy, you can push it up to 10 feet farther than normal; on a critical "
        "success it's also knocked prone. You can follow it as normal for the extra distance. If the enemy is pushed "
        "into a wall, an obstacle or another creature, it takes bludgeoning damage equal to your level."),
        [note("athletics", "<strong>Breach Breaker</strong> Push up to 10 feet farther; prone on a critical success; "
              "if it hits a wall, obstacle or creature, bludgeoning damage equal to your level.",
              predicate=["action:shove"], outcome=["success", "criticalSuccess"])],
        prereqs=["Vanguard Interdictor Dedication"], archetype=A)
    arch(fld, "Immovable Interdictor", 18, html(
        "You can't be moved against your will unless the effect's counteract rank or level is higher than yours. Once "
        "per round, when an enemy adjacent to you leaves a square within your reach, you can Strike it as a reaction."),
        prereqs=["Dominant Position"], archetype=A)


# =========================================================================== class feats

def class_feats(cf, ef):
    def cfeat(cls, name, level, desc, rules=(), **kw):
        return feat(F, name, level, "class", [cls.lower()] + kw.pop("extra", []), desc, rules=list(rules),
                    folder=cf, **kw)

    cfeat("Soldier", "Corridor Sweep", 6, html(
        "If you make a ranged Strike against a creature in a corridor, doorway, catwalk, gangway, airlock or similarly "
        "constrained space, you gain a +1 circumstance bonus to the attack roll. On a hit, the target takes a –5-foot "
        "status penalty to all Speeds until the start of your next turn."),
        [toggle("constrained-space", "Target is in a constrained space"),
         flat("ranged-strike-attack-roll", 1, predicate=["constrained-space"], label="Corridor Sweep")])
    cfeat("Soldier", "Covering Barrage", 10, html(
        "Make a ranged Strike with the weapon against one target in range. On a hit, you deal normal damage. Until the "
        "start of your next turn, choose one 10-foot-square area adjacent to the target; that area is difficult "
        "terrain for your enemies. This is a suppression effect."),
        actions=2, requirements="You're wielding a weapon with the automatic trait or an Area Fire mode.",
        prereqs=["wielding a weapon with automatic fire or an area-fire mode"])
    cfeat("Envoy", "Clean Channel", 6, html(
        "Choose one ally within 60 feet who can hear you. That ally can immediately attempt a new saving throw against "
        "a mental effect that would end on a success, gaining a +1 status bonus to the roll."),
        actions=1, extra=["auditory"])
    cfeat("Envoy", "Operational Read", 10, html(
        "Choose up to three allies who can see or hear you. Each chosen ally gains a +1 status bonus to either its "
        "first Strike, first skill check or first saving throw of the encounter. Each ally chooses which bonus applies "
        f"the first time it would use the benefit. {own_link(FX, 'Effect: Operational Read')}"),
        actions="free", trigger="You roll initiative.")
    effect("Effect: Operational Read", html(
        f"Granted by {own_link(F, 'Operational Read')}. Choose one: +1 status bonus to your first Strike, first skill "
        "check or first saving throw of this encounter. Remove the effect once used."),
        [{"key": "ChoiceSet", "flag": "operationalRead", "prompt": "Choose the roll to improve",
          "choices": [{"label": "First Strike", "value": "strike-attack-roll"},
                      {"label": "First skill check", "value": "skill-check"},
                      {"label": "First saving throw", "value": "saving-throw"}]},
         flat("{item|flags.system.rulesSelections.operationalRead}", 1, type_="status", label="Operational Read")],
        duration=("minutes", 1, "turn-start"), folder=ef)
    cfeat("Solarian", "Event-Horizon Step", 6, html(
        "If you begin your turn graviton-attuned or photon-attuned, you can Step 10 feet instead of 5 feet. If you "
        "began your turn graviton-attuned, this Step also ignores difficult terrain."))
    cfeat("Solarian", "Corona Interdiction", 10, html(
        "After you Attune or make a Strike with your solar weapon, until the start of your next turn enemies within "
        "your reach take a –1 status penalty to attack rolls against creatures other than you. An enemy that leaves a "
        "square within your reach during this time takes fire damage equal to half your level "
        "([[/r floor(@actor.level/2)[fire]]])."))


# =========================================================================== spells

def spell(name, rank_, traits, traditions, desc, *, time="2", range_="", target="", area=None, duration=None,
          sustained=False, defense=None, damage=None, heightening=None, rarity="rare", rules=()):
    system = {
        "area": area, "cost": {"value": ""}, "counteraction": False,
        "damage": damage or {}, "defense": defense,
        "description": {"value": desc},
        "duration": {"sustained": sustained, "value": duration or ""},
        "level": {"value": rank_}, "range": {"value": range_}, "requirements": "",
        "rules": list(rules), "target": {"value": target}, "time": {"value": time},
        "traits": {"rarity": rarity, "traditions": traditions, "value": traits},
    }
    if heightening:
        system["heightening"] = heightening
    return base(S, name, "spell", system)


def spells(ef):
    sf = folder(FX, "Spell Effects", sort=2)
    dmg = lambda key, formula, type_: {key: {"applyMod": False, "category": None, "formula": formula, "kinds": ["damage"],
                                             "materials": [], "type": type_}}
    spell("Probability Scour", 4, ["concentrate", "manipulate", "mental", "witchwarper"], ["arcane", "occult"], html(
        "You drag the target through a burst of incompatible outcomes. The target takes 4d8 mental damage and attempts "
        "a Will save.",
        "<strong>Critical Success</strong> The target is unaffected.<br /><strong>Success</strong> The target takes half "
        f"damage and is {cond('Off-Guard', 'off-guard')} until the start of its next turn.<br /><strong>Failure</strong> "
        "The target takes full damage, is off-guard, and can't use reactions until the start of its next turn.<br />"
        f"<strong>Critical Failure</strong> As failure, and the target is {cond('Stupefied', 'stupefied 1')} until the "
        "end of its next turn.", "---", "<strong>Heightened (+1)</strong> The damage increases by 1d8."),
        range_="60 feet", target="1 creature", defense={"save": {"basic": False, "statistic": "will"}},
        damage=dmg("probabilityScour", "4d8", "mental"),
        heightening={"type": "interval", "interval": 1, "damage": {"probabilityScour": "1d8"}})
    effect("Spell Effect: Divergence Window", html(
        f"Granted by {own_link(S, 'Divergence Window')}. The first time each round you would critically fail a check or "
        "saving throw, you get a failure instead. Once during the spell, when you fail a check or saving throw, you can "
        "attempt a DC 11 flat check ([[/r 1d20]]); on a success, you get a success instead."),
        [toggle("divergence-first-crit-fail", "First critical failure this round", default=True),
         {"key": "AdjustDegreeOfSuccess", "selector": ["saving-throw", "skill-check", "perception", "attack-roll"],
          "adjustment": {"criticalFailure": "one-degree-better"}, "predicate": ["divergence-first-crit-fail"]}],
        duration=("minutes", 1, "turn-start"), traits=["fortune"], folder=sf)
    spell("Divergence Window", 5, ["concentrate", "fortune", "witchwarper"], ["arcane", "occult"], html(
        "You open a narrow corridor of favorable possibility. The first time each round a target would critically fail "
        "a check or saving throw, it gets a failure instead. In addition, once during the spell's duration, when a "
        "target fails a check or saving throw, it can attempt a DC 11 flat check; on a success, it gets a success "
        f"instead. {own_link(FX, 'Spell Effect: Divergence Window')}"),
        range_="30 feet", target="you and up to 2 willing creatures", duration="1 minute")
    effect("Spell Effect: Quietus Ward", html(
        f"Granted by {own_link(S, 'Quietus Ward')}. Resistance to mental damage, a +1 status bonus to saving throws "
        "against emotion, fear and mental effects, and a success on one such save becomes a critical success."),
        [{"key": "Resistance", "type": "mental", "value": "ternary(gte(@item.level,6),10,5)"},
         flat("saving-throw", 1, type_="status", predicate=[{"or": ["item:trait:emotion", "item:trait:fear", "item:trait:mental"]}],
              label="Quietus Ward"),
         toggle("quietus-upgrade", "Quietus Ward success upgrade unused", default=True),
         {"key": "AdjustDegreeOfSuccess", "selector": "saving-throw", "adjustment": {"success": "one-degree-better"},
          "predicate": ["quietus-upgrade", {"or": ["item:trait:emotion", "item:trait:fear", "item:trait:mental"]}]}],
        duration=("minutes", 1, "turn-start"), folder=sf)
    spell("Quietus Ward", 4, ["concentrate", "manipulate", "mystic"], ["divine", "occult", "primal"], html(
        "You wrap the target in disciplined stillness. The target gains resistance 5 to mental damage and a +1 status "
        "bonus to saving throws against emotion, fear and mental effects. If the target succeeds at one such save, it "
        f"gets a critical success instead. {own_link(FX, 'Spell Effect: Quietus Ward')}",
        "---", "<strong>Heightened (6th)</strong> The resistance increases to 10."),
        range_="30 feet", target="1 creature", duration="1 minute")
    effect("Spell Effect: Communion of the Last Horizon", html(
        f"Granted by {own_link(S, 'Communion of the Last Horizon')}. Imprecise lifesense 30 feet and +2 status bonus to "
        "Sense Motive checks."),
        [{"key": "Sense", "selector": "lifesense", "acuity": "imprecise", "range": 30},
         flat("perception", 2, type_="status", predicate=["action:sense-motive"], label="Communion of the Last Horizon")],
        duration=("minutes", 1, "turn-start"), folder=sf)
    spell("Communion of the Last Horizon", 5, ["concentrate", "manipulate", "mystic"], ["divine", "occult"], html(
        "You extend your awareness toward nearby minds and the emotional residue of recent violence. You gain imprecise "
        f"lifesense 30 feet and a +2 status bonus to {act('Sense Motive')} checks. The first time each round you "
        f"successfully Sense Motive or {act('Recall Knowledge')} to identify a creature, you also learn whether its "
        "immediate intent is driven primarily by fear, duty, greed or desperation. "
        f"{own_link(FX, 'Spell Effect: Communion of the Last Horizon')}"),
        time="3", range_="self", duration="up to 1 minute", sustained=True)
    effect("Spell Effect: Systems Overwatch", html(
        f"Granted by {own_link(S, 'Systems Overwatch')}. +1 status bonus to checks to Disable a Device, Recall Knowledge "
        "about technology, or Seek hidden technological threats while in the area."),
        [toggle("overwatch-tech", "The check concerns technology", default=True),
         flat(["skill-check", "perception"], 1, type_="status",
              predicate=[{"or": ["action:disable-a-device", "action:recall-knowledge", "action:seek"]}, "overwatch-tech"],
              label="Systems Overwatch")],
        duration=("minutes", 1, "turn-start"), folder=sf)
    spell("Systems Overwatch", 4, ["concentrate", "detection", "manipulate", "technomancer"], ["arcane"], html(
        "You flood the area with predictive telemetry. For the duration, you know the location of active electronics, "
        "powered weapons, open comm channels, drones and security nodes in the area, though not necessarily their "
        f"exact function. Allies in the area gain a +1 status bonus to checks to {act('Disable a Device')}, "
        f"{act('Recall Knowledge')} about technology, or {act('Seek')} hidden technological threats. "
        f"{own_link(FX, 'Spell Effect: Systems Overwatch')}"),
        range_="60 feet", area={"type": "burst", "value": 20}, duration="1 minute")
    spell("Kill-Switch Cascade", 5, ["concentrate", "electricity", "manipulate", "technomancer"], ["arcane"], html(
        "You inject hostile code and electromagnetic force through a technological target.",
        "If you target a creature wearing tech armor, wielding a tech weapon or containing cybernetics, it takes 6d6 "
        "electricity damage with a basic Fortitude save. On a failed save, one worn or wielded tech item of your choice "
        f"is {cond('Suppressed', 'suppressed')} until the end of its next turn.",
        "If you target a device, it attempts a Reflex save using its listed modifier, or your spell DC – 10 if none is "
        "given. On a failure, it's disabled for 1 round; on a critical failure, it's disabled for 1 minute.",
        "---", "<strong>Heightened (+1)</strong> The damage increases by 2d6."),
        range_="60 feet", target="1 creature wearing or wielding tech, or 1 technological device",
        defense={"save": {"basic": True, "statistic": "fortitude"}},
        damage=dmg("killSwitch", "6d6", "electricity"),
        heightening={"type": "interval", "interval": 1, "damage": {"killSwitch": "2d6"}})

    # Custom art for spells and their effects is applied in images.py.


# =========================================================================== weapons

def weapons():
    base(E, "DSC Needlecarbine", "weapon", {
        "ammo": {"baseType": "projectile-ammo", "builtIn": False, "capacity": 12},
        "baseItem": None, "bonus": {"value": 0}, "bulk": {"value": 1}, "category": "martial", "containerId": None,
        "damage": {"damageType": "piercing", "dice": 1, "die": "d8"},
        "description": {"value": html(
            "A slim, low-signature long arm built for controlled shots in crowded environments.",
            f"<strong>Critical Specialization</strong> If the target is {cond('Off-Guard', 'off-guard')}, it takes "
            "1 persistent bleed damage.", "<strong>Usage</strong> magazine (12).")},
        "expend": 1, "group": "projectile", "hardness": 0, "hp": {"max": 0, "value": 0}, "level": {"value": 7},
        "material": {"grade": None, "type": None}, "price": {"value": {"sp": 330}}, "quantity": 1, "range": 90,
        "reload": {"value": "1"},
        "rules": [note("strike-damage", "If the target is off-guard, it takes [[/r 1[persistent,bleed]]] (critical specialization).",
                       predicate=["target:condition:off-guard"], outcome=["criticalSuccess"], title="DSC Needlecarbine")],
        "runes": {"potency": 0, "property": [], "striking": 0}, "size": "med", "splashDamage": {"value": 0},
        "traits": {"rarity": "uncommon", "value": ["agile", "tech"]}, "usage": {"value": "held-in-two-hands"},
        "equipped": {"carryType": "worn"},
    })
    base(E, "Breachblade Baton", "weapon", {
        "baseItem": None, "bonus": {"value": 0}, "bulk": {"value": 0.1}, "category": "martial", "containerId": None,
        "damage": {"damageType": "bludgeoning", "dice": 1, "die": "d6"},
        "description": {"value": html(
            "A reinforced shock baton used by boarding teams and close-protection operatives.",
            "<strong>Critical Specialization</strong> The target must succeed at a Fortitude save against your class DC "
            f"or become {cond('Off-Guard', 'off-guard')} until the start of your next turn.")},
        "group": "club", "hardness": 0, "hp": {"max": 0, "value": 0}, "level": {"value": 6},
        "material": {"grade": None, "type": None}, "price": {"value": {"sp": 240}}, "quantity": 1, "range": None,
        "reload": {"value": None},
        "rules": [note("strike-damage", "The target must succeed at a @Check[fortitude|against:class] save or become off-guard until the start of your next turn (critical specialization).",
                       outcome=["criticalSuccess"], title="Breachblade Baton")],
        "runes": {"potency": 0, "property": [], "striking": 0}, "size": "med", "splashDamage": {"value": 0},
        "traits": {"rarity": "uncommon", "value": ["agile", "shove", "tech"]}, "usage": {"value": "held-in-one-hand"},
        "equipped": {"carryType": "worn"},
    }, img="systems/sf2e/icons/default-icons/weapon.svg")

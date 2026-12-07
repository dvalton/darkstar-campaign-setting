"""Everyday Life in 2526: gravity environments, space hazards and daily gear."""
from lib import (MOD, base, effect, html, flat, toggle, note, own_link, sys_link, sys_uuid, cond, act, folder, make_id,
                 MIGRATION, PUB, REG, slug)

FX = "darkstar-effects"
E = "darkstar-equipment"
H = "darkstar-hazards"

GRAVITY = {
    "standard": ("Environment: Standard Gravity", html(
        "About 1 g: Earth, thrust gravity under a 1 g burn, or the floor of a large spin habitat. Normal rules apply. "
        "Martian humans take the speed penalty from Low-Gravity Frame.")),
    "low": ("Environment: Low Gravity", html(
        "Mars (0.38 g), the Moon, small spin sections. Creatures can High Jump and Long Jump twice the normal distance "
        "and take half damage from falling. Martian humans move at their full Speed.")),
    "zero": ("Environment: Zero Gravity", html(
        f"On the float: engines off or free fall. Creatures without a fly Speed, active magboots or another means of "
        f"movement become {cond('Untethered', 'untethered')} (typically also clumsy 1 and off-guard) and must "
        f"{act('Push Off')} to change direction. Stellar humans ignore the clumsy and off-guard conditions.")),
    "high": ("Environment: High Gravity", html(
        "Sustained acceleration above about 2 g, or a heavy world. Creatures take a –10-foot circumstance penalty to "
        "all Speeds and can't High Jump or Long Jump more than half the normal distance. A hard burn above 3 g uses "
        f"the @UUID[Compendium.{MOD}.{H}.Actor.{make_id(H, 'High-G Burn (12)')}]{{High-G Burn}} hazard.")),
}


def build():
    env = folder(FX, "Environment", sort=0)
    for key, (name, desc) in GRAVITY.items():
        rules = [{"key": "RollOption", "domain": "all", "option": f"environment:gravity:{key}"}]
        if key == "high":
            rules.append(flat("all-speeds", -10, label="High Gravity"))
        effect(name, desc, rules, duration=("unlimited", -1, "turn-start"), folder=env,
               img="icons/magic/movement/trail-streak-zigzag-yellow.webp")
        REG.docs[FX][name]["flags"] = {"darkstar-campaign-setting": {"gravity": key}}

    effect("Effect: Strapped In", html(
        "You're strapped into a crash couch or harness. You gain a +2 circumstance bonus to saving throws against "
        "High-G Burn and against being thrown by sudden manoeuvres, but you can't move until you spend an Interact "
        "action to release the straps."),
        [flat("saving-throw", 2, predicate=[{"or": ["item:slug:high-g-burn", "high-g-burn"]}], label="Strapped In"),
         toggle("high-g-burn", "Saving throw against a High-G Burn", default=True)],
        duration=("unlimited", -1, "turn-start"), folder=env)
    effect("Effect: Situational Penalty (DSC)", html(
        "A generic penalty for the GM to represent the DSC's condition: choose –1 or –2 and describe it in the effect "
        "name or in chat."),
        [{"key": "ChoiceSet", "flag": "penalty", "prompt": "Penalty", "choices": [
            {"label": "–1 circumstance", "value": -1}, {"label": "–2 circumstance", "value": -2}]},
         toggle("dsc-interaction", "Interacting with DSC personnel", default=True),
         flat(["diplomacy", "society"], "{item|flags.system.rulesSelections.penalty}",
              predicate=["dsc-interaction"], label="DSC condition")],
        duration=("unlimited", -1, "turn-start"), folder=env)

    gear()
    hazards()


# =========================================================================== gear

def equip(name, level, price_sp, desc, rules=(), usage="worn", bulk=0.1, traits=("tech",), type_="equipment",
          rarity="common", **extra):
    system = {"baseItem": None, "bulk": {"value": bulk}, "containerId": None, "description": {"value": desc},
              "hardness": 0, "hp": {"max": 0, "value": 0}, "level": {"value": level},
              "material": {"grade": None, "type": None}, "price": {"value": {"sp": price_sp}}, "quantity": 1,
              "rules": list(rules), "size": "med", "traits": {"rarity": rarity, "value": list(traits)},
              "usage": {"value": usage}, "equipped": {"carryType": "worn"}}
    system.update(extra)
    return base(E, name, type_, system)


def gear():
    equip("Neural Interface", 0, 0, html(
        "A brain-computer implant that almost every adult in 2526 carries. It lets you access databases, communicate "
        "silently and control compatible systems by thought. It counts as a comm unit for Access Infosphere and "
        "messaging, with light-lag at interplanetary distances.",
        f"Mechanically it works like a {sys_link('equipment', 'Comm Unit', 'comm unit')} that can't be dropped or "
        "disarmed."), usage="worn", bulk=0)
    equip("Enhanced Neural Interface", 4, 600, html(
        "A premium interface with micro-expression reading and empathy detection. You gain a +1 item bonus to Sense "
        "Motive checks against creatures you can see."),
        [flat("perception", 1, type_="item", predicate=["action:sense-motive"], label="Enhanced Neural Interface")],
        bulk=0)
    equip("Void-Fashion Clothing", 1, 25, html(
        "Zero-g and high-g functional clothing with integrated heating and cooling and magnetic soles. Mild and severe "
        "cold or heat are one step less extreme for you, and you gain a +1 item bonus to Fortitude and Reflex DCs "
        "against attempts to Shove or Trip you while standing on a metal deck."),
        [toggle("metal-deck", "Standing on a metal deck"),
         flat(["fortitude-dc", "reflex-dc"], 1, type_="item", predicate=["metal-deck", {"or": ["action:shove", "action:trip"]}],
              label="Void-Fashion Clothing")], usage="worn")
    equip("Spacer Survival Kit", 1, 60, html(
        "The kit every spacer carries. It contains an emergency rebreather (30 minutes of air), a suit patch kit, a "
        "tether with carabiner clips, magnetic gloves, and an emergency beacon.",
        "<ul><li><strong>Rebreather</strong> 30 minutes of breathable air; an Interact action to put on.</li>"
        "<li><strong>Patch kit</strong> 2 actions: seal a breach in your or an adjacent creature's suit, ending "
        "exposure from that breach.</li><li><strong>Tether</strong> while tethered you don't drift when untethered "
        "in zero gravity.</li><li><strong>Magnetic gloves</strong> you can hold onto a metal surface in zero gravity "
        "with one hand.</li>"
        f"<li><strong>Emergency beacon</strong> works as an {sys_link('equipment', 'Emergency Beacon', 'emergency beacon')}.</li></ul>"),
        bulk=1, usage="worn")
    equip("Crash Couch Harness", 2, 40, html(
        "A portable harness that clips into any standard acceleration couch. While strapped in, you gain the "
        f"{own_link(FX, 'Effect: Strapped In')} benefits against High-G Burns."), bulk=1, usage="worn")
    equip("Spacer Rations (1 week)", 0, 4, html(
        "Sealed pouches, paste tubes and vacuum-packed meals designed for zero-g consumption: no crumbs, no floating "
        "liquids. Nutritionally complete and shelf-stable; nobody calls them delicious."), bulk=1, traits=())
    equip("Real Food (Luxury Meal)", 0, 20, html(
        "A meal grown on Mars, Earth or a hydroponics farm and cooked by a person. In 2526 eating real food is a "
        "status symbol."), bulk=0.1, traits=())
    equip("Pressure Suit Locker Suit", 0, 0, html(
        "An emergency pressure suit from the lockers placed throughout every ship and station. It grants basic "
        "environmental protections for 1 hour and takes 1 minute to don. It offers no armor bonus."),
        bulk=2, traits=("tech",))


# =========================================================================== hazards

TIERS = {8: (26, "4d8+18", 16), 12: (31, "4d10+26", 22), 16: (36, "4d12+34", 28)}  # save DC, damage, stealth


def item_key(actor_id, item_id):
    return f"!actors.items!{actor_id}.{item_id}"


def hazard(name, level, traits, desc, disable, routine="", reset="", complex_=False, stealth=None, actions=(),
           ac=None, hardness=0, hp=0):
    _id = make_id(H, name)
    items = []
    for a in actions:
        iid = make_id(H, name, a["name"])
        at = a.get("type", "reaction")
        items.append({"_id": iid, "_key": item_key(_id, iid), "name": a["name"], "type": "action",
                      "img": "systems/sf2e/icons/default-icons/action.svg", "sort": 0, "effects": [], "flags": {},
                      "system": {"actionType": {"value": at}, "actions": {"value": a.get("n")},
                                 "category": "offensive", "description": {"value": a["desc"]},
                                 "publication": dict(PUB), "rules": [], "slug": slug(a["name"]),
                                 "traits": {"value": a.get("traits", [])}, "_migration": dict(MIGRATION)}})
    doc = {"_id": _id, "_key": f"!actors!{_id}", "name": name, "type": "hazard",
           "img": "systems/sf2e/icons/default-icons/hazard.svg", "folder": None, "flags": {}, "effects": [],
           "items": items, "prototypeToken": {"name": name, "actorLink": False},
           "system": {
               "attributes": {"ac": {"value": ac}, "emitsSound": "encounter" if complex_ else False,
                              "hardness": hardness, "hp": {"details": "", "max": hp, "temp": 0, "value": hp},
                              "immunities": [], "resistances": [], "weaknesses": [],
                              "stealth": {"details": "", "value": stealth}},
               "details": {"description": desc, "disable": disable, "isComplex": complex_, "level": {"value": level},
                           "publication": dict(PUB), "reset": reset, "routine": routine},
               "saves": {"fortitude": {"value": 0}, "reflex": {"value": 0}, "will": {"value": 0}},
               "traits": {"rarity": "common", "size": {"value": "med"}, "value": list(traits)},
               "_migration": dict(MIGRATION)}}
    REG.docs.setdefault(H, {})[name] = doc
    return doc


def hazards():
    for lvl, (dc, dmg, st) in TIERS.items():
        tag = f"({lvl})"
        hazard(f"Explosive Decompression {tag}", lvl, ["environmental", "tech"], html(
            "A hull breach vents the compartment to vacuum. Loose objects and people are dragged toward the hole."),
            html(f"@Check[crafting|dc:{dc - 2}] or @Check[athletics|dc:{dc}] to seal the breach (two successes), or use "
                 "Emergency Sealant Drill; a sealed bulkhead ends the hazard."),
            stealth=None, actions=[{"name": "Vent", "type": "reaction", "desc": html(
                "<strong>Trigger</strong> The hull is breached.", "---",
                f"Creatures within 30 feet of the breach attempt a @Check[reflex|dc:{dc}] save.",
                "<strong>Critical Success</strong> The creature braces and isn't moved.<br /><strong>Success</strong> "
                "The creature is pulled 10 feet toward the breach.<br /><strong>Failure</strong> The creature is pulled "
                f"20 feet toward the breach and takes @Damage[({dmg})[bludgeoning]] damage from debris (halved if it "
                "stops short of the breach).<br /><strong>Critical Failure</strong> As failure, and the creature is "
                "pulled through the breach into vacuum unless it's tethered.",
                "Creatures without environmental protection are exposed to vacuum until the breach is sealed.")}])
        hazard(f"Suit Breach {tag}", lvl, ["environmental"], html(
            "A puncture in a pressure suit leaks air and heat into vacuum."),
            html(f"Patch kit (2 actions) or @Check[crafting|dc:{dc - 6}] with improvised materials."),
            actions=[{"name": "Leak", "type": "free", "desc": html(
                "<strong>Trigger</strong> The wearer's suit is breached (typically a critical hit or a failed Reflex save "
                "against shrapnel).", "---",
                f"At the end of each of the wearer's turns until patched, it attempts a @Check[fortitude|dc:{dc - 4}] save. "
                "On a failure it loses 1 minute of remaining air and becomes fatigued; on a critical failure it also "
                f"takes @Damage[({lvl // 2}d6)[cold]] damage.")}])
        hazard(f"Radiation Wash {tag}", lvl, ["environmental", "radiation"], html(
            "A solar storm or a shielding failure floods an area with ionizing radiation."),
            html("Reach shielding (a storm shelter, reactor shadow or deep hull section); "
                 f"@Check[crafting|dc:{dc}] to restore shielding (three successes)."),
            routine=html(f"(1 action) Each creature in the area attempts a @Check[fortitude|dc:{dc}] save against "
                         "radiation. On a failure it becomes drained 1 (drained 2 on a critical failure); the drained "
                         "value can't exceed 4 from this hazard."),
            complex_=True, stealth=st)
        hazard(f"Sealed-Compartment Fire {tag}", lvl, ["environmental", "fire"], html(
            "A fire in a sealed section. It burns fast and consumes oxygen; the CO₂ suppression system will smother it "
            "in 1d4 rounds unless it has failed."),
            html(f"@Check[computers|dc:{dc}] to trigger the CO₂ suppression immediately, or @Check[athletics|dc:{dc - 2}] "
                 "to seal and starve the compartment; evacuation ends exposure."),
            routine=html(f"(1 action) The fire deals @Damage[({lvl // 2}d6+{lvl})[fire]] damage to each creature in the "
                         f"compartment (@Check[reflex|dc:{dc}|basic] save). Creatures that breathe attempt a "
                         f"@Check[fortitude|dc:{dc - 4}] save against smoke or become sickened 1."),
            complex_=True, stealth=st)
        hazard(f"High-G Burn {tag}", lvl, ["environmental"], html(
            "A combat manoeuvre or emergency burn pushes the crew past 3 g. Unsecured crew black out, and loose objects "
            "become projectiles."),
            html("The pilot can end the burn early; strapping in (Effect: Strapped In) grants +2 to the save."),
            routine=html(f"(1 action) Each creature aboard attempts a @Check[fortitude|dc:{dc}] save.",
                         "<strong>Success</strong> No effect.<br /><strong>Failure</strong> The creature is clumsy 1 and "
                         "slowed 1 while the burn lasts (red-out and tunnel vision).<br /><strong>Critical Failure</strong> "
                         "The creature falls unconscious until the end of its next turn after the burn ends.",
                         f"Unsecured objects strike one random unstrapped creature for @Damage[({lvl // 2}d8)[bludgeoning]] "
                         f"damage (@Check[reflex|dc:{dc - 2}|basic] save)."),
            complex_=True, stealth=None)

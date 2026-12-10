"""Custom art: points every document at its image in assets/.

Run after all content is registered and before packs are written. Anything without a matching
file keeps its default system icon, so a missing image never breaks the build.
"""
import os

from lib import MOD, ROOT, REG, slug, _id_part

ASSET = f"modules/{MOD}/assets"


def _path(rel):
    """Module path for an asset, or None if the file isn't there."""
    return f"{ASSET}/{rel}" if os.path.exists(os.path.join(ROOT, "assets", rel)) else None


def _icon(cat, name):
    return _path(f"icons/{cat}/{slug(_id_part(name))}.webp")  # art files keep their first (US-spelling) names


def _set(doc, img, token=False):
    if not img:
        return False
    doc["img"] = img
    if token:
        doc.setdefault("prototypeToken", {}).setdefault("texture", {})["src"] = img
    return True


ANCESTRIES = ["Baseline Human", "Stellar Human", "Enhanced Human", "Cyber-Augmented Human", "Martian Human"]
ANCESTRY_TRAIT = {"stellar": "Stellar Human", "enhanced": "Enhanced Human",
                  "cyber-augmented": "Cyber-Augmented Human", "martian": "Martian Human"}
ARCHETYPES = ["Black File Courier", "Null-Breach Specialist", "Pattern Analyst", "Vanguard Interdictor"]
EFFECT_ART = {
    "Effect: Adrenal Booster": ("ancestries", "Enhanced Human"),
    "Effect: Read the Pattern": ("archetypes", "Pattern Analyst"),
    "Effect: Read the Pattern (Critical)": ("archetypes", "Pattern Analyst"),
    "Effect: Breach Anchor": ("archetypes", "Null-Breach Specialist"),
    "Effect: Controlled Briefing": ("archetypes", "Pattern Analyst"),
    "Effect: Hold the Threshold": ("archetypes", "Vanguard Interdictor"),
    "Effect: Shock Entry": ("archetypes", "Vanguard Interdictor"),
    "Effect: Operational Read": ("class-feats", "Operational Read"),
}


def apply():
    done = 0
    folders = {f["_id"]: n for n, f in REG.docs.get("darkstar-feats::folders", {}).items()}

    for name, doc in REG.docs.get("darkstar-ancestries", {}).items():
        if doc["type"] == "ancestry":
            art = _icon("ancestries", name)
        elif doc["type"] == "heritage":
            art = _icon("ancestries", doc["system"]["ancestry"]["name"])
        else:
            trait = next((t for t in doc["system"]["traits"]["value"] if t in ANCESTRY_TRAIT), None)
            art = trait and _icon("ancestries", ANCESTRY_TRAIT[trait])
        done += _set(doc, art)

    for name, doc in REG.docs.get("darkstar-feats", {}).items():
        group = folders.get(doc.get("folder"))
        if group in ARCHETYPES:
            art = _icon("archetypes", group)
        elif group in ANCESTRIES:
            art = _icon("ancestries", group)
        else:
            art = _icon("class-feats", name)
        done += _set(doc, art)

    for name, doc in REG.docs.get("darkstar-effects", {}).items():
        if name.startswith("Environment: "):
            art = _icon("environment", name.split(": ", 1)[1])
        elif name in EFFECT_ART:
            art = _icon(*EFFECT_ART[name])
        elif name.startswith("Spell Effect: "):
            art = _icon("spells", name.split(": ", 1)[1])
        else:
            art = None
        done += _set(doc, art)

    for name, doc in REG.docs.get("darkstar-spells", {}).items():
        done += _set(doc, _icon("spells", name))

    for name, doc in REG.docs.get("darkstar-equipment", {}).items():
        done += _set(doc, _icon("equipment", name.split(" (")[0] if name.startswith("Spacer Rations") else name))

    for name, doc in REG.docs.get("darkstar-backgrounds", {}).items():
        done += _set(doc, _icon("backgrounds", name))

    for name, doc in REG.docs.get("darkstar-philosophies", {}).items():
        done += _set(doc, _icon("philosophies", name))

    for name, doc in REG.docs.get("darkstar-hazards", {}).items():
        done += _set(doc, _icon("hazards", name.rsplit(" (", 1)[0]), token=True)

    for name, doc in REG.docs.get("darkstar-npcs", {}).items():
        done += _set(doc, _path(f"portraits/{slug(_id_part(name))}.webp"), token=True)

    return done

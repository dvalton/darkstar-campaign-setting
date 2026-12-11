"""Macros that open the module's tools."""
from lib import make_id, REG

P = "darkstar-macros"
MACROS = [
    ("Light-Lag Calculator", "game.modules.get('darkstar-campaign-setting')?.api?.lightLag();", "icons/magic/time/clock-stopwatch-white-blue.webp"),
    ("DSC Quartermaster", "game.modules.get('darkstar-campaign-setting')?.api?.quartermaster();", "icons/containers/boxes/crate-reinforced-grey.webp"),
    ("Ancestry Migration", "game.modules.get('darkstar-campaign-setting')?.api?.migration();", "icons/magic/life/heart-cross-strong-flame-purple-orange.webp"),
    ("Darkstar Setup", "game.modules.get('darkstar-campaign-setting')?.api?.setup();", "icons/sundries/documents/document-sealed-signatures-red.webp"),
    ("Contact Index", "game.modules.get('darkstar-campaign-setting')?.api?.contacts?.open();", "icons/svg/book.svg"),
    ("Scene Gravity", "game.modules.get('darkstar-campaign-setting')?.api?.gravityDialog();", "icons/magic/movement/trail-streak-zigzag-yellow.webp"),
]


def build():
    for name, command, img in MACROS:
        _id = make_id(P, name)
        REG.docs.setdefault(P, {})[name] = {"_id": _id, "_key": f"!macros!{_id}", "name": name, "type": "script",
                                            "command": command, "img": img, "scope": "global", "folder": None,
                                            "flags": {}, "ownership": {"default": 2}}

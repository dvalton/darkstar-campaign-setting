"""Helpers that turn compact content definitions into Foundry/SF2e source documents.

Every document gets a deterministic id (so links stay stable between builds) and a `_key`
for the Foundry CLI. References to system content are resolved by name against
tools/sf2e-index.json (extracted from the built sf2e 1.7.2 packs), so a typo fails the build.
"""
import hashlib
import json
import os
import re

MOD = "darkstar-campaign-setting"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = json.load(open(os.path.join(ROOT, "tools", "sf2e-index.json")))
MIGRATION = {"version": 0.961, "previous": None}
PUB = {"license": "ORC", "remaster": True, "title": "Darkstar Campaign Setting"}
ICON = {
    "feat": "systems/sf2e/icons/default-icons/feats-sf2e.webp",
    "heritage": "systems/sf2e/icons/default-icons/heritage.svg",
    "background": "systems/sf2e/icons/default-icons/background.svg",
    "ancestry": "systems/sf2e/icons/default-icons/ancestry.svg",
    "effect": "systems/sf2e/icons/default-icons/effect.svg",
    "spell": "systems/sf2e/icons/default-icons/spell.svg",
    "weapon": "systems/sf2e/icons/default-icons/weapon.svg",
    "equipment": "systems/sf2e/icons/default-icons/equipment.svg",
    "deity": "systems/sf2e/icons/default-icons/deity.svg",
}

ALPHA = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"


# Ids were first made from US spellings; the text is now international English. Hashing the old spelling keeps every
# id (and every link, and every item already dragged into a world) the same.
_ID_SPELLING = {'Analyse': 'Analyze', 'Authorised': 'Authorized', 'Defence': 'Defense', 'Labour': 'Labor', 'Mobilising': 'Mobilizing', 'Organisations': 'Organizations', 'Organiser': 'Organizer', 'Organises': 'Organizes', 'Rumour': 'Rumor', 'Rumours': 'Rumors', 'Stabilising': 'Stabilizing', 'Theatre': 'Theater', 'authorised': 'authorized', 'centralised': 'centralized', 'civilisation': 'civilization', 'colonisation': 'colonization', 'criticised': 'criticized', 'dialogue': 'dialog', 'emphasises': 'emphasizes', 'ionising': 'ionizing', 'labour': 'labor', 'militarised': 'militarized', 'optimisation': 'optimization', 'organisation': 'organization', 'organise': 'organize', 'organised': 'organized', 'organiser': 'organizer', 'organisers': 'organizers', 'organising': 'organizing', 'pressurised': 'pressurized', 'realise': 'realize', 'specialised': 'specialized', 'standardised': 'standardized'}


def _id_part(part):
    return re.sub(r"[A-Za-z]+", lambda m: _ID_SPELLING.get(m.group(0), m.group(0)), part)


def make_id(*parts):
    h = hashlib.sha256(("darkstar:" + "/".join(_id_part(p) for p in parts)).encode()).digest()
    return "".join(ALPHA[b % 62] for b in h[:16])


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower().replace("'", "")).strip("-")


# ---------------------------------------------------------------- references

class Registry:
    """Our own documents, so cross-links can be resolved before packs are written."""

    def __init__(self):
        self.docs = {}  # pack -> name -> doc

    def add(self, pack, doc):
        bucket = self.docs.setdefault(pack, {})
        if doc["name"] in bucket:
            raise ValueError(f"duplicate {doc['name']} in {pack}")
        bucket[doc["name"]] = doc
        return doc

    def uuid(self, pack, name, doc="Item"):
        return f"Compendium.{MOD}.{pack}.{doc}.{make_id(pack, name)}"


REG = Registry()


def sys_uuid(pack, name, doc="Item"):
    entry = INDEX.get(pack, {}).get(name)
    if not entry:
        raise KeyError(f"sf2e {pack} has no '{name}'")
    return f"Compendium.sf2e.{pack}.{doc}.{entry['id']}"


def sys_link(pack, name, label=None):
    return f"@UUID[{sys_uuid(pack, name)}]" + (f"{{{label}}}" if label else "")


def own_uuid(pack, name):
    return REG.uuid(pack, name)


def own_link(pack, name, label=None):
    return f"@UUID[{own_uuid(pack, name)}]" + (f"{{{label}}}" if label else "")


def cond(name, label=None):
    return sys_link("conditions", name, label)


def act(name, label=None):
    return sys_link("actions", name, label)


# ---------------------------------------------------------------- text

def html(*paras):
    out = []
    for p in paras:
        if p is None:
            continue
        if p == "---":
            out.append("<hr />")
        elif p.startswith("<"):
            out.append(p)
        else:
            out.append(f"<p>{p}</p>")
    return "\n".join(out)


def header(**kw):
    """Frequency/Trigger/Requirements lines shown above the rule text."""
    names = {"frequency": "Frequency", "trigger": "Trigger", "requirements": "Requirements", "prerequisites": "Prerequisites"}
    lines = [f"<p><strong>{names[k]}</strong> {v}</p>" for k, v in kw.items() if v]
    return "\n".join(lines) + ("<hr />" if lines else "")


FREQ = {"once per minute": "PT1M", "once per 10 minutes": "PT10M", "once per hour": "PT1H", "once per day": "PT24H",
        "once per round": "round", "once per turn": "turn"}


# ---------------------------------------------------------------- documents

def base(pack, name, type_, system, img=None, folder=None):
    _id = make_id(pack, name)
    system.setdefault("publication", dict(PUB))
    system.setdefault("rules", [])
    system["_migration"] = dict(MIGRATION)
    system.setdefault("slug", slug(name))
    doc = {
        "_id": _id,
        "_key": f"!items!{_id}",
        "name": name,
        "type": type_,
        "img": img or ICON.get(type_, ICON["feat"]),
        "system": system,
        "effects": [],
        "folder": folder,
        "flags": {},
    }
    return REG.add(pack, doc)


def feat(pack, name, level, category, traits, desc, rules=None, actions=None, prereqs=(), frequency=None,
         trigger=None, requirements=None, self_effect=None, rarity="common", img=None, folder=None):
    """actions: None (passive), 1/2/3, 'reaction' or 'free'."""
    if actions in (None, "passive"):
        action_type, n = "passive", None
    elif actions in ("reaction", "free"):
        action_type, n = actions, None
    else:
        action_type, n = "action", int(actions)
    body = header(frequency=frequency, trigger=trigger, requirements=requirements) + desc
    system = {
        "actionType": {"value": action_type},
        "actions": {"value": n},
        "category": category,
        "description": {"value": body},
        "level": {"value": level},
        "prerequisites": {"value": [{"value": p} for p in prereqs]},
        "rules": rules or [],
        "subfeatures": {"proficiencies": {}, "senses": {}, "suppressedFeatures": []},
        "traits": {"rarity": rarity, "value": list(traits)},
    }
    if frequency:
        system["frequency"] = {"max": 1, "per": FREQ[frequency]}
    if self_effect:
        system["selfEffect"] = {"name": self_effect, "uuid": own_uuid("darkstar-effects", self_effect)}
    return base(pack, name, "feat", system, img=img, folder=folder)


def effect(name, desc, rules=None, duration=("rounds", 1, "turn-start"), level=1, traits=(), img=None, folder=None,
           badge=None):
    unit, value, expiry = duration
    system = {
        "description": {"value": desc},
        "duration": {"expiry": expiry, "sustained": False, "unit": unit, "value": value},
        "level": {"value": level},
        "rules": rules or [],
        "start": {"initiative": None, "value": 0},
        "tokenIcon": {"show": True},
        "traits": {"value": list(traits)},
        "fromSpell": False,
    }
    if badge:
        system["badge"] = badge
    return base("darkstar-effects", name, "effect", system, img=img or ICON["effect"], folder=folder)


def folder(pack, name, type_="Item", color=None, parent=None, sort=0):
    _id = make_id(pack, "folder", name)
    doc = {"_id": _id, "_key": f"!folders!{_id}", "name": name, "type": type_, "folder": parent,
           "color": color, "sorting": "a", "sort": sort, "description": "", "flags": {}}
    REG.docs.setdefault(pack + "::folders", {})[name] = doc
    return _id


# ---------------------------------------------------------------- common rule fragments

def flat(selector, value, type_="circumstance", predicate=None, label=None, **kw):
    r = {"key": "FlatModifier", "selector": selector, "type": type_, "value": value}
    if predicate:
        r["predicate"] = predicate
    if label:
        r["label"] = label
    r.update(kw)
    return r


def toggle(option, label=None, default=False, **kw):
    r = {"key": "RollOption", "option": option, "toggleable": True}
    if label:
        r["label"] = label
    if default:
        r["value"] = True
    r.update(kw)
    return r


def rank(skill, value=1):
    return {"key": "ActiveEffectLike", "mode": "upgrade", "path": f"system.skills.{skill}.rank", "value": value}


def grant(uuid, **kw):
    r = {"key": "GrantItem", "uuid": uuid}
    r.update(kw)
    return r


def note(selector, text, predicate=None, outcome=None, title=None):
    r = {"key": "Note", "selector": selector, "text": text}
    if predicate:
        r["predicate"] = predicate
    if outcome:
        r["outcome"] = outcome
    if title:
        r["title"] = title
    return r


def lore_skill(name):
    return {"key": "ActiveEffectLike", "mode": "upgrade", "path": f"system.skills.{slug(name)}.rank", "value": 1} | {
        "label": name}


def write_packs(out_dir):
    """Write every registered doc to packs-src/<pack>/<name>.json (folders included)."""
    import shutil
    shutil.rmtree(out_dir, ignore_errors=True)
    counts = {}
    for pack, docs in REG.docs.items():
        if pack.endswith("::folders"):
            continue
        d = os.path.join(out_dir, pack)
        os.makedirs(d, exist_ok=True)
        for name, doc in docs.items():
            json.dump(doc, open(os.path.join(d, f"{slug(name)}_{doc['_id']}.json"), "w"), indent=2, ensure_ascii=False)
        for name, fdoc in REG.docs.get(pack + "::folders", {}).items():
            json.dump(fdoc, open(os.path.join(d, f"folder-{slug(name)}_{fdoc['_id']}.json"), "w"), indent=2)
        counts[pack] = len(docs)
    return counts

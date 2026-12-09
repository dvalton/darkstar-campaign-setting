"""Export the Darkstar character options as a Pathbuilder 2e / Starbuilder custom pack.

Pathbuilder's custom-pack format is not formally documented; this follows the field names and codes used by
working community packs (attribute codes 0–5 = Str..Cha; traditions 0–3 = arcane, divine, occult, primal;
feat action -1 free, 0 reaction, 1–3 actions; proficiency 2 = trained). Mechanics that Pathbuilder can't
express stay in the description text.
"""
import html as htmllib
import json
import os
import re
import sys
import uuid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "content"))

import lib  # noqa: E402
import ancestries, dsc, backgrounds, everyday  # noqa: E402,E401

for m in (ancestries, dsc, backgrounds, everyday):
    m.build()

NS = uuid.UUID("5d1f0c1e-7a52-4c1e-9d2c-6b0f0d5a2526")
SRC = "Darkstar Campaign Setting"
ATTR = {"str": 0, "dex": 1, "con": 2, "int": 3, "wis": 4, "cha": 5}
TRAD = {"arcane": 0, "divine": 1, "occult": 2, "primal": 3}
SKILL = {s: s.capitalize() for s in ["acrobatics", "arcana", "athletics", "crafting", "deception", "diplomacy",
                                      "intimidation", "medicine", "nature", "occultism", "performance", "religion",
                                      "society", "stealth", "survival", "thievery", "computers", "piloting"]}
ANC_NAME = {"stellar": "Stellar Human", "enhanced": "Enhanced Human", "cyber-augmented": "Cyber-Augmented Human",
            "martian": "Martian Human"}


def uid(*parts):
    return str(uuid.uuid5(NS, "/".join(parts)))


def label_of(match):
    inner, label = match.group(1), match.group(2)
    if label:
        return label
    pack_name = inner.split(".")
    # resolve our own or system ids back to names
    _id = pack_name[-1]
    for pack, docs in lib.REG.docs.items():
        for name, d in docs.items():
            if d.get("_id") == _id:
                return name
    for pack, docs in lib.INDEX.items():
        for name, e in docs.items():
            if e["id"] == _id:
                return name
    return ""


def text(s):
    """Foundry enriched HTML -> Pathbuilder HTML (plain names, no enrichers)."""
    s = re.sub(r"@UUID\[([^\]]+)\](?:\{([^}]*)\})?", label_of, s)
    s = re.sub(r"@Check\[([a-z]+)[^\]]*?(?:dc:(\d+))?[^\]]*\](?:\{([^}]*)\})?",
               lambda m: m.group(3) or (f"DC {m.group(2)} {m.group(1).capitalize()}" if m.group(2) else m.group(1).capitalize()), s)
    s = re.sub(r"@Damage\[\(?([^\[\]]+?)\)?\[([a-z, ]+)\]\]", lambda m: f"{m.group(1)} {m.group(2).replace(',', ' ')}", s)
    s = re.sub(r"\[\[/r ([^\]]+)\]\]", r"\1", s)
    s = re.sub(r"\[\[/act ([a-z-]+)[^\]]*\]\](?:\{([^}]*)\})?", lambda m: m.group(2) or m.group(1).replace("-", " ").title(), s)
    s = s.replace("<hr />", "<br><hr><br>").replace("\n", "")
    return s


def docs_of(pack):
    return list(lib.REG.docs.get(pack, {}).values())


def action_code(sys_):
    t = sys_["actionType"]["value"]
    return {"reaction": 0, "free": -1}.get(t, sys_["actions"]["value"] if t == "action" else None)


# ---------------------------------------------------------------- effects

def train(skill):
    return {"proficiencyName": SKILL[skill], "effectType": 11, "bonusAmount": 2}


def grant_feat(name):
    return {"effectType": 14, "string0": f"GENERAL_{name}", "reference": uid("grant", name)}


def resist(type_):
    return {"proficiencyName": type_.capitalize(), "effectType": 12, "bonusType": 1}


def initiative(n):
    return {"effectType": 20, "bonusType": 2, "bonusAmount": n}


def speed(n):
    return {"effectType": 1, "bonusType": 3, "bonusAmount": n}


def hp(n):
    return {"effectType": 5, "bonusAmount": n, "int0": 0}


def special(name):
    return {"effectType": 13, "string0": uid("special", name), "int0": 1}


def effects_from_rules(doc):
    """Translate the rule elements Pathbuilder can represent permanently."""
    out = []
    for r in doc["system"].get("rules", []):
        if r["key"] == "ActiveEffectLike" and isinstance(r.get("path"), str):
            m = re.match(r"system\.skills\.([a-z]+)\.rank$", r["path"])
            if m and m.group(1) in SKILL:
                out.append(train(m.group(1)))
            if r["path"] == "system.attributes.ancestryhp":
                base = 10 if "Enhanced" in doc["system"]["ancestry"]["name"] else 8
                out.append(hp(r["value"] - base))
        elif r["key"] == "GrantItem" and "Compendium.sf2e.feats" in r["uuid"]:
            name = label_of(re.match(r"(.*)()", r["uuid"].split("Compendium.")[1]))
            name = next((n for n, e in lib.INDEX["feats"].items() if e["id"] == r["uuid"].split(".")[-1]), None)
            if name:
                out.append(grant_feat(name))
        elif r["key"] == "Resistance" and not r.get("predicate"):
            out.append(resist(r["type"]))
        elif r["key"] == "FlatModifier" and r.get("selector") == "initiative" and not r.get("predicate"):
            out.append(initiative(r["value"]))
        elif r["key"] == "Sense":
            pass
    return out


# ---------------------------------------------------------------- build

def build():
    pack = {"customPackID": str(uuid.uuid5(NS, "pack")), "customPackName": "Darkstar Campaign Setting",
            "listCustomAncestries": [], "listCustomHeritages": [], "listCustomFeats": [], "listCustomSpells": [],
            "listCustomBackgrounds": [], "listCustomWeapons": [], "listCustomSpecial": []}

    # specials: archetype/feat actions (e.g. Hand-Off)
    for d in docs_of("darkstar-feats"):
        if d["type"] == "action":
            pack["listCustomSpecial"].append({
                "name": d["name"], "id": uid("special", d["name"]), "description": text(d["system"]["description"]["value"]),
                "traits": ", ".join(t.capitalize() for t in d["system"]["traits"]["value"]) or "Darkstar",
                "src": SRC, "actions": action_code(d["system"]), "databaseID": 1})

    # ancestries
    features = {d["name"]: d for d in docs_of("darkstar-ancestries") if d["type"] == "feat"}
    for d in docs_of("darkstar-ancestries"):
        if d["type"] != "ancestry" or d["name"] == "Baseline Human":
            continue
        s = d["system"]
        feats = [features[i["name"]] for i in s["items"].values()]
        special_html = "".join(f"<p><strong>{f['name']}</strong><br>{text(f['system']['description']['value'])}</p>" for f in feats)
        if s["vision"] == "low-light-vision":
            special_html = "<p><strong>Low-Light Vision</strong><br>You can see in dim light as though it were bright light.</p>" + special_html
        effects = [e for f in feats for e in effects_from_rules(f)]
        entry = {
            "name": d["name"], "id": uid("ancestry", d["name"]),
            "traits": f"{d['name']}, Human, Humanoid",
            "abilityBoosts": [ATTR[b["value"][0]] for k, b in s["boosts"].items() if k in ("0", "1") and len(b["value"]) == 1],
            "abilityFlaws": [ATTR[s["flaws"]["0"]["value"][0]]] if s["flaws"]["0"]["value"] else [],
            "description": text(s["description"]["value"]),
            "languages": "Kesuun (common), plus one common language of 2526 and more equal to your Intelligence modifier",
            "special": special_html, "hp": s["hp"], "speed": s["speed"], "src": SRC, "databaseID": 1,
        }
        if effects:
            entry["listCustomEffects"] = effects
        pack["listCustomAncestries"].append(entry)

    # heritages
    for d in docs_of("darkstar-ancestries"):
        if d["type"] != "heritage" or d["system"]["ancestry"]["name"] == "Baseline Human":
            continue
        e = {"id": uid("heritage", d["name"]), "name": d["name"], "textDescription": text(d["system"]["description"]["value"]),
             "traits": d["system"]["ancestry"]["name"], "src": SRC, "databaseID": 1}
        fx = effects_from_rules(d)
        if fx:
            e["listCustomEffects"] = fx
        pack["listCustomHeritages"].append(e)

    # feats: ancestry, archetype, class
    by_name = {d["name"]: d for d in docs_of("darkstar-feats") if d["type"] == "feat"}
    for d in by_name.values():
        s = d["system"]
        traits = s["traits"]["value"]
        cat = s["category"]
        if cat == "ancestry":
            tlist = [ANC_NAME[traits[0]]] + [t.capitalize() for t in traits[1:]]
        elif "archetype" in traits:
            tlist = ["Archetype"] + (["Dedication"] if "dedication" in traits else []) + (["Skill"] if "skill" in traits else [])
        else:
            tlist = [t.capitalize() for t in traits]
        req_feats, req_prof = [], {}
        for p in s["prerequisites"]["value"]:
            v = p["value"]
            if v in by_name:
                req_feats.append(uid("feat", v))
            m = re.match(r"trained in (.+)$", v)
            if m:
                skills = [x.strip() for x in re.split(r",| or ", m.group(1)) if x.strip()]
                if all(x.lower() in SKILL for x in skills):
                    req_prof["||".join(x.capitalize() for x in skills)] = 2
        e = {"id": uid("feat", d["name"]), "name": d["name"], "level": s["level"]["value"],
             "textDescription": text(s["description"]["value"]),
             "traits": ", ".join(tlist), "src": SRC, "databaseID": 1}
        ac = action_code(s)
        if ac is not None:
            e["action"] = ac
        if req_feats:
            e["reqFeats"] = req_feats
        if req_prof:
            e["hashMapRequiredProficiences"] = req_prof
        fx = effects_from_rules(d)
        for r in s.get("rules", []):
            if r["key"] == "GrantItem" and lib.MOD in r["uuid"]:
                name = next((n for n, x in lib.REG.docs["darkstar-feats"].items() if x["_id"] == r["uuid"].split(".")[-1]), None)
                if name:
                    fx.append(special(name))
        if fx:
            e["listCustomEffects"] = fx
        pack["listCustomFeats"].append(e)

    # spells
    for d in docs_of("darkstar-spells"):
        s = d["system"]
        body = ""
        if s["range"]["value"]:
            body += f"<b>Range</b> {s['range']['value']}<br>"
        if s["target"]["value"]:
            body += f"<b>Targets</b> {s['target']['value']}<br>"
        if s.get("area"):
            body += f"<b>Area</b> {s['area']['value']}-foot {s['area']['type']}<br>"
        if s["duration"]["value"]:
            body += f"<b>Duration</b> {'sustained ' if s['duration']['sustained'] else ''}{s['duration']['value']}<br>"
        save = (s.get("defense") or {}).get("save")
        if save:
            body += f"<b>Saving Throw</b> {'basic ' if save['basic'] else ''}{save['statistic'].capitalize()}<br>"
        e = {"uniqueID": uid("spell", d["name"]), "name": d["name"], "type": "Spell", "level": s["level"]["value"],
             "traits": ", ".join(t.capitalize() for t in [s["traits"]["rarity"]] + s["traits"]["value"]),
             "arrayTraditions": [TRAD[t] for t in s["traits"]["traditions"]], "actions": int(s["time"]["value"]),
             "descriptionHeightened": body + text(s["description"]["value"]), "src": SRC, "databaseID": 1}
        if s["range"]["value"]:
            e["range"] = s["range"]["value"]
        if s["target"]["value"]:
            e["target"] = s["target"]["value"]
        if s["duration"]["value"]:
            e["duration"] = s["duration"]["value"]
        if save:
            e["save"] = save["statistic"].capitalize()
        pack["listCustomSpells"].append(e)

    # backgrounds
    for d in docs_of("darkstar-backgrounds"):
        s = d["system"]
        feat_name = next(iter(s["items"].values()))["name"]
        pair = s["boosts"]["0"]["value"]
        pack["listCustomBackgrounds"].append({
            "databaseID": 1, "id": uid("background", d["name"]), "name": d["name"], "traits": "Darkstar",
            "boost_ref_1": str(ATTR[pair[0]]), "boost_ref_2": str(ATTR[pair[1]]),
            "freeFeatID": f"GENERAL_{feat_name}", "skill": SKILL[s["trainedSkills"]["value"][0]],
            "lore": s["trainedSkills"]["lore"][0].replace(" Lore", ""),
            "description": text(s["description"]["value"]), "src": SRC})

    # weapons (DSC) and the Enhanced Human implant strike
    dmg = {"piercing": "P", "bludgeoning": "B", "slashing": "S"}
    for d in docs_of("darkstar-equipment"):
        if d["type"] != "weapon":
            continue
        s = d["system"]
        e = {"databaseID": 1, "uniqueIdentiier": uid("weapon", d["name"]), "name": d["name"],
             "hands": "2" if s["usage"]["value"] == "held-in-two-hands" else "1",
             "description": text(s["description"]["value"]) + f"<p><strong>Level</strong> {s['level']['value']}; "
                            f"<strong>Price</strong> {s['price']['value']['sp']} credits; <strong>Bulk</strong> "
                            f"{'L' if s['bulk']['value'] < 1 else s['bulk']['value']}</p>",
             "src": SRC, "proficiencyType": 1, "damage": int(s["damage"]["die"][1:]),
             "damageType": dmg[s["damage"]["damageType"]], "group": s["group"].capitalize(),
             "weaponTraits": ", ".join(t.capitalize() for t in s["traits"]["value"])}
        if s.get("range"):
            e.update({"rangedType": 1, "range": f"{s['range']} feet"})
        pack["listCustomWeapons"].append(e)
    pack["listCustomWeapons"].append({
        "databaseID": 1, "uniqueIdentiier": uid("weapon", "Implant Strike"), "name": "Implant Strike",
        "hands": "1", "description": "<p>Enhanced human Combat Augments unarmed attack. Military-Grade enhanced humans "
        "deal 1d8 and gain deadly d8 and versatile S.</p>", "src": SRC, "proficiencyType": 3, "damage": 6,
        "damageType": "B", "group": "Brawling", "weaponTraits": "Enhanced Human, Shove, Unarmed"})
    return pack


if __name__ == "__main__":
    out = os.path.join(ROOT, "pathbuilder", "darkstar-pathbuilder-pack.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    pack = build()
    json.dump(pack, open(out, "w"), indent=1, ensure_ascii=False)
    print({k: len(v) for k, v in pack.items() if isinstance(v, list)})

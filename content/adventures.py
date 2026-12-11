"""Adventure NPCs: stat blocks in a GM-only compendium and Contact Index entries the party hasn't heard of yet.

Players can't open the Darkstar Adventure NPCs compendium. The contacts are seeded at tier 0 (Unknown), so they
stay off the players' list until the GM raises them to Heard of.
"""
import os

from lib import ROOT, html, cond, folder
from npcs import npc, spell_dc

P = "darkstar-adventure-npcs"
dc = spell_dc
FLD = None


def stat(name, level, role, **kw):
    return npc(name, level, role, pack=P, fld=FLD, **kw)


actors = {}


def _stats():

    actors["renata-quaresma"] = stat(
        "Renata Quaresma", 13, "commander", title="Commander, DSC Orbital Detachment Kestrel-9",
        bio=html("Commands the DSC base in low Mars orbit, a post central command treats as the periphery. Hands out "
                 "deniable operations with no backup and acts on her own judgement, because nobody else gives her orders."),
        attrs={"str": 2, "dex": 3, "con": 3, "int": 5, "wis": 5, "cha": 5},
        skills={"diplomacy": "high", "intimidation": "high", "society": "high", "deception": "moderate",
                "piloting": "moderate", "dsc-lore": "extreme", "mars-lore": "high"},
        strikes=[("Service Pistol", "ranged", "piercing", ["tech", "agile"], 60)],
        abilities=[
            ("Deniable Orders", "passive", html("Quaresma gains a +2 circumstance bonus to her Will DC against attempts to make "
                                                "her reveal DSC operations. Records of her orders show only the official version "
                                                f"unless a creature succeeds at a DC {dc(13)} Computers or Society check.")),
            ("Clipped Command", "1", html("One ally within 30 feet who can hear Quaresma gains a +1 status bonus to its next "
                                          "attack roll or skill check before the end of its next turn."), ["auditory"]),
            ("Hard Call", "reaction", html("<strong>Trigger</strong> An ally within 60 feet fails a saving throw.<hr />"
                                           "Quaresma shouts a correction: the ally gains a +2 circumstance bonus to that save, "
                                           "possibly changing the result. Once per hour."), ["auditory"]),
        ])

    actors["ivo-maranhao"] = stat(
        "Ivo Maranhão", 9, "social", title="Negotiator, Valles Water League",
        bio=html("Negotiator for the Valles Water League, which claims control of the Martian aquifers. Hiding in "
                 "Meridiane while two DSC teams look for him."),
        attrs={"str": 1, "dex": 2, "con": 2, "int": 4, "wis": 4, "cha": 5},
        skills={"diplomacy": "extreme", "deception": "moderate", "society": "high", "stealth": "moderate",
                "survival": "moderate", "mars-lore": "extreme", "water-engineering-lore": "high"},
        strikes=[("Utility Knife", "melee", "slashing", ["agile", "finesse"], 0)],
        abilities=[
            ("Speak Plainly", "2", html(f"Ivo addresses one creature within 30 feet that understands him. It attempts a "
                                        f"@Check[will|dc:{dc(9)}] save. On a failure, it can't use hostile actions against Ivo "
                                        "until the end of its next turn unless Ivo or his allies attack first. Once per "
                                        "creature per day."), ["auditory", "linguistic", "mental"]),
            ("Market Ghost", "passive", html("In the Meridiane underground market Ivo can Hide and Sneak without cover or "
                                             "concealment, and allies of the League warn him of anyone searching for him.")),
        ])

    actors["teo-alvarenga"] = stat(
        "Teo Alvarenga", 3, "social", title="Night-shift supervisor, Pump 7, Meridiane",
        bio=html("Young supervisor of the night shift at Pump 7 in Meridiane. The civilian face of the pipeline operation."),
        attrs={"str": 1, "dex": 1, "con": 2, "int": 3, "wis": 2, "cha": 1},
        skills={"crafting": "high", "computers": "moderate", "athletics": "low", "pump-7-lore": "extreme"},
        strikes=[("Pipe Wrench", "melee", "bludgeoning", ["shove"], 0)],
        abilities=[
            ("Knows the Plant", "passive", html("Teo gains a +2 circumstance bonus to checks to operate, shut down or find "
                                                "his way through Pump 7, and to Recall Knowledge about its schedule.")),
            ("Station Alarm", "1", html("Teo triggers the plant alarm. Station security arrives in 1d4 rounds and the "
                                        "pumps go to safe mode. Once per day.")),
        ])

    actors["adaeze-brandt"] = stat(
        "Adaeze Brandt", 11, "operative", title="Captain, Corvo Team (Arecibo security)",
        bio=html("Leads the Corvo Team, sent from Arecibo to Mars on a warrant nobody on Mars signed."),
        attrs={"str": 3, "dex": 5, "con": 3, "int": 3, "wis": 4, "cha": 3},
        skills={"athletics": "high", "acrobatics": "moderate", "intimidation": "high", "stealth": "high",
                "society": "moderate", "dsc-lore": "high"},
        strikes=[("Compact Carbine", "ranged", "piercing", ["tech", "automatic"], 60),
                 ("Stun Baton", "melee", "bludgeoning", ["agile", "nonlethal", "tech"], 0)],
        abilities=[
            ("Team Net", "passive", html("While Brandt can communicate with them, Corvo Team members within 120 feet can't be "
                                         f"{cond('Off-Guard', 'off-guard')} from flanking and roll initiative with her Perception.")),
            ("Coordinated Takedown", "2", html("Brandt and one Corvo ally adjacent to the same target each make a Strike "
                                               "against it. If both hit, the target is knocked prone.")),
            ("Cut the Exit", "reaction", html("<strong>Trigger</strong> A creature within 30 feet Strides away from Brandt.<hr />"
                                              "Brandt Steps and makes a ranged Strike against it.")),
        ])

    actors["corvo-operative"] = stat(
        "Corvo Team Operative", 10, "soldier", title="Arecibo security, Corvo Team",
        bio=html("A member of Brandt's team: drilled, quiet and loyal to her rather than to whoever sent them."),
        attrs={"str": 4, "dex": 4, "con": 4, "int": 1, "wis": 2, "cha": 0},
        skills={"athletics": "high", "intimidation": "moderate", "stealth": "moderate"},
        strikes=[("Assault Rifle", "ranged", "piercing", ["tech", "automatic"], 80),
                 ("Stun Baton", "melee", "bludgeoning", ["agile", "nonlethal", "tech"], 0)],
        abilities=[
            ("Suppressing Fire", "2", html(f"The operative fires in a 30-foot cone. Creatures in the area attempt a "
                                           f"@Check[reflex|dc:{dc(10)}|basic] save against @Damage[(4d8+6)[piercing]] damage; "
                                           f"those that fail are {cond('Off-Guard', 'off-guard')} until the start of the "
                                           "operative's next turn.")),
            ("Drilled", "passive", html("The operative gains a +1 circumstance bonus to attack rolls against a creature "
                                        "Brandt hit since the start of her last turn.")),
        ])

    actors["jennifer"] = stat(
        "Jennifer", 8, "scholar", title="Engineer, recruited by the DSC (travelling as Marisol Vega)",
        bio=html("A ship engineer the party recruited in Act I. Arrives at Kestrel-9 under another name."),
        attrs={"str": 2, "dex": 3, "con": 2, "int": 5, "wis": 3, "cha": 2},
        skills={"crafting": "extreme", "computers": "high", "thievery": "moderate", "deception": "moderate",
                "engineering-lore": "extreme"},
        strikes=[("Pressure Wrench", "melee", "bludgeoning", ["shove"], 0)],
        abilities=[
            ("Field Repair", "3", html("Jennifer repairs an adjacent object, vehicle part or construct, restoring "
                                       "@Damage[4d8[healing]] Hit Points. Once per object per hour.")),
            ("Override", "2", html(f"Jennifer forces an adjacent door, lock or terminal: it opens or stops working for 1 "
                                   f"minute. Devices protected by a DSC lockout require a DC {dc(8)} Computers check.")),
            ("Old Hand", "passive", html("Jennifer never takes a penalty for improvised tools and gains a +2 circumstance "
                                         "bonus to Crafting checks to Repair.")),
        ])

    # The shared HP benchmark undershoots at low levels; GM Core puts a 3rd-level low-HP creature near 38.
    actors["teo-alvarenga"]["system"]["attributes"]["hp"].update({"max": 38, "value": 38})


def _contact(key, *, actor=True, **c):
    c.setdefault("tier", 0)
    if actor:
        a = actors[key]
        st = a["system"]
        c["actor"] = f"Compendium.darkstar-campaign-setting.{P}.Actor.{a['_id']}"
        c["img"] = a["img"]
        c["uses"] = {**c.get("uses", {}), "will": 10 + st["saves"]["will"]["value"],
                     "perception": 10 + st["perception"]["mod"]}
    return {"id": key, "batch": 2, **c}


CONTACTS = []


def build():
    global FLD
    FLD = folder(P, "Act III, Adventure 1", type_="Actor", sort=1)
    _stats()
    for key, a in actors.items():
        if os.path.exists(os.path.join(ROOT, "assets", "portraits", f"{key}.webp")):
            a["img"] = f"modules/darkstar-campaign-setting/assets/portraits/{key}.webp"
            a["prototypeToken"]["texture"] = {"src": a["img"]}
    CONTACTS[:] = [
            _contact("renata-quaresma", name="Renata Quaresma",
                role="Commander, DSC Orbital Detachment Kestrel-9", faction="dsc",
                place={"label": "Kestrel-9, low Mars orbit", "body": "mars"}, attitude="friendly",
                sections={
                    "profile": "Commands the DSC base in low Mars orbit, which central command treats as the periphery. Gives "
                               "deniable briefings with no backup, and acts on her own judgement because nobody else gives her orders.",
                    "affiliations": "DSC Mars Detachment; answers, on paper, to Arecibo. Works with Ethan. In practice opposed to "
                                    "Arecibo's Corvo Team.",
                    "channel": "Briefings and direct orders at Kestrel-9; Ethan relays her orders in the field.",
                    "services": "Missions, authorisations and institutional cover. The one to hand proof of the pipeline or of the "
                                "ships' manifest to.",
                    "motives": "Keep the generation-ship yard alive and spare her people. Believes in the ships and hates what she "
                               "does for them. Wants Maranhão before Brandt gets him."},
                uses={"abilities": ["Request", "Make an Impression", "Narrative Collapse"]},
                secrets=[{"id": "s1", "text": "She knows about Project Continuity and signed off its water allocation."},
                         {"id": "s2", "text": "The water is logged as reactor coolant stock for Kestrel-9."}],
                gmNotes="Level 13. Episode 1 briefing; the summons and the final conversation of Episode 2; the authorisation "
                        "in Episode 3. The players must not learn about Continuity from her before they find it themselves."),
            _contact("ivo-maranhao", name="Ivo Maranhão", role="Negotiator, Valles Water League", faction="mars",
                place={"label": "Meridiane (hiding in the underground market)", "body": "mars"},
                sections={
                    "profile": "Negotiator for the Valles Water League, which claims control of the Martian aquifers. Hiding in "
                               "Meridiane while Quaresma and the Corvo Team look for him.",
                    "affiliations": "Valles Water League, including its militant wing. Wanted by Quaresma and by Brandt.",
                    "channel": "Through the Meridiane underground market: the water-ration clinic, the League's print shop, a "
                               "singer's stall.",
                    "services": "Can confirm the aquifer depletion, give access to the deep aquifer and lead the party to the song.",
                    "motives": "Stop the depletion without a war."},
                uses={"abilities": ["Request", "Make an Impression", "Cutout Network", "Narrative Collapse"]},
                secrets=[{"id": "s1", "text": "The League's militant wing stole the aquifer maps."},
                         {"id": "s2", "text": "He knows a folk song that describes an aquifer no survey has found."}],
                gmNotes="Level 9. Target of Episode 2. Outcomes: Quaresma's extraction, freedom, or Corvo Team custody. The "
                        "choice sets the League's tone in Episode 3."),
            _contact("teo-alvarenga", name="Teo Alvarenga", role="Night-shift supervisor, Pump 7", faction="mars",
                place={"label": "Pump 7, Meridiane", "body": "mars"},
                sections={
                    "profile": "Young supervisor of the night shift at Pump 7 in Meridiane. The civilian face of the pipeline operation.",
                    "affiliations": "Pump 7. No known link to the League or the DSC.",
                    "channel": "At Pump 7, on the night shift.",
                    "services": "Can confirm the pipeline and Lift schedule if he is treated as a person.",
                    "motives": "Keep his shift safe."},
                uses={"abilities": ["Request", "Make an Impression", "Narrative Collapse"]},
                secrets=[{"id": "s1", "text": "He saw the Lift schedule and lied about it."}],
                gmNotes="Level 3. Episode 1. At the end he asks the party not to tell what they saw while the pump keeps "
                        "running: he makes the cost of sealing the pipeline concrete."),
            _contact("adaeze-brandt", name="Adaeze Brandt", role="Captain, Corvo Team (Arecibo security)", faction="dsc",
                place={"label": "Meridiane (from Arecibo)", "body": "mars"}, attitude="unfriendly",
                sections={
                    "profile": "Leads the Corvo Team, sent by Arecibo to Mars on a warrant nobody on Mars signed. Arrives in "
                               "Meridiane the night before the festival.",
                    "affiliations": "Arecibo security, but not loyal to its chief. Quaresma's rival in the hunt for Maranhão.",
                    "channel": "Through the market and the operations in Meridiane.",
                    "services": "Can be fought, avoided, or turned into an ally who wants an honest Detachment.",
                    "motives": "Find the DSC's weak joint. She doesn't know about the ships and won't say why Arecibo sent her."},
                uses={"abilities": ["Request", "Make an Impression"]},
                secrets=[{"id": "s1", "text": "She is not loyal to the security chief who sent her."},
                         {"id": "s2", "text": "She knows nothing about Project Continuity."}],
                gmNotes="Level 11. Returns in Flash Burn as ally or enemy. Her team is the Episode 2 100 XP encounter: Brandt "
                        "(11) and two Corvo Team Operatives (10). Fighting her costs on the dashboard."),
            _contact("jennifer", name="Jennifer", callsign="Marisol Vega",
                role="Engineer recruited in Act I; arrives as Marisol Vega", faction="dsc",
                place={"label": "Kestrel-9, cargo bay", "body": "mars"}, attitude="friendly",
                sections={
                    "profile": "The engineer who diverted medicine in Act I and was recruited. She has been trying to reach the "
                               "party for months while DSC logistics reassigned her on thin excuses.",
                    "affiliations": "DSC (recruited). A friend who lent her an identity. The party.",
                    "channel": "Arrives at the Kestrel-9 cargo bay at the end of Episode 3, as Marisol Vega.",
                    "services": "Engineer. What she needs from the party is for Adventure 2.",
                    "motives": "Reach the party and ask for their help."},
                uses={"abilities": ["Request", "Make an Impression", "Cutout Network", "Narrative Collapse"]},
                secrets=[{"id": "s1", "text": "She is travelling as Marisol Vega, an identity swapped with a friend."},
                         {"id": "s2", "text": "The DSC kept her away from the party with successive reassignments."}],
                gmNotes="Level 8. Only appears in the final scene of Episode 3. What she knows and asks is still open; her full "
                        "name is not defined."),
            _contact("james", actor=False, name="James", role="Man whose revelation about a threat to the Sun the party stopped",
                faction="media", place={"label": None, "body": None}, status="deceased",
                sections={
                    "profile": "His actions and his death weigh on the party and the witnesses. What he knew is tier 5, out of "
                               "context, and the party was asked to forget it.",
                    "affiliations": "", "channel": "", "services": "", "motives": ""},
                uses={"abilities": []},
                gmNotes="Mentioned in passing; consequences unfold across the act. Not the same person as James Okoye unless "
                        "you decide so."),
    ]

    return len(actors)

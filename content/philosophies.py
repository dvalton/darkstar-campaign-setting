"""Spiritual movements of 2526 as SF2e philosophies (no deity, no divine font)."""
from lib import base, html, folder

P = "darkstar-philosophies"

PHILOSOPHIES = [
    ("Cosmism", ["religion", "diplomacy"],
     "Humanity's destiny is to spread consciousness throughout the universe and eventually transform into something "
     "transcendent. Space expansion is sacred; technology is the tool of transcendence. With 1.3 billion adherents "
     "it's the fastest-growing movement in the Solar System, led by the masked Prophet.",
     "advance humanity's expansion into space, seek the cosmic purpose behind events, inspire others toward "
     "transcendence",
     "deny humanity's cosmic potential, sabotage expansion projects, despair publicly of the future"),
    ("Dataism", ["computers", "occultism"],
     "Information and consciousness are sacred; the universe is fundamentally informational, consciousness is "
     "pattern, and pattern persists. Uploading is a spiritual act. Some 800 million people practice Dataism, "
     "shaped by Dr. Priya Mohan's work.",
     "preserve knowledge, respect digital persons as persons, practise information fasting to regain clarity",
     "destroy irreplaceable information, deny the personhood of a digital consciousness, corrupt a record to deceive"),
    ("Void Mysticism", ["occultism", "acrobatics"],
     "Space is sacred and the void teaches truth; weightlessness is humanity's natural spiritual state. Born at the "
     "Void Monastery in 2267, the movement counts about 300 million adherents who meditate in microgravity and study "
     "cosmic phenomena as teachings.",
     "meditate in zero gravity, welcome seekers, accept the vastness of space with humility",
     "treat gravity's comfort as a home you'll never leave, mock a seeker, destroy a place of void meditation"),
]


def build():
    fld = folder(P, "Movements of 2526")
    for name, skills, belief, edicts, anathema in PHILOSOPHIES:
        system = {
            "attribute": [], "category": "philosophy",
            "description": {"value": html(belief, f"<strong>Edicts</strong> {edicts}", f"<strong>Anathema</strong> {anathema}",
                                          "<strong>Note</strong> Philosophies grant no divine font or domains; "
                                          "they guide a character's edicts and anathema.")},
            "domains": {"alternate": [], "primary": []}, "font": [], "sanctification": None,
            "skill": skills, "spells": {}, "traits": {}, "weapons": [],
        }
        base(P, name, "deity", system, folder=fld)

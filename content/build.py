"""Build every content module into packs-src/ (JSON sources for the Foundry CLI)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import ROOT, write_packs  # noqa: E402

MODULES = ["ancestries"]
for extra in ["dsc", "everyday", "backgrounds", "philosophies", "npcs", "adventures", "journals", "macros"]:
    if os.path.exists(os.path.join(ROOT, "content", f"{extra}.py")):
        MODULES.append(extra)

for name in MODULES:
    __import__(name).build()

import images  # noqa: E402

print("images applied:", images.apply())
import contacts  # noqa: E402

print("contacts seeded:", contacts.build())
counts = write_packs(os.path.join(ROOT, "packs-src"))
print(counts)

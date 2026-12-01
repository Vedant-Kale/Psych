"""Dawn: the sun coming up over the water, a city still being built on the far shore, coffee on the rail.

Run as described in common.py. Needs the files from assets/fetch.py.
"""

import math
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.dont_write_bytecode = True

import common  # noqa: E402
from common import area, backdrop, blob, box, ground, lathe, material, mist, mottled, rod, textured  # noqa: E402

common.setup(7)
portrait = common.portrait

water = mottled("water", (0.004, 0.007, 0.012), (0.012, 0.016, 0.022), 0.9, rough=0.12, bump=0.12, detail=3.0)
city = material("city", (0.012, 0.01, 0.014), rough=0.9, specular=0.05)
steel = material("steel", (0.03, 0.022, 0.02), rough=0.6, metal=0.8)
deck = textured("deck", "wood_table_001", 0.9, tint=(0.3, 0.19, 0.12), rough=(0.3, 0.6), coat=0.2, bump=0.4)
ceramic = material("ceramic", (0.62, 0.55, 0.46), rough=0.18, coat=0.5)
coffee = material("coffee", (0.025, 0.01, 0.004), rough=0.08)
sun = material("sun", (1, 0.75, 0.45), emit=(1.0, 0.68, 0.32), strength=28)
window = material("window", (1, 0.72, 0.4), emit=(1.0, 0.66, 0.3), strength=3)
beacon = material("beacon", (1, 0.45, 0.08), emit=(1.0, 0.45, 0.08), strength=14)

ground("water", 160, -3.0, 240, water, cols=100, rows=170, light=(8, 90), height=lambda x, y: -0.32)
blob("sun", (-6 if portrait else 14, 236, 7.5), (7.5, 0.2, 7.5), sun, detail=5)

# The far shore: finished buildings, and towers still going up beneath their cranes.
x = -120.0
while x < 120:
    width = random.uniform(3, 9)
    near_sun = abs(x + width / 2 - (-6 if portrait else 14)) < 12
    height = random.uniform(1.5, 5) if near_sun else random.uniform(4, 22)
    box("city", (width * 0.88, 3, height), (x + width / 2, 215 + random.uniform(-4, 4), height / 2), city, bevel=0)
    for _ in range(int(height * width / 14)):
        box("windows", (0.35, 0.05, 0.4), (x + random.uniform(0.4, width * 0.8), 209.5, random.uniform(0.8, height - 0.5)), window, bevel=0)
    x += width

SITES = [(-12.5, 120, 15), (2.0, 140, 21), (11.5, 105, 12)] if portrait else [(-34, 125, 17), (-6, 150, 26), (31, 110, 15)]
for x, y, height in SITES:
    for floor in range(int(height / 2.2)):
        box("frames", (5.0, 3.0, 0.16), (x, y, floor * 2.2 + 0.1), steel, bevel=0)
        for cx in (-2.4, 0, 2.4):
            for cy in (-1.4, 1.4):
                box("frames", (0.14, 0.14, 2.2), (x + cx, y + cy, floor * 2.2 + 1.2), steel, bevel=0)
    mast_x, top = x + 3.6, height + 6
    rod("cranes", (mast_x, y, 0), (mast_x, y, top), 0.18, steel, 6)
    rod("cranes", (mast_x - 11, y, top), (mast_x + 3.5, y, top), 0.12, steel, 6)
    rod("cranes", (mast_x, y, top + 2.4), (mast_x - 8, y, top), 0.05, steel, 4)
    rod("cranes", (mast_x, y, top), (mast_x, y, top + 2.4), 0.12, steel, 6)
    rod("cranes", (mast_x - 8.5, y, top), (mast_x - 8.5, y, height + 1.2), 0.03, steel, 4)
    blob("beacons", (mast_x, y, top + 2.9), (0.34, 0.34, 0.34), beacon, detail=2)

# Your side of the water: planks, a rail, the coffee.
for i in range(22):
    box("deck", (0.19, 3.4, 0.05), (-2.1 + i * 0.2, 0.2, -0.025), deck, bevel=0.006)
RAIL = 1.02
for px in (-2.2, -0.9, 0.9, 2.2):
    box("rail", (0.09, 0.09, RAIL), (px, 1.55, RAIL / 2), deck, bevel=0.012)
box("rail", (4.8, 0.18, 0.06), (0, 1.52, RAIL + 0.03), deck, bevel=0.018)
rod("rail", (-2.4, 1.55, 0.55), (2.4, 1.55, 0.55), 0.014, steel, 12)
MUG = (0.24 if portrait else 0.62, 1.5, RAIL + 0.06)
lathe("mug", [(0, 0), (0.037, 0), (0.042, 0.006), (0.044, 0.1), (0.0425, 0.103), (0.039, 0.1), (0.037, 0.012), (0, 0.012)], MUG, ceramic, 64)
lathe("coffee", [(0, 0.082), (0.0388, 0.082), (0, 0.0825)], MUG, coffee, 48)
handle = [(MUG[0] + 0.043 + 0.026 * math.sin(t), MUG[1], MUG[2] + 0.052 - 0.03 * math.cos(t)) for t in [i * math.pi / 10 for i in range(11)]]
for a, b in zip(handle, handle[1:]):
    rod("mug", a, b, 0.0065, ceramic, 10)

DAWN = [(-20, (0.05, 0.02, 0.015)), (4, (1.5, 0.55, 0.12)), (16, (1.0, 0.27, 0.1)), (36, (0.34, 0.12, 0.17)), (75, (0.07, 0.075, 0.2)), (170, (0.012, 0.025, 0.09))]
backdrop("sky", DAWN, radius=300, top=300)
common.sky([(-1, (0.02, 0.012, 0.012)), (0.03, (1.1, 0.42, 0.13)), (0.18, (0.35, 0.13, 0.15)), (1, (0.02, 0.04, 0.12))], strength=0.9)
area("sunfill", (-1.6, 3.2, 2.2), (MUG[0], MUG[1], MUG[2]), 26, (1.0, 0.6, 0.28), 0.9)
area("skyfill", (1.8, -1.4, 2.6), (0, 1.2, 0.8), 14, (0.45, 0.55, 0.95), 1.4)
mist((0.5, 0.2, 0.11), 90.0, 300.0, most=0.55)

common.finish(
    eye=(0.0, -0.75, 1.62),
    aim=(0.0, 12, 1.0 if portrait else 1.2),
    lens=28 if portrait else 30,
    focus=MUG,
    fstop=4.0,
    spec={
        "groups": {
            "view": ["water", "sky"],
            "shore": ["city", "frames", "cranes"],
            "near": ["deck", "rail", "mug", "coffee"],
        },
        "glow": {"sun": (["sun"], (6, 3.4, 1.4)), "windows": (["windows"], (2.0, 1.2, 0.5)), "beacons": (["beacons"], (4.5, 1.8, 0.3))},
        "share": {"shore": 0.5, "near": 0.5},
        "project": ["view"],
    },
    exposure=0.25,
)

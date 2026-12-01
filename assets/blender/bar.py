"""The 21:00 bar: a polished counter, lit shelves and hanging lamps. Run as described in common.py.

Needs the files from assets/fetch.py.
"""

import math
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.dont_write_bytecode = True

import bpy  # noqa: E402
import mathutils  # noqa: E402

import common  # noqa: E402
from common import CACHE, area, box, lathe, link, material, rod, textured  # noqa: E402

TOP = 1.08  # counter height
args = common.setup(21)
scene, portrait = common.scene, common.portrait

counter_wood = textured("counter", "wood_table_001", 0.9, tint=(0.23, 0.12, 0.07), rough=(0.14, 0.42), coat=0.45, bump=0.4)
panel_wood = textured("panel", "dark_wood", 0.8, tint=(0.55, 0.38, 0.28), rough=(0.25, 0.6))
brick = textured("brick", "red_brick_03", 0.55, tint=(0.34, 0.24, 0.2), rough=(0.6, 0.95))
brass = material("brass", (0.78, 0.53, 0.22), rough=0.22, metal=1)
steel = material("steel", (0.62, 0.6, 0.57), rough=0.18, metal=1)
blackened = material("blackened", (0.012, 0.01, 0.009), rough=0.55, metal=0.6)
rubber = material("rubber", (0.006, 0.005, 0.004), rough=0.95)
rubber.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.08
glass = material("glass", (1, 1, 1), rough=0.0, transmission=1, ior=1.5)
ice = material("ice", (0.93, 0.96, 1.0), rough=0.12, transmission=1, ior=1.31)
amber = material("amber", (0.93, 0.36, 0.035), rough=0.0, transmission=1, ior=1.36)
garnet = material("garnet", (0.45, 0.03, 0.02), rough=0.0, transmission=1, ior=1.36)
gold = material("gold-liquor", (0.95, 0.66, 0.18), rough=0.0, transmission=1, ior=1.36)
peel = material("peel", (0.85, 0.28, 0.01), rough=0.45)
bulb = material("bulb", (1, 0.6, 0.25), emit=(1.0, 0.55, 0.2), strength=60)
strip = material("strip", (1, 0.6, 0.25), emit=(1.0, 0.48, 0.14), strength=3.5)


# ---- the bar ----


def tumbler(at, liquid, level=0.045):
    lathe("tumbler", [(0, 0), (0.036, 0), (0.039, 0.004), (0.043, 0.095), (0.0422, 0.097), (0.0405, 0.095), (0.0366, 0.016), (0.033, 0.013), (0, 0.013)], at, glass)
    top = 0.013 + level
    lathe("drink", [(0, 0.0128), (0.0332, 0.0128), (0.0368, 0.0165), (0.0368 + 0.0038 * level / 0.079, top), (0, top)], at, liquid)
    x, y, z = at
    cube = box("ice", (0.034, 0.034, 0.034), (x - 0.006, y + 0.004, z + top - 0.006), ice, bevel=0.007)
    cube.rotation_euler = (0.25, -0.18, 0.6)
    twist = [(x + 0.014 + 0.016 * math.cos(t), y - 0.008 + 0.016 * math.sin(t), z + top + 0.012 + 0.0045 * t) for t in [i * 0.45 for i in range(11)]]
    for a, b in zip(twist, twist[1:]):
        rod("twist", a, b, 0.0028, peel)


def coupe(at, liquid):
    lathe("coupe", [(0, 0), (0.034, 0), (0.033, 0.003), (0.006, 0.008), (0.0038, 0.02), (0.0038, 0.075), (0.012, 0.085), (0.038, 0.097), (0.05, 0.118), (0.0505, 0.128), (0.049, 0.128), (0.047, 0.119), (0.034, 0.101), (0.008, 0.09), (0, 0.089)], at, glass)
    lathe("coupe-drink", [(0, 0.0888), (0.0082, 0.0898), (0.0338, 0.1008), (0.0452, 0.116), (0, 0.116)], at, liquid)


# The back shelves are small on screen: fewer sides when the geometry has to be downloaded.
SHELF_SEGMENTS = (14 if portrait else 20) if args.export else 64


def decanter(at, liquid, radius, height):
    r, h = radius, height
    lathe("decanter", [(0, 0), (r, 0), (r * 1.04, 0.012), (r * 1.04, h * 0.55), (r * 0.42, h * 0.7), (r * 0.36, h * 0.93), (r * 0.46, h * 0.95), (r * 0.46, h), (r * 0.3, h), (r * 0.27, h * 0.71), (r * 0.96, h * 0.54), (r * 0.96, 0.016), (0, 0.016)], at, glass, SHELF_SEGMENTS)
    fill = h * random.uniform(0.2, 0.5)
    lathe("liquor", [(0, 0.0158), (r * 0.962, 0.0158), (r * 0.962, fill), (0, fill)], at, liquid, SHELF_SEGMENTS)
    lathe("stopper", [(0, h), (r * 0.34, h), (r * 0.4, h + 0.025), (0, h + 0.035)], at, brass if random.random() < 0.4 else glass, SHELF_SEGMENTS)


# Counter: a thick polished top with a rounded nose, panelled front, brass foot and edge rails.
# Off screen is not worth downloading: the exported counter and wall stop just past what the camera can see.
WIDTH = (1.9 if portrait else 3.4) if args.export else 4.6
WALL = (2.9 if portrait else 4.4) if args.export else 7

box("counter-top", (WIDTH, 0.68, 0.07), (0, 0, TOP - 0.035), counter_wood, bevel=0.022)
box("counter-body", (WIDTH - 0.1, 0.5, TOP - 0.1), (0, 0.02, (TOP - 0.1) / 2), panel_wood)
rod("edge-rail", (-WIDTH / 2, -0.365, TOP - 0.062), (WIDTH / 2, -0.365, TOP - 0.062), 0.011, brass)
box("floor", (9, 7, 0.1), (0, 0.6, -0.05), panel_wood, bevel=0)

# Back wall, back counter and three lit shelves.
box("wall", (WALL, 0.2, 3.4), (0, 2.02, 1.7), brick, bevel=0)
box("back-counter", (3.7, 0.42, 0.92), (0, 1.7, 0.46), panel_wood)
box("back-top", (3.76, 0.46, 0.045), (0, 1.68, 0.94), counter_wood, bevel=0.012)
SHELVES = [1.28, 1.68, 2.08]
for z in SHELVES:
    box("shelf", (3.3, 0.24, 0.035), (0, 1.8, z), panel_wood)
    box("shelf-light", (3.2, 0.012, 0.008), (0, 1.895, z + 0.022), strip, bevel=0)
    rod("shelf-lip", (-1.65, 1.675, z + 0.012), (1.65, 1.675, z + 0.012), 0.005, brass)
for x in (-1.68, -0.56, 0.56, 1.68):
    box("upright", (0.045, 0.26, 1.34), (x, 1.8, 1.63), blackened)

# Bottles: the four scanned wine bottles, mixed with glass decanters of spirits.
before = set(scene.objects)
bpy.ops.import_scene.gltf(filepath=str(CACHE / "wine_bottles_01" / "wine_bottles_01_2k.gltf"))
imported = [o for o in set(scene.objects) - before if o.type == "MESH"]
models = []
for obj in imported:
    mesh = obj.data
    mesh.transform(obj.matrix_world)
    centre = sum((v.co for v in mesh.vertices), mathutils.Vector()) / len(mesh.vertices)
    mesh.transform(mathutils.Matrix.Translation((-centre.x, -centre.y, 0)))
    models.append(mesh)
for obj in list(set(scene.objects) - before):
    bpy.data.objects.remove(obj)

for level, z in enumerate([0.962, *[s + 0.0175 for s in SHELVES]]):
    x = -1.56
    while x < 1.56:
        if all(abs(x - u) > 0.09 for u in (-1.68, -0.56, 0.56, 1.68)):
            y = 1.78 + random.uniform(-0.035, 0.03)
            if level and random.random() < 0.55:
                bottle = link(bpy.data.objects.new("wine", random.choice(models)))
                bottle.location = (x, y, z)
                bottle.rotation_euler.z = random.uniform(-0.5, 0.5)
                bottle.scale = (random.uniform(0.92, 1.05),) * 3
            elif level or abs(x) > 0.5:
                decanter((x, y, z), random.choice([amber, amber, gold, garnet]), random.uniform(0.036, 0.055), random.uniform(0.2, 0.31))
        x += random.uniform(0.1, 0.165)

# On the counter: the visitor's drink, a coupe, a shaker, a jigger and a bar mat.
tumbler((0.16, -0.12, TOP), amber, 0.04)
coupe((-0.2, 0.14, TOP) if portrait else (-0.52, 0.12, TOP), garnet)
lathe("shaker", [(0, 0), (0.033, 0), (0.036, 0.006), (0.047, 0.13), (0.045, 0.138), (0.041, 0.145), (0.031, 0.19), (0.019, 0.2), (0.018, 0.225), (0.014, 0.23), (0, 0.232)], (0.3, 0.2, TOP) if portrait else (0.55, 0.14, TOP), steel)
lathe("jigger", [(0, 0.04), (0.003, 0.039), (0.017, 0), (0.019, 0.001), (0.0045, 0.045), (0.004, 0.05), (0.024, 0.094), (0.0225, 0.095), (0.003, 0.055), (0, 0.054)], (0.36, -0.14, TOP) if portrait else (0.7, -0.02, TOP), brass)
box("mat", (0.34, 0.2, 0.008), (0.34 if portrait else 0.58, 0.18 if portrait else 0.12, TOP + 0.001), rubber, bevel=0.003)

# Three brass pendant lamps over the counter.
LAMPS = (-0.24, 0.34) if portrait else (-0.56, 0.64)
for x in LAMPS:
    rod("cord", (x, 0.22, 2.9), (x, 0.22, 1.75), 0.004, blackened)
    lathe("shade", [(0.012, 1.76), (0.032, 1.747), (0.048, 1.72), (0.11, 1.63), (0.108, 1.627), (0.045, 1.715), (0.029, 1.74), (0, 1.746)], (x, 0.22, 0), brass)
    lathe("lamp-bulb", [(0, 1.628), (0.018, 1.636), (0.024, 1.655), (0.014, 1.68), (0, 1.685)], (x, 0.22, 0), bulb, 32)


# ---- light ----


for x in LAMPS:
    area("pool", (x, 0.2, 1.61), (x * 0.8, 0.0, TOP), 8, (1.0, 0.62, 0.3), 0.14)
# A tight warm spot picks out the visitor's drink, and a low strip lifts the bottles on the back counter.
area("drink-key", (0.5, 0.35, 1.75), (0.16, -0.12, TOP + 0.05), 4.5, (1.0, 0.72, 0.42), 0.12)
area("drink-back", (-0.05, 0.55, 1.2), (0.16, -0.12, TOP + 0.04), 1.6, (1.0, 0.55, 0.2), 0.2)
area("under-glow", (0, 1.55, 1.24), (0, 1.8, 1.0), 5, (1.0, 0.55, 0.22), 3.1, 0.05, glossy=True)
area("wall-wash", (-1.9, 0.9, 2.5), (-0.6, 2.0, 1.4), 6, (1.0, 0.5, 0.22), 0.5)
for z in SHELVES:
    area("shelf-glow", (0, 1.9, z + 0.3), (0, 1.7, z), 4, (1.0, 0.52, 0.18), 3.1, 0.05, glossy=True)
area("fill", (-2.2, -1.4, 2.1), (0, 0.5, 1.1), 9, (1.0, 0.72, 0.5), 1.2)
area("rim", (2.4, 0.9, 1.9), (0, 0, 1.1), 7, (0.45, 0.6, 1.0), 0.6, glossy=True)

common.environment("warm_restaurant_night", 0.22)  # mostly for reflections in glass and brass

common.finish(
    eye=(0.04, -1.22, 1.66) if portrait else (0.02, -1.2, 1.53),
    aim=(0.05, 0.45, 1.26 if portrait else 1.29),
    lens=29 if portrait else 33,
    focus=(0.16, -0.12, TOP + 0.06),
    fstop=2.0,
    spec={
        "groups": {
            "room": ["wall", "counter-body", "back-counter", "back-top", "shelf", "shelf-lip", "upright"],
            "counter": ["counter-top", "edge-rail", "mat"],
            "bottles": ["wine", "decanter", "stopper"],
            "props": ["tumbler", "drink", "ice", "twist", "coupe", "coupe-drink", "shaker", "jigger", "cord", "shade"],
        },
        "glow": {"bulbs": (["lamp-bulb"], (6, 3.2, 1.3)), "strips": (["shelf-light"], (2.4, 1.15, 0.38))},
        "share": {"room": 0.5},
        # The shelves sit behind the focus: soften them as the camera would.
        "soft": {"room": 1, "bottles": 1},
        "thin": {"wine": 600 if portrait else 1000},
    },
)

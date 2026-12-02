"""18:00: a football pitch at dusk, floodlights narrowing to one amber pool with the ball and a captain's armband.

Run as described in common.py. Everything is built here; no downloaded files.
"""

import math
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.dont_write_bytecode = True

import common  # noqa: E402
from common import V, area, backdrop, blob, box, ground, lathe, material, mesh_object, mottled, rod, spot  # noqa: E402

common.setup(18)
portrait = common.portrait

grass = mottled("grass", (0.012, 0.05, 0.012), (0.045, 0.13, 0.028), 9, rough=0.95, bump=0.035, specular=0.15)
chalk = material("chalk", (0.62, 0.64, 0.58), rough=0.9, specular=0.1)
post = material("post", (0.75, 0.75, 0.72), rough=0.4)
mast = material("mast", (0.03, 0.035, 0.045), rough=0.6, metal=0.7)
leather = material("leather", (0.72, 0.7, 0.66), rough=0.38, coat=0.3)
patch = material("patch", (0.012, 0.012, 0.014), rough=0.38, coat=0.3)
armband = material("armband", (0.9, 0.42, 0.03), rough=0.55)
stand = material("stand", (0.008, 0.01, 0.016), rough=0.9)
lamp = material("lamp", (1, 0.96, 0.9), emit=(1.0, 0.95, 0.88), strength=55)
window = material("window", (1, 0.7, 0.35), emit=(1.0, 0.62, 0.28), strength=6)

# Mown stripes: the grass rises and falls a hair, and alternate bands catch the light differently.
ground("turf", 55, -4, 120, grass, light=(10, 80), height=lambda x, y: 0.006 * math.sin(x * 7.1) * math.sin(y * 5.3) + (0.004 if int((y + 40) // 5) % 2 else 0))


def line(a, b, width=0.12):
    (ax, ay), (bx, by) = a, b
    dx, dy = bx - ax, by - ay
    length = math.hypot(dx, dy)
    nx, ny = -dy / length * width / 2, dx / length * width / 2
    steps = max(1, int(length / 2))
    verts, faces = [], []
    for i in range(steps + 1):
        x, y = ax + dx * i / steps, ay + dy * i / steps
        verts += [(x + nx, y + ny, 0.018), (x - nx, y - ny, 0.018)]
    for i in range(steps):
        faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    mesh_object("lines", verts, faces, chalk, smooth=False)


# Halfway line and centre circle at the visitor's feet, penalty area and goal ahead.
line((-30, 6.5), (30, 6.5))
ring = [(9.15 * math.cos(a), 6.5 + 9.15 * math.sin(a)) for a in [i * math.tau / 72 for i in range(73)]]
for a, b in zip(ring, ring[1:]):
    line(a, b)
for a, b in [((-20, 42), (20, 42)), ((-20, 42), (-20, 58)), ((20, 42), (20, 58)), ((-30, 58), (30, 58)), ((-9, 52.5), (-9, 58)), ((9, 52.5), (9, 58)), ((-9, 52.5), (9, 52.5))]:
    line(a, b)

# The goal, with its net.
for x in (-3.66, 3.66):
    rod("goal", (x, 58, 0), (x, 58, 2.44), 0.07, post, 16)
    rod("goal", (x, 58, 2.44), (x, 59.6, 1.9), 0.04, post, 10)
    rod("goal", (x, 59.6, 1.9), (x, 60.2, 0), 0.04, post, 10)
rod("goal", (-3.66, 58, 2.44), (3.66, 58, 2.44), 0.07, post, 16)
for i in range(25):
    x = -3.66 + i * 0.305
    rod("net", (x, 59.6, 1.9), (x, 60.2, 0), 0.008, post, 4)
    rod("net", (x, 58, 2.44), (x, 59.6, 1.9), 0.008, post, 4)
for k in range(1, 8):
    z = 1.9 * k / 8
    rod("net", (-3.66, 60.2 - 0.6 * k / 8, z), (3.66, 60.2 - 0.6 * k / 8, z), 0.008, post, 4)

# Stands in silhouette, with a few lit windows.
for x, y, w, h in [(-34, 66, 26, 6), (-4, 72, 36, 8), (32, 66, 24, 5.5), (-44, 38, 10, 5), (44, 38, 10, 5)]:
    box("stand", (w, 5, h), (x, y, h / 2), stand, bevel=0.2)
    box("stand", (w + 1.5, 6, 0.4), (x, y - 0.5, h + 0.8), stand, bevel=0.1)
    for _ in range(int(w)):
        box("windows", (0.35, 0.05, 0.22), (x + random.uniform(-w / 2.2, w / 2.2), y - 2.55, random.uniform(1.0, h - 0.7)), window, bevel=0)

# Four floodlight towers, each a bank of lamps, throwing light down the pitch.
NEAR, FAR = (10.5, 48) if portrait else (24, 30), (20, 62)
for x, y in [(-NEAR[0], NEAR[1]), (NEAR[0], NEAR[1]), (-FAR[0], FAR[1]), (FAR[0], FAR[1])]:
    rod("tower", (x, y, 0), (x, y, 17), 0.35, mast, 12, end=0.18)
    box("tower", (3.4, 0.4, 2.0), (x, y, 17.6), mast, bevel=0.08)
    for i in range(5):
        for j in range(3):
            blob("lamps", (x - 1.3 + i * 0.65, y - 0.26, 17.0 + j * 0.6), (0.2, 0.08, 0.2), lamp, detail=1)
    spot("flood", (x * 0.96, y - 1.2, 17.4), (x * 0.15, 20, 0), 26000, (0.84, 0.9, 1.0), 66, 0.8, 0.8)

# The one amber pool, the ball in it, and the armband beside the ball.
BALL = (0.35 if portrait else 0.75, 3.6, 0.11)
spot("pool", (BALL[0] - 1.5, 1.0, 7.5), (BALL[0], 3.9, 0), 3600, (1.0, 0.36, 0.03), 30, 0.65, 0.35)
area("kiss", (BALL[0] + 0.9, 2.7, 0.9), BALL, 22, (1.0, 0.6, 0.25), 0.4)
ball = blob("ball", BALL, (0.11, 0.11, 0.11), leather, detail=5)
# Twelve dark patches, centred on the corners of an icosahedron.
GOLD = (1 + 5**0.5) / 2
corners = [V(v).normalized() for a in (-1, 1) for b in (-GOLD, GOLD) for v in ((0, a, b), (a, b, 0), (b, 0, a))]
ball.data.materials.append(patch)
for face in ball.data.polygons:
    if any(face.center.normalized().angle(c) < 0.34 for c in corners):
        face.material_index = 1
ball.rotation_euler = (0.5, 0.2, 0.9)
band = lathe("armband", [(0.062, 0), (0.07, 0.004), (0.07, 0.05), (0.062, 0.054), (0.058, 0.05), (0.058, 0.004), (0.062, 0)], (BALL[0] - 0.34, 3.35, 0.035), armband, 64)
band.rotation_euler = (0.32, -0.18, 0.0)

# Dusk: deep blue overhead, an ember line on the horizon.
DUSK = [(-20, (0.02, 0.012, 0.012)), (2, (0.75, 0.2, 0.045)), (11, (0.42, 0.12, 0.12)), (30, (0.05, 0.05, 0.14)), (80, (0.008, 0.014, 0.05)), (170, (0.003, 0.006, 0.025))]
backdrop("sky", DUSK, top=300, strength=0.8)
common.sky([(-1, (0.01, 0.012, 0.015)), (0.0, (0.2, 0.08, 0.05)), (0.15, (0.04, 0.05, 0.12)), (1, (0.005, 0.01, 0.035))], strength=0.7)

common.finish(
    eye=(0.0, -1.2, 1.62),
    aim=(0.05, 12, 0.5 if portrait else 0.85),
    lens=26 if portrait else 28,
    focus=BALL,
    fstop=4.0,
    spec={
        "groups": {
            "view": ["turf", "sky"],
            "lines": ["lines"],
            "things": ["ball", "armband"],
            "ground-works": ["goal", "net", "tower", "stand"],
        },
        "glow": {"lamps": (["lamps"], (5, 4.7, 4.2)), "windows": (["windows"], (2.2, 1.35, 0.55))},
        "share": {"lines": 0.5, "things": 0.5, "ground-works": 0.5},
        "project": ["view"],
    },
    exposure=0.5,
)

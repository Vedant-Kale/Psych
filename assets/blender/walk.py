"""05:00: a misty park path before sunrise, a coffee on the fence beside you and a wolf alongside.

Run as described in common.py. Needs the files from assets/fetch.py.
"""

import math
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.dont_write_bytecode = True

import common  # noqa: E402
from common import V, area, backdrop, blob, box, ground, lathe, material, mist, mottled, rod, textured  # noqa: E402

common.setup(5)
portrait = common.portrait

earth = mottled("earth", (0.012, 0.022, 0.014), (0.035, 0.06, 0.03), 5, rough=0.95, bump=0.05, specular=0.1)
gravel = mottled("gravel", (0.035, 0.033, 0.03), (0.16, 0.15, 0.13), 38, rough=0.92, bump=0.012, specular=0.15)
bark = mottled("bark", (0.006, 0.005, 0.005), (0.03, 0.024, 0.02), 9, rough=0.9, bump=0.04, specular=0.05)
leaves = mottled("leaves", (0.004, 0.012, 0.008), (0.02, 0.042, 0.025), 6, rough=0.9, bump=0.12, specular=0.05)
rail = textured("rail", "dark_wood", 1.4, tint=(0.3, 0.3, 0.3), rough=(0.5, 0.8))
paper = material("cup", (0.55, 0.47, 0.36), rough=0.75)
lid = material("lid", (0.012, 0.011, 0.01), rough=0.35)
fur = mottled("fur", (0.035, 0.037, 0.042), (0.2, 0.2, 0.2), 26, rough=0.95, bump=0.02, specular=0.05)
dark_fur = mottled("dark-fur", (0.008, 0.009, 0.012), (0.06, 0.06, 0.065), 30, rough=0.95, bump=0.02, specular=0.05)
pale_fur = mottled("pale-fur", (0.16, 0.15, 0.14), (0.42, 0.4, 0.36), 28, rough=0.95, bump=0.02, specular=0.05)
eye = material("eye", (1, 0.62, 0.1), emit=(1.0, 0.55, 0.08), strength=2.5)
lamp = material("lamp", (1, 0.72, 0.4), emit=(1.0, 0.66, 0.32), strength=18)


def path_x(y):
    return 1.5 * math.sin(y / 11)


ground("land", 40, -3, 90, earth, cols=70, rows=80, light=(36, 56), height=lambda x, y: 0.9 * max(0, abs(x - path_x(y)) - 3) ** 0.6 * (0.6 + 0.4 * math.sin(x * 0.7 + y * 0.23)))

# The path, winding away.
verts, faces = [], []
for i in range(161):
    y = -3 + i * 0.56
    verts += [(path_x(y) - 1.25, y, 0.012), (path_x(y) + 1.25, y, 0.012)]
    if i:
        a = 2 * i
        faces.append((a - 2, a - 1, a + 1, a))
common.mesh_object("path", verts, faces, gravel, smooth=False)


def tree(x, y, height):
    near = y < 22  # distant trees are shapes in the mist: fewer faces are never seen
    base = V((x, y, 0))
    top = base + V((random.uniform(-0.4, 0.4), random.uniform(-0.4, 0.4), height))
    rod("trunks", base, top, 0.17 * height / 6, bark, 8 if near else 5, end=0.05)
    for _ in range(5 if near else 2):
        start = base.lerp(top, random.uniform(0.45, 0.85))
        tip = start + V((random.uniform(-1.6, 1.6), random.uniform(-1.0, 1.0), random.uniform(0.5, 1.5)))
        rod("trunks", start, tip, 0.05 * height / 6, bark, 4, end=0.008)
    for _ in range(11 if near else 7):
        centre = top + V((random.uniform(-1.5, 1.5), random.uniform(-1.2, 1.2), random.uniform(-1.1, 0.9)))
        crown = blob("crowns", centre, (random.uniform(0.35, 0.8),) * 2 + (random.uniform(0.25, 0.5),), leaves, detail=2 if near else 1)
        for vertex in crown.data.vertices:  # ragged edges, so it reads as foliage rather than a ball
            vertex.co *= random.uniform(0.6, 1.35)


for i in range(26):
    y = 5 + i * 2.9 + random.uniform(-1, 1)
    for side in (-1, 1):
        tree(path_x(y) + side * random.uniform(2.8, 7.5), y + side * random.uniform(-1, 1), random.uniform(3.8, 6.8))

for y in (13, 27, 45):
    x = path_x(y) - 1.9
    rod("posts", (x, y, 0), (x, y, 2.9), 0.05, bark, 8)
    blob("lamps", (x, y, 3.0), (0.11, 0.11, 0.13), lamp, detail=2)
    area("lamplight", (x, y, 2.85), (x + 0.5, y, 0), 45, (1.0, 0.62, 0.3), 0.2)

# The fence beside you, with the coffee you set down on it.
FX = 0.52 if portrait else 1.12
for y in (0.55, 2.4, 4.4, 6.6, 9.0):
    box("fence", (0.11, 0.11, 1.12), (-FX - 0.2 - 0.05 * y, y, 0.56), rail, bevel=0.012)
rod("fence", (-FX - 0.22, 0.1, 1.06), (-FX - 0.68, 9.2, 1.06), 0.055, rail, 14)
CUP = (-FX - 0.245, 0.62, 1.11)
lathe("cup", [(0, 0), (0.031, 0), (0.043, 0.115), (0.041, 0.116), (0, 0.116)], CUP, paper, 48)
lathe("sleeve", [(0.0362, 0.034), (0.0405, 0.082), (0.0418, 0.082), (0.0375, 0.034)], CUP, rail, 48)
lathe("lid", [(0.046, 0.114), (0.047, 0.122), (0.039, 0.126), (0.036, 0.136), (0, 0.137), (0, 0.115)], CUP, lid, 48)

# The wolf, walking beside you a few steps ahead, head turned your way.
WX, WY = (0.55, 4.6) if portrait else (1.35, 4.3)
turn = math.radians(-62)


def w(forward, side, up):
    return V((WX + forward * math.cos(turn) - side * math.sin(turn), WY - forward * math.sin(turn) * -1 + side * math.cos(turn), up))


def part(at, size, mat, yaw=turn, detail=4):
    piece = blob("wolf", at, size, mat, detail=detail)
    piece.rotation_euler.z = yaw
    return piece


part(w(0.0, 0, 0.62), (0.52, 0.19, 0.22), fur)
part(w(0.3, 0, 0.66), (0.27, 0.215, 0.27), fur)
part(w(-0.34, 0, 0.62), (0.25, 0.18, 0.22), fur)
part(w(0.0, 0, 0.74), (0.5, 0.15, 0.13), dark_fur)
part(w(0.38, 0, 0.53), (0.17, 0.15, 0.2), pale_fur)
rod("wolf", w(0.44, 0, 0.74), w(0.66, -0.02, 0.92), 0.15, fur, 18, end=0.095)
HEAD = w(0.7, -0.03, 0.95)
toward = (V((0.0, -1.4, 1.2)) - HEAD).normalized()
face = math.atan2(toward.y, toward.x)
part(HEAD, (0.14, 0.13, 0.125), fur, face)
muzzle = HEAD + V((math.cos(face) * 0.23, math.sin(face) * 0.23, -0.04))
rod("wolf", HEAD + V((math.cos(face) * 0.07, math.sin(face) * 0.07, -0.025)), muzzle, 0.075, pale_fur, 14, end=0.034)
part(muzzle, (0.034, 0.034, 0.03), lid, face, 2)
for side in (-1, 1):
    across = V((-math.sin(face), math.cos(face), 0)) * side
    rod("wolf", HEAD + across * 0.075 + V((0, 0, 0.08)), HEAD + across * 0.1 + V((0, 0, 0.23)), 0.048, dark_fur, 8, end=0.003)
    blob("eyes", HEAD + V((math.cos(face) * 0.118, math.sin(face) * 0.118, 0.025)) + across * 0.052, (0.013, 0.013, 0.01), eye, detail=2)
for forward, side, swing in [(0.36, 0.11, 0.12), (0.33, -0.11, -0.06), (-0.4, 0.12, -0.1), (-0.36, -0.12, 0.1)]:
    knee = w(forward + swing * 0.3, side, 0.3)
    rod("wolf", w(forward, side, 0.58), knee, 0.075, fur, 10, end=0.037)
    foot = w(forward + swing, side, 0.03)
    rod("wolf", knee, foot, 0.037, dark_fur, 10, end=0.027)
    part(foot + V((0, 0, 0.0)), (0.06, 0.042, 0.028), dark_fur, turn, 2)
rod("wolf", w(-0.52, 0, 0.66), w(-0.82, 0.02, 0.5), 0.085, fur, 14, end=0.075)
rod("wolf", w(-0.82, 0.02, 0.5), w(-1.02, 0.03, 0.28), 0.075, dark_fur, 14, end=0.012)

SKY = [(-20, (0.03, 0.045, 0.06)), (6, (0.2, 0.27, 0.32)), (26, (0.09, 0.14, 0.23)), (90, (0.02, 0.04, 0.1)), (170, (0.008, 0.018, 0.055))]
backdrop("sky", SKY, radius=150, top=170)
common.sky([(-1, (0.02, 0.025, 0.03)), (0.1, (0.16, 0.22, 0.3)), (1, (0.03, 0.06, 0.14))], strength=1.6)
area("firstlight", (3.5, 0.5, 3.4), (WX, WY, 0.6), 90, (0.65, 0.75, 1.0), 2.0)
area("rim", (WX + 1.2, WY + 3.2, 1.8), (WX, WY, 0.7), 70, (1.0, 0.68, 0.42), 0.6)
mist((0.12, 0.17, 0.21), 4.0, 48.0)

common.finish(
    eye=(0.0, -1.4, 1.55),
    aim=(-0.05 if portrait else 0.0, 4.5, 0.82 if portrait else 1.0),
    lens=29 if portrait else 32,
    focus=(WX, WY, 0.8),
    fstop=2.8,
    spec={
        "groups": {
            "view": ["land", "path", "sky"],
            "woods": ["trunks", "crowns", "posts"],
            "near": ["fence", "cup", "sleeve", "lid"],
            "wolf": ["wolf"],
        },
        "glow": {"lamps": (["lamps"], (3.4, 2.2, 1.05)), "eyes": (["eyes"], (2.6, 1.5, 0.2))},
        "share": {"near": 0.5, "wolf": 0.5},
        "project": ["view"],
        "thin": {},
    },
    exposure=0.7,
)

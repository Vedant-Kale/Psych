"""01:00: a desk late at night, lit by its screen; above it the shapes of a system lifting out of the code.

Run as described in common.py. Needs the files from assets/fetch.py.
"""

import math
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.dont_write_bytecode = True

import common  # noqa: E402
from common import area, backdrop, box, lathe, material, rod, spot, textured  # noqa: E402

common.setup(1)
portrait = common.portrait
TOP = 0.76

wood = textured("desktop", "wood_table_001", 0.8, tint=(0.36, 0.2, 0.12), rough=(0.2, 0.48), coat=0.3, bump=0.35)
wall = textured("plaster", "dark_wood", 0.5, tint=(0.34, 0.27, 0.24), rough=(0.7, 0.95), bump=0.4)
plastic = material("plastic", (0.012, 0.012, 0.014), rough=0.42)
alloy = material("alloy", (0.28, 0.29, 0.31), rough=0.32, metal=1)
ceramic = material("ceramic", (0.62, 0.55, 0.46), rough=0.18, coat=0.5)
coffee = material("coffee", (0.025, 0.01, 0.004), rough=0.08)
paper = material("paper", (0.6, 0.55, 0.45), rough=0.9, specular=0.1)
panel = material("panel", (0.004, 0.008, 0.016), rough=0.12, emit=(0.012, 0.03, 0.065), strength=1.0)
brass = material("brass", (0.7, 0.45, 0.18), rough=0.28, metal=1)
night_blue = material("pane", (0.004, 0.008, 0.02), rough=0.05)


def glow(name, rgb, strength):
    return material(name, rgb, emit=rgb, strength=strength)


CODE = [glow("code-blue", (0.25, 0.55, 1.0), 2.4), glow("code-pale", (0.65, 0.75, 0.9), 1.8), glow("code-amber", (1.0, 0.55, 0.14), 2.6), glow("code-green", (0.3, 0.85, 0.5), 1.8)]
wire = glow("wire", (1.0, 0.5, 0.1), 5.0)
lampbulb = glow("lampbulb", (1.0, 0.62, 0.28), 40)
city = glow("city", (1.0, 0.66, 0.34), 4)

box("desk", (2.3 if portrait else 3.0, 0.95, 0.05), (0, 0.05, TOP - 0.025), wood, bevel=0.012)
box("wall", (6, 0.15, 3.2), (0, 1.05, 1.6), wall, bevel=0)


def monitor(x, y, width, height, turn, lines):
    z = TOP + 0.13 + height / 2
    c, s = math.cos(turn), math.sin(turn)

    def at(u, depth, v):
        return (x + u * c - depth * s, y + u * s + depth * c, z + v)

    body = box("monitor", (width + 0.025, 0.028, height + 0.025), at(0, 0.016, 0), plastic, bevel=0.006)
    screen = box("screen", (width, 0.006, height), at(0, -0.001, 0), panel, bevel=0)
    body.rotation_euler.z = screen.rotation_euler.z = turn
    rod("monitor", at(0, 0.05, -height / 2), (x - 0.06 * s, y + 0.06 * c, TOP + 0.012), 0.022, alloy, 16)
    lathe("monitor", [(0, 0.012), (0.12, 0.012), (0.125, 0.006), (0.125, 0), (0, 0)], (x - 0.06 * s, y + 0.06 * c, TOP), alloy, 48)
    # Lines of code: short bars of light, indented like a real file.
    row, indent = 0, 0
    pitch = height / (lines + 2)
    while row < lines:
        indent = max(0, min(4, indent + random.choice([-1, 0, 0, 1])))
        u = -width / 2 + 0.03 + indent * 0.028
        for _ in range(random.randint(1, 4)):
            length = random.uniform(0.02, 0.1)
            if u + length > width / 2 - 0.03:
                break
            shade = random.randrange(len(CODE))
            bar = box(f"code{shade}", (length, 0.002, pitch * 0.42), at(u + length / 2, -0.006, height / 2 - pitch * (row + 1.4)), CODE[shade], bevel=0)
            bar.rotation_euler.z = turn
            u += length + 0.012
        row += 1


monitor(0.0, 0.34, 0.62 if portrait else 0.86, 0.46, 0.0, 22)
if not portrait:
    monitor(-0.82, 0.2, 0.44, 0.36, 0.5, 18)

# The system lifting off the screen: boxes joined by threads of amber light.
nodes = [(-0.36, 0.14, 1.52), (-0.1, 0.02, 1.68), (0.2, 0.1, 1.58), (0.4, -0.02, 1.74), (0.02, 0.18, 1.84), (-0.3, -0.04, 1.86)]
if portrait:
    nodes = [(x * 0.62, y, z + 0.06) for x, y, z in nodes]
nodes = [(x, y, z - 0.09) for x, y, z in nodes]
for i, (x, y, z) in enumerate(nodes):
    w, h, d = 0.075 + 0.025 * (i % 3), 0.05, 0.05
    corners = [(x + sx * w / 2, y + sy * d / 2, z + sz * h / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    for a in range(8):
        for b in range(a + 1, 8):
            if sum(1 for k in range(3) if abs(corners[a][k] - corners[b][k]) > 1e-6) == 1:
                rod("wires", corners[a], corners[b], 0.0016, wire, 5)
for a, b in [(0, 1), (1, 2), (2, 3), (1, 4), (4, 3), (0, 5), (5, 4)]:
    rod("wires", nodes[a], nodes[b], 0.0009, wire, 4)

# Keyboard with its keys, a mouse, a mug of coffee, a notebook and pen.
box("keyboard", (0.44, 0.15, 0.018), (0.0, -0.1, TOP + 0.009), alloy, bevel=0.006)
for row in range(5):
    for col in range(14):
        box("keys", (0.026, 0.023, 0.012), (-0.195 + col * 0.03, -0.155 + row * 0.028, TOP + 0.022), plastic, bevel=0.003)
mouse = common.blob("mouse", (0.34, -0.1, TOP + 0.016), (0.033, 0.055, 0.019), plastic, detail=4)
MUG = (0.3 if portrait else 0.62, -0.02, TOP)
lathe("mug", [(0, 0), (0.037, 0), (0.042, 0.006), (0.044, 0.1), (0.0425, 0.103), (0.039, 0.1), (0.037, 0.012), (0, 0.012)], MUG, ceramic, 64)
lathe("coffee", [(0, 0.082), (0.0388, 0.082), (0, 0.0825)], MUG, coffee, 48)
handle = [(MUG[0] + 0.043 + 0.026 * math.sin(t), MUG[1], MUG[2] + 0.052 - 0.03 * math.cos(t)) for t in [i * math.pi / 10 for i in range(11)]]
for a, b in zip(handle, handle[1:]):
    rod("mug", a, b, 0.0065, ceramic, 10)
note = box("notebook", (0.2, 0.27, 0.014), (-0.36 if portrait else -0.5, -0.12, TOP + 0.007), paper, bevel=0.002)
note.rotation_euler.z = 0.22
rod("pen", (note.location.x - 0.03, -0.2, TOP + 0.021), (note.location.x + 0.06, -0.05, TOP + 0.021), 0.0048, brass, 12)

# A jointed desk lamp pouring warm light across the left of the desk.
LAMP = -0.5 if portrait else -1.05
lathe("lampstand", [(0, 0), (0.08, 0), (0.082, 0.014), (0.02, 0.026), (0, 0.026)], (LAMP, 0.22, TOP), brass, 48)
rod("lampstand", (LAMP, 0.22, TOP + 0.02), (LAMP - 0.09, 0.22, TOP + 0.36), 0.008, brass, 12)
rod("lampstand", (LAMP - 0.09, 0.22, TOP + 0.36), (LAMP + 0.1, 0.12, TOP + 0.54), 0.008, brass, 12)
shade = lathe("lampshade", [(0.012, 0.075), (0.032, 0.066), (0.075, 0), (0.072, -0.003), (0.028, 0.06), (0, 0.065)], (LAMP + 0.12, 0.11, TOP + 0.48), brass, 64)
common.blob("lamplight", (LAMP + 0.12, 0.11, TOP + 0.497), (0.022, 0.022, 0.018), lampbulb, detail=3)

# A window on the city, to the right.
WIN = 0.62 if portrait else 1.45
box("windowpane", (0.82, 0.02, 1.05), (WIN, 0.97, 1.75), night_blue, bevel=0)
for dx in (-0.42, 0, 0.42):
    box("frame", (0.025, 0.04, 1.1), (WIN + dx, 0.95, 1.75), plastic, bevel=0.004)
for dz in (-0.54, 0, 0.54):
    box("frame", (0.88, 0.04, 0.025), (WIN, 0.95, 1.75 + dz), plastic, bevel=0.004)
# Towers across the street, a few windows still lit.
x = -0.39
while x < 0.37:
    width, height = random.uniform(0.07, 0.14), random.uniform(0.28, 0.78)
    width = min(width, 0.39 - x)
    box("towers", (width - 0.008, 0.004, height), (WIN + x + width / 2, 0.957, 1.23 + height / 2), plastic, bevel=0)
    for column in range(int((width - 0.02) / 0.022)):
        for floor in range(int((height - 0.03) / 0.028)):
            if random.random() < 0.16:
                box("citylights", (0.011, 0.002, 0.012), (WIN + x + 0.016 + column * 0.022, 0.953, 1.25 + floor * 0.028), city, bevel=0)
    x += width

area("screenlight", (0.0, 0.28, TOP + 0.36), (0.0, -0.8, TOP), 12, (0.35, 0.6, 1.0), 0.7, 0.4)
spot("desklamp", (LAMP + 0.12, 0.11, TOP + 0.47), (LAMP + 0.4, -0.05, TOP), 60, (1.0, 0.6, 0.27), 125, 0.8, 0.05)
area("systemlight", (0.05, -0.25, 1.75), (0.0, 0.5, 1.4), 6, (1.0, 0.55, 0.18), 0.5)
area("moon", (1.9, -0.6, 2.2), (0.2, 0.3, 0.8), 26, (0.35, 0.5, 0.95), 0.9)
area("warmroom", (-2.0, -0.8, 1.9), (-0.2, 0.6, 1.1), 14, (1.0, 0.55, 0.28), 0.9)
common.sky([(-1, (0.001, 0.001, 0.002)), (0.2, (0.004, 0.006, 0.014)), (1, (0.006, 0.008, 0.016))])

common.finish(
    eye=(0.02, -1.6, 1.5) if portrait else (0.04, -1.52, 1.45),
    aim=(0.0, 0.25, 1.08 if portrait else 1.08),
    lens=30 if portrait else 33,
    focus=(0.0, 0.3, 1.2),
    fstop=2.8,
    spec={
        "groups": {
            "room": ["wall", "frame", "windowpane", "towers"],
            "desk": ["desk", "notebook", "pen"],
            "screens": ["monitor", "screen"],
            "gear": ["keyboard", "keys", "mouse", "mug", "coffee", "lampstand", "lampshade"],
        },
        "glow": {
            "blue": (["code0"], (0.45, 0.9, 1.9)),
            "pale": (["code1"], (1.35, 1.5, 1.75)),
            "amber": (["code2"], (1.9, 0.9, 0.2)),
            "green": (["code3"], (0.45, 1.6, 0.85)),
            "wires": (["wires"], (2.6, 0.85, 0.12)),
            "lamplight": (["lamplight"], (6, 3.6, 1.6)),
            "citylights": (["citylights"], (2.2, 1.45, 0.7)),
        },
        "share": {"room": 0.5},
        "soft": {"room": 1},
    },
    exposure=0.8,
)

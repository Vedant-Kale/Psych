"""What every hour's scene script shares: arguments, materials, shapes, lights, and the render or export at the end.

Metres, Z up; the visitor sits at -Y looking along +Y.

Each scene renders its still pictures and exports its 3D files the same way (NAME = pitch, bar, desk, walk, dawn):
  Blender -b --factory-startup --python assets/blender/NAME.py -- --out public/night/NAME-wide.webp --width 1920 --height 1080
  Blender -b --factory-startup --python assets/blender/NAME.py -- --out public/night/NAME-phone.webp --width 780 --height 1688
  Blender -b --factory-startup --python assets/blender/NAME.py -- --export public/night/3d/NAME/wide --width 1920 --height 1080
  Blender -b --factory-startup --python assets/blender/NAME.py -- --export public/night/3d/NAME/phone --width 780 --height 1688 --atlas 1024
"""

import argparse
import math
import pathlib
import random
import sys

import bmesh
import bpy
import mathutils

CACHE = pathlib.Path(__file__).resolve().parents[1] / "cache"
V = mathutils.Vector

args = None
scene = None
portrait = False  # a phone sees about half the width, so scenes move their props inwards


def setup(seed):
    global args, scene, portrait
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", help="render one picture to this file")
    parser.add_argument("--export", help="instead of a picture, bake the light and write the 3D files to this folder")
    parser.add_argument("--atlas", type=int, default=2048, help="largest baked texture, in pixels")
    parser.add_argument("--width", type=int, default=1920)
    parser.add_argument("--height", type=int, default=1080)
    parser.add_argument("--samples", type=int, help="default: 256 for a picture, 128 for baking")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    if not args.out and not args.export:
        raise SystemExit("give --out or --export")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    portrait = args.height > args.width
    random.seed(seed)
    return args


# ---- materials ----


def material(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, transmission=0.0, ior=1.45, emit=None, strength=0.0, coat=0.0, specular=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    values = {
        "Base Color": (*color, 1),
        "Roughness": rough,
        "Metallic": metal,
        "Transmission Weight": transmission,
        "IOR": ior,
        "Coat Weight": coat,
    }
    if emit:
        values["Emission Color"] = (*emit, 1)
        values["Emission Strength"] = strength
    if specular is not None:
        values["Specular IOR Level"] = specular
    for key, value in values.items():
        shader.inputs[key].default_value = value
    return mat


def textured(name, asset, scale, tint=(1, 1, 1), rough=(0.0, 1.0), coat=0.0, bump=1.0):
    """A Poly Haven texture set, box-projected in object space so no UVs are needed."""
    mat = material(name, coat=coat)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes["Principled BSDF"]
    coords = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (scale, scale, scale)
    links.new(coords.outputs["Object"], mapping.inputs["Vector"])

    def image(kind, data):
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(CACHE / asset / f"{asset}_{kind}_2k.jpg"))
        node.projection = "BOX"
        node.projection_blend = 0.2
        if data:
            node.image.colorspace_settings.name = "Non-Color"
        links.new(mapping.outputs["Vector"], node.inputs["Vector"])
        return node

    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    links.new(image("diff", False).outputs["Color"], mix.inputs[6])
    mix.inputs[7].default_value = (*tint, 1)
    links.new(mix.outputs[2], shader.inputs["Base Color"])
    spread = nodes.new("ShaderNodeMapRange")
    spread.inputs["To Min"].default_value, spread.inputs["To Max"].default_value = rough
    links.new(image("rough", True).outputs["Color"], spread.inputs["Value"])
    links.new(spread.outputs["Result"], shader.inputs["Roughness"])
    normal = nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = bump
    links.new(image("nor_gl", True).outputs["Color"], normal.inputs["Color"])
    links.new(normal.outputs["Normal"], shader.inputs["Normal"])
    return mat


def mottled(name, dark, light, scale, rough=0.8, bump=0.0, detail=6.0, specular=None):
    """Two colours broken up by noise: grass, soil, water, bark."""
    mat = material(name, rough=rough, specular=specular)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes["Principled BSDF"]
    coords = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = detail
    links.new(coords.outputs["Object"], noise.inputs["Vector"])
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.35, (*dark, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.68, (*light, 1)
    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], shader.inputs["Base Color"])
    if bump:
        node = nodes.new("ShaderNodeBump")
        node.inputs["Distance"].default_value = bump
        links.new(noise.outputs["Fac"], node.inputs["Height"])
        links.new(node.outputs["Normal"], shader.inputs["Normal"])
    return mat


# ---- shapes ----


def link(obj):
    scene.collection.objects.link(obj)
    return obj


def mesh_object(name, verts, faces, mat, at=(0, 0, 0), smooth=True, sharp=40):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
        mesh.set_sharp_from_angle(angle=math.radians(sharp))
    mesh.validate()
    obj = link(bpy.data.objects.new(name, mesh))
    obj.location = at
    return obj


def box(name, size, at, mat, bevel=0.004):
    w, d, h = (s / 2 for s in size)
    verts = [(x, y, z) for x in (-w, w) for y in (-d, d) for z in (-h, h)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    obj = mesh_object(name, verts, faces, mat, at, smooth=False)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments = bevel, 3
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def lathe(name, profile, at, mat, segments=96):
    """Spin a (radius, height) profile around Z."""
    verts, faces = [], []
    for s in range(segments):
        a = 2 * math.pi * s / segments
        verts += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    n = len(profile)
    for s in range(segments):
        t = (s + 1) % segments
        for i in range(n - 1):
            faces.append((s * n + i, t * n + i, t * n + i + 1, s * n + i + 1))
    return mesh_object(name, verts, faces, mat, at)


def rod(name, a, b, radius, mat, segments=32, end=None):
    """A cylinder (or a taper, with `end`) from point a to point b."""
    a, b = V(a), V(b)
    length = (b - a).length
    obj = lathe(name, [(0, 0), (radius, 0), (radius if end is None else end, length), (0, length)], a, mat, segments)
    obj.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    return obj


def blob(name, at, scale, mat, detail=2):
    """A smooth ellipsoid, for bodies, canopies and stones."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = link(bpy.data.objects.new(name, mesh))
    obj.location, obj.scale = at, scale
    return obj


def plane(name, width, depth, at, mat, cuts=1, height=None):
    """A flat or hilly ground plane; `height(x, y)` lifts its points."""
    verts, faces = [], []
    for j in range(cuts + 1):
        for i in range(cuts + 1):
            x, y = width * (i / cuts - 0.5), depth * (j / cuts - 0.5)
            verts.append((x, y, height(x, y) if height else 0))
    for j in range(cuts):
        for i in range(cuts):
            a = j * (cuts + 1) + i
            faces.append((a, a + 1, a + cuts + 2, a + cuts + 1))
    return mesh_object(name, verts, faces, mat, at, sharp=80)


def ground(name, half_width, near, far, mat, cols=120, rows=140, height=None, light=None):
    """Ground from y=near to y=far with rows packed close to the camera, where the eye can tell.

    `light=(cols, rows)` is the coarser grid used for the downloaded 3D files: its texture is a view from the seat,
    so only depth steps (and any hills) need points.
    """
    if args.export and light:
        cols, rows = light
    verts, faces = [], []
    for j in range(rows + 1):
        y = near + (far - near) * (j / rows) ** 2.2
        for i in range(cols + 1):
            x = half_width * (2 * i / cols - 1)
            verts.append((x, y, height(x, y) if height else 0))
    for j in range(rows):
        for i in range(cols):
            a = j * (cols + 1) + i
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    return mesh_object(name, verts, faces, mat, sharp=80)


def backdrop(name, stops, radius=300, top=170, low=-20, strength=1.0):
    """A far curved wall painted with the sky: `stops` is [(height in metres, (r, g, b)), …], lowest first."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.remove(nodes["Principled BSDF"])
    geometry = nodes.new("ShaderNodeNewGeometry")
    split = nodes.new("ShaderNodeSeparateXYZ")
    links.new(geometry.outputs["Position"], split.inputs["Vector"])
    spread = nodes.new("ShaderNodeMapRange")
    spread.inputs["From Min"].default_value, spread.inputs["From Max"].default_value = low, top
    links.new(split.outputs["Z"], spread.inputs["Value"])
    ramp = nodes.new("ShaderNodeValToRGB")
    elements = ramp.color_ramp.elements
    while len(elements) < len(stops):
        elements.new(0.5)
    for element, (height, color) in zip(elements, stops):
        element.position, element.color = (height - low) / (top - low), (*color, 1)
    links.new(spread.outputs["Result"], ramp.inputs["Fac"])
    emission = nodes.new("ShaderNodeEmission")
    emission.inputs["Strength"].default_value = strength
    links.new(ramp.outputs["Color"], emission.inputs["Color"])
    links.new(emission.outputs["Emission"], nodes["Material Output"].inputs["Surface"])
    steps, rows = 48, 24
    verts, faces = [], []
    for j in range(rows + 1):
        z = low + (top - low) * j / rows
        for i in range(steps + 1):
            a = math.radians(-75 + 150 * i / steps)
            verts.append((radius * math.sin(a), radius * math.cos(a), z))
    for j in range(rows):
        for i in range(steps):
            a = j * (steps + 1) + i
            faces.append((a, a + steps + 1, a + steps + 2, a + 1))
    return mesh_object(name, verts, faces, mat, sharp=80)


def mist(color, start, end, most=0.92):
    """Distance haze painted into every surface (a real fog volume cannot be baked): farther along +Y, more mist."""
    for mat in bpy.data.materials:
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        output = nodes["Material Output"]
        if not output.inputs["Surface"].links:
            continue
        surface = output.inputs["Surface"].links[0].from_socket
        geometry = nodes.new("ShaderNodeNewGeometry")
        split = nodes.new("ShaderNodeSeparateXYZ")
        links.new(geometry.outputs["Position"], split.inputs["Vector"])
        amount = nodes.new("ShaderNodeMapRange")
        amount.inputs["From Min"].default_value, amount.inputs["From Max"].default_value = start, end
        amount.inputs["To Max"].default_value = most
        links.new(split.outputs["Y"], amount.inputs["Value"])
        haze = nodes.new("ShaderNodeEmission")
        haze.inputs["Color"].default_value = (*color, 1)
        mix = nodes.new("ShaderNodeMixShader")
        links.new(amount.outputs["Result"], mix.inputs["Fac"])
        links.new(surface, mix.inputs[1])
        links.new(haze.outputs["Emission"], mix.inputs[2])
        links.new(mix.outputs["Shader"], output.inputs["Surface"])


# ---- light ----


def area(name, at, aim, watts, color, size, size_y=None, glossy=False):
    light = bpy.data.lights.new(name, "AREA")
    light.energy, light.color, light.size = watts, color, size
    if size_y:
        light.shape, light.size_y = "RECTANGLE", size_y
    obj = link(bpy.data.objects.new(name, light))
    obj.location = at
    obj.rotation_euler = (V(aim) - V(at)).to_track_quat("-Z", "Y").to_euler()
    # A lamp panel must never show up as a bright rectangle in something polished.
    obj.visible_glossy = glossy
    return obj


def spot(name, at, aim, watts, color, angle, blend=0.5, radius=0.2):
    light = bpy.data.lights.new(name, "SPOT")
    light.energy, light.color, light.spot_size, light.spot_blend, light.shadow_soft_size = watts, color, math.radians(angle), blend, radius
    obj = link(bpy.data.objects.new(name, light))
    obj.location = at
    obj.rotation_euler = (V(aim) - V(at)).to_track_quat("-Z", "Y").to_euler()
    return obj


def sky(stops, strength=1.0):
    """A sky painted by height above the horizon: `stops` is [(height from -1 to 1, (r, g, b)), …]."""
    world = bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    coords = nodes.new("ShaderNodeTexCoord")
    split = nodes.new("ShaderNodeSeparateXYZ")
    links.new(coords.outputs["Generated"], split.inputs["Vector"])
    spread = nodes.new("ShaderNodeMapRange")
    spread.inputs["From Min"].default_value, spread.inputs["From Max"].default_value = -1, 1
    links.new(split.outputs["Z"], spread.inputs["Value"])
    ramp = nodes.new("ShaderNodeValToRGB")
    elements = ramp.color_ramp.elements
    while len(elements) < len(stops):
        elements.new(0.5)
    for element, (height, color) in zip(elements, stops):
        element.position, element.color = (height + 1) / 2, (*color, 1)
    links.new(spread.outputs["Result"], ramp.inputs["Fac"])
    background = nodes["Background"]
    links.new(ramp.outputs["Color"], background.inputs["Color"])
    background.inputs["Strength"].default_value = strength


def environment(asset, strength):
    """A Poly Haven light image around the scene."""
    world = bpy.data.worlds.new("environment")
    scene.world = world
    world.use_nodes = True
    node = world.node_tree.nodes.new("ShaderNodeTexEnvironment")
    node.image = bpy.data.images.load(str(CACHE / asset / f"{asset}_2k.hdr"))
    background = world.node_tree.nodes["Background"]
    world.node_tree.links.new(node.outputs["Color"], background.inputs["Color"])
    background.inputs["Strength"].default_value = strength


# ---- camera, render, export ----


def finish(eye, aim, lens, spec, focus=None, fstop=None, exposure=0.35):
    """Places the visitor's camera, then renders the picture or exports the 3D files."""
    camera = bpy.data.cameras.new("visitor")
    cam = link(bpy.data.objects.new("visitor", camera))
    cam.location, aim = V(eye), V(aim)
    cam.rotation_euler = (aim - cam.location).to_track_quat("-Z", "Y").to_euler()
    camera.lens = lens
    camera.clip_end = 3000
    camera.dof.use_dof = fstop is not None
    if fstop is not None:
        camera.dof.focus_distance = (V(focus) - cam.location).length
        camera.dof.aperture_fstop = fstop
    scene.camera = cam

    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = True
    scene.cycles.device = "GPU"
    scene.cycles.samples = args.samples or (128 if args.export else 256)
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 16
    scene.cycles.transmission_bounces = 16
    scene.cycles.sample_clamp_indirect = 8
    scene.render.resolution_x, scene.render.resolution_y = args.width, args.height
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = exposure

    if args.export:
        import export

        export.run(scene, cam, pathlib.Path(args.export).resolve(), args.atlas, (args.width, args.height), spec)
        return
    if args.out.endswith(".webp"):
        scene.render.image_settings.file_format = "WEBP"
        scene.render.image_settings.quality = 82
    scene.render.filepath = str(pathlib.Path(args.out).resolve())
    bpy.ops.render.render(write_still=True)
    print("rendered", scene.render.filepath)

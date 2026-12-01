"""Turns the built scene into files a browser can show: geometry with the path-traced light baked into textures.

Called by bar.py --export. The light is baked as seen from the visitor's seat (glass and the polished counter look
as they do in the render), with the same tone curve as the render, so the browser only has to draw textures.

Writes bar.glb, one .webp per group and meta.json (the camera) into the output folder.
"""

import json
import math

import bmesh
import bpy
import mathutils

# Which objects share a texture. Names are the ones bar.py gives them.
GROUPS = {
    "room": ["wall", "counter-body", "back-counter", "back-top", "shelf", "shelf-lip", "upright"],
    "counter": ["counter-top", "edge-rail", "mat"],
    "bottles": ["wine", "decanter", "stopper"],
    "props": ["tumbler", "drink", "ice", "twist", "coupe", "coupe-drink", "shaker", "jigger", "cord", "shade"],
}
# Drawn by the browser as pure light, so it can make them glow.
GLOWING = {"bulbs": ["lamp-bulb"], "strips": ["shelf-light"]}
SIZE_SHARE = {"room": 0.5, "counter": 1.0, "bottles": 1.0, "props": 1.0}
BOTTLE_TRIANGLES = 1400


def base_name(obj):
    return obj.name.split(".")[0]


def select(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def freeze(scene):
    """Every mesh gets its own copy with modifiers applied; the scanned bottles are thinned out first."""
    meshes = [o for o in scene.objects if o.type == "MESH"]
    for obj in meshes:
        if base_name(obj) == "wine":
            triangles = sum(len(p.vertices) - 2 for p in obj.data.polygons)
            if triangles > BOTTLE_TRIANGLES:
                obj.modifiers.new("thin", "DECIMATE").ratio = BOTTLE_TRIANGLES / triangles
    graph = bpy.context.evaluated_depsgraph_get()
    frozen = {obj: bpy.data.meshes.new_from_object(obj.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph) for obj in meshes}
    for obj, mesh in frozen.items():
        obj.modifiers.clear()
        obj.data = mesh
        # A render forgives a surface that faces inwards; baking does not (it comes out black).
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)  # weld the points spun onto an axis
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()


def seen_from(face, eye):
    """True unless the face clearly points away from the seat (the camera only moves a little)."""
    to_eye = (eye - face.calc_center_median()).normalized()
    return face.normal.dot(to_eye) > -0.25


def merge(name, objects):
    select(objects)
    bpy.ops.object.join()
    merged = bpy.context.view_layer.objects.active
    merged.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return merged


def unwrap(obj, eye):
    """A second set of texture coordinates for the baked light, covering only what can be seen."""
    mesh = obj.data
    layer = mesh.uv_layers.get("bake") or mesh.uv_layers.new(name="bake")
    mesh.uv_layers.active = layer
    select([obj])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_mode(type="FACE")
    bpy.ops.mesh.select_all(action="DESELECT")
    bm = bmesh.from_edit_mesh(mesh)
    bm.normal_update()
    uv = bm.loops.layers.uv.get("bake")
    for face in bm.faces:
        visible = seen_from(face, eye)
        face.select_set(visible)
        if not visible:
            for loop in face.loops:
                loop[uv].uv = (0, 0)
    bm.select_flush_mode()
    bmesh.update_edit_mesh(mesh)
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.002)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(scene, obj, size, path):
    image = bpy.data.images.new(obj.name, size, size, alpha=False, float_buffer=True)
    for slot in obj.material_slots:
        nodes = slot.material.node_tree.nodes
        target = nodes.get("bake-target") or nodes.new("ShaderNodeTexImage")
        target.name = "bake-target"
        target.image = image
        for node in nodes:
            node.select = False
        target.select = True
        nodes.active = target
    select([obj])
    bpy.ops.object.bake(type="COMBINED", margin=8, use_clear=True)
    # save_render applies the scene's tone curve and exposure, exactly as the still render does.
    settings = scene.render.image_settings
    settings.file_format, settings.color_mode, settings.quality = "WEBP", "RGB", 86
    image.save_render(str(path), scene=scene)
    pixels = image.pixels[:]
    lit = sum(1 for i in range(0, len(pixels), 4 * 97) if pixels[i] > 0.002)
    print("baked", obj.name, size, path.stat().st_size // 1024, "KB", "lit share", round(lit / (len(pixels) / (4 * 97)), 3))
    if lit == 0:
        raise SystemExit(f"export: the {obj.name} texture came out black")


def keep_only_seen(obj, eye):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not seen_from(f, eye)], context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    for name in [layer.name for layer in obj.data.uv_layers if layer.name != "bake"]:
        obj.data.uv_layers.remove(obj.data.uv_layers[name])


def placeholder(obj, name):
    """The browser supplies the look; the file only has to name the part."""
    taken = bpy.data.materials.get(name)
    if taken:
        taken.name = f"{name}-source"  # the browser finds the part by this exact name
    material = bpy.data.materials.new(name)
    assert material.name == name
    obj.data.materials.clear()
    obj.data.materials.append(material)
    for polygon in obj.data.polygons:
        polygon.material_index = 0


def three(vector):
    """Blender is Z-up, three.js is Y-up."""
    return [round(vector.x, 4), round(vector.z, 4), round(-vector.y, 4)]


def run(scene, camera, out, atlas, picture):
    out.mkdir(parents=True, exist_ok=True)
    bpy.context.view_layer.update()
    eye = camera.matrix_world.translation.copy()
    scene.render.bake.view_from = "ACTIVE_CAMERA"
    freeze(scene)

    by_name = {}
    for obj in [o for o in scene.objects if o.type == "MESH"]:
        by_name.setdefault(base_name(obj), []).append(obj)

    merged = {}
    for group, names in {**GROUPS, **GLOWING}.items():
        objects = [o for n in names for o in by_name.get(n, [])]
        if not objects:
            raise SystemExit(f"export: nothing named {names} for '{group}'")
        merged[group] = merge(group, objects)

    for group in GROUPS:
        unwrap(merged[group], eye)
        bake(scene, merged[group], max(256, int(atlas * SIZE_SHARE[group])), out / f"{group}.webp")

    # Only now remove what cannot be seen: the light needed it.
    for group, obj in merged.items():
        if group in GROUPS:
            keep_only_seen(obj, eye)
        placeholder(obj, group)

    select(list(merged.values()))
    bpy.ops.export_scene.gltf(
        filepath=str(out / "bar.glb"),
        export_format="GLB",
        use_selection=True,
        export_normals=False,
        export_texcoords=True,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_yup=True,
    )

    forward = camera.matrix_world.to_quaternion() @ mathutils.Vector((0, 0, -1))
    width, height = picture
    sensor = camera.data.sensor_width  # Blender fits the sensor to the longer side
    long_side = 2 * math.atan(sensor / 2 / camera.data.lens)
    vertical = long_side if height > width else 2 * math.atan(math.tan(long_side / 2) * height / width)
    meta = {
        "eye": three(eye),
        "target": three(eye + forward * 1.8),
        "fov": round(math.degrees(vertical), 3),
        "aspect": round(width / height, 5),
        "triangles": sum(len(p.vertices) - 2 for o in merged.values() for p in o.data.polygons),
    }
    (out / "meta.json").write_text(json.dumps(meta, indent=2) + "\n")
    print("exported", out, meta["triangles"], "triangles", (out / "bar.glb").stat().st_size // 1024, "KB")

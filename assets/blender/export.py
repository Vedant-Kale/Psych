"""Turns a built scene into files a browser can show: geometry with the path-traced light baked into textures.

Called by common.finish when a scene script runs with --export. The light is baked as seen from the visitor's seat
(glass and polished surfaces look as they do in the render), with the same tone curve as the render, so the browser
only has to draw textures.

The scene describes its parts in `spec`:
  groups   name -> object names that share one baked texture
  glow     name -> (object names, rgb) drawn by the browser as pure light, so it can make them glow
  share    name -> texture size as a share of --atlas (default 1)
  soft     name -> blur radius in pixels, for parts the camera would show out of focus
  project  names whose texture is laid out as the camera sees them (flat ground, backdrops that never hide themselves)
  thin     object name -> triangle limit for each such object

Writes, into the output folder: mesh.bin (gzipped; see components/night/mesh.ts), <group>.webp and
<group>.low.webp (a small copy shown first), and meta.json (the camera and the parts).
"""

import gzip
import json
import math
import struct

import bmesh
import bpy
import mathutils
import numpy
from bpy_extras.object_utils import world_to_camera_view

LOW = 256


def base_name(obj):
    return obj.name.split(".")[0]


def select(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def freeze(scene, thin):
    """Every mesh gets its own copy with modifiers applied; heavy scanned models are thinned out first."""
    meshes = [o for o in scene.objects if o.type == "MESH"]
    for obj in meshes:
        limit = thin.get(base_name(obj))
        if limit:
            triangles = sum(len(p.vertices) - 2 for p in obj.data.polygons)
            if triangles > limit:
                obj.modifiers.new("thin", "DECIMATE").ratio = limit / triangles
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


def unwrap_as_seen(scene, camera, obj):
    """Texture coordinates straight from the camera's view, with a margin for the little the camera moves."""
    mesh = obj.data
    layer = mesh.uv_layers.get("bake") or mesh.uv_layers.new(name="bake")
    mesh.uv_layers.active = layer
    for loop in mesh.loops:
        seen = world_to_camera_view(scene, camera, obj.matrix_world @ mesh.vertices[loop.vertex_index].co)
        layer.data[loop.index].uv = ((seen.x - 0.5) / 1.3 + 0.5, (seen.y - 0.5) / 1.3 + 0.5)


def blur(image, radius):
    """A soft, camera-like blur (two box passes), applied to the baked light."""
    width, height = image.size
    pixels = numpy.empty(width * height * 4, dtype=numpy.float32)
    image.pixels.foreach_get(pixels)
    data = pixels.reshape(height, width, 4)
    for _ in range(2):
        for axis in (0, 1):
            total = data.copy()
            for step in range(1, radius + 1):
                total += numpy.roll(data, step, axis) + numpy.roll(data, -step, axis)
            data = total / (2 * radius + 1)
    image.pixels.foreach_set(data.astype(numpy.float32).ravel())


def render_view(scene, camera, obj, others, atlas, picture, path):
    """For ground, water and sky: the texture is a render of just these parts as the seat sees them, so reflections
    and glitter are exactly those of the still picture. `others` are hidden from the camera but still reflected."""
    settings, image_settings = scene.render, scene.render.image_settings
    was = (camera.data.lens, camera.data.dof.use_dof, settings.resolution_x, settings.resolution_y, scene.cycles.samples)
    for other in others:
        other.visible_camera = False
    camera.data.lens = was[0] / 1.3  # the same margin as unwrap_as_seen
    camera.data.dof.use_dof = False
    image_settings.file_format, image_settings.color_mode = "WEBP", "RGB"
    for long_side, target, quality in ((int(atlas * 1.5), path, 84), (LOW, path.with_suffix(".low.webp"), 70)):
        scale = long_side / max(picture)
        settings.resolution_x, settings.resolution_y = (max(1, round(side * scale)) for side in picture)
        image_settings.quality = quality
        settings.filepath = str(target)
        bpy.ops.render.render(write_still=True)
    camera.data.lens, camera.data.dof.use_dof, settings.resolution_x, settings.resolution_y, scene.cycles.samples = was
    for other in others:
        other.visible_camera = True
    print("viewed", obj.name, path.stat().st_size // 1024, "KB")


def bake(scene, obj, size, path, soft=0):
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
    if soft:
        blur(image, soft)
    # save_render applies the scene's tone curve and exposure, exactly as the still render does.
    settings = scene.render.image_settings
    settings.file_format, settings.color_mode, settings.quality = "WEBP", "RGB", 84
    image.save_render(str(path), scene=scene)
    pixels = image.pixels[:]
    lit = sum(1 for i in range(0, len(pixels), 4 * 97) if pixels[i] > 0.002)
    print("baked", obj.name, size, path.stat().st_size // 1024, "KB", "lit share", round(lit / (len(pixels) / (4 * 97)), 3))
    if lit == 0:
        raise SystemExit(f"export: the {obj.name} texture came out black")
    image.scale(LOW, LOW)
    settings.quality = 70
    image.save_render(str(path.with_suffix(".low.webp")), scene=scene)


def keep_only_seen(obj, eye):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not seen_from(f, eye)], context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    for name in [layer.name for layer in obj.data.uv_layers if layer.name != "bake"]:
        obj.data.uv_layers.remove(obj.data.uv_layers[name])


def three(vector):
    """Blender is Z-up, three.js is Y-up."""
    return [round(vector.x, 4), round(vector.z, 4), round(-vector.y, 4)]


def pack(obj, textured):
    """One part as (points, texture coordinates, triangle corners) in the browser's axes, corners shared."""
    mesh = obj.data
    mesh.calc_loop_triangles()
    layer = mesh.uv_layers.get("bake") if textured else None
    found, points, coords, corners = {}, [], [], []
    for triangle in mesh.loop_triangles:
        for corner, vertex in zip(triangle.loops, triangle.vertices):
            uv = tuple(layer.data[corner].uv) if layer else (0.0, 0.0)
            # WebGL textures here are not flipped, so v counts down from the top.
            packed = (round(min(max(uv[0], 0), 1) * 65535), round((1 - min(max(uv[1], 0), 1)) * 65535))
            key = (vertex, packed)
            if key not in found:
                found[key] = len(points)
                co = mesh.vertices[vertex].co
                points.append((co.x, co.z, -co.y))
                coords.append(packed)
            corners.append(found[key])
    return numpy.array(points, dtype=numpy.float64), numpy.array(coords, dtype=numpy.uint16), numpy.array(corners, dtype=numpy.uint32)


def coarse(values, step):
    return numpy.minimum(numpy.round(values / step) * step, 65535).astype("<u2")


def write_mesh(path, parts):
    blob, header = bytearray(), {"parts": []}

    def add(array):
        offset = len(blob)
        blob.extend(array.tobytes())
        blob.extend(b"\0" * (-len(blob) % 4))
        return offset

    for name, (points, coords, corners) in parts.items():
        low, high = points.min(axis=0), points.max(axis=0)
        size = numpy.maximum(high - low, 1e-6)
        wide = len(points) > 65535
        header["parts"].append({
            "name": name,
            "vertices": len(points),
            "indices": len(corners),
            "wide": wide,
            "min": [float(v) for v in low],
            "size": [float(v) for v in size],
            # Rounded to steps no eye can see (under 1/8000 of the part, 1/4000 of a texture): it compresses far better.
            "position": add(coarse((points - low) / size * 65535, 8)),
            "uv": add(coarse(coords, 16)),
            "index": add(corners.astype("<u4" if wide else "<u2")),
        })
    text = json.dumps(header).encode()
    text += b" " * (-len(text) % 4)
    path.write_bytes(gzip.compress(struct.pack("<I", len(text)) + text + bytes(blob), 9, mtime=0))


def run(scene, camera, out, atlas, picture, spec):
    out.mkdir(parents=True, exist_ok=True)
    bpy.context.view_layer.update()
    eye = camera.matrix_world.translation.copy()
    scene.render.bake.view_from = "ACTIVE_CAMERA"
    freeze(scene, spec.get("thin", {}))

    by_name = {}
    for obj in [o for o in scene.objects if o.type == "MESH"]:
        by_name.setdefault(base_name(obj), []).append(obj)

    groups, glow = spec["groups"], spec.get("glow", {})
    wanted = {**groups, **{name: names for name, (names, _) in glow.items()}}
    merged = {}
    for group, names in wanted.items():
        objects = [o for n in names for o in by_name.get(n, [])]
        if not objects:
            raise SystemExit(f"export: nothing named {names} for '{group}'")
        merged[group] = merge(group, objects)

    projected = spec.get("project", ())
    for group in groups:
        if group in projected:
            unwrap_as_seen(scene, camera, merged[group])
            others = [o for g, o in merged.items() if g != group]
            render_view(scene, camera, merged[group], others, atlas, picture, out / f"{group}.webp")
            continue
        unwrap(merged[group], eye)
        size = max(LOW, int(atlas * spec.get("share", {}).get(group, 1)))
        bake(scene, merged[group], size, out / f"{group}.webp", spec.get("soft", {}).get(group, 0))

    # Only now remove what cannot be seen: the light needed it.
    parts = {}
    for group, obj in merged.items():
        if group in groups and group not in spec.get("project", ()):
            keep_only_seen(obj, eye)
        parts[group] = pack(obj, group in groups)
    write_mesh(out / "mesh.bin", parts)

    forward = camera.matrix_world.to_quaternion() @ mathutils.Vector((0, 0, -1))
    width, height = picture
    sensor = camera.data.sensor_width  # Blender fits the sensor to the longer side
    long_side = 2 * math.atan(sensor / 2 / camera.data.lens)
    vertical = long_side if height > width else 2 * math.atan(math.tan(long_side / 2) * height / width)
    focus = camera.data.dof.focus_distance if camera.data.dof.use_dof else 0
    meta = {
        "eye": three(eye),
        "target": three(eye + forward * (focus or 2.0)),
        "fov": round(math.degrees(vertical), 3),
        "aspect": round(width / height, 5),
        "focus": round(focus, 3),
        "groups": list(groups),
        "projected": list(spec.get("project", ())),  # painted from the seat's view, see lib/night/view.ts
        "glow": {name: list(rgb) for name, (_, rgb) in glow.items()},
        "triangles": int(sum(len(p[2]) // 3 for p in parts.values())),
    }
    (out / "meta.json").write_text(json.dumps(meta, indent=2) + "\n")
    print("exported", out, meta["triangles"], "triangles", (out / "mesh.bin").stat().st_size // 1024, "KB mesh")

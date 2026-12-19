"""Render a 512x512 transparent thumbnail for every .glb in a folder.

Usage: blender -b -P blender_render_thumbs.py -- <glb_folder> <out_folder>
"""
import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
if len(argv) < 2:
    raise SystemExit("Usage: blender -b -P blender_render_thumbs.py -- <glb_folder> <out_folder>")
src, out = argv[0], argv[1]
os.makedirs(out, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items} else "BLENDER_EEVEE"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    world = bpy.data.worlds.new("World")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    scene.world = world
    return scene


def bounds(objects):
    pts = [o.matrix_world @ Vector(c) for o in objects if o.type == "MESH" for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return (lo + hi) / 2, (hi - lo).length


def add_light(name, loc, energy, size):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.size = size
    obj = bpy.data.objects.new(name, data)
    obj.location = loc
    bpy.context.scene.collection.objects.link(obj)
    return obj


for name in sorted(os.listdir(src)):
    if not name.lower().endswith(".glb"):
        continue
    scene = reset_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.join(src, name))
    center, size = bounds(scene.objects)
    size = size or 1.0

    cam_data = bpy.data.cameras.new("Camera")
    cam_data.lens = 50
    cam = bpy.data.objects.new("Camera", cam_data)
    scene.collection.objects.link(cam)
    # Fixed 3/4 view: 45 degrees around, 25 degrees above.
    dist = size * 1.6
    az, el = math.radians(45), math.radians(25)
    cam.location = center + Vector((dist * math.cos(el) * math.sin(az), -dist * math.cos(el) * math.cos(az), dist * math.sin(el)))
    direction = center - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    key = add_light("Key", center + Vector((size, -size, size * 1.5)), 400 * size * size, size)
    fill = add_light("Fill", center + Vector((-size * 1.5, -size * 0.5, size)), 150 * size * size, size * 2)
    for light in (key, fill):
        d = center - light.location
        light.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

    scene.render.filepath = os.path.join(out, os.path.splitext(name)[0] + ".png")
    bpy.ops.render.render(write_still=True)
    print("rendered", scene.render.filepath)

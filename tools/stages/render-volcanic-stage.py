# Renders Stage_Test_volcanic.glb for the game: imports it into an empty scene, adds a fighting-game camera and the
# three lights from ENGINE_SETUP.md, then writes (into <out dir>):
#   backdrop.png  the volcano painting inside the GLB (drawn as its own far layer)
#   arena.png     ground tiles + hut + shrine, see-through around them
# Run from Terminal (add "preview" at the end for one quick small full-scene picture instead):
#   /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/stages/render-volcanic-stage.py -- ~/Documents/Stage_Test_volcanic_export/Stage_Test_volcanic.glb data/stages/volcanic
# CAM_LOC / CAM_TILT / LENS below frame the shot.
import bpy, sys, math
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT = args[0], args[1]
PREVIEW = "preview" in args
CAM_LOC, CAM_TILT, LENS = (0.41, -8.0, 5.4), 74.0, 24   # centred on the tiles (x -6.8 .. 7.7); tilt 90 = level
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
s = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=GLB)
def sun(name, col, strength, travel, soft):
    d = bpy.data.lights.new(name, "SUN"); d.color = col; d.energy = strength; d.angle = math.radians(soft)
    o = bpy.data.objects.new(name, d); s.collection.objects.link(o)
    o.rotation_euler = (-Vector(travel)).to_track_quat("Z", "Y").to_euler()
    return o
lights = [sun("Key", (1.0, 0.72, 0.58), 1.6, (0.45, 0.55, -0.70), 1), sun("Rim", (1.0, 0.42, 0.12), 3.5, (0.15, -0.75, -0.45), 8)]
w = s.world or bpy.data.worlds.new("World"); s.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.bl_idname == "ShaderNodeBackground")
bg.inputs["Color"].default_value = (0.42, 0.28, 0.26, 1); bg.inputs["Strength"].default_value = 0.35
cd = bpy.data.cameras.new("GameCam"); cd.lens = LENS
cam = bpy.data.objects.new("GameCam", cd); s.collection.objects.link(cam)
cam.location = CAM_LOC; cam.rotation_euler = (math.radians(CAM_TILT), 0, 0); s.camera = cam
s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = 3840, 1620, (25 if PREVIEW else 100)
s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
meshes = [o for o in s.objects if o.type == "MESH"]
card = [o for o in meshes if o.name.startswith("BG_Card")]
tiles = [o for o in meshes if o.name.startswith("tripo_node_b5b51470")]
if PREVIEW:
    s.render.filepath = f"{OUT}/preview.png"; bpy.ops.render.render(write_still=True); print("DONE preview"); raise SystemExit
img = next(i for i in bpy.data.images if "volcanic_f3ca" in i.name or "splash" in i.name.lower())
img.filepath_raw = f"{OUT}/backdrop.png"; img.file_format = "PNG"; img.save(); print("DONE backdrop")
for o in card: o.hide_render = True
s.render.film_transparent = True
s.render.filepath = f"{OUT}/arena.png"; bpy.ops.render.render(write_still=True); print("DONE arena")

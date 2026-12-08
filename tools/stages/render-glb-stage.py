# Renders Stage_Test.glb as see-through stage layers for the game: imports the GLB into an empty scene, adds a
# fighting-game camera and the warm sun + sky fill from tools/sunlight_and_export.py, renders one PNG per part.
# Run from Terminal (add "preview" at the end for one quick small full-scene picture instead):
#   /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/stages/render-glb-stage.py -- ~/Documents/Stage_Test_export/Stage_Test.glb data/stages/stone-platform
# CAM_LOC / CAM_TILT / LENS below frame the shot.
import bpy, sys, math
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT = args[0], args[1]
PREVIEW = "preview" in args
CAM_LOC, CAM_TILT, LENS = (0.0, -12.0, 3.6), 84.0, 24   # camera in front of the platform; tilt 90 = level
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
s = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=GLB)
# Light: warm sun from front-left, high; soft blue sky fill.
sd = bpy.data.lights.new("Sun", "SUN"); sd.color = (1.0, 0.90, 0.76); sd.energy = 3.0; sd.angle = math.radians(1)
sun = bpy.data.objects.new("Sun", sd); s.collection.objects.link(sun)
sun.rotation_euler = (-Vector((0.55, 0.40, -0.73))).to_track_quat("Z", "Y").to_euler()
w = s.world or bpy.data.worlds.new("World"); s.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.bl_idname == "ShaderNodeBackground")
bg.inputs["Color"].default_value = (0.55, 0.70, 0.86, 1); bg.inputs["Strength"].default_value = 0.2
cd = bpy.data.cameras.new("GameCam"); cd.lens = LENS
cam = bpy.data.objects.new("GameCam", cd); s.collection.objects.link(cam)
cam.location = CAM_LOC; cam.rotation_euler = (math.radians(CAM_TILT), 0, 0); s.camera = cam
s.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [e.identifier for e in s.render.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE_NEXT"
s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = 3840, 1620, (25 if PREVIEW else 100)
s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
meshes = [o for o in s.objects if o.type == "MESH"]
part = lambda o: "backdrop" if o.name.startswith("BG_Card") else ("fence" if o.name.startswith("tripo_node_55438693") else "platform")
if PREVIEW:
    s.render.film_transparent = False
    s.render.filepath = f"{OUT}/preview.png"; bpy.ops.render.render(write_still=True); print("DONE preview")
else:
    s.render.film_transparent = True
    # The far layer is the backdrop painting itself (cleaner than a render of the card it sits on).
    img = next(i for i in bpy.data.images if "background" in i.name.lower())
    img.filepath_raw = f"{OUT}/backdrop.png"; img.file_format = "PNG"; img.save(); print("DONE backdrop")
    for name in ("fence", "platform"):
        for o in meshes: o.hide_render = part(o) != name
        s.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True); print("DONE", name)

# Renders the Neon Fight Club Blender scene as see-through layers from StageCam, one PNG per stage part, for
# data/stages/neon-fight-club/. Does not change or save the .blend. Run from Terminal:
#   /Applications/Blender.app/Contents/MacOS/Blender --background path/to/fight_stage.blend --python tools/stages/render-blender-layers.py -- data/stages/neon-fight-club
# The LAYERS list below says which Blender collections go into which picture.
import bpy, sys
out = sys.argv[sys.argv.index("--") + 1]
s = bpy.context.scene
s.render.film_transparent = True
s.render.resolution_percentage = 150
s.render.image_settings.file_format = "PNG"
s.render.image_settings.color_mode = "RGBA"
C = {c.name: c for c in s.collection.children}
LAYERS = [
  ("back-wall", ["01_Background_Wall_Neon"], ["Haze_Volume"], []),
  ("fence-crowd", ["02_Fence_Crowd"], [], ["Ground_Back"]),
  ("side-walls", ["03_Side_Walls_Pillars"], [], []),
  ("lighting-rig", ["04_Lighting_Rig"], [], []),
  ("ring", ["05_Ring_PlayPlane"], [], ["Ground_Front_Wet"]),
]
stage_objs = [o for n, c in C.items() if n != "Lights_Camera_FX" for o in c.all_objects]
fx = list(C["Lights_Camera_FX"].all_objects)
for name, colls, fx_on, extra in LAYERS:
    keep = {o.name for n in colls for o in C[n].all_objects} | set(extra)
    for o in stage_objs: o.hide_render = o.name not in keep
    for o in fx:
        if o.type != "LIGHT" and o.type != "CAMERA": o.hide_render = o.name not in fx_on
    s.render.filepath = f"{out}/{name}.png"
    bpy.ops.render.render(write_still=True)
    print("DONE", name)

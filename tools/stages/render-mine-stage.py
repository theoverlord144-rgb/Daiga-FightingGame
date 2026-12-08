# Renders Stage_Mine.glb as see-through stage layers for the game, from the camera in its ENGINE_SETUP.md
# ((0, -13, 1.7), 50 mm, 22.9 degrees tall, 2 degrees down): at that camera 1.8 m is about 185 game px, the game's own
# fighter size, so the stage is drawn at true scale. The frame is only made wider and taller (same lens, so the middle
# is the very same picture) to cover the game camera's pan and rise. Lights: the guide's key, rim, ambient and four
# lanterns. Writes into <out dir>, one picture per depth band:
#   background.png  the cave painting and the ground between it and the floor (BG_Card, Ground_Projected), plus that
#                   ground carried forward under the floor, so no gap opens when the floor slides further than it
#   midground.png   everything standing behind the floor's back edge (the cave entrance, the back pillars)
#   floor.png       the floor, its soft back-edge blend, and everything standing on it (stones, front pillars)
# The fight lane (y = 0, z = 0) lands on picture row LANE_ROW. It also prints each band's true parallax
# (lane distance / band distance) for data/stages/mine.json.
# Run from Terminal (add "preview" at the end for one quick small full-scene picture instead):
#   /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/stages/render-mine-stage.py -- ~/Documents/Stage_Mine_export/Stage_Mine.glb data/stages/mine
import bpy, sys, math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
args = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT = args[0], args[1]
PREVIEW = "preview" in args
RES = 2                      # picture px per game px
GAME_W, GAME_H = 2000, 950   # game px the picture covers
ABOVE = 800                  # game px of it above the fight lane (the rest is below)
LANE_ROW = ABOVE * RES       # picture row of the fight lane
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
s = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=GLB)
def sun(name, col, strength, travel, shadow):
    d = bpy.data.lights.new(name, "SUN"); d.color = col; d.energy = strength; d.use_shadow = shadow
    o = bpy.data.objects.new(name, d); s.collection.objects.link(o)
    o.rotation_euler = (-Vector(travel)).to_track_quat("Z", "Y").to_euler()
sun("Key", (1.0, 0.72, 0.48), 0.9, (0.30, 0.65, -0.70), True)
sun("Rim", (0.50, 0.62, 0.90), 1.2, (-0.25, -0.75, -0.60), False)
for i, (x, y, z) in enumerate([(8.5, 3.0, 1.8), (-8.5, 3.0, 1.8), (3.0, 4.0, 2.0), (-3.0, 4.0, 2.0)]):
    d = bpy.data.lights.new(f"Lantern{i}", "POINT"); d.color = (1.0, 0.55, 0.25); d.energy = 450; d.use_shadow = False
    if hasattr(d, "use_custom_distance"): d.use_custom_distance = True; d.cutoff_distance = 8
    o = bpy.data.objects.new(f"Lantern{i}", d); s.collection.objects.link(o); o.location = (x, y, z)
w = s.world or bpy.data.worlds.new("World"); s.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.bl_idname == "ShaderNodeBackground")
bg.inputs["Color"].default_value = (0.30, 0.24, 0.20, 1); bg.inputs["Strength"].default_value = 0.06
cd = bpy.data.cameras.new("GameCam"); cd.lens = 50; cd.sensor_fit = "VERTICAL"
cd.sensor_height = 2 * 50 * math.tan(math.radians(22.9 / 2)) * GAME_H / 540  # same mm per game px as the guide's camera
cd.clip_end = 500
cam = bpy.data.objects.new("GameCam", cd); s.collection.objects.link(cam)
cam.location = (0, -13, 1.7); cam.rotation_euler = (math.radians(88), 0, 0); s.camera = cam
s.render.resolution_x, s.render.resolution_y = GAME_W * RES, GAME_H * RES
s.render.resolution_percentage = 25 if PREVIEW else 100
s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
# Slide the frame (lens shift, no change of view) so the fight lane sits on LANE_ROW.
want = 1 - LANE_ROW / (GAME_H * RES)
for _ in range(12):
    bpy.context.view_layer.update()
    got = world_to_camera_view(s, cam, Vector((0, 0, 0))).y
    cd.shift_y += (got - want) * (GAME_H * RES) / max(GAME_W * RES, GAME_H * RES)
bpy.context.view_layer.update()
print("LANE at", round(world_to_camera_view(s, cam, Vector((0, 0, 0))).y, 4), "want", round(want, 4))
meshes = [o for o in s.objects if o.type == "MESH"]
floor = next(o for o in meshes if o.name == "Floor")
floor_back = max((floor.matrix_world @ v.co).y for v in floor.data.vertices)
def part(o):
    if o.name.startswith(("BG_Card", "Ground_Projected")): return "background"
    if o.name.startswith("Floor"): return "floor"
    return "midground" if o.matrix_world.translation.y > floor_back else "floor"
# Carry the ground's near edge forward under the floor (same material, same colours as that edge).
gp = next((o for o in meshes if o.name.startswith("Ground_Projected")), None)
if gp:
    me, uvl = gp.data, gp.data.uv_layers.active
    pts = {}
    for loop in me.loops:
        co = gp.matrix_world @ me.vertices[loop.vertex_index].co
        pts.setdefault(round(co.y, 3), {})[round(co.x, 3)] = (co, tuple(uvl.data[loop.index].uv))
    near = pts[min(pts)]
    xs = sorted(near)
    verts = [(x, -40.0, near[x][0].z - 0.001) for x in xs] + [(x, near[x][0].y + 0.01, near[x][0].z - 0.001) for x in xs]
    n = len(xs)
    ext = bpy.data.meshes.new("Ground_Extension")
    ext.from_pydata(verts, [], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)])
    eu = ext.uv_layers.new(name="UV")
    for loop in ext.loops:
        eu.data[loop.index].uv = near[xs[loop.vertex_index % n]][1]
    ext.materials.append(gp.active_material)
    eo = bpy.data.objects.new("Ground_Projected_Extension", ext); s.collection.objects.link(eo); eo.visible_shadow = False
    meshes.append(eo)
for name in ("background", "midground", "floor"):
    ys = [o.matrix_world.translation.y for o in meshes if part(o) == name and not o.name.startswith(("Floor", "Ground"))]
    if ys:
        y = sum(ys) / len(ys)
        print(f"PARALLAX {name}: objects about {y:.1f} m back -> {13 / (13 + y):.2f}  ({[o.name for o in meshes if part(o) == name]})")
if PREVIEW:
    s.render.filepath = f"{OUT}/preview.png"; bpy.ops.render.render(write_still=True); print("DONE preview"); raise SystemExit
s.render.film_transparent = True
for name in ("background", "midground", "floor"):
    for o in meshes: o.hide_render = part(o) != name
    s.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True); print("DONE", name)

import bpy, bmesh, math, random, os
import numpy as np
from mathutils import Vector, noise

random.seed(23)
OUT_DIR = r"C:/Users/txl/Documents/Codex/2026-09-15/github-three-js-demo-three-js/outputs/abyss-voxel/concept/blender"
os.makedirs(OUT_DIR, exist_ok=True)
NAME = "cave-toon-v4"
RENDER_PATH = OUT_DIR + "/" + NAME + "_raw.png"
FINAL_PATH = OUT_DIR + "/" + NAME + ".png"
BLEND_PATH = OUT_DIR + "/" + NAME + ".blend"
RES_X, RES_Y = 640, 360
SAMPLES = 8

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type = 'OPTIX'
    prefs.refresh_devices()
    for d in prefs.devices:
        d.use = (d.type == 'OPTIX')
    scene.cycles.device = 'GPU'
except Exception as e:
    print('GPU fail', e)
    scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
try:
    scene.cycles.denoiser = 'OPTIX'
except Exception:
    pass
scene.cycles.max_bounces = 6
scene.cycles.transmission_bounces = 5
scene.cycles.volume_bounces = 2
scene.render.resolution_x = RES_X
scene.render.resolution_y = RES_Y
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = RENDER_PATH
scene.view_settings.view_transform = 'AgX'
try:
    scene.view_settings.look = 'AgX - Medium High Contrast'
except Exception:
    pass
scene.view_settings.exposure = 0.45

tex_empty = bpy.data.objects.new('TexCoordOrigin', None)
scene.collection.objects.link(tex_empty)
disp_tex = bpy.data.textures.new('rockDisp', 'CLOUDS')
disp_tex.noise_scale = 0.55
disp_tex.noise_depth = 3

def make_pixel_stone():
    W = 128
    rng = np.random.default_rng(7)
    pal = [(0.16, 0.17, 0.21), (0.21, 0.22, 0.27), (0.26, 0.27, 0.32), (0.12, 0.13, 0.16), (0.30, 0.29, 0.34), (0.18, 0.19, 0.24)]
    img = np.zeros((W, W, 4), dtype=np.float32)
    img[..., 3] = 1.0
    bs = 16
    for by in range(0, W, bs):
        for bx in range(0, W, bs):
            c = np.array(pal[rng.integers(0, len(pal))], dtype=np.float32)
            c = c * (1.0 + rng.normal(0, 0.06))
            img[by:by+bs, bx:bx+bs, :3] = c
    img[..., :3] += rng.normal(0, 0.012, (W, W, 1))
    for k in range(18):
        x = int(rng.integers(0, W)); y = int(rng.integers(0, W))
        for _ in range(int(rng.integers(10, 38))):
            img[y % W, x % W, :3] *= 0.4
            x += int(rng.integers(-1, 2)); y += int(rng.integers(0, 2))
    for by in range(0, W, bs):
        for bx in range(0, W, bs):
            img[by, bx:bx+bs, :3] *= 1.25
    np.clip(img, 0.0, 1.0, out=img)
    im = bpy.data.images.new('stonePixel', W, W, alpha=True)
    im.pixels.foreach_set(img.ravel())
    im.colorspace_settings.name = 'sRGB'
    im.filepath_raw = OUT_DIR + '/stone_pixel.png'
    im.file_format = 'PNG'
    im.save()
    im.pack()
    im.use_fake_user = True
    return im

stone_img = make_pixel_stone()

def add_pixel(m, uv_scale=1.0, fac=0.55):
    nt = m.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf:
        return
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (uv_scale, uv_scale, 1.0)
    teximg = nt.nodes.new('ShaderNodeTexImage')
    teximg.image = stone_img
    teximg.interpolation = 'Closest'
    teximg.extension = 'REPEAT'
    mix = nt.nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MIX'
    mix.inputs['Fac'].default_value = fac
    old = bsdf.inputs['Base Color'].links[0].from_socket if bsdf.inputs['Base Color'].links else None
    if old:
        nt.links.new(old, mix.inputs['Color1'])
    else:
        mix.inputs['Color1'].default_value = (0.12, 0.13, 0.16, 1.0)
    nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], teximg.inputs['Vector'])
    nt.links.new(teximg.outputs['Color'], mix.inputs['Color2'])
    nt.links.new(mix.outputs['Color'], bsdf.inputs['Base Color'])


def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs[0], out.inputs['Surface'])
    return m, nt, bsdf

def mat_solid(name, color, rough=0.8, metal=0.0, emit=None, est=0.0, coat=0.0, alpha=None):
    m, nt, bsdf = new_mat(name)
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*emit, 1.0)
        bsdf.inputs['Emission Strength'].default_value = est
    if coat:
        try:
            bsdf.inputs['Coat Weight'].default_value = coat
            bsdf.inputs['Coat Roughness'].default_value = 0.15
        except Exception:
            pass
    if alpha is not None:
        bsdf.inputs['Alpha'].default_value = alpha
    return m

def mat_rock(name, c1, c2, rough=0.5, cracks=0.0, coat=0.2):
    m, nt, bsdf = new_mat(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    tc.object = tex_empty
    n1 = nt.nodes.new('ShaderNodeTexNoise')
    n1.inputs['Scale'].default_value = 1.2
    n1.inputs['Detail'].default_value = 9.0
    n1.inputs['Roughness'].default_value = 0.7
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.2
    ramp.color_ramp.elements[0].color = (*c1, 1.0)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = (*c2, 1.0)
    nt.links.new(tc.outputs['Object'], n1.inputs['Vector'])
    nt.links.new(n1.outputs['Fac'], ramp.inputs['Fac'])
    wave = nt.nodes.new('ShaderNodeTexWave')
    wave.inputs['Scale'].default_value = 0.55
    wave.inputs['Distortion'].default_value = 12.0
    wave.inputs['Detail'].default_value = 4.0
    band = nt.nodes.new('ShaderNodeMixRGB')
    band.blend_type = 'MULTIPLY'
    band.inputs['Fac'].default_value = 0.55
    nt.links.new(tc.outputs['Object'], wave.inputs['Vector'])
    nt.links.new(ramp.outputs['Color'], band.inputs['Color1'])
    nt.links.new(wave.outputs['Color'], band.inputs['Color2'])
    base_out = band
    if cracks > 0:
        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs['Scale'].default_value = cracks
        vramp = nt.nodes.new('ShaderNodeValToRGB')
        vramp.color_ramp.elements[0].position = 0.0
        vramp.color_ramp.elements[0].color = (0.02, 0.02, 0.03, 1.0)
        vramp.color_ramp.elements[1].position = 0.06
        vramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
        nt.links.new(tc.outputs['Object'], vor.inputs['Vector'])
        nt.links.new(vor.outputs['Distance'], vramp.inputs['Fac'])
        mixc = nt.nodes.new('ShaderNodeMixRGB')
        mixc.blend_type = 'MULTIPLY'
        mixc.inputs['Fac'].default_value = 0.7
        nt.links.new(band.outputs['Color'], mixc.inputs['Color1'])
        nt.links.new(vramp.outputs['Color'], mixc.inputs['Color2'])
        base_out = mixc
        bumpc = nt.nodes.new('ShaderNodeBump')
        bumpc.inputs['Strength'].default_value = 0.3
        nt.links.new(vor.outputs['Distance'], bumpc.inputs['Height'])
    nt.links.new(base_out.outputs['Color'], bsdf.inputs['Base Color'])
    rn = nt.nodes.new('ShaderNodeTexNoise')
    rn.inputs['Scale'].default_value = 3.0
    rmap = nt.nodes.new('ShaderNodeMapRange')
    rmap.inputs['To Min'].default_value = 0.3
    rmap.inputs['To Max'].default_value = 0.75
    nt.links.new(tc.outputs['Object'], rn.inputs['Vector'])
    nt.links.new(rn.outputs['Fac'], rmap.inputs['Value'])
    nt.links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])
    bn = nt.nodes.new('ShaderNodeTexNoise')
    bn.inputs['Scale'].default_value = 14.0
    bn.inputs['Detail'].default_value = 10.0
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.45
    nt.links.new(tc.outputs['Object'], bn.inputs['Vector'])
    nt.links.new(bn.outputs['Fac'], bump.inputs['Height'])
    if cracks > 0:
        nt.links.new(bumpc.outputs['Normal'], bump.inputs['Normal'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    try:
        bsdf.inputs['Coat Weight'].default_value = coat
        bsdf.inputs['Coat Roughness'].default_value = 0.2
    except Exception:
        pass
    return m

def smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True

def flat(obj):
    for p in obj.data.polygons:
        p.use_smooth = False

def apply_scale(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.select_set(False)

def assign(obj, mat):
    obj.data.materials.append(mat)

def bevel(obj, width=0.06, segments=2):
    mod = obj.modifiers.new('bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(35)

def rock(name, loc, scale, mat, jit=0.25, sub=2, smooth_=False):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1.0, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    apply_scale(o)
    for v in o.data.vertices:
        v.co.x *= 1 + random.uniform(-jit, jit)
        v.co.y *= 1 + random.uniform(-jit, jit)
        v.co.z *= 1 + random.uniform(-jit, jit)
    if smooth_:
        smooth(o)
    else:
        flat(o)
    bevel(o, 0.04, 1)
    assign(o, mat)
    return o

def box(name, loc, scale, mat, rot=(0, 0, 0), bev=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    o.rotation_euler = rot
    apply_scale(o)
    if bev:
        bevel(o, bev, 1)
    flat(o)
    assign(o, mat)
    return o

def cyl(name, loc, r, d, mat, rot=(0, 0, 0), verts=16, smooth_=False):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = rot
    if smooth_:
        smooth(o)
    else:
        flat(o)
    assign(o, mat)
    return o

def cone(name, loc, r, d, mat, rot=(0, 0, 0), verts=8, r2=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=d, location=loc)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = rot
    flat(o)
    assign(o, mat)
    return o

def torus(name, loc, R, r, mat, rot=(0, 0, 0), segs=24, rsegs=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=segs, minor_segments=rsegs, location=loc)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = rot
    flat(o)
    assign(o, mat)
    return o

def curve_tube(name, pts, depth, mat):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = depth
    cu.bevel_resolution = 2
    cu.fill_mode = 'FULL'
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(pts) - 1)
    for bp, co in zip(sp.bezier_points, pts):
        bp.co = co
        bp.handle_left_type = 'AUTO'
        bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob

# ---------------- materials ----------------
m_rock = [
    mat_rock('rock1', (0.075, 0.085, 0.115), (0.19, 0.20, 0.26), 0.5, 2.2, 0.25),
    mat_rock('rock2', (0.055, 0.06, 0.09), (0.15, 0.16, 0.22), 0.55, 3.0, 0.2),
    mat_rock('rock3', (0.09, 0.085, 0.12), (0.22, 0.19, 0.28), 0.48, 1.7, 0.3),
]
m_shell = mat_rock('shellRock', (0.03, 0.035, 0.05), (0.08, 0.085, 0.12), 0.6, 1.2, 0.1)
m_floor = mat_rock('floorRock', (0.05, 0.055, 0.075), (0.13, 0.13, 0.17), 0.42, 2.6, 0.35)
m_water = mat_solid('water', (0.03, 0.14, 0.18), 0.02, 0.0, (0.03, 0.16, 0.20), 0.35)
bw = next((n for n in m_water.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
if bw:
    bw.inputs['Transmission Weight'].default_value = 0.9
    bw.inputs['IOR'].default_value = 1.33
    try:
        bw.inputs['Coat Weight'].default_value = 0.4
    except Exception:
        pass
m_wood = mat_solid('wood', (0.16, 0.09, 0.05), 0.8)
m_wood2 = mat_solid('wood2', (0.24, 0.14, 0.07), 0.75)
m_gold = mat_solid('gold', (0.55, 0.36, 0.14), 0.3, 1.0)
m_iron = mat_solid('iron', (0.12, 0.13, 0.15), 0.45, 0.6)
m_pearl = mat_solid('pearl', (0.82, 0.78, 0.68), 0.35, 0.0, (0.3, 0.28, 0.22), 0.25)
m_cyan = mat_solid('glowCyan', (0.2, 0.65, 0.72), 0.4, 0.0, (0.3, 0.85, 0.92), 4.0)
m_warm = mat_solid('glowWarm', (0.9, 0.45, 0.18), 0.5, 0.0, (1.0, 0.45, 0.15), 4.0)
m_coal = mat_solid('coal', (0.6, 0.2, 0.06), 0.6, 0.0, (1.0, 0.35, 0.08), 3.0)
m_goldglow = mat_solid('goldGlow', (0.55, 0.36, 0.14), 0.35, 0.8, (1.0, 0.65, 0.25), 2.5)
m_runec = mat_solid('runeCyan', (0.2, 0.6, 0.65), 0.4, 0.0, (0.25, 0.75, 0.8), 2.2)
m_runeg = mat_solid('runeGold', (0.5, 0.34, 0.14), 0.4, 0.0, (0.9, 0.6, 0.22), 2.2)
m_darkstone = mat_rock('darkStone', (0.045, 0.05, 0.07), (0.11, 0.11, 0.15), 0.55, 2.0, 0.25)

# ---------------- tunnel shell (continuous displaced interior) ----------------
M = 72
N = 110
y0, y1 = 8.5, -13.5
verts = []
faces = []
for i in range(N + 1):
    t = i / N
    y = y0 + (y1 - y0) * t
    # widen near the end into a chamber
    widen = 1.0 + 0.25 * max(0.0, (t - 0.72) / 0.28)
    rx = 3.9 * widen
    rz = 4.1 * widen
    xc = 0.7 * math.sin((y + 3) * 0.09)
    zc = 3.1
    for j in range(M):
        a = j / M * math.pi * 2
        ca, sa = math.cos(a), math.sin(a)
        p = Vector((ca * 2.2, y * 0.35, sa * 2.2))
        n1 = noise.noise(p) * 0.55
        n2 = noise.noise(p * 2.7 + Vector((4, 0, 1))) * 0.22
        n3 = noise.noise(p * 6.5 + Vector((0, 3, 7))) * 0.08
        rr = n1 + n2 + n3
        verts.append((xc + (rx + rr) * ca, y, zc + (rz + rr) * sa))
for i in range(N):
    for j in range(M):
        a = i * M + j
        b = i * M + (j + 1) % M
        c = (i + 1) * M + (j + 1) % M
        d = (i + 1) * M + j
        faces.append((a, b, c, d))
mesh = bpy.data.meshes.new('tunnel')
mesh.from_pydata(verts, [], faces)
mesh.update()
uvl = mesh.uv_layers.new(name='UVMap')
for poly in mesh.polygons:
    for li in poly.loop_indices:
        vid = mesh.loops[li].vertex_index
        ii = vid // M
        jj = vid % M
        uvl.data[li].uv = (jj / M * 3.0, ii / N * 3.0)
tunnel = bpy.data.objects.new('tunnel', mesh)
scene.collection.objects.link(tunnel)
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.reverse_faces(bm, faces=bm.faces)
bm.to_mesh(mesh)
bm.free()
smooth(tunnel)
assign(tunnel, m_rock[0])
# subtle displacement
dm = tunnel.modifiers.new('disp', 'DISPLACE')
dm.texture = disp_tex
dm.strength = 0.55
dm.mid_level = 0.5

# floor
bpy.ops.mesh.primitive_grid_add(x_subdivisions=44, y_subdivisions=100, size=1.0, location=(0, -2.5, 0))
floor = bpy.context.object
floor.name = 'floor'
floor.scale = (8.2, 24.0, 1.0)
apply_scale(floor)
for v in floor.data.vertices:
    p = Vector((v.co.x * 1.3, v.co.y * 1.3, 0))
    v.co.z += noise.noise(p) * 0.035 + noise.noise(p * 3.0) * 0.012
smooth(floor)
assign(floor, m_floor)

# entrance/back caps
rock('cap_front', (0, 9.8, 3.0), (5.5, 1.6, 5.2), m_shell, 0.2, 2)
rock('cap_back', (0, -14.6, 3.0), (6.0, 1.8, 5.6), m_shell, 0.2, 2)

# ---------------- stalactites / stalagmites / detail rocks ----------------
for i in range(14):
    y = random.uniform(-11.0, 6.5)
    x = random.uniform(-2.6, 2.6)
    ln = random.uniform(0.9, 2.1)
    cone('stalac%d' % i, (x, y, 6.25 - ln * 0.5), random.uniform(0.14, 0.4), ln, m_rock[random.randint(0, 2)], rot=(math.pi, 0, random.uniform(0, 3.14)))
for i in range(9):
    side = random.choice([-1, 1])
    x = side * random.uniform(2.0, 3.2)
    y = random.uniform(-9, 6)
    ln = random.uniform(0.4, 1.1)
    cone('stalag%d' % i, (x, y, ln * 0.5), random.uniform(0.1, 0.3), ln, m_rock[random.randint(0, 2)])
for i in range(14):
    side = random.choice([-1, 1])
    x = side * random.uniform(3.1, 4.2)
    y = random.uniform(-10, 7)
    z = random.uniform(0.3, 2.2)
    rock('detail%d' % i, (x, y, z), (random.uniform(0.25, 0.8), random.uniform(0.22, 0.7), random.uniform(0.2, 0.6)), m_rock[random.randint(0, 2)], 0.3, 2)
for i in range(24):
    x = random.uniform(-3.2, 3.2)
    y = random.uniform(-10, 6)
    if abs(x) < 2.2:
        continue
    rock('rubble%d' % i, (x, y, random.uniform(0.03, 0.12)), (random.uniform(0.08, 0.25), random.uniform(0.08, 0.22), random.uniform(0.05, 0.15)), m_rock[random.randint(0, 2)], 0.25, 1)

# ---------------- shrines ----------------
PORTALS = [(-1, 0.8), (1, -2.2), (-1, -5.6)]

def shrine_base(side, yy, rune_mat, symbol):
    x = side * 2.75
    # back slab against wall
    box('shrine_back', (side * 3.55, yy, 1.5), (0.25, 1.9, 2.6), m_darkstone, bev=0.04)
    box('shrine_shelf', (x, yy, 0.55), (0.9, 1.1, 0.18), m_darkstone, bev=0.04)
    box('shrine_top', (x, yy, 2.45), (0.30, 1.5, 0.16), m_darkstone, bev=0.03)
    # hanging plaque facing down the tunnel
    box('plaque', (side * 2.15, yy + 1.0, 2.55), (0.62, 0.08, 0.62), m_darkstone, bev=0.02)
    cyl('plaque_chain', (side * 2.15, yy + 1.0, 2.9), 0.012, 0.28, m_iron, verts=6)
    torus('rune', (side * 2.15, yy + 1.05, 2.55), 0.22, 0.014, rune_mat, rot=(math.radians(90), 0, 0), segs=32)
    if symbol == 'pearl':
        for (dx, dz) in ((-0.08, 0.05), (0.08, 0.05), (0.0, -0.09)):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=0.04, location=(side * 2.15 + dx, yy + 1.06, 2.55 + dz))
            assign(bpy.context.object, rune_mat)
    elif symbol == 'water':
        curve_tube('runeWave', [(side * 2.15 - 0.13, yy + 1.05, 2.55), (side * 2.15, yy + 1.05, 2.61), (side * 2.15 + 0.13, yy + 1.05, 2.55)], 0.016, rune_mat)
    else:
        for dx in (-0.09, 0.0, 0.09):
            box('runeBar', (side * 2.15 + dx, yy + 1.05, 2.55), (0.025, 0.025, 0.18), rune_mat, bev=0)

    # brazier
    cyl('brazier', (side * 2.25, yy + 1.35, 0.42), 0.20, 0.46, m_iron)
    for k in range(3):
        rock('brazcoal%d' % k, (side * 2.25 + random.uniform(-0.1, 0.1), yy + 1.35 + random.uniform(-0.1, 0.1), 0.68), (0.06, 0.06, 0.05), m_coal, 0.1, 1)
    bpy.ops.object.light_add(type='POINT', location=(side * 2.75, yy - 0.3, 0.9))
    cl = bpy.context.object
    cl.data.energy = 22
    cl.data.color = (0.3, 0.8, 0.9)
    cl.data.shadow_soft_size = 0.35
    bpy.ops.object.light_add(type='POINT', location=(side * 2.25, yy + 1.35, 0.9))
    l = bpy.context.object
    l.data.energy = 80
    l.data.color = (1.0, 0.45, 0.18)
    l.data.shadow_soft_size = 0.25
    return x, yy

# 1 pearl shrine
sx, sy = shrine_base(*PORTALS[0], m_runec, 'pearl')
box('s1_plinth', (sx, sy, 0.72), (0.62, 0.8, 0.2), m_darkstone, bev=0.03)
for dy in (-0.24, 0.24):
    box('s1_post', (sx, sy + dy, 1.05), (0.1, 0.1, 0.6), m_darkstone, bev=0.02)
box('s1_top', (sx, sy, 1.38), (0.12, 0.66, 0.1), m_darkstone, bev=0.02)
cyl('s1_chain', (sx, sy, 1.12), 0.016, 0.44, m_iron, verts=8)
for k in range(4):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.14, location=(sx, sy, 1.22 - k * 0.20))
    assign(bpy.context.object, m_pearl)
torus('s1_ring', (sx, sy, 0.86), 0.2, 0.018, m_cyan, rot=(math.radians(90), 0, 0))
cyl('s1_basin', (sx, sy, 0.78), 0.36, 0.12, m_darkstone)
cyl('s1_water', (sx, sy, 0.85), 0.31, 0.015, m_water)
torus('s1_brim', (sx, sy, 0.86), 0.36, 0.02, m_darkstone, segs=24)
bpy.ops.object.light_add(type='POINT', location=(sx - s1x if False else sx, sy - 0.45, 0.85))
l = bpy.context.object
l.data.energy = 25
l.data.color = (0.3, 0.8, 0.9)
l.data.shadow_soft_size = 0.35

# 2 water gate
sx, sy = shrine_base(*PORTALS[1], m_runec, 'water')
box('s2_plinth', (sx, sy, 0.72), (0.66, 0.8, 0.2), m_darkstone, bev=0.03)
box('s2_gate', (sx + PORTALS[1][0] * 0.12, sy, 1.22), (0.09, 0.9, 1.0), m_iron, bev=0.02)
torus('s2_wheel', (sx + PORTALS[1][0] * 0.26, sy, 1.25), 0.55, 0.045, m_iron, rot=(0, math.radians(90), 0))
for k in range(4):
    box('s2_spoke%d' % k, (sx + PORTALS[1][0] * 0.24, sy, 1.25), (0.025, 0.52, 0.025), m_iron, rot=(0, 0, k * math.pi / 4), bev=0)
curve_tube('s2_chute', [(sx + PORTALS[1][0] * 0.2, sy, 1.02), (sx + PORTALS[1][0] * 0.55, sy - 0.35, 0.7), (PORTALS[1][0] * 1.7, sy - 0.55, 0.15)], 0.03, m_cyan)
bpy.ops.object.light_add(type='POINT', location=(sx, sy, 1.0))
l = bpy.context.object
l.data.energy = 35
l.data.color = (0.3, 0.8, 0.9)
l.data.shadow_soft_size = 0.35

# 3 pillar mechanism
sx, sy = shrine_base(*PORTALS[2], m_runeg, 'pillar')
for k, h in enumerate((0.7, 1.05, 1.4)):
    cyl('s3_col%d' % k, (sx - 0.28 + k * 0.28, sy, 0.55 + h * 0.5), 0.11, h, m_rock[k % 3], verts=10)
    torus('s3_ring%d' % k, (sx - 0.28 + k * 0.28, sy, 0.55 + h), 0.16, 0.024, m_gold, rot=(math.radians(90), 0, 0))
box('s3_plate', (sx, sy - 0.65, 0.45), (0.6, 0.35, 0.07), m_iron, bev=0.02)
bpy.ops.object.light_add(type='POINT', location=(sx, sy, 1.25))
l = bpy.context.object
l.data.energy = 25
l.data.color = (1.0, 0.7, 0.35)
l.data.shadow_soft_size = 0.35

# ---------------- water channel + pool ----------------
# curved channel from water gate to pool
pts = [(1.9, -1.0, 0.05), (1.7, -2.4, 0.05), (1.2, -3.8, 0.05), (0.6, -4.8, 0.05), (0.3, -5.2, 0.05)]
cu = bpy.data.curves.new('channel', 'CURVE')
cu.dimensions = '3D'
cu.fill_mode = 'FULL'
cu.bevel_depth = 0.45
cu.bevel_resolution = 2
sp = cu.splines.new('BEZIER')
sp.bezier_points.add(len(pts) - 1)
for bp, co in zip(sp.bezier_points, pts):
    bp.co = co
    bp.handle_left_type = 'AUTO'
    bp.handle_right_type = 'AUTO'
ch = bpy.data.objects.new('channel', cu)
scene.collection.objects.link(ch)
ch.data.materials.append(m_water)
# flatten channel: scale z
ch.scale = (1.0, 1.0, 0.06)

bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=2.0, depth=0.02, location=(0.1, -5.9, 0.05))
pool = bpy.context.object
assign(pool, m_water)
for i in range(14):
    a = i / 14 * math.pi * 2
    rock('poolrim%d' % i, (0.1 + math.cos(a) * 2.15, -5.9 + math.sin(a) * 2.15, random.uniform(0.02, 0.14)),
         (random.uniform(0.16, 0.32), random.uniform(0.14, 0.28), random.uniform(0.08, 0.18)), m_rock[random.randint(0, 2)], 0.2, 1)
bpy.ops.object.light_add(type='POINT', location=(0.1, -5.9, 0.3))
l = bpy.context.object
l.data.energy = 330
l.data.color = (0.22, 0.7, 0.85)
l.data.shadow_soft_size = 1.1

# ---------------- chest ----------------
CH = (0.0, -8.0, 0.5)
box('chest_platform', (0.0, -8.2, 0.25), (3.0, 1.9, 0.5), m_floor, bev=0.04)
box('chest_step1', (0.0, -7.2, 0.10), (2.1, 0.8, 0.2), m_floor, bev=0.03)
box('chest_step2', (0.0, -7.6, 0.17), (2.3, 0.5, 0.34), m_floor, bev=0.03)
box('chest_body', (CH[0], CH[1], CH[2] + 0.5), (1.85, 1.1, 0.8), m_wood, bev=0.04)
box('chest_bar1', (CH[0] - 0.6, CH[1], CH[2] + 0.5), (0.12, 1.18, 0.84), m_gold, bev=0.02)
box('chest_bar2', (CH[0] + 0.6, CH[1], CH[2] + 0.5), (0.12, 1.18, 0.84), m_gold, bev=0.02)
cyl('chest_lid', (CH[0], CH[1], CH[2] + 0.86), 0.58, 1.9, m_wood, rot=(0, math.radians(90), 0), verts=24, smooth_=True)
box('chest_glowstrip', (CH[0], CH[1] + 0.66, CH[2] + 0.88), (1.75, 0.03, 0.03), m_goldglow, bev=0)
box('chest_lockplate', (CH[0], CH[1] + 0.66, CH[2] + 0.58), (0.95, 0.04, 0.24), m_goldglow, bev=0.01)
box('chest_lock', (CH[0], CH[1] + 0.6, CH[2] + 0.72), (0.36, 0.08, 0.4), m_gold, bev=0.02)
for k in (-0.4, 0.0, 0.4):
    box('lock%d' % k, (CH[0] + k, CH[1] + 0.64, CH[2] + 0.62), (0.26, 0.06, 0.28), m_iron, bev=0.02)
    torus('shackle%d' % k, (CH[0] + k, CH[1] + 0.64, CH[2] + 0.76), 0.09, 0.018, m_iron, rot=(math.radians(90), 0, 0), segs=16, rsegs=6)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=0.035, location=(CH[0] + k, CH[1] + 0.68, CH[2] + 0.62))
    assign(bpy.context.object, m_cyan)
for side in (-1, 1):
    curve_tube('chain%d' % side, [(CH[0] + side * 0.8, CH[1] - 0.4, CH[2] + 0.6), (side * 2.0, CH[1] - 0.8, 1.1), (side * 3.6, CH[1] - 0.4, 1.8)], 0.03, m_iron)
for bx in (-2.0, 2.0):
    cyl('chest_brazier', (bx, -8.7, 0.6), 0.2, 0.5, m_iron)
    for k in range(3):
        rock('chest_coal%d' % k, (bx + random.uniform(-0.1, 0.1), -8.7 + random.uniform(-0.1, 0.1), 0.9), (0.06, 0.06, 0.05), m_coal, 0.1, 1)
    bpy.ops.object.light_add(type='POINT', location=(bx, -8.7, 1.1))
    bl = bpy.context.object
    bl.data.energy = 70
    bl.data.color = (1.0, 0.45, 0.18)
    bl.data.shadow_soft_size = 0.25

# arch behind chest
for ax in (-2.2, 2.2):
    cyl('arch_pillar', (ax, -9.4, 1.6), 0.32, 3.2, m_darkstone, verts=10)
    torus('arch_cap', (ax, -9.4, 3.2), 0.36, 0.05, m_darkstone, rot=(0, math.radians(90), 0))
box('arch_lintel', (0.0, -9.4, 3.35), (0.5, 4.8, 0.45), m_darkstone, bev=0.05)

# ---------------- decorations ----------------
# hanging chains with hooks
for (hx, hy) in [(-2.45, 4.6), (2.45, 1.0), (-2.45, -2.8), (2.45, -6.2)]:
    curve_tube('hchain', [(hx, hy, 6.2), (hx + 0.12, hy, 5.2), (hx - 0.1, hy, 4.2), (hx, hy, 3.4)], 0.026, m_iron)
    torus('hook', (hx, hy, 3.3), 0.12, 0.018, m_iron, rot=(math.radians(90), 0, 0), segs=16, rsegs=6)
# hanging lanterns
for (lx, ly) in [(-2.6, 3.6), (2.6, -0.4), (-2.6, -4.4)]:
    curve_tube('lchain', [(lx, ly, 6.2), (lx, ly, 4.5)], 0.018, m_iron)
    box('lantern_cage', (lx, ly, 4.2), (0.24, 0.24, 0.34), m_iron, bev=0.02)
    box('lantern_core', (lx, ly, 4.2), (0.17, 0.17, 0.24), m_warm, bev=0.01)
    bpy.ops.object.light_add(type='POINT', location=(lx, ly, 4.15))
    ll = bpy.context.object
    ll.data.energy = 40
    ll.data.color = (1.0, 0.55, 0.25)
    ll.data.shadow_soft_size = 0.25
# wooden crates and barrel
box('crate1', (-3.4, 5.0, 0.28), (0.6, 0.6, 0.56), m_wood, bev=0.03)
box('crate2', (3.4, -3.4, 0.3), (0.6, 0.6, 0.6), m_wood, bev=0.03)
cyl('barrel', (3.3, 3.4, 0.3), 0.26, 0.55, m_wood)
for zz in (0.18, 0.52):
    torus('barrel_band', (3.3, 3.4, zz), 0.27, 0.02, m_iron, segs=16, rsegs=6)
# broken columns
for (cx, cy, cr) in [(-3.4, -1.0, 0.5), (3.3, 2.3, -0.6)]:
    cyl('broken_col', (cx, cy, 0.28), 0.22, 1.7, m_darkstone, rot=(math.radians(90), 0, cr), verts=12)
    rock('broken_cap', (cx + 0.8, cy, 0.3), (0.28, 0.28, 0.24), m_darkstone, 0.25, 1)
# crystal clusters
for (gx, gy, gz) in [(-3.2, 5.4, 1.0), (3.2, -5.0, 1.1), (-3.2, -7.2, 0.9)]:
    for k in range(3):
        cone('crystal_%d' % k, (gx + random.uniform(-0.2, 0.2), gy + random.uniform(-0.2, 0.2), gz + random.uniform(0, 0.15)),
             random.uniform(0.08, 0.16), random.uniform(0.4, 0.8), m_cyan, rot=(random.uniform(-0.25, 0.25), random.uniform(-0.25, 0.25), 0))
    bpy.ops.object.light_add(type='POINT', location=(gx, gy, gz + 0.3))
    gl = bpy.context.object
    gl.data.energy = 18
    gl.data.color = (0.3, 0.8, 0.9)
    gl.data.shadow_soft_size = 0.3
# rope coil
for rr in (0.28, 0.2):
    torus('rope_coil', (1.8, 4.4, 0.06), rr, 0.03, m_wood2 if 'm_wood2' in globals() else m_wood, segs=18, rsegs=6)

# ---------------- lights ----------------
# cold entrance light behind camera
bpy.ops.object.light_add(type='AREA', location=(0, 9.5, 3.0))
ent = bpy.context.object
ent.data.energy = 1400
ent.data.color = (0.42, 0.62, 1.0)
ent.data.size = 7
d = Vector((0, -2, 1.5)) - Vector(ent.location)
ent.rotation_mode = 'QUATERNION'
ent.rotation_quaternion = d.to_track_quat('-Z', 'Y')
# cool rim spot from entrance side
bpy.ops.object.light_add(type='SPOT', location=(1.6, 8.2, 3.2))
rim = bpy.context.object
rim.data.energy = 500
rim.data.color = (0.5, 0.7, 1.0)
rim.data.spot_size = math.radians(40)
rim.data.spot_blend = 0.5
d = Vector((2.5, -2, 2.0)) - Vector(rim.location)
rim.rotation_mode = 'QUATERNION'
rim.rotation_quaternion = d.to_track_quat('-Z', 'Y')
# warm chest light
bpy.ops.object.light_add(type='POINT', location=(0, -8.4, 1.5))
l = bpy.context.object
l.data.energy = 360
l.data.color = (1.0, 0.66, 0.36)
l.data.shadow_soft_size = 0.5
# chest spotlight
bpy.ops.object.light_add(type='SPOT', location=(0.0, -7.6, 5.5))
chl = bpy.context.object
chl.data.energy = 900
chl.data.color = (1.0, 0.72, 0.42)
chl.data.spot_size = math.radians(30)
chl.data.spot_blend = 0.5
d = Vector((0.0, -8.0, 0.9)) - Vector(chl.location)
chl.rotation_mode = 'QUATERNION'
chl.rotation_quaternion = d.to_track_quat('-Z', 'Y')

# ceiling shaft
bpy.ops.object.light_add(type='SPOT', location=(0.3, -7.6, 7.2))
shaft = bpy.context.object
shaft.data.energy = 5200
shaft.data.color = (0.7, 0.85, 1.0)
shaft.data.spot_size = math.radians(16)
shaft.data.spot_blend = 0.5
shaft.data.shadow_soft_size = 0.15
d = Vector((0.0, -8.0, 0.6)) - Vector(shaft.location)
shaft.rotation_mode = 'QUATERNION'
shaft.rotation_quaternion = d.to_track_quat('-Z', 'Y')

# ---------------- fog ----------------
volmat = bpy.data.materials.new('fog')
volmat.use_nodes = True
nt = volmat.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
out = nt.nodes.new('ShaderNodeOutputMaterial')
vol = nt.nodes.new('ShaderNodeVolumePrincipled')
vol.inputs['Density'].default_value = 0.045
vol.inputs['Color'].default_value = (0.45, 0.58, 0.8, 1.0)
vol.inputs['Anisotropy'].default_value = 0.45
nt.links.new(vol.outputs[0], out.inputs['Volume'])
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -2, 3.0))
fog = bpy.context.object
fog.scale = (18, 36, 14)
apply_scale(fog)
fog.data.materials.append(volmat)

# ---------------- camera ----------------
bpy.ops.object.empty_add(location=(0.0, -8.0, 1.0))
target = bpy.context.object
bpy.ops.object.camera_add(location=(0.0, 7.4, 1.6))
cam = bpy.context.object
cam.data.lens = 26
cam.data.sensor_width = 36
con = cam.constraints.new('TRACK_TO')
con.target = target
con.track_axis = 'TRACK_NEGATIVE_Z'
con.up_axis = 'UP_Y'
scene.camera = cam

# ---------------- world ----------------
world = bpy.data.worlds.new('W')
scene.world = world
world.use_nodes = True
wnt = world.node_tree
for n in list(wnt.nodes):
    wnt.nodes.remove(n)
wout = wnt.nodes.new('ShaderNodeOutputWorld')
bg = wnt.nodes.new('ShaderNodeBackground')
wnt.links.new(bg.outputs[0], wout.inputs['Surface'])
bg.inputs['Color'].default_value = (0.008, 0.012, 0.022, 1.0)
bg.inputs['Strength'].default_value = 0.4

# ---------------- compositor ----------------
ng = bpy.data.node_groups.new('Comp', 'CompositorNodeTree')
scene.compositing_node_group = ng
ng.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
rl = ng.nodes.new('CompositorNodeRLayers')
glare = ng.nodes.new('CompositorNodeGlare')
glare.inputs['Type'].default_value = 'Bloom'
glare.inputs['Quality'].default_value = 'High'
glare.inputs['Threshold'].default_value = 1.0
glare.inputs['Strength'].default_value = 0.25
glare.inputs['Size'].default_value = 0.55
outn = ng.nodes.new('NodeGroupOutput')
ng.links.new(rl.outputs['Image'], glare.inputs['Image'])
ng.links.new(glare.outputs['Image'], outn.inputs[0])
scene.render.use_compositing = True

# ================= TOON RESTYLE =================
scene.render.engine = 'BLENDER_EEVEE'
scene.eevee.taa_render_samples = 8
scene.render.resolution_x = 640
scene.render.resolution_y = 360
scene.view_settings.view_transform = 'Standard'
try:
    scene.view_settings.look = 'None'
except Exception:
    pass
scene.view_settings.exposure = 0.05
try:
    scene.eevee.use_gtao = True
except Exception:
    pass

# hide volumetric fog
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        names = [m.name if m else '' for m in o.data.materials]
        if any(n == 'fog' for n in names):
            o.hide_render = True

def toon_mat(name, dark, mid, light, nscale=6.0, namt=0.22):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    diff = nt.nodes.new('ShaderNodeBsdfDiffuse')
    diff.inputs['Color'].default_value = (1.0, 1.0, 1.0, 1.0)
    s2r = nt.nodes.new('ShaderNodeShaderToRGB')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*dark, 1.0)
    ramp.color_ramp.elements[1].position = 0.42
    ramp.color_ramp.elements[1].color = (*mid, 1.0)
    e2 = ramp.color_ramp.elements.new(0.78)
    e2.color = (*light, 1.0)
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = nscale
    noise.inputs['Detail'].default_value = 2.0
    nramp = nt.nodes.new('ShaderNodeValToRGB')
    nramp.color_ramp.interpolation = 'CONSTANT'
    nramp.color_ramp.elements[0].color = (0.82, 0.82, 0.88, 1.0)
    nramp.color_ramp.elements[1].position = 0.5
    nramp.color_ramp.elements[1].color = (1.05, 1.0, 1.05, 1.0)
    mix = nt.nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Fac'].default_value = namt
    vor = nt.nodes.new('ShaderNodeTexVoronoi')
    vor.feature = 'F1'
    vor.inputs['Scale'].default_value = 2.2
    vramp = nt.nodes.new('ShaderNodeValToRGB')
    vramp.color_ramp.interpolation = 'CONSTANT'
    vramp.color_ramp.elements[0].color = (0.68, 0.66, 0.76, 1.0)
    vramp.color_ramp.elements[1].position = 0.5
    vramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    e3 = vramp.color_ramp.elements.new(0.8)
    e3.color = (1.22, 1.16, 1.24, 1.0)
    blockmix = nt.nodes.new('ShaderNodeMixRGB')
    blockmix.blend_type = 'MULTIPLY'
    blockmix.inputs['Fac'].default_value = 0.55
    crack = nt.nodes.new('ShaderNodeTexVoronoi')
    crack.feature = 'DISTANCE_TO_EDGE'
    crack.inputs['Scale'].default_value = 3.0
    cramp = nt.nodes.new('ShaderNodeValToRGB')
    cramp.color_ramp.elements[0].position = 0.0
    cramp.color_ramp.elements[0].color = (0.2, 0.2, 0.24, 1.0)
    cramp.color_ramp.elements[1].position = 0.05
    cramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    crackmix = nt.nodes.new('ShaderNodeMixRGB')
    crackmix.blend_type = 'MULTIPLY'
    crackmix.inputs['Fac'].default_value = 0.4
    emis = nt.nodes.new('ShaderNodeEmission')
    emis.inputs['Strength'].default_value = 1.0
    nt.links.new(diff.outputs[0], s2r.inputs[0])
    nt.links.new(s2r.outputs['Color'], ramp.inputs['Fac'])
    nt.links.new(noise.outputs['Fac'], nramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], mix.inputs['Color1'])
    nt.links.new(nramp.outputs['Color'], mix.inputs['Color2'])
    nt.links.new(mix.outputs['Color'], blockmix.inputs['Color1'])
    nt.links.new(vramp.outputs['Color'], blockmix.inputs['Color2'])
    nt.links.new(blockmix.outputs['Color'], crackmix.inputs['Color1'])
    nt.links.new(cramp.outputs['Color'], crackmix.inputs['Color2'])
    wav = nt.nodes.new('ShaderNodeTexWave')
    wav.inputs['Scale'].default_value = 1.1
    wav.inputs['Distortion'].default_value = 8.0
    wramp = nt.nodes.new('ShaderNodeValToRGB')
    wramp.color_ramp.interpolation = 'CONSTANT'
    wramp.color_ramp.elements[0].color = (0.82, 0.8, 0.9, 1.0)
    wramp.color_ramp.elements[1].position = 0.55
    wramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    wmix = nt.nodes.new('ShaderNodeMixRGB')
    wmix.blend_type = 'MULTIPLY'
    wmix.inputs['Fac'].default_value = 0.3
    nt.links.new(crackmix.outputs['Color'], wmix.inputs['Color1'])
    nt.links.new(wramp.outputs['Color'], wmix.inputs['Color2'])
    nt.links.new(wmix.outputs['Color'], emis.inputs['Color'])
    nt.links.new(emis.outputs[0], out.inputs['Surface'])
    return m

def toon_water(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    lw = nt.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.02, 0.20, 0.24, 1.0)
    ramp.color_ramp.elements[1].position = 0.55
    ramp.color_ramp.elements[1].color = (0.05, 0.55, 0.60, 1.0)
    e2 = ramp.color_ramp.elements.new(0.86)
    e2.color = (0.35, 0.95, 0.92, 1.0)
    wave = nt.nodes.new('ShaderNodeTexWave')
    wave.inputs['Scale'].default_value = 3.0
    wave.inputs['Distortion'].default_value = 4.0
    wramp = nt.nodes.new('ShaderNodeValToRGB')
    wramp.color_ramp.interpolation = 'CONSTANT'
    wramp.color_ramp.elements[0].color = (0.75, 0.85, 0.9, 1.0)
    wramp.color_ramp.elements[1].color = (1.1, 1.15, 1.15, 1.0)
    mix = nt.nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Fac'].default_value = 0.25
    emis = nt.nodes.new('ShaderNodeEmission')
    emis.inputs['Strength'].default_value = 1.15
    nt.links.new(lw.outputs['Facing'], ramp.inputs['Fac'])
    nt.links.new(wave.outputs['Fac'], wramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], mix.inputs['Color1'])
    nt.links.new(wramp.outputs['Color'], mix.inputs['Color2'])
    nt.links.new(mix.outputs['Color'], emis.inputs['Color'])
    nt.links.new(emis.outputs[0], out.inputs['Surface'])
    return m

rock_t = [
    toon_mat('toonRock1', (0.045, 0.035, 0.08), (0.20, 0.12, 0.31), (0.54, 0.41, 0.66)),
    toon_mat('toonRock2', (0.035, 0.03, 0.065), (0.16, 0.10, 0.26), (0.46, 0.34, 0.58)),
    toon_mat('toonRock3', (0.05, 0.04, 0.09), (0.24, 0.15, 0.35), (0.60, 0.46, 0.70)),
]
floor_t = toon_mat('toonFloor', (0.03, 0.025, 0.05), (0.11, 0.08, 0.17), (0.26, 0.20, 0.33), 9.0, 0.2)
wood_t = toon_mat('toonWood', (0.14, 0.08, 0.04), (0.28, 0.15, 0.07), (0.46, 0.28, 0.13), 5.0, 0.25)
gold_t = toon_mat('toonGold', (0.30, 0.18, 0.06), (0.62, 0.38, 0.12), (0.95, 0.68, 0.25), 4.0, 0.2)
iron_t = toon_mat('toonIron', (0.08, 0.09, 0.11), (0.16, 0.17, 0.21), (0.28, 0.30, 0.36), 5.0, 0.2)
pearl_t = toon_mat('toonPearl', (0.45, 0.42, 0.37), (0.72, 0.68, 0.60), (0.98, 0.95, 0.88), 3.0, 0.12)
water_t = toon_water('toonWater')

def flat_emis(name, color, strength=2.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*color, 1.0)
    em.inputs['Strength'].default_value = strength
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m

fish_t = flat_emis('toonFish', (0.35, 0.95, 0.95), 1.6)
foam_t = flat_emis('toonFoam', (0.75, 0.98, 1.0), 1.4)

# floor slabs
for i in range(10):
    py = 5.2 - i * 1.15
    px = random.uniform(-1.0, 1.0)
    box('toon_slab%d' % i, (px, py, 0.045), (random.uniform(0.8, 1.5), random.uniform(0.5, 0.85), 0.05), floor_t, rot=(0, 0, random.uniform(-0.2, 0.2)), bev=0.02)
# light floor path tiles
path_t = toon_mat('toonPath', (0.10, 0.08, 0.13), (0.26, 0.20, 0.31), (0.46, 0.36, 0.50), 6.0, 0.2)
for i in range(8):
    py = 4.6 - i * 1.4
    px = random.uniform(-0.6, 0.6)
    box('toon_path%d' % i, (px, py, 0.06), (random.uniform(0.9, 1.4), random.uniform(0.6, 0.9), 0.06), path_t, rot=(0, 0, random.uniform(-0.15, 0.15)), bev=0.02)

# glow pools + magenta crystals
glow_warm = flat_emis('toonGlowWarm', (1.0, 0.45, 0.15), 1.1)
glow_cyan = flat_emis('toonGlowCyan', (0.2, 0.9, 0.9), 0.9)
glow_mag = flat_emis('toonGlowMag', (0.85, 0.30, 0.75), 1.0)
for side, yy in PORTALS:
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.62, depth=0.012, location=(side * 2.25, yy + 1.35, 0.07))
    assign(bpy.context.object, glow_warm)
bpy.ops.mesh.primitive_torus_add(major_radius=2.15, minor_radius=0.05, major_segments=32, minor_segments=6, location=(0.1, -5.9, 0.08))
assign(bpy.context.object, glow_cyan)
for (gx, gy, gz) in [(-3.1, 4.6, 1.0), (3.1, -4.4, 1.2), (-3.0, -7.0, 0.9)]:
    for k in range(2):
        cone('mag_crystal%d' % k, (gx + random.uniform(-0.15, 0.15), gy + random.uniform(-0.15, 0.15), gz + random.uniform(0, 0.1)), random.uniform(0.07, 0.12), random.uniform(0.3, 0.55), glow_mag, rot=(random.uniform(-0.2, 0.2), random.uniform(-0.2, 0.2), 0))

# low ledges
for i in range(6):
    side = random.choice([-1, 1])
    box('toon_ledge%d' % i, (side * 3.1, random.uniform(-6, 5), random.uniform(1.0, 2.4)), (0.55, random.uniform(0.8, 1.6), 0.18), rock_t[random.randint(0, 2)], rot=(0, 0, random.uniform(-0.2, 0.2)), bev=0.02)
# glowing fish above the pool
for i in range(4):
    a = random.uniform(0, math.pi * 2)
    r = random.uniform(0.4, 1.7)
    fx = 0.1 + math.cos(a) * r
    fy = -5.9 + math.sin(a) * r * 0.8
    fz = random.uniform(0.45, 1.1)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=5, radius=0.16, location=(fx, fy, fz))
    body = bpy.context.object
    body.scale = (1.6, 0.55, 0.7)
    apply_scale(body)
    assign(body, fish_t)
    cone('fish_tail', (fx - 0.25, fy, fz), 0.09, 0.2, fish_t, rot=(0, math.radians(90), 0), verts=5)
# water stream at the water shrine
sx2, sy2 = PORTALS[1][0] * 2.7, PORTALS[1][1]
curve_tube('toon_stream', [(sx2 + PORTALS[1][0] * 0.2, sy2, 1.0), (sx2 + PORTALS[1][0] * 0.5, sy2 - 0.4, 0.6), (PORTALS[1][0] * 1.7, sy2 - 0.6, 0.1)], 0.03, water_t)
for i in range(3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=random.uniform(0.04, 0.08), location=(PORTALS[1][0] * 1.7 + random.uniform(-0.2, 0.2), sy2 - 0.6 + random.uniform(-0.2, 0.2), random.uniform(0.08, 0.3)))
    assign(bpy.context.object, foam_t)

MAP = {
    'rock1': rock_t[0], 'rock2': rock_t[1], 'rock3': rock_t[2],
    'shellRock': rock_t[1], 'floorRock': floor_t, 'tunnelRock': rock_t[0],
    'darkStone': rock_t[1], 'stoneTrim': rock_t[2], 'floorPixel': floor_t,
    'wood': wood_t, 'wood2': wood_t, 'gold': gold_t, 'goldGlow': gold_t,
    'iron': iron_t, 'pearl': pearl_t, 'water': water_t,
}
for o in bpy.data.objects:
    if o.type != 'MESH':
        continue
    for i, m in enumerate(o.data.materials):
        if m and m.name in MAP:
            o.data.materials[i] = MAP[m.name]
    for p in o.data.polygons:
        p.use_smooth = False

# brighter stylized lighting
bgn = next((n for n in world.node_tree.nodes if n.type == 'BACKGROUND'), None)
if bgn:
    bgn.inputs['Color'].default_value = (0.055, 0.045, 0.10, 1.0)
    bgn.inputs['Strength'].default_value = 0.18
for o in bpy.data.objects:
    if o.type == 'LIGHT':
        if o.data.type == 'AREA':
            o.data.energy *= 0.9
        elif o.data.type == 'POINT':
            o.data.energy *= 2.4
bpy.ops.object.light_add(type='SUN', location=(-4, 5, 8))
sun = bpy.context.object
sun.data.energy = 4.0
sun.data.color = (0.65, 0.78, 1.0)
d = Vector((0, -2, 1.0)) - Vector(sun.location)
sun.rotation_mode = 'QUATERNION'
sun.rotation_quaternion = d.to_track_quat('-Z', 'Y')

# saturation-ish bloom
for n in ng.nodes:
    if n.type == 'GLARE':
        n.inputs['Strength'].default_value = 0.2
        n.inputs['Threshold'].default_value = 1.0

# ================= END TOON =================

bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print('SAVED', BLEND_PATH)
bpy.ops.render.render(write_still=True)
print('RENDERED', RENDER_PATH)
# nearest-neighbor 2x upscale for the pixel-art look
img = bpy.data.images.load(RENDER_PATH)
w, h = img.size
px = np.empty(w * h * 4, dtype=np.float32)
img.pixels.foreach_get(px)
px = px.reshape(h, w, 4)
big = np.repeat(np.repeat(px, 3, axis=0), 3, axis=1)
big[..., :3] = np.round(big[..., :3] * 31.0) / 31.0
out = bpy.data.images.new('final', w * 3, h * 3, alpha=True)
out.pixels.foreach_set(big.ravel())
out.filepath_raw = FINAL_PATH
out.file_format = 'PNG'
out.save()
print('FINAL', FINAL_PATH)

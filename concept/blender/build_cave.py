import bpy, math, random, os
from mathutils import Vector

random.seed(21)

OUT_DIR = r"C:/Users/txl/Documents/Codex/2026-09-15/github-three-js-demo-three-js/outputs/abyss-voxel/concept/blender"
os.makedirs(OUT_DIR, exist_ok=True)
RENDER_PATH = OUT_DIR + "/pearl-cave-v10.png"
BLEND_PATH = OUT_DIR + "/pearl-cave-v10.blend"
RES_X, RES_Y = 1400, 1050
SAMPLES = 96

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.eevee.taa_render_samples = SAMPLES
scene.render.resolution_x = RES_X
scene.render.resolution_y = RES_Y
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = RENDER_PATH
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'

# ---------------- helpers ----------------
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

def mat_solid(name, color, rough=0.9, metal=0.0, emit=None, est=0.0, alpha=None):
    m, nt, bsdf = new_mat(name)
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*emit, 1.0)
        bsdf.inputs['Emission Strength'].default_value = est
    if alpha is not None:
        bsdf.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
    return m

def mat_rock(name, top_col, bottom_col, rough=0.95):
    m, nt, bsdf = new_mat(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.15
    ramp.color_ramp.elements[0].color = (*bottom_col, 1.0)
    ramp.color_ramp.elements[1].position = 0.9
    ramp.color_ramp.elements[1].color = (*top_col, 1.0)
    nt.links.new(tc.outputs['Generated'], sep.inputs['Vector'])
    nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough
    return m

def flat(obj):
    for p in obj.data.polygons:
        p.use_smooth = False

def apply_scale(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.select_set(False)

def bevel(obj, width=0.08, segments=2):
    mod = obj.modifiers.new('bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(35)

def assign(obj, mat):
    obj.data.materials.append(mat)

def rock(name, loc, scale, mat, subdiv=2, jit=0.2, rz=None):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=1.0, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    apply_scale(o)
    if rz is not None:
        o.rotation_euler[2] = rz
    for v in o.data.vertices:
        v.co.x *= 1 + random.uniform(-jit, jit)
        v.co.y *= 1 + random.uniform(-jit, jit)
        v.co.z *= 1 + random.uniform(-jit * 0.6, jit * 0.6)
        if v.co.z > 0:
            v.co.z *= random.uniform(0.82, 1.0)
    flat(o)
    bevel(o, 0.04, 1)
    assign(o, mat)
    return o

def moss_cap(loc, scale, mat):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=loc)
    o = bpy.context.object
    o.scale = scale
    apply_scale(o)
    for v in o.data.vertices:
        v.co.z *= 0.28
        v.co.x *= 1 + random.uniform(-0.18, 0.18)
        v.co.y *= 1 + random.uniform(-0.18, 0.18)
    flat(o)
    assign(o, mat)
    return o

def grass_tuft(x, y, z, mat, n=5, h=0.34):
    for i in range(n):
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=random.uniform(0.03, 0.06), radius2=0.0,
                                        depth=h * random.uniform(0.7, 1.3),
                                        location=(x + random.uniform(-0.14, 0.14), y + random.uniform(-0.14, 0.14), z + h * 0.45))
        o = bpy.context.object
        o.rotation_euler[0] = random.uniform(-0.3, 0.3)
        o.rotation_euler[1] = random.uniform(-0.3, 0.3)
        flat(o)
        assign(o, mat)

def fish(loc, rz, mat, s=1.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=1.0, location=loc)
    body = bpy.context.object
    body.scale = (0.30 * s, 0.07 * s, 0.10 * s)
    apply_scale(body)
    flat(body)
    assign(body, mat)
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.11 * s, radius2=0.0, depth=0.26 * s,
                                    location=(loc[0] - 0.21 * s, loc[1], loc[2]))
    tail = bpy.context.object
    tail.rotation_euler[1] = math.radians(90)
    tail.rotation_euler[2] = rz
    flat(tail)
    assign(tail, mat)

# ---------------- materials ----------------
m_rock_top = [
    mat_rock('rockA', (0.23, 0.18, 0.36), (0.05, 0.04, 0.10)),
    mat_rock('rockB', (0.26, 0.20, 0.40), (0.06, 0.04, 0.12)),
    mat_rock('rockC', (0.36, 0.28, 0.53), (0.09, 0.07, 0.17)),
]
m_dark = mat_rock('darkRock', (0.20, 0.19, 0.30), (0.05, 0.05, 0.09))
m_deep = mat_solid('deep', (0.03, 0.035, 0.06), 0.95)
m_moss = mat_solid('moss', (0.06, 0.22, 0.10), 0.95)
m_moss2 = mat_solid('moss2', (0.10, 0.34, 0.13), 0.92)
m_wood = mat_solid('wood', (0.24, 0.14, 0.08), 0.9)
m_wood2 = mat_solid('wood2', (0.34, 0.20, 0.11), 0.85)
m_iron = mat_solid('iron', (0.14, 0.15, 0.17), 0.55, 0.45)
m_water, ntw, bsdfw = new_mat('water')
tcw = ntw.nodes.new('ShaderNodeTexCoord')
gradw = ntw.nodes.new('ShaderNodeTexGradient')
gradw.gradient_type = 'SPHERICAL'
rampw = ntw.nodes.new('ShaderNodeValToRGB')
rampw.color_ramp.elements[0].position = 0.0
rampw.color_ramp.elements[0].color = (0.008, 0.04, 0.09, 1.0)
rampw.color_ramp.elements[1].position = 0.85
rampw.color_ramp.elements[1].color = (0.05, 0.42, 0.62, 1.0)
ntw.links.new(tcw.outputs['Generated'], gradw.inputs['Vector'])
ntw.links.new(gradw.outputs['Fac'], rampw.inputs['Fac'])
ntw.links.new(rampw.outputs['Color'], bsdfw.inputs['Base Color'])
ntw.links.new(rampw.outputs['Color'], bsdfw.inputs['Emission Color'])
bsdfw.inputs['Emission Strength'].default_value = 0.9
bsdfw.inputs['Roughness'].default_value = 0.03
noisew = ntw.nodes.new('ShaderNodeTexNoise')
noisew.inputs['Scale'].default_value = 5.0
bumpw = ntw.nodes.new('ShaderNodeBump')
bumpw.inputs['Strength'].default_value = 0.35
ntw.links.new(tcw.outputs['Generated'], noisew.inputs['Vector'])
ntw.links.new(noisew.outputs['Fac'], bumpw.inputs['Height'])
ntw.links.new(bumpw.outputs['Normal'], bsdfw.inputs['Normal'])
bsdf_w = m_water.node_tree.nodes['Principled BSDF'] if 'Principled BSDF' in m_water.node_tree.nodes else None
m_glow = mat_solid('glowFish', (0.20, 0.62, 0.85), 0.4, 0.0, (0.30, 0.75, 0.95), 0.9)
m_glow2 = mat_solid('glowFish2', (0.35, 0.78, 0.95), 0.4, 0.0, (0.45, 0.85, 1.0), 0.65)
m_foam = mat_solid('foam', (0.55, 0.85, 1.0), 0.35, 0.0, (0.5, 0.82, 1.0), 0.7)
m_lantern = mat_solid('lantern', (1.0, 0.72, 0.35), 0.4, 0.0, (1.0, 0.68, 0.32), 5.0)
m_crystal = mat_solid('crystal', (0.3, 0.8, 0.9), 0.15, 0.1, (0.4, 0.9, 1.0), 2.6)
m_shaft = mat_solid('shaft', (0.6, 0.85, 1.0), 0.5, 0.0, (0.55, 0.82, 1.0), 2.0, 0.11)

# ---------------- platform ----------------
bpy.ops.mesh.primitive_cylinder_add(vertices=44, radius=6.2, depth=1.9, location=(0, 0, -0.95))
platform = bpy.context.object
platform.name = 'platform'
for v in platform.data.vertices:
    r = math.hypot(v.co.x, v.co.y)
    if r > 5.5:
        v.co.x += random.uniform(-0.38, 0.38)
        v.co.y += random.uniform(-0.38, 0.38)
    if v.co.z > 0.85:
        v.co.z += random.uniform(-0.08, 0.05)
        v.co.x += random.uniform(-0.22, 0.22)
        v.co.y += random.uniform(-0.22, 0.22)
flat(platform)
bevel(platform, 0.14, 2)
assign(platform, m_rock_top[0])

# underside chunks + hanging spikes
rock('under1', (0.2, 0.4, -2.4), (4.8, 4.5, 2.2), m_dark, 2, 0.22)
rock('under2', (-2.2, 1.4, -3.4), (2.4, 2.0, 1.9), m_dark, 2, 0.25)
for i in range(4):
    a = random.uniform(0, math.pi * 2)
    r = random.uniform(1.0, 4.2)
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=random.uniform(0.25, 0.55), radius2=0.02,
                                    depth=random.uniform(1.2, 2.6), location=(math.cos(a) * r, math.sin(a) * r, -0.95))
    sp = bpy.context.object
    sp.rotation_euler[0] = math.pi
    sp.rotation_euler[2] = random.uniform(0, 3.14)
    flat(sp)
    assign(sp, m_dark)

# rim rocks to break the circle
for i in range(12):
    a = i / 12 * math.pi * 2 + random.uniform(-0.12, 0.12)
    r = random.uniform(5.5, 6.4)
    rock('rim%d' % i, (math.cos(a) * r, math.sin(a) * r, random.uniform(-0.1, 0.18)),
         (random.uniform(0.55, 1.15), random.uniform(0.5, 1.0), random.uniform(0.35, 0.8)),
         m_rock_top[random.randint(0, 2)], 2, 0.22, random.uniform(0, 3.14))

# ---------------- pool ----------------
POOL = (1.35, 0.85)
bpy.ops.mesh.primitive_torus_add(major_radius=2.55, minor_radius=0.22, major_segments=40, minor_segments=8,
                                 location=(POOL[0], POOL[1], 0.08))
rim = bpy.context.object
rim.scale = (1.0, 1.0, 0.55)
apply_scale(rim)
flat(rim)
bevel(rim, 0.04, 1)
assign(rim, m_rock_top[2])

bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=2.45, depth=0.55, location=(POOL[0], POOL[1], -0.25),
                                    end_fill_type='NOTHING')
assign(bpy.context.object, m_deep)

bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=2.30, depth=0.02, location=(POOL[0], POOL[1], 0.10))
water = bpy.context.object
assign(water, m_water)

# flagstones around the pool
for i in range(12):
    a = i / 12 * math.pi * 2 + 0.14
    r = 2.95
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=random.uniform(0.28, 0.45), depth=0.07,
                                        location=(POOL[0] + math.cos(a) * r, POOL[1] + math.sin(a) * r, 0.05))
    st = bpy.context.object
    st.rotation_euler[2] = random.uniform(0, 3.14)
    flat(st)
    assign(st, m_rock_top[random.randint(0, 2)])

# ---------------- waterfall ----------------
def waterfall_curve(points, depth, mat):
    cu = bpy.data.curves.new('fall', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = depth
    cu.bevel_resolution = 2
    cu.fill_mode = 'FULL'
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for bp, co in zip(sp.bezier_points, points):
        bp.co = co
        bp.handle_left_type = 'AUTO'
        bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new('fall', cu)
    scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob

pts = [(3.10, 2.85, 2.25), (2.90, 2.25, 1.55), (2.45, 1.70, 0.75), (2.20, 1.48, 0.12)]
waterfall_curve(pts, 0.032, m_foam)
waterfall_curve([(p[0] - 0.055, p[1] - 0.02, p[2]) for p in pts], 0.016, m_glow2)
waterfall_curve([(p[0] + 0.055, p[1] + 0.02, p[2]) for p in pts], 0.014, m_glow2)
waterfall_curve([(p[0] - 0.03, p[1] + 0.03, p[2]) for p in pts], 0.010, m_glow2)
waterfall_curve([(p[0] + 0.03, p[1] - 0.03, p[2]) for p in pts], 0.010, m_glow2)

# foam at impact
for i in range(3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=random.uniform(0.05, 0.12),
                                          location=(2.15 + random.uniform(-0.35, 0.35), 1.45 + random.uniform(-0.35, 0.35), random.uniform(0.12, 0.34)))
    f = bpy.context.object
    flat(f)
    assign(f, m_foam)

bpy.ops.mesh.primitive_torus_add(major_radius=0.38, minor_radius=0.025, major_segments=24, minor_segments=6, location=(2.2, 1.48, 0.115))
assign(bpy.context.object, m_foam)

bpy.ops.mesh.primitive_torus_add(major_radius=2.28, minor_radius=0.015, major_segments=40, minor_segments=4, location=(POOL[0], POOL[1], 0.112))
assign(bpy.context.object, m_glow2)

# splash mist
for i in range(10):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=random.uniform(0.02, 0.06),
                                          location=(2.15 + random.uniform(-0.5, 0.5), 1.45 + random.uniform(-0.5, 0.5), random.uniform(0.2, 1.2)))
    assign(bpy.context.object, m_glow2)

# ---------------- background rocks ----------------
rock('back1', (2.4, 4.4, 1.6), (2.2, 1.7, 2.8), m_rock_top[1], 2, 0.2)
rock('back2', (-0.3, 5.0, 1.2), (2.6, 1.8, 2.3), m_rock_top[2], 2, 0.2)
rock('back3', (-3.2, 4.2, 1.5), (2.0, 1.6, 2.7), m_rock_top[0], 2, 0.22)
rock('right1', (5.1, 1.8, 0.8), (1.7, 1.3, 1.7), m_rock_top[1], 2, 0.2)
rock('right2', (4.9, -1.3, 0.5), (1.4, 1.2, 1.1), m_rock_top[2], 2, 0.22)
rock('left1', (-4.9, 1.6, 1.9), (1.6, 1.5, 2.3), m_rock_top[0], 2, 0.2)
rock('left2', (-5.3, -1.1, 0.5), (1.3, 1.1, 1.0), m_rock_top[1], 2, 0.22)

moss_cap((2.4, 4.35, 4.05), (1.4, 1.1, 0.28), m_moss)
moss_cap((-3.2, 4.15, 3.9), (1.2, 1.0, 0.26), m_moss2)
moss_cap((-4.9, 1.55, 3.7), (1.0, 0.9, 0.24), m_moss)
moss_cap((5.1, 1.75, 2.1), (1.0, 0.8, 0.22), m_moss2)

# hanging vines from back rocks
for i, (x, y, z, h) in enumerate([(1.2, 4.0, 3.4, 2.0), (-1.8, 4.4, 3.4, 1.6), (-4.4, 3.6, 3.2, 1.8)]):
    cu = bpy.data.curves.new('vine', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 0.025
    sp = cu.splines.new('POLY')
    n = 8
    sp.points.add(n - 1)
    for k in range(n):
        sp.points[k].co = (x + math.sin(k * 0.9 + i) * 0.18, y + math.cos(k * 0.7 + i) * 0.1, z - k * h / n, 1)
    ob = bpy.data.objects.new('vine', cu)
    scene.collection.objects.link(ob)
    ob.data.materials.append(m_moss)

# floating chunks
rock('float1', (7.1, -1.4, 2.6), (0.55, 0.5, 0.6), m_rock_top[2], 1, 0.2)
rock('float2', (-6.8, 2.6, 3.8), (0.7, 0.6, 0.8), m_rock_top[1], 1, 0.2)
rock('float3', (6.3, 4.4, 4.4), (0.9, 0.7, 0.9), m_rock_top[0], 1, 0.2)

# ---------------- dock ----------------
dirv = Vector((1.0, 0.52, 0)).normalized()
base = Vector((-5.9, -3.9, 0.20))
for i in range(8):
    p = base + dirv * (i * 0.7)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(p.x, p.y, 0.20))
    plank = bpy.context.object
    plank.scale = (1.15, 0.40, 0.07)
    plank.rotation_euler[2] = math.radians(28)
    apply_scale(plank)
    bevel(plank, 0.02, 1)
    assign(plank, m_wood2 if i % 2 else m_wood)

for i in (0, 3, 6):
    p = base + dirv * (i * 0.7)
    for side in (-0.5, 0.5):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.09, depth=0.9,
                                            location=(p.x + side * 0.32, p.y - 0.26, 0.1))
        post = bpy.context.object
        flat(post)
        assign(post, m_wood)

# rope line between posts
for i in (0, 3):
    p1 = base + dirv * (i * 0.7) + Vector((0, -0.26, 0.62))
    p2 = base + dirv * ((i + 3) * 0.7) + Vector((0, -0.26, 0.62))
    cu = bpy.data.curves.new('rope', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 0.015
    sp = cu.splines.new('POLY')
    sp.points.add(1)
    sp.points[0].co = (p1.x, p1.y, p1.z, 1)
    sp.points[1].co = (p2.x, p2.y, p2.z, 1)
    ob = bpy.data.objects.new('rope', cu)
    scene.collection.objects.link(ob)
    ob.data.materials.append(m_iron)

# lantern
bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.08, depth=1.4, location=(-3.1, -1.7, 0.7))
lpost = bpy.context.object
flat(lpost)
assign(lpost, m_wood)
bpy.ops.mesh.primitive_cube_add(size=0.30, location=(-3.1, -1.7, 1.5))
lantern = bpy.context.object
assign(lantern, m_lantern)
bpy.ops.mesh.primitive_cube_add(size=0.36, location=(-3.1, -1.7, 1.5))
lframe = bpy.context.object
lframe.scale = (1.0, 1.0, 0.10)
apply_scale(lframe)
assign(lframe, m_iron)
bpy.ops.object.light_add(type='POINT', location=(-3.1, -1.7, 1.55))
ll = bpy.context.object
ll.data.energy = 150
ll.data.color = (1.0, 0.66, 0.32)
ll.data.shadow_soft_size = 0.3

# barrel
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.38, depth=0.66, location=(-4.4, -2.5, 0.33))
barrel = bpy.context.object
flat(barrel)
assign(barrel, m_wood)
for z in (0.16, 0.50):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.385, minor_radius=0.025, major_segments=16, minor_segments=6,
                                     location=(-4.4, -2.5, z))
    assign(bpy.context.object, m_iron)

# ---------------- grass / moss detail ----------------
for (x, y) in [(-4.6, 0.5), (-3.8, -0.6), (3.2, -2.1), (4.3, 0.5), (2.3, 3.5), (-1.9, 3.9), (0.4, 3.7), (-2.6, 2.4), (3.9, 2.4)]:
    grass_tuft(x, y, 0.03, m_moss2, 6, 0.36)

for i in range(8):
    a = random.uniform(0, math.pi * 2)
    r = random.uniform(2.9, 5.6)
    rock('pebble%d' % i, (math.cos(a) * r, math.sin(a) * r, 0.05),
         (random.uniform(0.12, 0.3), random.uniform(0.1, 0.26), random.uniform(0.08, 0.2)),
         m_rock_top[random.randint(0, 2)], 1, 0.2)

# ground moss patches
for i in range(20):
    a = random.uniform(0, math.pi * 2)
    r = random.uniform(3.0, 5.6)
    x, y = math.cos(a) * r, math.sin(a) * r
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=random.uniform(0.32, 0.75), location=(x, y, 0.02))
    mo = bpy.context.object
    mo.scale = (1.0, random.uniform(0.7, 1.2), 0.10)
    apply_scale(mo)
    flat(mo)
    assign(mo, m_moss if i % 2 else m_moss2)

# stepping stones from dock to pool
for i in range(5):
    t = i / 4.0
    x = -4.4 + t * 2.3
    y = -2.7 + t * 1.5
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=random.uniform(0.22, 0.32), depth=0.06, location=(x, y, 0.045))
    ss = bpy.context.object
    ss.rotation_euler[2] = random.uniform(0, 3.14)
    flat(ss)
    assign(ss, m_rock_top[2])

# ---------------- crystals ----------------
for (loc, s) in [((3.3, 1.9, 0.45), 0.55), ((3.65, 1.35, 0.32), 0.38), ((-2.4, 2.9, 0.4), 0.45)]:
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.16 * s, radius2=0.0, depth=0.95 * s, location=loc)
    c = bpy.context.object
    c.rotation_euler[2] = random.uniform(0, 3.14)
    flat(c)
    assign(c, m_crystal)
bpy.ops.object.light_add(type='POINT', location=(3.45, 1.7, 0.75))
cl = bpy.context.object
cl.data.energy = 35
cl.data.color = (0.4, 0.9, 1.0)
cl.data.shadow_soft_size = 0.5

# ---------------- fish ----------------
for i in range(5):
    a = random.uniform(0, math.pi * 2)
    r = random.uniform(0.3, 2.2)
    z = random.uniform(0.8, 1.9)
    fish((POOL[0] + math.cos(a) * r, POOL[1] + math.sin(a) * r, z), random.uniform(0, 6.28),
         m_glow if i % 3 else m_glow2, random.uniform(1.3, 1.9))

# ---------------- dust ----------------
dust = mat_solid('dust', (0.55, 0.9, 1.0), 0.4, 0.0, (0.55, 0.9, 1.0), 1.6)
for i in range(70):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=random.uniform(0.012, 0.032),
                                          location=(random.uniform(-7, 7), random.uniform(-6, 6), random.uniform(0.2, 7.0)))
    assign(bpy.context.object, dust)

# ---------------- light shafts (fake cones) ----------------
def shaft(loc, length, r1, r2, target):
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=r1, radius2=r2, depth=length, location=loc)
    o = bpy.context.object
    d = Vector(target) - Vector(loc)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    assign(o, m_shaft)
    return o

# cone with radius1 at bottom; keep it subtle

# thin volumetric haze
vol_mat = bpy.data.materials.new('haze')
vol_mat.use_nodes = True
nt = vol_mat.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
out = nt.nodes.new('ShaderNodeOutputMaterial')
vol = nt.nodes.new('ShaderNodeVolumePrincipled')
vol.inputs['Density'].default_value = 0.03
vol.inputs['Color'].default_value = (0.4, 0.55, 0.75, 1.0)
vol.inputs['Anisotropy'].default_value = 0.4
nt.links.new(vol.outputs[0], out.inputs['Volume'])
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 5))
haze = bpy.context.object
haze.scale = (60, 60, 40)
apply_scale(haze)
haze.data.materials.append(vol_mat)

# ---------------- lights ----------------
def area(loc, energy, color, size, target=(0.4, 0.6, 0.5)):
    bpy.ops.object.light_add(type='AREA', location=loc)
    l = bpy.context.object
    l.data.energy = energy
    l.data.color = color
    l.data.size = size
    d = Vector(target) - Vector(loc)
    l.rotation_mode = 'QUATERNION'
    l.rotation_quaternion = d.to_track_quat('-Z', 'Y')

area((-7.5, -8.5, 10.5), 1900, (1.0, 0.78, 0.50), 8)
area((10.5, -2.5, 7.5), 260, (0.36, 0.56, 1.0), 7)
area((0, 10.5, 9.5), 1100, (0.55, 0.40, 1.0), 7)
area((0, 0, 15), 260, (0.55, 0.7, 1.0), 10)

bpy.ops.object.light_add(type='POINT', location=(POOL[0], POOL[1], 0.18))
pl = bpy.context.object
pl.data.energy = 140
pl.data.color = (0.25, 0.65, 1.0)
pl.data.shadow_soft_size = 1.8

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
bg.inputs['Color'].default_value = (0.016, 0.012, 0.04, 1.0)
bg.inputs['Strength'].default_value = 0.85



# ---------------- camera -------------
# ---------------- explorer ----------------
ex = -2.55; ey = -1.95
m_pants = mat_solid('pants', (0.10, 0.11, 0.15), 0.9)
m_shirt = mat_solid('shirt', (0.16, 0.34, 0.35), 0.9)
m_skin = mat_solid('skin', (0.62, 0.42, 0.28), 0.85)
m_straw = mat_solid('straw', (0.55, 0.40, 0.18), 0.9)
m_pack = mat_solid('pack', (0.18, 0.13, 0.10), 0.9)
def add_cyl(r, d, loc, mat, tilt=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=r, depth=d, location=loc)
    o = bpy.context.object
    o.rotation_euler[1] = tilt
    flat(o); assign(o, mat); return o
def add_sph(r, loc, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=r, location=loc)
    o = bpy.context.object; flat(o); assign(o, mat); return o
def add_cone(r, d, loc, mat):
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=r, radius2=0.0, depth=d, location=loc)
    o = bpy.context.object; flat(o); assign(o, mat); return o
def add_box(scale, loc, mat):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    o = bpy.context.object; o.scale = scale; apply_scale(o); flat(o); assign(o, mat); return o
add_cyl(0.055, 0.38, (ex - 0.09, ey, 0.24), m_pants)
add_cyl(0.055, 0.38, (ex + 0.09, ey, 0.24), m_pants)
add_cyl(0.16, 0.44, (ex, ey, 0.60), m_shirt)
add_cyl(0.05, 0.32, (ex - 0.21, ey, 0.62), m_skin, math.radians(12))
add_cyl(0.05, 0.32, (ex + 0.21, ey, 0.62), m_skin, math.radians(-12))
add_sph(0.13, (ex, ey, 0.88), m_skin)
add_cyl(0.26, 0.03, (ex, ey, 0.96), m_straw)
add_cone(0.17, 0.12, (ex, ey, 1.01), m_straw)
add_box((0.20, 0.12, 0.26), (ex, ey + 0.15, 0.62), m_pack)

bpy.ops.object.empty_add(location=(-0.15, 0.55, 0.3))
target = bpy.context.object
bpy.ops.object.camera_add(location=(12.4, -12.4, 13.0))
cam = bpy.context.object
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 15.6
con = cam.constraints.new('TRACK_TO')
con.target = target
con.track_axis = 'TRACK_NEGATIVE_Z'
con.up_axis = 'UP_Y'
scene.camera = cam

# ---------------- compositor ----------------
ng = bpy.data.node_groups.new('Comp', 'CompositorNodeTree')
scene.compositing_node_group = ng
ng.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
rl = ng.nodes.new('CompositorNodeRLayers')
glare = ng.nodes.new('CompositorNodeGlare')
glare.inputs['Type'].default_value = 'Bloom'
glare.inputs['Quality'].default_value = 'High'
glare.inputs['Threshold'].default_value = 1.15
glare.inputs['Strength'].default_value = 0.28
glare.inputs['Size'].default_value = 0.55
out = ng.nodes.new('NodeGroupOutput')
ng.links.new(rl.outputs['Image'], glare.inputs['Image'])
ng.links.new(glare.outputs['Image'], out.inputs[0])
scene.render.use_compositing = True

bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print('SAVED', BLEND_PATH)
bpy.ops.render.render(write_still=True)
print('RENDERED', RENDER_PATH)

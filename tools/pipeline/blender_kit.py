# Kit de peças simples, modeladas no Blender com chanfros e texturas fotográficas (chamado por kit.mjs):
#   blender -b --factory-startup -P blender_kit.py -- <pasta das imagens> <pasta de saída>
# Medidas em metros; frente para −Y do Blender (+Z do glTF); origem onde a peça encosta (parede, teto, chão).
import bpy, bmesh, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
IMG, OUT = argv[0], argv[1]
os.makedirs(OUT, exist_ok=True)

def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def material(nome, imagem, tom=(1, 1, 1, 1), alfa=False, rug=0.7, metal=0.0):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    n = m.node_tree.nodes; bsdf = n.get('Principled BSDF')
    tex = n.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(os.path.join(IMG, imagem))
    if tom != (1, 1, 1, 1):
        mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1.0
        mix.inputs[7].default_value = tom
        m.node_tree.links.new(tex.outputs['Color'], mix.inputs[6]); m.node_tree.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    else:
        m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    if alfa:
        m.node_tree.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
        try: m.blend_method = 'CLIP'
        except Exception: pass
    bsdf.inputs['Roughness'].default_value = rug; bsdf.inputs['Metallic'].default_value = metal
    return m

def acabar(o, mat, chanfro=0.004, uv=True):
    o.data.materials.append(mat)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    if chanfro:
        bv = o.modifiers.new('chanfro', 'BEVEL'); bv.width = chanfro; bv.segments = 2; bv.limit_method = 'ANGLE'
    if uv:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
        bpy.ops.object.mode_set(mode='OBJECT')
    o.select_set(False)
    return o

def caixa(nome, sx, sy, sz, loc, mat, chanfro=0.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.active_object; o.name = nome
    o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(scale=True)
    return acabar(o, mat, chanfro)

def cilindro(nome, r, a, b, mat, seg=10):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, vertices=seg, location=(a + b) / 2)
    o = bpy.context.active_object; o.name = nome
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bpy.ops.object.transform_apply(rotation=True)
    return acabar(o, mat, 0)

def plano(nome, sx, sz, loc, mat):  # plano vertical virado para −Y (frente), UV 0..1
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=(math.pi / 2, 0, 0)); o = bpy.context.active_object; o.name = nome
    o.scale = (sx, sz, 1); bpy.ops.object.transform_apply(scale=True, rotation=True)
    return acabar(o, mat, 0, uv=False)

def exportar(nome):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, nome + '.glb'), export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    n = sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH')
    print(f'KIT {nome}: {n} faces')

# 1) bagageiro: 2 m (repete-se ao longo da carruagem), varões de alumínio e grelha, três suportes à parede (y = 0)
limpar()
al = material('aluminio', 'Metal046B.jpg', (1.9, 1.9, 1.85, 1), rug=0.45, metal=0.6)
for y in (-0.02, -0.38): cilindro('varao', 0.013, (-1, y, 0), (1, y, 0), al)
cilindro('aba', 0.01, (-1, -0.38, 0.05), (1, -0.38, 0.05), al)
x = -0.95
while x <= 0.96:
    cilindro('grelha', 0.005, (x, -0.02, 0), (x, -0.38, 0), al, 6); x += 0.1
for x in (-0.85, 0, 0.85):
    caixa('suporte', 0.03, 0.012, 0.26, (x, -0.006, -0.12), al, 0.002)
    cilindro('escora', 0.009, (x, -0.01, -0.22), (x, -0.36, -0.005), al, 6)
    cilindro('pe', 0.009, (x, -0.38, 0), (x, -0.38, 0.05), al, 6)
exportar('bagageiro')

# 2) rolo de destino: caixa de chapa com janela e a tela (frente para −Y); origem no centro da caixa
limpar()
chapa = material('chapa', 'Metal046B.jpg', (0.55, 0.55, 0.52, 1), rug=0.6, metal=0.4)
tela = material('tela', 'tela_rolo.png', rug=0.9)
caixa('caixa', 1.4, 0.12, 0.36, (0, 0.06, 0), chapa)
for z in (0.16, -0.16): caixa('moldura', 1.4, 0.02, 0.04, (0, -0.005, z), chapa, 0.003)
for x in (0.68, -0.68): caixa('moldura', 0.04, 0.02, 0.36, (x, -0.005, 0), chapa, 0.003)
plano('tela', 1.3, 0.28, (0, -0.002, 0), tela)
exportar('rolo_destino')

# 3) apito: corrente de elos a descer do teto (z = 0) e pega em T de madeira
limpar()
ferro = material('ferro', 'Metal046B.jpg', (0.7, 0.68, 0.62, 1), rug=0.5, metal=0.7)
madeira = material('madeira', 'wood.png', (0.7, 0.55, 0.4, 1))
z = -0.02
for i in range(14):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.016, minor_radius=0.0035, major_segments=10, minor_segments=5, location=(0, 0, z), rotation=(math.pi / 2, 0, (i % 2) * math.pi / 2))
    o = bpy.context.active_object; o.name = 'elo'; bpy.ops.object.transform_apply(rotation=True); acabar(o, ferro, 0); z -= 0.03
cilindro('haste', 0.006, (0, 0, z), (0, 0, z - 0.06), ferro, 6)
cilindro('pega', 0.016, (-0.07, 0, z - 0.07), (0.07, 0, z - 0.07), madeira, 10)
exportar('apito')

# 4) gancho do farol: chapa aparafusada à frente (y = 0), braço para fora (−Y) e gancho a subir
limpar()
ferro = material('ferro', 'Metal046B.jpg', (0.6, 0.58, 0.54, 1), rug=0.5, metal=0.7)
caixa('chapa', 0.14, 0.015, 0.1, (0, 0.0075, 0), ferro, 0.003)
cilindro('braco', 0.014, (0, 0, 0), (0, -0.17, 0), ferro, 8)
bpy.ops.mesh.primitive_torus_add(major_radius=0.05, minor_radius=0.012, major_segments=14, minor_segments=6, location=(0, -0.17, 0.05), rotation=(0, math.pi / 2, 0))
o = bpy.context.active_object; bpy.ops.object.transform_apply(rotation=True)
bm = bmesh.new(); bm.from_mesh(o.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > 0.004 and v.co.z > -0.01], context='VERTS'); bm.to_mesh(o.data); bm.free()
o.name = 'gancho'; acabar(o, ferro, 0)
exportar('gancho')

# 5) suporte da lanterna: chapa na parede (y = 0), prateleira com rebordo e dois esquadros; origem na prateleira
limpar()
ferro = material('ferro', 'Metal046B.jpg', (0.45, 0.44, 0.4, 1), rug=0.6, metal=0.5)
caixa('costas', 0.32, 0.012, 0.26, (0, -0.006, 0.12), ferro, 0.003)
caixa('prateleira', 0.32, 0.24, 0.014, (0, -0.12, 0), ferro, 0.003)
caixa('rebordo', 0.32, 0.012, 0.045, (0, -0.236, 0.022), ferro, 0.002)
for x in (-0.14, 0.14):  # esquadros: triângulos de chapa entre a parede e a prateleira
    me = bpy.data.meshes.new('esquadro'); bm = bmesh.new()
    vs = [bm.verts.new((x + dx, y, z)) for dx in (-0.005, 0.005) for (y, z) in ((-0.01, -0.007), (-0.2, -0.007), (-0.01, -0.16))]
    bm.faces.new(vs[0:3]); bm.faces.new(vs[3:6][::-1])
    for i in range(3): j = (i + 1) % 3; bm.faces.new((vs[i], vs[j], vs[3 + j], vs[3 + i]))
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('esquadro', me); bpy.context.collection.objects.link(o); acabar(o, ferro, 0)
exportar('suporte_lanterna')

# 6) mão-francesa do beiral: poste encostado à parede (y = 0), braço em cima e escora curva; madeira gasta
limpar()
mad = material('madeira', 'wood.png', (0.55, 0.5, 0.42, 1), rug=0.85)
caixa('poste', 0.08, 0.08, 0.72, (0, -0.04, -0.36), mad, 0.006)
caixa('braco', 0.08, 0.62, 0.08, (0, -0.31, 0.04), mad, 0.006)
cv = bpy.data.curves.new('escora', 'CURVE'); cv.dimensions = '3D'; cv.bevel_depth = 0.032; cv.bevel_resolution = 1; cv.resolution_u = 8
sp = cv.splines.new('BEZIER'); sp.bezier_points.add(1)
p0, p1 = sp.bezier_points
p0.co = (0, -0.06, -0.62); p0.handle_left = (0, -0.06, -0.7); p0.handle_right = (0, -0.12, -0.3)
p1.co = (0, -0.56, 0.0); p1.handle_left = (0, -0.35, -0.02); p1.handle_right = (0, -0.6, 0.02)
o = bpy.data.objects.new('escora', cv); bpy.context.collection.objects.link(o)
bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); o.select_set(False)
acabar(o, mad, 0)
caixa('cunha', 0.07, 0.12, 0.05, (0, -0.1, -0.66), mad, 0.004)
exportar('mao_francesa')

# 7) marco quilométrico: poste de betão caiado com o topo redondo e o número pintado à frente; origem no chão
limpar()
bet = material('betao', 'concrete.png', (1.35, 1.33, 1.28, 1), rug=0.95)
num = material('numero', 'numero_marco.png', alfa=True, rug=0.95)
caixa('corpo', 0.24, 0.13, 0.46, (0, 0, 0.23), bet, 0.01)
bpy.ops.mesh.primitive_cylinder_add(radius=0.12, depth=0.13, vertices=16, location=(0, 0, 0.46), rotation=(math.pi / 2, 0, 0))
o = bpy.context.active_object; bpy.ops.object.transform_apply(rotation=True)
o.name = 'topo'; acabar(o, bet, 0)  # cilindro inteiro: a metade de baixo fica dentro do corpo
plano('numero', 0.2, 0.2, (0, -0.0665, 0.3), num)
exportar('marco_km')

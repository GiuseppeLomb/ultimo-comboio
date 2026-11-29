# Jornais a cair sobre o Custódio deitado no banco (V1): simulação de tecido do Blender, cozida numa malha estática.
#   blender -b -P tools/pipeline/blender_jornais.py -- custodio_limpo.glb saida.glb [pose]
# Entrada: o Custódio já limpo e animado (saída do blender_limpar.py, antes da compressão). Põe-no na pose
# (DeitadoLado), cria o assento e o encosto como colisões à volta do corpo, deixa cair cinco folhas de jornal
# subdivididas e grava só as folhas, no referencial da cena da personagem (no jogo ficam filhas da personagem).
import sys, math, bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
src, dst = argv[0], argv[1]
pose = argv[2] if len(argv) > 2 else 'DeitadoLado'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scene = bpy.context.scene
arm = next(o for o in scene.objects if o.type == 'ARMATURE')
corpo = next(o for o in scene.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers))
act = next(a for a in bpy.data.actions if a.name.startswith(pose))
ad = arm.animation_data or arm.animation_data_create()
for t in ad.nla_tracks: t.mute = True
ad.action = act
if hasattr(ad, 'action_slot') and getattr(act, 'slots', None) and len(act.slots): ad.action_slot = act.slots[0]
scene.frame_set(0)
dg = bpy.context.evaluated_depsgraph_get()
me = corpo.evaluated_get(dg).to_mesh()
vs = [corpo.matrix_world @ v.co for v in me.vertices]
corpo.evaluated_get(dg).to_mesh_clear()
hip = arm.matrix_world @ arm.pose.bones['Hips'].head
x0, x1 = min(v.x for v in vs), max(v.x for v in vs)
# assento: o ponto mais baixo do tronco (sem o braço que cai para a frente)
tronco = [v for v in vs if abs(v.y - hip.y) < 0.3 and v.z > hip.z - 0.35]
assento = min(v.z for v in tronco)
topo = max(v.z for v in tronco)
print(f'JORNAIS corpo x {x0:.2f}..{x1:.2f}, assento {assento:.2f}, topo {topo:.2f}')

def caixa(nome, cx, cy, cz, sx, sy, sz):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, cy, cz))
    o = bpy.context.active_object; o.name = nome; o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    o.modifiers.new('colisao', 'COLLISION'); o.collision.thickness_outer = 0.004
    return o
# assento (frente em −Y, a frente da personagem) e encosto (atrás, em +Y)
caixa('assento', (x0 + x1) / 2, hip.y + 0.02, assento - 0.03, x1 - x0 + 0.5, 0.46, 0.06)
caixa('encosto', (x0 + x1) / 2, hip.y + 0.27, assento + 0.3, x1 - x0 + 0.5, 0.05, 0.6)
col = corpo.modifiers.new('colisao', 'COLLISION'); corpo.collision.thickness_outer = 0.008

folhas = []
for i in range(4):  # folhas grandes (jornal aberto), sobrepostas ao comprido do corpo
    fx = x0 + 0.35 + i * (x1 - x0 - 0.7) / 3
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=26, y_subdivisions=20, size=1, location=(fx, hip.y - 0.04 + (0.04 if i % 2 else -0.04), topo + 0.1 + i * 0.03))
    f = bpy.context.active_object; f.name = f'jornal_{i}'
    f.scale = (0.8, 0.6, 1); f.rotation_euler = (0.05 * (i % 3 - 1), 0.04 * (i % 2), math.radians(-8 + 6 * i))
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    c = f.modifiers.new('tecido', 'CLOTH').settings
    c.quality = 6; c.mass = 0.04; c.air_damping = 2.0
    c.tension_stiffness = 20; c.compression_stiffness = 20; c.shear_stiffness = 10; c.bending_stiffness = 0.6
    f.modifiers['tecido'].collision_settings.distance_min = 0.006
    folhas.append(f)

scene.frame_start, scene.frame_end = 1, 50
for fr in range(1, 51): scene.frame_set(fr)
dg = bpy.context.evaluated_depsgraph_get()
finais = []
for f in folhas:
    m = bpy.data.meshes.new_from_object(f.evaluated_get(dg))
    o = bpy.data.objects.new(f.name + '_cozido', m); scene.collection.objects.link(o)
    o.matrix_world = f.matrix_world.copy()
    finais.append(o)
for o in list(scene.objects):
    if o not in finais: bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=True, export_animations=False, export_yup=True)
zs = [(o.matrix_world @ v.co).z for o in finais for v in o.data.vertices]
print(f'JORNAIS {len(finais)} folhas cozidas, z {min(zs):.2f}..{max(zs):.2f}, {sum(len(o.data.polygons) for o in finais) * 2} triângulos')

# Limpa um GLB no Blender, em linha de comandos, antes de tools/pipeline/modelos.mjs:
#   blender -b -P tools/pipeline/blender_limpar.py -- entrada.glb saida.glb [--altura 1.75] [--reduzir 0.5] [--origem pes|centro]
# (no Windows: "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe")
# O que faz:
#   - importa o glTF (com esqueleto e animações) e aplica rotação e escala;
#   - --altura: escala o modelo para essa altura em metros (as chaves de posição das animações escalam junto);
#   - --origem pes (por omissão): origem no meio dos pés, ao nível do chão; "centro": no centro da caixa;
#   - --reduzir: Decimate com essa fração de polígonos (malhas com shape keys ficam como estão);
#   - junta materiais repetidos (nome.001, nome.002...) e apaga o que não se usa;
#   - exporta GLB e escreve um resumo (triângulos antes e depois, altura, materiais, animações).
import sys, re
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(argv) < 2:
    print('uso: blender -b -P blender_limpar.py -- entrada.glb saida.glb [--altura M] [--reduzir F] [--origem pes|centro]')
    sys.exit(1)
src, dst = argv[0], argv[1]
opt = {argv[i][2:]: argv[i + 1] for i in range(2, len(argv) - 1) if argv[i].startswith('--')}
altura = float(opt['altura']) if 'altura' in opt else None
reduzir = float(opt['reduzir']) if 'reduzir' in opt else None
origem = opt.get('origem', 'pes')

# cena vazia
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = list(bpy.context.scene.objects)
meshes = [o for o in objs if o.type == 'MESH']

def tris():
    dg = bpy.context.evaluated_depsgraph_get()
    n = 0
    for o in meshes:
        m = o.evaluated_get(dg).to_mesh()
        n += sum(len(p.vertices) - 2 for p in m.polygons)
        o.evaluated_get(dg).to_mesh_clear()
    return n

def bbox():
    lo, hi = Vector((1e9, 1e9, 1e9)), Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    return lo, hi

# curvas de uma ação: Blender 5 (camadas → faixas → channelbags) ou anterior (action.fcurves)
def all_fcurves(a):
    out = []
    for layer in getattr(a, 'layers', []):
        for strip in layer.strips:
            for cb in getattr(strip, 'channelbags', []):
                out.extend(cb.fcurves)
    if not out and hasattr(a, 'fcurves'):
        out.extend(a.fcurves)
    return out

t0 = tris()
roots = [o for o in objs if o.parent is None]

# 1) aplicar rotação e escala (raízes e filhos)
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active = roots[0]
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# 2) altura pedida: escala as raízes, aplica, e escala as chaves de posição das animações
if altura:
    lo, hi = bbox()
    k = altura / max(hi.z - lo.z, 1e-6)
    for o in roots: o.scale = (k, k, k)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    nloc = 0
    for a in bpy.data.actions:
        for fc in all_fcurves(a):
            if fc.data_path.endswith('location'):
                nloc += 1
                for p in fc.keyframe_points:
                    p.co.y *= k; p.handle_left.y *= k; p.handle_right.y *= k
    print(f'ALTURA escala {k:.4f}; curvas de posição escaladas: {nloc}')

# 3) origem: pés (meio da caixa em X/Y, chão em Z) ou centro
lo, hi = bbox()
c = (lo + hi) / 2
off = Vector((-c.x, -c.y, -lo.z if origem == 'pes' else -c.z))
for o in roots: o.location += off
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)

# 4) reduzir polígonos
if reduzir and reduzir < 1:
    for o in meshes:
        if o.data.shape_keys: continue
        bpy.context.view_layer.objects.active = o
        m = o.modifiers.new('reduzir', 'DECIMATE'); m.ratio = reduzir
        bpy.ops.object.modifier_apply(modifier=m.name)

# 5) materiais repetidos (nome.001 → nome) e órfãos
by_base = {}
for m in bpy.data.materials:
    by_base.setdefault(re.sub(r'\.\d{3}$', '', m.name), m)
for o in meshes:
    for s in o.material_slots:
        if s.material: s.material = by_base[re.sub(r'\.\d{3}$', '', s.material.name)]
bpy.ops.outliner.orphans_purge(do_recursive=True)

lo, hi = bbox()
t1 = tris()
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=True, export_skins=True, export_yup=True)
print(f'RESUMO {src} -> {dst}: triângulos {t0} -> {t1}; altura {hi.z - lo.z:.3f} m; '
      f'materiais {len(bpy.data.materials)}; animações {len(bpy.data.actions)}; malhas {len(meshes)}')

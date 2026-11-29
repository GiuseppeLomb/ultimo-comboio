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
comprimento = float(opt['comprimento']) if 'comprimento' in opt else None  # maior medida horizontal (objetos)
reduzir = float(opt['reduzir']) if 'reduzir' in opt else None
triangulos = int(opt['triangulos']) if 'triangulos' in opt else None  # alvo de triângulos (em vez de --reduzir)
origem = opt.get('origem', 'pes')
frente = '--frente' in argv  # personagens: virar para -Y do Blender (+Z do glTF), pela direção pé → dedos
banco = '--banco' in argv    # bancos: eixo longo em X e costas para +Y (frente para +Z do glTF)

# cena vazia
bpy.ops.wm.read_factory_settings(use_empty=True)
# merge_vertices: junta os vértices que o glTF separa nas costuras das UV (a malha fica ligada, as UV mantêm-se)
bpy.ops.import_scene.gltf(filepath=src, merge_vertices=True)
# fora: formas de visualização dos ossos (o rigging do Tripo traz uma "Icosphere" de 1 m) e objetos escondidos;
# contavam na caixa (2,76 m em vez de 1,76) e encolhiam a personagem
formas = {pb.custom_shape for o in bpy.context.scene.objects if o.type == 'ARMATURE' for pb in o.pose.bones if pb.custom_shape}
for o in list(bpy.context.scene.objects):
    if o in formas or o.hide_get() or o.hide_render or (o.type == 'MESH' and not o.parent and not o.data.polygons and not o.children):
        print('FORA', o.name); bpy.data.objects.remove(o, do_unlink=True)
for o in list(bpy.data.objects):
    if o.name.lower().startswith('icosphere') and not any(m.type == 'ARMATURE' for m in getattr(o, 'modifiers', [])):
        print('FORA', o.name); bpy.data.objects.remove(o, do_unlink=True)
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

# --sem-animacoes: tira as animações que vêm com o modelo e mede-o na pose de repouso
if '--sem-animacoes' in argv:
    for o in objs:
        if o.animation_data: o.animation_data_clear()
        if o.type == 'ARMATURE':
            for pb in o.pose.bones: pb.matrix_basis.identity()
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    bpy.context.view_layer.update()

# Religar a malha ao esqueleto (rigs gerados, ex.: Tripo): o esqueleto pode vir encaixado rodado em relação à
# malha, com pesos por proximidade (o osso "LeftUpLeg" apanha a frente das duas coxas). Em repouso não se nota;
# ao animar, os joelhos dobram para o lado. Deteta-se pela geometria: o eixo dos ombros (o mais largo à altura
# dos ombros) e a frente (os pés avançam em relação às canelas). Se a malha não coincidir com o esqueleto, roda-se
# a malha e recalculam-se os pesos com a ponderação automática do Blender (calor por difusão).
import math
from mathutils import Matrix
arm0 = next((o for o in objs if o.type == 'ARMATURE'), None)
if arm0 and '--religar' in argv:
    bs = arm0.data.bones
    def bone(*ks):
        return next((b for b in bs if all(k in b.name.lower() for k in ks)), None)
    bl, br, pe, dedo = bone('left', 'upleg'), bone('right', 'upleg'), bone('left', 'foot'), bone('left', 'toe')
    W = lambda b: arm0.matrix_world @ b.head_local
    Lb = W(bl) - W(br); Lb.z = 0
    Fb = Lb.cross(Vector((0, 0, 1)))  # frente do esqueleto: perpendicular às ancas (esquerda × cima)
    for o in [m for m in objs if m.type == 'MESH' and any(md.type == 'ARMATURE' for md in m.modifiers)]:
        vs = [o.matrix_world @ v.co for v in o.data.vertices]
        z0 = min(v.z for v in vs); z1 = max(v.z for v in vs); h = z1 - z0
        ombro = [v for v in vs if z0 + 0.72 * h < v.z < z0 + 0.82 * h]
        ex = max(v.x for v in ombro) - min(v.x for v in ombro); ey = max(v.y for v in ombro) - min(v.y for v in ombro)
        lr_malha = 'x' if ex > ey else 'y'
        lr_osso = 'x' if abs((W(bl) - W(br)).x) > abs((W(bl) - W(br)).y) else 'y'
        # frente da malha: no eixo que não é o dos ombros, os pés (5% de baixo) avançam em relação às canelas (15–30%)
        ax = 'y' if lr_malha == 'x' else 'x'
        pes = [getattr(v, ax) for v in vs if v.z < z0 + 0.05 * h]; can = [getattr(v, ax) for v in vs if z0 + 0.15 * h < v.z < z0 + 0.3 * h]
        s = 1 if sum(pes) / len(pes) > sum(can) / len(can) else -1
        Fm = Vector((s, 0, 0)) if ax == 'x' else Vector((0, s, 0))
        ang = round((math.atan2(Fb.y, Fb.x) - math.atan2(Fm.y, Fm.x)) / (math.pi / 2)) * (math.pi / 2)
        print(f'RELIGAR ombros da malha em {lr_malha}, ancas do esqueleto em {lr_osso}; frente malha {tuple(Fm)}, esqueleto ({Fb.x:.2f}, {Fb.y:.2f}); rodar {math.degrees(ang):.0f}°')
        if abs(math.sin(ang)) > 1e-6 or math.cos(ang) < 0:
            o.data.transform(o.matrix_world.inverted() @ Matrix.Rotation(ang, 4, 'Z') @ o.matrix_world)
            o.data.update()
        # pesos novos: tira os antigos e liga com pesos automáticos
        o.vertex_groups.clear()
        for md in [md for md in o.modifiers if md.type == 'ARMATURE']: o.modifiers.remove(md)
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True); arm0.select_set(True); bpy.context.view_layer.objects.active = arm0
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
        # vértices que o calor não alcançou (pedaços soltos, ex.: farrapos do casaco): copiam os pesos do vértice
        # com peso mais próximo, para se moverem com a superfície à volta
        from mathutils import kdtree
        cheios = [v for v in o.data.vertices if v.groups]
        vazios = [v for v in o.data.vertices if not v.groups]
        kd = kdtree.KDTree(len(cheios))
        for i, v in enumerate(cheios): kd.insert(v.co, i)
        kd.balance()
        nomes = {g.index: g.name for g in o.vertex_groups}
        for v in vazios:
            _, i, _ = kd.find(v.co)
            for g in cheios[i].groups: o.vertex_groups[nomes[g.group]].add([v.index], g.weight, 'REPLACE')
        print(f'RELIGAR pesos automáticos: {len(o.vertex_groups)} grupos; {len(vazios)} vértices sem peso copiaram o vizinho')

t0 = tris()
roots = [o for o in objs if o.parent is None]

# Com esqueleto, as transformações NÃO se aplicam: compõem-se no objeto raiz (o glTF guarda-as no nó do
# esqueleto). Aplicar escala e rotação a um esqueleto com malha deformada desfaz a ligação malha-ossos na exportação.
esqueleto = any(o.type == 'ARMATURE' for o in objs)
def aplicar(location=False, rotation=False, scale=False):
    if esqueleto: return
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active = roots[0]
    bpy.ops.object.transform_apply(location=location, rotation=rotation, scale=scale)

# 1) aplicar rotação e escala (só sem esqueleto)
aplicar(rotation=True, scale=True)

# 1b) orientação: personagens de frente para -Y (glTF +Z); bancos com o eixo longo em X e as costas em +Y
import math
from mathutils import Matrix
def rodar(ang):
    if abs(ang) < 1e-4: return
    R = Matrix.Rotation(ang, 4, 'Z')
    for o in roots: o.matrix_world = R @ o.matrix_world
    bpy.context.view_layer.update()
    aplicar(rotation=True)
if frente:
    arm = next((o for o in objs if o.type == 'ARMATURE'), None)
    if arm:
        # de frente para -Y, o lado esquerdo da personagem fica em +X: anca direita → anca esquerda passa a +X
        bs = arm.data.bones
        e = next((b for b in bs if 'left' in b.name.lower() and ('upleg' in b.name.lower() or 'thigh' in b.name.lower())), None)
        d_ = next((b for b in bs if 'right' in b.name.lower() and ('upleg' in b.name.lower() or 'thigh' in b.name.lower())), None)
        if e and d_:
            L = (arm.matrix_world @ e.head_local) - (arm.matrix_world @ d_.head_local)
            rodar(-math.atan2(L.y, L.x))
            print(f'FRENTE anca esquerda em ({L.x:.2f}, {L.y:.2f}) → +X')
if banco:
    lo, hi = bbox()
    if (hi.y - lo.y) > (hi.x - lo.x): rodar(math.pi / 2)
    # as costas são a parte alta: o centro dos vértices acima de 70% da altura fica em +Y
    lo, hi = bbox(); zc = lo.z + 0.7 * (hi.z - lo.z); s, n = 0.0, 0
    for o in meshes:
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            if w.z > zc: s += w.y; n += 1
    if n and s / n < (lo.y + hi.y) / 2: rodar(math.pi)
    print('BANCO costas em +Y')

# 2) altura pedida (ou comprimento, nos objetos): escala as raízes, aplica, e escala as chaves de posição das animações
if altura or comprimento:
    lo, hi = bbox()
    k = altura / max(hi.z - lo.z, 1e-6) if altura else comprimento / max(hi.x - lo.x, hi.y - lo.y, 1e-6)
    S = Matrix.Scale(k, 4)
    for o in roots: o.matrix_world = S @ o.matrix_world
    bpy.context.view_layer.update()
    aplicar(scale=True)
    nloc = 0
    # sem esqueleto aplicado, as chaves de posição ficam no espaço do esqueleto e escalam sozinhas
    for a in ([] if esqueleto else bpy.data.actions):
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
bpy.context.view_layer.update()
aplicar(location=True)

# 4) reduzir polígonos (fração, ou alvo de triângulos)
if triangulos: reduzir = triangulos / max(t0, 1)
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

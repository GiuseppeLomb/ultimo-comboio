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
eixo_x = '--eixo-x' in argv  # objetos planos (placa, porta, janela): a maior medida horizontal em X
rodar_graus = float(opt['rodar']) if 'rodar' in opt else 0.0  # rotação manual em torno da vertical, em graus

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
# --manter a,b,c: só ficam as malhas com estes nomes (do objeto ou da malha; o Blender pode juntar .001)
if 'manter' in opt:
    pref = [x for x in opt['manter'].split(',') if x]
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and not any(n == x or n.startswith(x + '.') for x in pref for n in (o.name, o.data.name if o.data else '')):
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

# --quaternius: personagens antigas da Quaternius (Ultimate Animated Characters) para o retarget da UAL: os ossos
# passam a ter os nomes que o blender_animar.py espera (as vertex groups mudam de nome com eles), os pés (ossos de IK
# presos à raiz) passam a filhos da perna, saem os ossos de polo (PT) e ganham dedos (ToeBase) na ponta do pé
if '--quaternius' in argv:
    armq = next((o for o in objs if o.type == 'ARMATURE'), None)
    NOMES = {'Abdomen': 'Spine02', 'Torso': 'Spine01', 'Chest': 'Spine', 'Neck': 'neck'}
    for q, (T, s) in {'L': ('Left', 'L'), 'R': ('Right', 'R')}.items():
        NOMES.update({f'Shoulder.{s}': T + 'Shoulder', f'UpperArm.{s}': T + 'Arm', f'LowerArm.{s}': T + 'ForeArm', f'Wrist.{s}': T + 'Hand',
                      f'UpperLeg.{s}': T + 'UpLeg', f'LowerLeg.{s}': T + 'Leg', f'Foot.{s}': T + 'Foot'})
    for b in armq.data.bones:
        if b.name in NOMES: b.name = NOMES[b.name]
    bpy.context.view_layer.objects.active = armq
    bpy.ops.object.mode_set(mode='EDIT')
    eb = armq.data.edit_bones
    for T in ('Left', 'Right'):
        pe, perna = eb[T + 'Foot'], eb[T + 'Leg']
        pe.use_connect = False; pe.parent = perna
        d = pe.tail - pe.head; d.z = 0
        if d.length < 1e-4: d = Vector((0, -0.05, 0))
        dedo = eb.new(T + 'ToeBase'); dedo.head = pe.tail.copy(); dedo.tail = pe.tail + d.normalized() * 0.05; dedo.parent = pe
    for n in [b.name for b in eb if b.name.startswith('PT.')]: eb.remove(eb[n])
    bpy.ops.object.mode_set(mode='OBJECT')
    print('QUATERNIUS ossos renomeados, pés presos às pernas, dedos criados')

# --alinhar-malha: rigs gerados em que a malha ficou rodada (a 90°) em relação ao esqueleto (a Inês): o lado
# esquerdo–direito da malha mede-se pelos pesos (centro dos vértices dos ossos Left* menos o dos Right*) e o do
# esqueleto pelas ancas; os vértices rodam à volta da vertical da anca até os dois coincidirem. Antes do --religar,
# que mede a distância dos vértices aos ossos do braço.
import math as _m
from mathutils import Matrix as _Mx
_arm = next((o for o in objs if o.type == 'ARMATURE'), None)
if _arm and '--alinhar-malha' in argv:
    _bs = _arm.data.bones
    _W = lambda n: _arm.matrix_world @ _bs[n].head_local
    Ls = _W('LeftUpLeg') - _W('RightUpLeg'); Ls.z = 0
    for o in [m for m in objs if m.type == 'MESH' and any(md.type == 'ARMATURE' for md in m.modifiers)]:
        nomes = {g.index: g.name for g in o.vertex_groups}
        cl, cr, nl, nr = Vector(), Vector(), 0, 0
        for v in o.data.vertices:
            if not v.groups: continue
            d = nomes.get(max(v.groups, key=lambda x: x.weight).group) or ''
            q = o.matrix_world @ v.co
            if d.startswith('Left'): cl += q; nl += 1
            elif d.startswith('Right'): cr += q; nr += 1
        if not nl or not nr: continue
        Lm = cl / nl - cr / nr; Lm.z = 0
        ang = _m.atan2(Ls.y, Ls.x) - _m.atan2(Lm.y, Lm.x)
        ang = round(ang / (_m.pi / 2)) * (_m.pi / 2)
        # pelos pesos nem sempre se vê (os pesos do braço destes rigs estão trocados): --rodar-malha G dá o ângulo
        if '--rodar-malha' in argv: ang = _m.radians(float(argv[argv.index('--rodar-malha') + 1]))
        print(f'ALINHAR esqueleto {_m.degrees(_m.atan2(Ls.y, Ls.x)):.0f}°, malha pelos pesos {_m.degrees(_m.atan2(Lm.y, Lm.x)):.0f}° → rodar {_m.degrees(ang):.0f}°')
        if abs(ang) > 1e-3:
            c = _W('Hips')
            Rm = _Mx.Translation(c) @ _Mx.Rotation(ang, 4, 'Z') @ _Mx.Translation(-c)
            o.data.transform(o.matrix_world.inverted() @ Rm @ o.matrix_world); o.data.update()

# --bracos-malha: rigs gerados com os pesos dos braços no sítio errado (a Inês: os ossos das mãos apanhavam o peito do
# casaco). Os braços da malha (pose A) medem-se na própria malha: os vértices fora do tronco, entre a anca e o ombro, e
# a reta que melhor passa por eles (componente principal). Os ossos braço–antebraço–mão passam para dentro dessa reta
# (ombro à altura do osso do braço, cotovelo a 44%, pulso a 82%, ponta nos dedos) e os pesos dos vértices do braço
# refazem-se ao longo dela, misturados com os de antes junto ao ombro. Depois o --religar limpa o que ficou longe.
if _arm and '--bracos-malha' in argv:
    import bmesh as _bm
    from mathutils import Matrix as _M3
    X0 = float(opt.get('bracos-x', 0.24))
    malhas = [m for m in objs if m.type == 'MESH' and any(md.type == 'ARMATURE' for md in m.modifiers)]
    Wb = lambda n: _arm.matrix_world @ _arm.data.bones[n].head_local
    novos = {}
    for lado, sg in (('Left', 1), ('Right', -1)):
        zA = Wb(lado + 'Arm').z
        pts = [o.matrix_world @ v.co for o in malhas for v in o.data.vertices]
        braco = [q for q in pts if q.x * sg > X0 and 0.6 < q.z < zA + 0.05 and abs(q.y) < 0.16]
        if len(braco) < 30: print('BRACOS poucos vértices', lado, len(braco)); continue
        c = sum(braco, Vector()) / len(braco)
        C = _M3(((0, 0, 0), (0, 0, 0), (0, 0, 0)))
        for q in braco:
            d = q - c
            for i in range(3):
                for j in range(3): C[i][j] += d[i] * d[j]
        # direção principal por iteração de potência
        dv = Vector((0, 0, -1))
        for _ in range(50): dv = (C @ dv).normalized()
        if dv.z > 0: dv = -dv
        ts = [(q - c).dot(dv) for q in braco]
        S = c + dv * ((zA - c.z) / dv.z)  # ombro: à altura do osso do braço
        E = c + dv * max(ts)              # ponta dos dedos
        Lb = (E - S).length
        cot, pul = S + (E - S) * 0.44, S + (E - S) * 0.82
        novos[lado] = (S, cot, pul, E)
        print(f'BRACOS {lado}: ombro ({S.x:.2f}, {S.y:.2f}, {S.z:.2f}), mão ({E.x:.2f}, {E.y:.2f}, {E.z:.2f}), {Lb:.2f} m, {len(braco)} vértices')
    if novos:
        bpy.context.view_layer.objects.active = _arm
        bpy.ops.object.mode_set(mode='EDIT')
        eb = _arm.data.edit_bones
        inv = _arm.matrix_world.inverted()
        zs = {b.name: b.z_axis.copy() for b in eb}  # a torção de cada osso (o cotovelo dobra para a frente, não para fora)
        for lado, (S, cot, pul, E) in novos.items():
            for n in ('Arm', 'ForeArm', 'Hand'): eb[lado + n].use_connect = False
            eb[lado + 'Arm'].head = inv @ S; eb[lado + 'Arm'].tail = inv @ cot
            eb[lado + 'ForeArm'].head = inv @ cot; eb[lado + 'ForeArm'].tail = inv @ pul
            eb[lado + 'Hand'].head = inv @ pul; eb[lado + 'Hand'].tail = inv @ E
            eb[lado + 'Shoulder'].tail = inv @ S
            for n in ('Shoulder', 'Arm', 'ForeArm', 'Hand'): eb[lado + n].align_roll(zs[lado + n])
        bpy.ops.object.mode_set(mode='OBJECT')
        def suave(a, b, x):
            t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
        for o in malhas:
            vg = {g.name: g for g in o.vertex_groups}
            nomes = {g.index: g.name for g in o.vertex_groups}
            n = 0
            for lado, (S, cot, pul, E) in novos.items():
                sg = 1 if lado == 'Left' else -1
                ax = E - S; L2 = ax.length_squared
                for v in o.data.vertices:
                    q = o.matrix_world @ v.co
                    if q.x * sg < X0 - 0.07 or q.z > S.z + 0.12 or q.z < E.z - 0.05: continue
                    t = (q - S).dot(ax) / L2
                    if t < -0.15 or t > 1.05 or (q - (S + ax * max(0.0, t))).length > 0.13: continue
                    # partes do braço ao longo da reta, com transições de 6% nas articulações
                    w = {}
                    a1 = suave(0.38, 0.50, t); a2 = suave(0.76, 0.88, t)
                    w[lado + 'Arm'] = 1 - a1
                    w[lado + 'ForeArm'] = a1 * (1 - a2)
                    w[lado + 'Hand'] = a2
                    k = suave(X0 - 0.07, X0 + 0.02, q.x * sg) * suave(-0.15, 0.0, t)  # junto ao ombro mistura com os pesos antigos
                    antigos = {nomes[g.group]: g.weight for g in v.groups}
                    for g in list(v.groups): o.vertex_groups[nomes[g.group]].remove([v.index])
                    tot = {}
                    for nm, x in antigos.items(): tot[nm] = tot.get(nm, 0) + x * (1 - k)
                    for nm, x in w.items(): tot[nm] = tot.get(nm, 0) + x * k
                    for nm, x in tot.items():
                        if x > 0.01 and nm in vg: vg[nm].add([v.index], x, 'REPLACE')
                    n += 1
            print(f'BRACOS pesos refeitos em {n} vértices de {o.name}')

# --pernas-malha: as ancas destes rigs estão quase no mesmo ponto (na Inês, uma a 3 cm do meio e a outra a 9 cm) e o pé
# roda pela biqueira. Cada perna da malha (vértices abaixo do gancho, de cada lado) dá uma reta; anca, joelho e tornozelo
# passam para dentro dela (anca à altura do osso, joelho a meio, tornozelo à altura do osso do pé) e os dedos para a
# ponta do sapato. Os pesos ficam (as pernas já estavam do lado certo): só os pivôs mudam.
if _arm and '--pernas-malha' in argv:
    from mathutils import Matrix as _M4
    malhas = [m for m in objs if m.type == 'MESH' and any(md.type == 'ARMATURE' for md in m.modifiers)]
    Wb = lambda n: _arm.matrix_world @ _arm.data.bones[n].head_local
    pts = [o.matrix_world @ v.co for o in malhas for v in o.data.vertices]
    novas = {}
    for lado, sg in (('Left', 1), ('Right', -1)):
        zH, zP = Wb(lado + 'UpLeg').z, Wb(lado + 'Foot').z
        zmax = float(opt.get('pernas-zmax', zH - 0.1))  # o Nuno: só abaixo do casaco comprido
        perna = [q for q in pts if q.x * sg > 0.015 and 0.2 < q.z < zmax and abs(q.y) < 0.16]
        if len(perna) < 30: print('PERNAS poucos vértices', lado); continue
        c = sum(perna, Vector()) / len(perna)
        C = _M4(((0, 0, 0), (0, 0, 0), (0, 0, 0)))
        for q in perna:
            d = q - c
            for i in range(3):
                for j in range(3): C[i][j] += d[i] * d[j]
        dv = Vector((0, 0, -1))
        for _ in range(50): dv = (C @ dv).normalized()
        if dv.z > 0: dv = -dv
        H = c + dv * ((zH - c.z) / dv.z); A = c + dv * ((zP - c.z) / dv.z); K = H + (A - H) * 0.51
        sapato = [q for q in pts if q.x * sg > 0.0 and q.z < 0.08 and abs(q.x - A.x) < 0.09]
        T = min(sapato, key=lambda q: q.y) if sapato else A + Vector((0, -0.12, -0.1))  # ponta do sapato (frente = −Y)
        T = Vector((A.x, T.y + 0.03, 0.03))
        novas[lado] = (H, K, A, T)
        print(f'PERNAS {lado}: anca ({H.x:.2f}, {H.y:.2f}, {H.z:.2f}), joelho ({K.x:.2f}, {K.y:.2f}, {K.z:.2f}), tornozelo ({A.x:.2f}, {A.y:.2f}, {A.z:.2f}), dedos ({T.x:.2f}, {T.y:.2f})')
    if novas:
        bpy.context.view_layer.objects.active = _arm
        bpy.ops.object.mode_set(mode='EDIT')
        eb = _arm.data.edit_bones
        inv = _arm.matrix_world.inverted()
        zs = {b.name: b.z_axis.copy() for b in eb}
        for lado, (H, K, A, T) in novas.items():
            for n in ('UpLeg', 'Leg', 'Foot', 'ToeBase'): eb[lado + n].use_connect = False
            eb[lado + 'UpLeg'].head = inv @ H; eb[lado + 'UpLeg'].tail = inv @ K
            eb[lado + 'Leg'].head = inv @ K; eb[lado + 'Leg'].tail = inv @ A
            eb[lado + 'Foot'].head = inv @ A; eb[lado + 'Foot'].tail = inv @ T
            eb[lado + 'ToeBase'].head = inv @ T; eb[lado + 'ToeBase'].tail = inv @ (T + Vector((0, -0.05, 0)))
            for n in ('UpLeg', 'Leg', 'Foot', 'ToeBase'): eb[lado + n].align_roll(zs[lado + n])
        bpy.ops.object.mode_set(mode='OBJECT')
        # a bainha das calças (acima do tornozelo) segue a canela, não o pé: senão vira barbatana quando o pé roda
        n = 0
        for o in malhas:
            vg = {g.name: g for g in o.vertex_groups}; nomes = {g.index: g.name for g in o.vertex_groups}
            for lado, (H, K, A, T) in novas.items():
                for v in o.data.vertices:
                    if not v.groups or (o.matrix_world @ v.co).z < A.z + 0.02: continue
                    pe = sum(g.weight for g in v.groups if nomes[g.group] in (lado + 'Foot', lado + 'ToeBase'))
                    if pe < 0.01: continue
                    for nm in (lado + 'Foot', lado + 'ToeBase'):
                        if nm in vg: vg[nm].remove([v.index])
                    vg[lado + 'Leg'].add([v.index], pe, 'ADD'); n += 1
        print(f'PERNAS {n} vértices da bainha passam do pé para a canela')
        # cada perna só segue os ossos do seu lado (abaixo do gancho): as calças largas tinham a bainha de uma perna
        # presa ao pé da outra, e na passada abria uma folha entre as pernas
        PERNA = ('UpLeg', 'Leg', 'Foot', 'ToeBase')
        m = 0
        for o in malhas:
            vg = {g.name: g for g in o.vertex_groups}; nomes = {g.index: g.name for g in o.vertex_groups}
            for v in o.data.vertices:
                q = o.matrix_world @ v.co
                lados = [l for l, (H, K, A, T) in novas.items() if (q.x - H.x) * (1 if l == 'Left' else -1) > -0.06]
                if q.z > min(H.z for H, _, _, _ in novas.values()) - 0.1 or abs(q.x) < 0.02 or len(lados) != 1: continue
                lado = lados[0]; outro = 'Right' if lado == 'Left' else 'Left'
                tirar = [g for g in v.groups if any(nomes[g.group] == outro + n for n in PERNA)]
                if not tirar: continue
                w = sum(g.weight for g in tirar)
                for g in tirar: o.vertex_groups[nomes[g.group]].remove([v.index])
                H, K, A, T = novas[lado]
                vg[lado + ('Foot' if q.z < A.z + 0.02 else 'UpLeg' if q.z > K.z else 'Leg')].add([v.index], w, 'ADD'); m += 1  # o sapato fica no pé
        print(f'PERNAS {m} vértices deixam de seguir a perna do outro lado')
        # --pernas-pesos (o Nuno): os pesos das pernas refazem-se ao longo da reta de cada perna (coxa → canela → pé), com
        # mistura com os de antes junto ao gancho; o casaco que desce pelas coxas acompanha a perna do seu lado
        if '--pernas-pesos' in argv:
            def suave(a, b, x):
                t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
            mx = sum(H.x for H, _, _, _ in novas.values()) / len(novas)
            zc = min(H.z for H, _, _, _ in novas.values())
            n2 = 0
            for o in malhas:
                vg = {g.name: g for g in o.vertex_groups}; nomes = {g.index: g.name for g in o.vertex_groups}
                for v in o.data.vertices:
                    q = o.matrix_world @ v.co
                    if q.z > zc - 0.02: continue
                    lado = 'Left' if q.x > mx else 'Right'
                    if lado not in novas: continue
                    H, K, A, T = novas[lado]
                    ax = A - H; t = (q - H).dot(ax) / ax.length_squared
                    if (q - (H + ax * max(0.0, min(1.0, t)))).length > 0.22: continue
                    w = {}
                    if q.z < A.z + 0.03:
                        w[lado + 'Foot'] = 1.0
                    else:
                        a1 = suave(0.42, 0.56, t); w[lado + 'UpLeg'] = 1 - a1; w[lado + 'Leg'] = a1
                    k = suave(zc - 0.02, zc - 0.16, q.z)  # 0 junto ao gancho (pesos de antes), 1 abaixo
                    antigos = {nomes[g.group]: g.weight for g in v.groups}
                    for g in list(v.groups): o.vertex_groups[nomes[g.group]].remove([v.index])
                    tot = {}
                    for nm, x in antigos.items(): tot[nm] = tot.get(nm, 0) + x * (1 - k)
                    for nm, x in w.items(): tot[nm] = tot.get(nm, 0) + x * k
                    for nm, x in tot.items():
                        if x > 0.01 and nm in vg: vg[nm].add([v.index], x, 'REPLACE')
                    n2 += 1
            print(f'PERNAS pesos refeitos ao longo das pernas em {n2} vértices')

# Reparar os pesos de rigs gerados (ex.: Tripo): a malha funde as mãos ao casaco e às coxas, e os ossos do braço
# ficam com vértices longe do braço (no Nuno, o osso RightHand apanhava vértices à altura do joelho). Mantêm-se os
# pesos originais (certos nas pernas, tronco e cabeça); os vértices dominados por um osso do braço mas a mais de
# 12 cm da cadeia braço–antebraço–mão copiam os pesos do vizinho mais próximo que não é do braço; e cortam-se as
# faces-ponte entre antebraço/mão e anca/pernas (a mão tapa o pequeno buraco).
import math, bmesh
from mathutils import Matrix, kdtree
arm0 = next((o for o in objs if o.type == 'ARMATURE'), None)
if arm0 and '--religar' in argv:
    bs = arm0.data.bones
    W = lambda n: arm0.matrix_world @ bs[n].head_local
    def cadeia(lado):
        a, f, h = W(lado + 'Arm'), W(lado + 'ForeArm'), W(lado + 'Hand')
        return [a, f, h, h + (h - f).normalized() * 0.12]
    def dist_cadeia(p, c):
        best = 1e9
        for a, b in zip(c, c[1:]):
            ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
            best = min(best, (a + ab * t - p).length)
        return best
    BRACO = {lado + n: lado for lado in ('Left', 'Right') for n in ('Arm', 'ForeArm', 'Hand')}
    LIM = float(opt.get('religar-dist', 0.12))  # a Inês (pose A, braços longe dos ossos): 0,22
    for o in [m for m in objs if m.type == 'MESH' and any(md.type == 'ARMATURE' for md in m.modifiers)]:
        nomes = {g.index: g.name for g in o.vertex_groups}
        cad = {lado: cadeia(lado) for lado in ('Left', 'Right')}
        dom = [nomes.get(max(v.groups, key=lambda x: x.weight).group) if v.groups else None for v in o.data.vertices]
        maus, bons = [], []
        for v, d in zip(o.data.vertices, dom):
            if d in BRACO and dist_cadeia(o.matrix_world @ v.co, cad[BRACO[d]]) > LIM: maus.append(v)
            elif d not in BRACO and v.groups: bons.append(v)
        kd = kdtree.KDTree(len(bons))
        for i, v in enumerate(bons): kd.insert(v.co, i)
        kd.balance()
        for v in maus:
            _, i, _ = kd.find(v.co)
            for g in list(v.groups): o.vertex_groups[nomes[g.group]].remove([v.index])
            for g in bons[i].groups: o.vertex_groups[nomes[g.group]].add([v.index], g.weight, 'REPLACE')
        # faces-ponte (com os pesos já reparados)
        dom = [nomes.get(max(v.groups, key=lambda x: x.weight).group) if v.groups else None for v in o.data.vertices]
        def reg(n):
            if n in ('LeftForeArm', 'LeftHand', 'RightForeArm', 'RightHand'): return 'braco'
            if n and (n == 'Hips' or 'UpLeg' in n or n.endswith('Leg') or n.endswith('Foot')): return 'perna'
            return 'outro'
        rg = [reg(n) for n in dom]
        bm = bmesh.new(); bm.from_mesh(o.data)
        fora = [f for f in bm.faces if {rg[v.index] for v in f.verts} >= {'braco', 'perna'}]
        bmesh.ops.delete(bm, geom=fora, context='FACES')
        bm.to_mesh(o.data); bm.free(); o.data.update()
        print(f'RELIGAR pesos do braço reparados em {len(maus)} vértices; pontes cortadas: {len(fora)} faces')

# --mochila: a mochila (atrás das costas) segue só o tronco. Os vértices atrás das costas (mais de 8 cm atrás do eixo
# anca–pescoço, a menos de 16 cm dele para os lados, entre a cintura e o pescoço) que um osso do ombro ou do braço
# domina copiam os pesos do vizinho mais próximo dominado pelo tronco. A frente mede-se pelos pés (pé → dedos).
if arm0 and '--mochila' in argv:
    bs = arm0.data.bones
    W = lambda n: arm0.matrix_world @ bs[n].head_local
    fwd = (W('LeftToeBase') - W('LeftFoot')) + (W('RightToeBase') - W('RightFoot')); fwd.z = 0; fwd.normalize()
    lat = fwd.cross(Vector((0, 0, 1))).normalized()
    a0, a1 = W('Hips'), W('neck')
    def eixo(z):
        t = max(0.0, min(1.0, (z - a0.z) / max(a1.z - a0.z, 1e-6)))
        return a0 + (a1 - a0) * t
    TRONCO = {'Hips', 'Spine', 'Spine01', 'Spine02', 'neck'}
    for o in [m for m in objs if m.type == 'MESH' and any(md.type == 'ARMATURE' for md in m.modifiers)]:
        nomes = {g.index: g.name for g in o.vertex_groups}
        dom = [nomes.get(max(v.groups, key=lambda x: x.weight).group) if v.groups else None for v in o.data.vertices]
        maus, bons = [], []
        for v, d in zip(o.data.vertices, dom):
            if d in TRONCO: bons.append(v); continue
            if not d or not any(k in d for k in ('Shoulder', 'Arm', 'Hand')): continue
            p = o.matrix_world @ v.co
            if not (W('Spine').z - 0.05 < p.z < a1.z + 0.03): continue
            r = p - eixo(p.z)
            if r.dot(fwd) < -0.08 and abs(r.dot(lat)) < 0.16: maus.append(v)
        if not bons: continue
        kd = kdtree.KDTree(len(bons))
        for i, v in enumerate(bons): kd.insert(v.co, i)
        kd.balance()
        for v in maus:
            _, i, _ = kd.find(v.co)
            for g in list(v.groups): o.vertex_groups[nomes[g.group]].remove([v.index])
            for g in bons[i].groups: o.vertex_groups[nomes[g.group]].add([v.index], g.weight, 'REPLACE')
        print(f'MOCHILA {len(maus)} vértices das costas passam a seguir o tronco')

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
        # pelos pés: as articulações da anca de alguns rigs gerados estão quase no mesmo ponto
        e = next((b for b in bs if 'left' in b.name.lower() and 'foot' in b.name.lower()), None)
        d_ = next((b for b in bs if 'right' in b.name.lower() and 'foot' in b.name.lower()), None)
        if e and d_:
            L = (arm.matrix_world @ e.head_local) - (arm.matrix_world @ d_.head_local)
            rodar(-round(math.atan2(L.y, L.x) / (math.pi / 2)) * (math.pi / 2))  # a 90°: um pé pode estar à frente do outro
            print(f'FRENTE pé esquerdo em ({L.x:.2f}, {L.y:.2f}) → +X')
if eixo_x:
    lo, hi = bbox()
    if (hi.y - lo.y) > (hi.x - lo.x): rodar(math.pi / 2)
    print('EIXO maior medida em X')
if rodar_graus:
    rodar(math.radians(rodar_graus))
    print(f'RODAR {rodar_graus:.0f}°')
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

# 3a) objetos gerados: --cortar-acima M corta a malha num plano horizontal a M metros (ex.: o telhadinho da janela) e
# tapa o corte; --normais vira para fora as faces viradas para dentro e conta as bordas abertas (buracos na malha)
if 'cortar-acima' in opt or 'tirar-saliencias' in opt or '--normais' in argv:
    import bmesh
    for o in meshes:
        bm = bmesh.new(); bm.from_mesh(o.data)
        if 'cortar-acima' in opt:
            inv = o.matrix_world.inverted()
            zc = float(opt['cortar-acima'])
            res = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=inv @ Vector((0, 0, zc)),
                                         plane_no=(inv.to_3x3().transposed() @ Vector((0, 0, 1))).normalized(), clear_outer=True)
            corte = [e for e in res['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
            tampa = bmesh.ops.holes_fill(bm, edges=corte, sides=0)
            print(f'CORTE acima de {zc} m em {o.name}: {len(corte)} arestas cortadas, {len(tampa["faces"])} faces de tampa')
        if 'tirar-saliencias' in opt:
            # --tirar-saliencias H,D: apaga o que sai mais de D metros para a frente (+Z do glTF = -Y do Blender)
            # acima de H metros (ex.: os suportes do telhadinho da janela) e tapa as bordas que ficarem abertas
            h, d = (float(v) for v in opt['tirar-saliencias'].split(','))
            mw = o.matrix_world
            fora = [v for v in bm.verts if (mw @ v.co).z > h and -(mw @ v.co).y > d]
            bmesh.ops.delete(bm, geom=fora, context='VERTS')
            abertas = [e for e in bm.edges if e.is_boundary]
            tampa = bmesh.ops.holes_fill(bm, edges=abertas, sides=0)
            print(f'CORTE saliências acima de {h} m e {d} m à frente em {o.name}: {len(fora)} vértices apagados, {len(tampa["faces"])} faces de tampa')
        if '--normais' in argv:
            bm.normal_update()
            antes = {f.index: f.normal.copy() for f in bm.faces}
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            bm.normal_update()
            vir = sum(1 for f in bm.faces if f.index in antes and f.normal.dot(antes[f.index]) < 0)
            bordas = sum(1 for e in bm.edges if e.is_boundary)
            print(f'NORMAIS {o.name}: {vir} de {len(bm.faces)} faces viradas para dentro (corrigidas); {bordas} arestas de borda aberta')
        bm.to_mesh(o.data); bm.free()
        o.data.update()

# 3b) animações da Universal Animation Library (retarget em blender_animar.py), se pedidas
animado = 0
if 'animar' in opt:
    import json, os
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import blender_animar
    arm = next((o for o in bpy.context.scene.objects if o.type == 'ARMATURE'), None)
    if arm: animado = blender_animar.animar(arm, json.load(open(opt['animar'], encoding='utf-8')))

# 4) reduzir polígonos (fração, ou alvo de triângulos)
if triangulos: reduzir = triangulos / max(t0, 1)
if reduzir and reduzir < 1:
    for o in meshes:
        if o.data.shape_keys: continue
        bpy.context.view_layer.objects.active = o
        m = o.modifiers.new('reduzir', 'DECIMATE'); m.ratio = reduzir
        bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0)  # antes do esqueleto: reduz a malha em repouso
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
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=True, export_skins=True, export_yup=True, **({'export_animation_mode': 'NLA_TRACKS'} if animado else {}))
print(f'RESUMO {src} -> {dst}: triângulos {t0} -> {t1}; altura {hi.z - lo.z:.3f} m; '
      f'materiais {len(bpy.data.materials)}; animações {len(bpy.data.actions)}; malhas {len(meshes)}')

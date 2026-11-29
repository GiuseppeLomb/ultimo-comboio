# Retarget das animações da Universal Animation Library (Quaternius, CC0, versão gratuita) para o esqueleto de uma
# personagem, dentro do Blender. Chamado por blender_limpar.py com --animar <config.json>:
#   {"fontes": {"ual1": "...glb", "ual2": "...glb"},
#    "clips": {"Parado": ["ual1", "Idle_Loop"], "Deitado": ["ual2", "LayToIdle", "primeiro"], ...}}
# Método: para cada osso mapeado, a rotação em mundo da fonte relativa ao seu repouso é aplicada ao repouso do alvo,
# depois de alinhar as direções de repouso (pose T da biblioteca contra pose A da personagem). A anca leva também a
# translação, escalada pela altura da anca. Cada animação fica numa faixa NLA com o nome em português.
import bpy, math
from mathutils import Matrix, Vector

LADOS = [('Left', 'L', 'l'), ('Right', 'R', 'r')]
def _mapa(ual):
    m = {}
    if ual == 'ual1':
        m.update({'Hips': 'DEF-hips', 'Spine02': 'DEF-spine.001', 'Spine01': 'DEF-spine.002', 'Spine': 'DEF-spine.003', 'neck': 'DEF-neck', 'Head': 'DEF-head'})
        for T, s, _ in LADOS:
            m.update({T + 'Shoulder': f'DEF-shoulder.{s}', T + 'Arm': f'DEF-upper_arm.{s}', T + 'ForeArm': f'DEF-forearm.{s}', T + 'Hand': f'DEF-hand.{s}',
                      T + 'UpLeg': f'DEF-thigh.{s}', T + 'Leg': f'DEF-shin.{s}', T + 'Foot': f'DEF-foot.{s}'})
    else:
        m.update({'Hips': 'pelvis', 'Spine02': 'spine_01', 'Spine01': 'spine_02', 'Spine': 'spine_03', 'neck': 'neck_01', 'Head': 'Head'})
        for T, _, s in LADOS:
            m.update({T + 'Shoulder': f'clavicle_{s}', T + 'Arm': f'upperarm_{s}', T + 'ForeArm': f'lowerarm_{s}', T + 'Hand': f'hand_{s}',
                      T + 'UpLeg': f'thigh_{s}', T + 'Leg': f'calf_{s}', T + 'Foot': f'foot_{s}'})
    return m

def _importar(path):
    antes_o, antes_a = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    novos = [o for o in bpy.data.objects if o not in antes_o]
    arm = next(o for o in novos if o.type == 'ARMATURE')
    return arm, [a for a in bpy.data.actions if a not in antes_a], novos

def _usar(obj, act):
    ad = obj.animation_data or obj.animation_data_create()
    for t in ad.nla_tracks: t.mute = True
    ad.action = act
    if hasattr(ad, 'action_slot') and getattr(act, 'slots', None) and len(act.slots): ad.action_slot = act.slots[0]

def _rot(M):
    return M.decompose()[1]

def animar(tgt, cfg):
    scene = bpy.context.scene
    fontes = {k: _importar(p) for k, p in cfg['fontes'].items()}
    tb = tgt.data.bones
    ordem = []  # pais antes dos filhos
    def visita(b):
        ordem.append(b.name)
        for c in b.children: visita(c)
    for b in tb:
        if not b.parent: visita(b)
    Tw = tgt.matrix_world
    t_rot = _rot(Tw)
    def chao_anca(arm, hips, toes):
        W = arm.matrix_world
        return (W @ arm.data.bones[hips].head_local).z - min((W @ arm.data.bones[t].head_local).z for t in toes)
    ht = chao_anca(tgt, 'Hips', ['LeftToeBase', 'RightToeBase'])  # os dedos não se animam: seguem o pé
    malhas = [m for m in bpy.context.scene.objects if m.type == 'MESH' and any(md.type == 'ARMATURE' and md.object == tgt for md in m.modifiers)]
    tgt.animation_data_create()
    feitos = []
    for nome, (fk, clip, *modo) in cfg['clips'].items():
        src, acts, _ = fontes[fk]
        mapa = _mapa(fk)
        act_s = next((a for a in acts if a.name == clip or a.name.startswith(clip + '_') or a.name.startswith(clip + '|')), None)
        if not act_s:
            print('ANIMAR falta', clip, 'em', fk); continue
        sb, Sw = src.data.bones, src.matrix_world
        pares = [(t, mapa[t]) for t in ordem if t in mapa and mapa[t] in sb]
        # alinhamento global (de onde a fonte está virada para onde o alvo está): pelas ancas, a 90°
        Ls = (Sw @ sb[mapa['LeftUpLeg']].head_local) - (Sw @ sb[mapa['RightUpLeg']].head_local)
        Lt = (Tw @ tb['LeftUpLeg'].head_local) - (Tw @ tb['RightUpLeg'].head_local)
        yaw = round((math.atan2(Lt.y, Lt.x) - math.atan2(Ls.y, Ls.x)) / (math.pi / 2)) * (math.pi / 2)
        G = Matrix.Rotation(yaw, 3, 'Z').to_quaternion()
        hs = chao_anca(src, mapa['Hips'], [{'ual1': 'DEF-toe.L', 'ual2': 'ball_l'}[fk], {'ual1': 'DEF-toe.R', 'ual2': 'ball_r'}[fk]])
        k = ht / max(hs, 1e-6)
        rest_t = {t: _rot(Tw @ tb[t].matrix_local) for t, _ in pares}
        rest_s = {s: G @ _rot(Sw @ sb[s].matrix_local) for _, s in pares}
        Q = {}
        for t, s in pares:
            ds = G @ ((Sw @ sb[s].tail_local) - (Sw @ sb[s].head_local)).normalized()
            dt = ((Tw @ tb[t].tail_local) - (Tw @ tb[t].head_local)).normalized()
            Q[t] = ds.rotation_difference(dt)
        hips_t0 = Tw @ tb['Hips'].head_local
        hips_s0 = Sw @ sb[mapa['Hips']].head_local
        _usar(src, act_s)
        f0, f1 = (int(round(v)) for v in act_s.frame_range)
        frames = [f0] if 'primeiro' in modo else list(range(f0, f1 + 1))
        def pose(f, dz):
            """Pose do alvo num fotograma da fonte: {osso: (quaternião, translação ou None)} e o pé mais baixo (z mundo)."""
            scene.frame_set(f)
            Mp, out = {}, {}
            for t, s in pares:
                pbs = src.pose.bones[s]
                Rs = G @ _rot(Sw @ pbs.matrix)
                Rw = Rs @ rest_s[s].inverted() @ Q[t].inverted() @ rest_t[t]
                Ra = t_rot.inverted() @ Rw
                b = tb[t]
                filho = b.parent and b.parent.name in Mp
                if filho:
                    pos = (Mp[b.parent.name] @ (b.parent.matrix_local.inverted() @ b.matrix_local)).translation
                else:
                    w = hips_t0 + (G.to_matrix() @ ((Sw @ pbs.head) - hips_s0)) * k + Vector((0, 0, dz))
                    pos = Tw.inverted() @ w
                Mb = Matrix.Translation(pos) @ Ra.to_matrix().to_4x4()
                basis = ((b.parent.matrix_local.inverted() @ b.matrix_local).inverted() @ Mp[b.parent.name].inverted() @ Mb) if filho else (b.matrix_local.inverted() @ Mb)
                Mp[t] = Mb
                out[t] = (basis.to_quaternion(), None if filho else basis.translation)
            # pé mais baixo: tornozelo ou biqueira (os dedos seguem o pé)
            pe = min(min((Tw @ Mp[x].translation).z, (Tw @ (Mp[x] @ (tb[x].matrix_local.inverted() @ tb[x.replace('Foot', 'ToeBase')].matrix_local)).translation).z) for x in ('LeftFoot', 'RightFoot') if x in Mp)
            return out, pe
        # 'chao': em cada fotograma, a anca ajusta-se para o vértice mais baixo da malha deformada ficar no chão (z = 0;
        # a origem está nos pés). Mede-se na malha real: os ossos dos pés destes rigs não coincidem com a sola.
        dzs = {f: 0.0 for f in frames}
        if 'chao' in modo:
            dg = bpy.context.evaluated_depsgraph_get()
            for f in frames:
                out, _ = pose(f, 0.0)
                for t, (q, loc) in out.items():
                    pb = tgt.pose.bones[t]; pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = q
                    if loc is not None: pb.location = loc
                bpy.context.view_layer.update()
                low = 1e9
                for m in malhas:
                    me = m.evaluated_get(dg).to_mesh()
                    mw = m.matrix_world
                    low = min(low, min((mw @ v.co).z for v in me.vertices))
                    m.evaluated_get(dg).to_mesh_clear()
                dzs[f] = -low
            for pb in tgt.pose.bones: pb.matrix_basis.identity()
        dz = sum(dzs.values()) / len(dzs)
        act = bpy.data.actions.new(nome)
        tgt.animation_data.action = act
        prev = {}
        for i, f in enumerate(frames):
            out, _ = pose(f, dzs[f])
            for t, (q, loc) in out.items():
                if t in prev and prev[t].dot(q) < 0: q.negate()
                prev[t] = q
                pb = tgt.pose.bones[t]
                pb.rotation_mode = 'QUATERNION'
                pb.rotation_quaternion = q
                pb.keyframe_insert('rotation_quaternion', frame=i)
                if loc is not None:
                    pb.location = loc
                    pb.keyframe_insert('location', frame=i)
        if len(frames) == 1:  # pose parada: repete a chave para durar um segundo
            for t, _ in pares:
                pb = tgt.pose.bones[t]
                pb.keyframe_insert('rotation_quaternion', frame=scene.render.fps)
                if t == 'Hips': pb.keyframe_insert('location', frame=scene.render.fps)
        tr = tgt.animation_data.nla_tracks.new(); tr.name = nome
        tr.strips.new(nome, 0, act)
        tgt.animation_data.action = None
        feitos.append(f'{nome}<{clip}:{len(frames)}f' + (f' chão {min(dzs.values()) * 100:+.0f}..{max(dzs.values()) * 100:+.0f}cm' if 'chao' in modo else ''))
    # repouso de novo e fora as bibliotecas (não se exportam)
    for pb in tgt.pose.bones: pb.matrix_basis.identity()
    for _, (arm, acts, novos) in fontes.items():
        for o in novos: bpy.data.objects.remove(o, do_unlink=True)
        for a in acts: bpy.data.actions.remove(a)
    print('ANIMAR ' + ', '.join(feitos))
    return len(feitos)

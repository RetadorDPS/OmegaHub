"""Pesos de piel por difusión de calor (Blender, 'Con pesos automáticos') de un cuerpo de Tripo sobre la
pose A del esqueleto del protagonista. Escribe <Modelo>.j.bin (uint8) y <Modelo>.w.bin (float32), 4 por vértice, en el orden
de vértices del GLB de Codex."""
import sys, json, numpy as np, bpy
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from glb import mesh
from rutas import MODELOS, TRABAJO as T01
name = sys.argv[-1]
SK = json.load(open(T01 + name + '.skel.json')); K = SK['K']; bones = SK['bones']; order = SK['order']
j, b, P, I = mesh(MODELOS + name + '.glb')
X = 10.0                       # el calor falla en mallas pequeñas: se trabaja a escala ×10
V = P * K * X
key = np.round(V / 1e-4).astype(np.int64)
uniq, inv = np.unique(key, axis=0, return_inverse=True)
inv = inv.ravel()
U = np.zeros((len(uniq), 3)); np.add.at(U, inv, V); U /= np.bincount(inv)[:, None]
F = inv[I]
F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
print(name, 'vértices', len(P), '→ soldados', len(U), 'caras', len(F))
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in U], [], F.tolist()); me.update()
ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
W = {n: np.array(bones[n]['world']) for n in order}
pos = lambda n: W[n][:3, 3] * X
CH = {}
for n in order:
    p = bones[n]['parent']
    if p: CH.setdefault(p, []).append(n)
MAIN = {'pelvis': 'spine_01', 'spine_03': 'neck_01', 'neck_01': 'Head', 'hand_l': 'middle_01_l', 'hand_r': 'middle_01_r'}
top = P[:, 1].max() * K * X
arm = bpy.data.armatures.new('esq'); ao = bpy.data.objects.new('esq', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
DEF = []
for n in order:
    if n == 'root' or 'leaf' in n: continue
    h = pos(n)
    c = MAIN.get(n) or (CH.get(n, [None])[0])
    if n == 'Head': t = np.array([h[0], top * 0.985, h[2]])
    elif c: t = pos(c)
    else: t = h + (h - pos(bones[n]['parent'])) * 0.5
    if np.linalg.norm(t - h) < 1e-3: t = h + np.array([0, 0.01, 0])
    eb = arm.edit_bones.new(n); eb.head = (h[0], -h[2], h[1]); eb.tail = (t[0], -t[2], t[1])
    DEF.append(n)
for n in DEF:
    p = bones[n]['parent']
    if p in arm.edit_bones: arm.edit_bones[n].parent = arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
for o in bpy.context.selected_objects: o.select_set(False)
ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
gi = {g.index: g.name for g in ob.vertex_groups}
NW = np.zeros((len(U), len(DEF))); col = {n: i for i, n in enumerate(DEF)}
for v in me.vertices:
    for g in v.groups:
        if g.weight > 1e-4: NW[v.index, col[gi[g.group]]] = g.weight
empty = (NW.sum(1) < 1e-6)
print('vértices sin peso', int(empty.sum()))
if empty.any():   # sin solución de calor: el hueso más cercano
    from scipy.spatial import cKDTree
    have = np.where(~empty)[0]; t = cKDTree(U[have]); _, k = t.query(U[empty]); NW[empty] = NW[have[k]]
top4 = np.argsort(-NW, axis=1)[:, :4]
w4 = np.take_along_axis(NW, top4, 1); w4 /= w4.sum(1, keepdims=True)
jidx = np.array([order.index(DEF[c]) for c in range(len(DEF))])[top4]
jidx[inv].astype(np.uint8).tofile(T01 + name + '.j.bin'); w4[inv].astype(np.float32).tofile(T01 + name + '.w.bin')
usage = {DEF[c]: int((top4[:, 0] == c).sum()) for c in range(len(DEF))}
print('hueso dominante (vértices soldados):', {k: v for k, v in sorted(usage.items(), key=lambda x: -x[1]) if v})

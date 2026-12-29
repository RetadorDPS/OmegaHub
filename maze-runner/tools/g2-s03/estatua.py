"""G2 · Sector 3 — Juramentado: escultura ORIGINAL del proyecto, modelada por campo de distancias (sin modelos externos).
Encapuchado con barba, manto con pliegues y las dos manos sobre el pomo de la espada clavada. Mira a +Z, altura 1 (pies en y=0).
Uso: <python con bpy, numpy y scikit-image> tools/g2-s03/estatua.py   → models/g2s03/juramentado.glb"""
import numpy as np, bpy, sys
from skimage import measure
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
RES = 1 / 230
X = np.arange(-.30, .30, RES, dtype='f4'); Y = np.arange(-.02, 1.05, RES, dtype='f4'); Z = np.arange(-.26, .26, RES, dtype='f4')
x, y, z = np.meshgrid(X, Y, Z, indexing='ij')
P = np.stack([x, y, z], -1)
L = lambda v: np.sqrt((v * v).sum(-1))
def sm(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def resta(a, b, k): return -sm(-a, b, k)
def elip(c, r): r = np.array(r, 'f4'); q = P - np.array(c, 'f4'); k = L(q / r); return (k - 1) * min(r) * (.4 + .6 * np.clip(k, 0, 1))
def caps(a, b, ra, rb):
    a, b = np.array(a, 'f4'), np.array(b, 'f4'); d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return L(P - a - t[..., None] * d) - (ra + (rb - ra) * t)
def caja(c, r, red=.004): q = np.abs(P - np.array(c, 'f4')) - np.array(r, 'f4') + red; return L(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - red
th = np.arctan2(x, z)
rng = np.random.default_rng(7)
def ruido3(f, s):
    r = np.random.default_rng(s); o = np.zeros_like(x)
    for _ in range(7): v = r.normal(size=3); v = v / np.linalg.norm(v) * f * r.uniform(.6, 1.5); o += np.sin(x * v[0] + y * v[1] + z * v[2] + r.random() * 6.28)
    return o / 7
n1, n2 = ruido3(14, 1), ruido3(60, 2)
# túnica: cono elíptico con pliegues que crecen hacia el bajo
t = np.clip(y / .60, 0, 1); rx = .165 - .065 * t; rz = .128 - .050 * t
pl = (np.cos(th * 11 + n1 * 2.2) * .5 + np.cos(th * 17 + 1.3 + n1 * 3) * .3) * (.016 * (1 - t) ** .7 + .003)
rho = np.sqrt((x / rx) ** 2 + (z / rz) ** 2); tun = (rho - 1) * np.minimum(rx, rz) * .8 - pl
tun = np.maximum(np.maximum(tun, y - .62), .012 - y)
# manto exterior, abierto por delante, un poco más largo por detrás
t2 = np.clip(y / .74, 0, 1); rx2 = .205 - .075 * t2; rz2 = .165 - .068 * t2
pl2 = (np.cos(th * 9 + 2 + n1 * 3) * .6 + np.cos(th * 15 + n1 * 2) * .3) * (.020 * (1 - t2) ** .6 + .004)
rho2 = np.sqrt((x / rx2) ** 2 + ((z + .012) / rz2) ** 2); man = np.abs((rho2 - 1) * np.minimum(rx2, rz2) * .8 - pl2) - .013
ab = .62 + .30 * (1 - t2) + .12 * np.sin(y * 21)                       # abertura delantera
man = np.maximum(np.maximum(man, y - .76), np.maximum(.03 + .015 * np.cos(th * 5) - y, (ab - np.abs(th)) * .13))
torso = sm(elip((0, .66, -.005), (.105, .13, .078)), elip((0, .755, -.012), (.148, .058, .084)), .05)
d = sm(tun, torso, .04); d = sm(d, man, .018)
# esclavina sobre los hombros con pliegues en arco
es = elip((0, .765, -.006), (.172, .083, .108)) - .006 * np.cos(np.sqrt(x ** 2 + (y - .90) ** 2) * 130 + n1 * 3); es = np.maximum(es, .70 + .03 * np.cos(th * 6) - y); d = sm(d, es, .016)
# cabeza, capucha, rostro y barba
cab = elip((0, .885, .022), (.043, .058, .050)); cap = elip((0, .895, -.006), (.066, .080, .076)); cap = sm(cap, elip((0, .955, -.034), (.030, .036, .042)), .03)
hueco = elip((0, .880, .064), (.046, .064, .060)); cap = resta(cap, hueco, .010); d = sm(d, cap, .022)
cara = sm(cab, elip((0, .905, .066), (.036, .008, .010)), .010); cara = sm(cara, caps((0, .902, .070), (0, .878, .080), .005, .0085), .006)
for s in (-1, 1):
    cara = resta(cara, elip((s * .016, .894, .073), (.010, .006, .010)), .004); cara = sm(cara, elip((s * .021, .876, .058), (.013, .010, .013)), .008)
bar = sm(elip((0, .843, .060), (.031, .036, .024)), elip((0, .808, .064), (.021, .036, .017)), .02) - .0035 * np.cos(x * 420 + np.sin(y * 90) * 1.4 + n1 * 2); cara = sm(cara, bar, .006)
cara = sm(cara, elip((0, .865, .077), (.021, .0055, .007)), .005); d = sm(d, cara, .006)
# brazos con mangas anchas que caen; manos una sobre otra en el pomo
for s in (-1, 1):
    h, c, m = (s * .150, .765, -.004), (s * .196, .615, .050), (s * .030, .640 + (.012 if s > 0 else -.010), .150)
    man_ = sm(caps(h, c, .050, .048), caps(c, m, .050, .030), .03); colg = caps((s * .180, .590, .060), (s * .085, .612, .122), .040, .030); man_ = sm(man_, colg, .03)
    fl = np.cos((y * 1.0 + np.abs(x) * .8) * 150 + n1 * 4) * .0045; d = sm(d, man_ + fl, .014)
    my = .640 + (.016 if s > 0 else -.016); mano = sm(elip((s * .010, my, .163), (.024, .0155, .021)), caps(m, (s * .012, my, .160), .017, .018), .01)
    for k in range(4): mano = sm(mano, caps((s * -.016, my + .010 - k * .0068, .176), (s * .014, my + .011 - k * .0068, .181), .0044, .0044), .003)
    d = np.minimum(d, mano)
# espada: hoja con nervio hasta el suelo, guarda curva, empuñadura y pomo
w = .021 + .004 * np.clip(y / .5, 0, 1); w = np.minimum(w, np.clip((y - .0) * .9, .001, 1))
hoja = np.maximum(np.maximum((np.abs(x) - w) * .5 + np.abs(z - .166) * .85 - .0045, y - .56), .004 - y)
gua = caja((0, .565 + 0, .166), (.074, .011, .013)) ; gua = sm(gua, elip((.074, .570, .166), (.013, .017, .014)), .006); gua = sm(gua, elip((-.074, .570, .166), (.013, .017, .014)), .006)
emp = caps((0, .57, .166), (0, .685, .166), .010, .0095); pom = elip((0, .697, .166), (.017, .017, .013)); d = np.minimum(d, np.minimum(np.minimum(hoja, gua), np.minimum(emp, pom)))
# pies y peana
for s in (-1, 1): d = sm(d, elip((s * .052, .022, .128), (.030, .024, .052)), .01)
d = sm(d, np.maximum(np.sqrt((x / .235) ** 2 + ((z - .0) / .215) ** 2) - 1, 0) * .2 + np.abs(y + .002) - .012, .012)
d = d + n2 * .0016 + n1 * .0012                                             # erosión
d = np.maximum(d, -(elip((-.170, .33, .10), (.035, .05, .03))))              # una mella en el manto
v, f, n, _ = measure.marching_cubes(d, 0, spacing=(RES,) * 3); v += np.array([X[0], Y[0], Z[0]])
me = bpy.data.meshes.new('juramentado'); me.from_pydata(v.tolist(), [], f[:, ::-1].tolist()); ob = bpy.data.objects.new('juramentado', me); bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
print('tris', len(f))
m = ob.modifiers.new('dec', 'DECIMATE'); m.ratio = 11000 / len(f); bpy.ops.object.modifier_apply(modifier='dec')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth()
# oclusión por el propio campo: cuánto se cierra el hueco al alejarse por la normal
from scipy.ndimage import map_coordinates
V = np.array([q.co[:] for q in me.vertices]); Nn = np.array([q.normal[:] for q in me.vertices]); ao = np.zeros(len(V))
for k, e in enumerate((.008, .018, .034, .060)):
    q = V + Nn * e; c = ((q - np.array([X[0], Y[0], Z[0]])) / RES).T; ao += np.clip(1 - map_coordinates(d, c, order=1, mode='nearest') / e, 0, 1) * (.40, .28, .20, .12)[k]
ao = np.clip(1 - ao * 1.15, .16, 1) * (.80 + .20 * np.clip(V[:, 1] * 3, 0, 1))
print('verts', len(V), 'ao', ao.min(), ao.mean())
at = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
for i, a in enumerate(ao): at.data[i].color = (a, a, a, 1)
me.color_attributes.active_color = at
ob.data.transform(__import__('mathutils').Matrix.Rotation(np.pi / 2, 4, 'X'))   # Blender Z arriba → el exportador lo devuelve a Y arriba
bpy.ops.export_scene.gltf(filepath='models/g2s03/juramentado.glb', use_selection=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_texcoords=False)

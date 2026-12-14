"""El Diezmo. Bastidor de fundición y torno contrapesado de Los Primeros."""

import sys, bpy
from pathlib import Path
from math import sin, cos, pi
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
import taller as t
from taller import plank as p, coin, line, turn, skin, brass, ink, linen, cedar, oak, rand

iron = 0x454947
rim = 0x91857A
rust = 0x904321
bronze = 0x916645
jade = 0x36544B
amber = 0xFFE399
bpy.ops.wm.read_factory_settings(use_empty=True)


def part(name):
    t.v, t.faces, t.col, t.lamps = [], [], [], []
    name()
    t.export(name.__name__, True)


def arc(x, y, z, r, w, d, c, lo=0, hi=2 * pi, n=20):
    skin(
        [
            [
                (x + cos(a) * (r + b), y + sin(a) * (r + b), z + h)
                for b, h in [(-w / 2, -d / 2), (-w / 2, d / 2), (w / 2, d / 2), (w / 2, -d / 2)]
            ]
            for i in range(n + 1)
            for a in [lo + (hi - lo) * i / n]
        ],
        c,
    )


def lamp(x, y, z):
    turn(
        x,
        y,
        z,
        [(0, 0.16), (0.055, 0.175), (0.12, 0.112), (0.372, 0.128), (0.396, 0.18), (0.546, 0.05)],
        iron,
        8,
    )
    turn(x, y, z, [(0.12, 0.13), (0.36, 0.148)], amber, 8)
    for k in [-1, 1]:
        p(x + k * 0.091, y + 0.237, z + 0.105, 0.021, 0.28, 0.022, bronze, b=0)
    t.lamps.append((Vector((x, -z - 0.06, y + 0.19)), 0.51))


def portico():
    p(0, 0.085, 0, 3.75, 0.17, 1.31, iron)
    p(0, 0.132, 0.643, 3.6, 0.035, 0.057, bronze, b=0)
    for s in [-1, 1]:
        x = s * 1.35
        # Dos montantes escalonados con zapata y refuerzo en diagonal
        p(x, 1.29, -0.211, 0.29, 2.52, 0.47, iron, b=0.054)
        p(x, 1.17, 0.029, 0.148, 2.21, 0.034, ink, b=0)
        p(x, 0.435, -0.107, 0.712, 0.591, 0.906, iron, b=0.062)
        p(x, 0.685, -0.1, 0.759, 0.093, 0.968, rim)
        p(x, 0.235, -0.1, 0.79, 0.118, 1.053, bronze)
        line((x, 0.69, -0.32), (s * 0.446, 2.48, -0.32), 0.14, cedar, 0.166)
        for y in [1.71, 2.47]:
            p(x, y, -0.211, 0.45, 0.147, 0.604, bronze)
        # Escuadra de la cabeza y cable a la cara del tambor
        p(x, 2.159, 0.008, 0.23, 0.195, 0.676, iron)
        p(s * 1.753, 1.2, 0.245, 0.042, 1.99, 0.049, ink, b=0)
        p(s * 0.94, 1.53, 0.245, 0.041, 1.301, 0.042, bronze, b=0)
        p(s * 0.94, 0.584, 0.245, 0.079, 0.849, 0.09, iron)
        lamp(x, 0.735, 0.183)
        for z in [0.49, -0.48]:
            line((s * 1.82, 0.198, z), (s * 1.4, 0.829, z), 0.106, iron, 0.09)
    p(0, 2.42, -0.22, 3.476, 0.194, 0.544, iron, b=0.042)
    p(0, 2.53, -0.22, 3.622, 0.058, 0.615, bronze)
    arc(0, 1.42, -0.166, 1.392, 0.134, 0.247, iron, 0.32, pi - 0.32, 16)
    arc(0, 1.42, -0.036, 1.39, 0.049, 0.045, bronze, 0.33, pi - 0.33, 16)
    # Roseta con plomada de latón
    coin(0, 2.463, 0.063, 0.323, ink, 12, 0.127)
    arc(0, 2.463, 0.191, 0.27, 0.036, 0.058, brass, n=12)
    for i, c in enumerate([jade, brass, amber]):
        p(0, 2.463, 0.227 + i * 0.021, 0.312 - i * 0.092, 0.312 - i * 0.092, 0.025, c, pi / 4, b=0)
    p(0, 2.005, -0.197, 0.587, 0.78, 0.062, jade)
    p(0, 1.75, -0.194, 0.424, 0.424, 0.058, jade, pi / 4, b=0)
    for s in [-1, 1]:
        line((s * 0.255, 1.821, -0.151), (0, 1.565, -0.151), 0.03, brass)
    p(0, 1.93, -0.149, 0.176, 0.176, 0.039, brass, pi / 4, b=0)
    # arcón de descarga
    p(0, 0.523, 0, 1.824, 0.703, 1.151, cedar, b=0.038)
    for i in range(4):
        p(0, 0.281 + i * 0.153, 0.58, 1.79, 0.139, 0.034, [oak, 0x684031, 0x835636, 0x724029][i], b=0.006)
    for y in [0.223, 0.852]:
        p(0, y, 0, 1.862, 0.087, 1.224, iron)
    for s in [-1, 1]:
        p(s * 0.679, 0.535, 0.613, 0.108, 0.657, 0.069, iron)
        p(s * 0.679, 0.826, 0.657, 0.154, 0.107, 0.04, bronze)
    p(0, 0.565, 0.638, 0.374, 0.374, 0.069, bronze, pi / 4)
    p(0, 0.566, 0.676, 0.271, 0.271, 0.031, ink, pi / 4)
    coin(0, 0.566, 0.693, 0.091, brass, 8)
    p(0, 0.91, 0, 1.636, 0.052, 1.033, 0xB49068)


def filigrana():
    for s in [-1, 1]:
        for i in range(9):
            y = 0.916 + 0.136 * i
            p(s * 1.749, y, 0.246, 0.089, 0.056, 0.076, rim if i % 2 else rust, b=0)
        for y in [0.327, 0.718]:
            coin(s * 0.68, y, 0.659, 0.037, rim, 6)
        for i in range(7):
            x = s * rand(0.12, 0.797)
            p(x, rand(0.264, 0.78), 0.599, rand(0.034, 0.188), 0.006, 0.002, cedar, b=0)
        for i in range(7):
            a = 0.566 + i * 0.149
            coin(s * cos(a) * 1.388, 1.42 + sin(a) * 1.388, 0.003, 0.035, bronze, 5)
        for i in range(4):
            x = s * (0.563 + 0.193 * i)
            p(x, 2.412, 0.069, 0.056, 0.108, 0.026, rim, 0.33 * s, b=0)
        # Camisa de fundición y vástago bruñido. El cable continúa por detrás del tambor.
        for y, h, r, c in [
            (0.69, 0.75, 0.098, iron),
            (1.42, 0.067, 0.111, bronze),
            (1.485, 0.292, 0.059, rim),
        ]:
            turn(s * 1.14, y, 0.095, [(0, r), (h, r)], c, 8)
        line((s * 1.142, 1.744, 0.095), (s * 1.361, 1.956, 0.095), 0.084, bronze, 0.09)
        for j in range(3):
            p(s * 1.35, 1.31 + j * 0.104, 0.074, 0.193, 0.038, 0.045, rust, b=0)
        # Paños y sombra de contacto en el piso
        p(s * 0.526, 0.534, -0.588, 0.172, 0.698, 0.03, iron, b=0)
        p(s * 1.348, 0.464, 0.387, 0.18, 0.18, 0.041, jade, pi / 4, b=0)


def rueda():
    arc(0, 0, 0, 0.389, 0.072, 0.157, iron, n=16)
    arc(0, 0, 0.082, 0.388, 0.031, 0.023, brass, n=16)
    for k in range(8):
        a = k * pi / 4
        p(0.244 * cos(a), 0.244 * sin(a), 0, 0.278, 0.049, 0.125, bronze, a, b=0)
        p(0.427 * cos(a), 0.427 * sin(a), 0, 0.073, 0.077, 0.137, iron, a, b=0)
    coin(0, 0, -0.077, 0.148, ink, 10, 0.19)
    coin(0, 0, 0.112, 0.112, bronze, 8, 0.054)
    coin(0, 0, 0.17, 0.061, rim, 6)


def tapa():
    p(0, 0.488, 0, 1.847, 0.97, 0.095, cedar, b=0.036)
    for s in [-1, 1]:
        p(s * 0.676, 0.488, 0.057, 0.091, 0.965, 0.042, iron, b=0)
        line((s * 0.627, 0.118, 0.074), (s * 0.099, 0.835, 0.074), 0.055, oak, 0.059)
    for y in [0.05, 0.931]:
        p(0, y, 0.031, 1.865, 0.09, 0.107, bronze)
    p(0, 0.884, 0.091, 0.224, 0.19, 0.038, iron)


def medkit():
    p(0, 0.253, 0, 0.788, 0.49, 0.44, 0x823C2A, b=0.069)
    for s in [-1, 1]:
        p(0.302 * s, 0.252, 0, 0.064, 0.502, 0.45, cedar, b=0.034)
        p(0.302 * s, 0.269, 0.239, 0.088, 0.087, 0.034, brass)
        p(0.106 * s, 0.536, 0, 0.04, 0.12, 0.064, iron)
    p(0, 0.586, 0, 0.232, 0.053, 0.077, cedar)
    # Los dos viales y el rollo de gasa forman parte del mismo botiquín.
    for j in range(2):
        x = -0.548 - j * 0.126
        turn(x, 0.004, 0, [(0, 0.056), (0.149, 0.061), (0.182, 0.033), (0.22, 0.033)], jade if j else rust, 8)
        turn(x, 0.215, 0, [(0, 0.041), (0.041, 0.042)], oak, 7)
        turn(x, 0.052, 0, [(0, 0.063), (0.067, 0.064)], linen, 8)
    coin(-0.56, 0.092, 0.122, 0.091, linen, 10, 0.187)
    coin(-0.56, 0.092, 0.312, 0.034, cedar, 8, 0.004)
    p(0, 0.237, 0.225, 0.264, 0.084, 0.013, linen, b=0)
    p(0, 0.237, 0.225, 0.084, 0.274, 0.013, linen, b=0)


def battery():
    turn(
        0,
        0,
        0,
        [(0, 0.224), (0.05, 0.241), (0.115, 0.215), (0.464, 0.215), (0.541, 0.231), (0.556, 0.181)],
        iron,
        12,
    )
    turn(0, 0, 0, [(0.125, 0.218), (0.443, 0.218)], jade, 12)
    turn(0, 0, 0, [(0.455, 0.237), (0.503, 0.237)], brass, 12)
    for s in [-1, 1]:
        turn(s * 0.113, 0, 0, [(0.55, 0.064), (0.631, 0.064)], bronze, 8)
    line((0.058, 0.416, 0.218), (-0.052, 0.276, 0.218), 0.048, amber)
    line((-0.052, 0.276, 0.218), (0.047, 0.276, 0.218), 0.036, amber)
    line((0.047, 0.276, 0.218), (-0.065, 0.149, 0.218), 0.041, amber)


def food():
    # Ración en su cesta, pan de hogaza marcado y manzana con pedúnculo
    for i in range(3):
        turn(
            0,
            0,
            0,
            [(0.061 * i, 0.354 + i * 0.026), (0.061 * i + 0.058, 0.38 + i * 0.026)],
            oak if i != 1 else bronze,
            12,
        )
    skin(
        [
            [(x, 0.239 + sin(a * pi / 6) * r, -0.048 + cos(a * pi / 6) * r) for a in range(12)]
            for x, r in [
                (-0.369, 0.046),
                (-0.279, 0.151),
                (-0.111, 0.198),
                (0.143, 0.195),
                (0.268, 0.143),
                (0.347, 0.049),
            ]
        ],
        0xD18838,
    )
    for i in range(3):
        x = -0.178 + 0.146 * i
        line((x, 0.409, 0.053), (x + 0.078, 0.343, 0.113), 0.022, linen, 0.016)
    turn(
        0.168,
        0,
        0.197,
        [(0.17, 0.062), (0.246, 0.125), (0.334, 0.115), (0.374, 0.068), (0.366, 0.022)],
        0xC83C1B,
        9,
    )
    p(0.177, 0.399, 0.197, 0.025, 0.089, 0.021, cedar, -0.29, b=0)
    p(0.223, 0.409, 0.202, 0.085, 0.044, 0.058, 0x718238, 0.46, b=0)


for partfn in (portico, filigrana, rueda, tapa, medkit, battery, food):
    part(partfn)
# Proyección métrica por cara dominante. La pátina usa un mosaico de 62 cm.
for obj in bpy.context.scene.objects:
    me = obj.data
    uv = me.uv_layers.new(name="patina")
    # Desgaste en aristas y depósitos oscuros en las bases sin otra textura.
    rgb = me.color_attributes.active_color
    for f in me.polygons:
        if obj.name in ["portico", "rueda", "tapa"]:
            for li in f.loop_indices:
                a = me.vertices[me.loops[li].vertex_index].co
                k = 0.69 + 0.09 * sin(11 * a.x + 3 * a.z) + 0.055 * cos(31 * a.z)
                if obj.name == "portico" and a.z < 0.3:
                    k *= 0.66
                if f.normal.z > 0.52:
                    k += 0.34
                old = rgb.data[li].color
                rgb.data[li].color = (*[k * v for v in old[:3]], 1)
        axes = sorted(range(3), key=lambda j: abs(f.normal[j]))[:2]
        u, v = sorted(axes)
        for i in f.loop_indices:
            x = me.vertices[me.loops[i].vertex_index].co
            uv.data[i].uv = (x[u] / 0.62, x[v] / 0.62)
bpy.ops.export_scene.gltf(
    filepath=str(t.out / "torno.glb"),
    export_materials="NONE",
    export_normals=False,
    export_vertex_color="ACTIVE",
)


# Distinto de la entrega personal. Sólo se carga durante el porte.
def fardo():
    p(0, 0, 0, 0.444, 0.272, 0.31, oak, b=0.027)
    for s in [-1, 1]:
        p(0.137 * s, 0, 0, 0.049, 0.289, 0.332, ink)
        p(0.137 * s, 0, 0.176, 0.052, 0.061, 0.022, bronze)
        p(0.225 * s, -0.022, 0, 0.032, 0.06, 0.127, cedar)
    p(0, 0, 0.161, 0.104, 0.104, 0.02, linen, pi / 4)
    coin(0, 0, 0.176, 0.046, rust, 8)


def brann():
    fardo()
    for j in [-1, 0, 1]:
        p(j * 0.128, 0.178, 0, 0.117, 0.086, 0.224, iron, b=0.014)
    p(-0.061, 0.25, 0, 0.42, 0.032, 0.037, oak, 0.037, b=0)
    p(0.118, 0.254, 0, 0.073, 0.073, 0.187, rim, b=0.014)


def mara():
    fardo()
    for j in [-1, 0, 1]:
        coin(j * 0.124, 0.197, 0.012, 0.059, linen, 9, 0.119)
        coin(j * 0.124, 0.197, 0.132, 0.022, oak, 7, 0.003)
        turn(j * 0.126, 0.135, -0.079, [(0, 0.042), (0.116, 0.042), (0.14, 0.02), (0.173, 0.02)], jade, 7)
        turn(j * 0.126, 0.301, -0.079, [(0, 0.025), (0.032, 0.025)], bronze, 6)


def silas():
    fardo()
    # Protección de cuero curvado con dos cinchas
    for j in [-1, 1]:
        arc(0.089 * j, 0.14, 0, 0.079, 0.014, 0.249, cedar, 0, pi, 9)
        for z in [-0.076, 0.076]:
            arc(0.089 * j, 0.14, z, 0.09, 0.009, 0.027, bronze, 0, pi, 8)


def teo():
    fardo()
    for j in [-1, 0, 1]:
        turn(
            j * 0.12,
            0.137,
            0.018,
            [(0, 0.05), (0.111, 0.051), (0.14, 0.022), (0.16, 0.031)],
            oak if j else jade,
            7,
        )
        turn(j * 0.12, 0.187, 0.018, [(0, 0.053), (0.023, 0.054)], linen, 7)


bpy.ops.wm.read_factory_settings(use_empty=True)
for fn in [fardo, brann, mara, silas, teo]:
    part(fn)
bpy.ops.export_scene.gltf(
    filepath=str(t.out / "fardo.glb"),
    export_materials="NONE",
    export_normals=False,
    export_vertex_color="ACTIVE",
)

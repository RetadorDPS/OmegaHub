import sys, json, numpy as np
from PIL import Image, ImageDraw
J = json.load(open(sys.argv[1])); S = np.load(sys.argv[1] + '.npy')
EDGES = [('pelvis','spine_01'),('spine_01','spine_02'),('spine_02','spine_03'),('spine_03','neck_01'),('neck_01','Head')]
for s in ['_l','_r']:
    EDGES += [('spine_03','clavicle'+s),('clavicle'+s,'upperarm'+s),('upperarm'+s,'lowerarm'+s),('lowerarm'+s,'hand'+s),('hand'+s,'tip'+s),
              ('pelvis','thigh'+s),('thigh'+s,'calf'+s),('calf'+s,'foot'+s),('foot'+s,'ball'+s),('ball'+s,'ball_leaf'+s)]
def view(ax, y0, y1, x0, x1, S_):
    W = 700; sc = W / (x1 - x0); H = int((y1 - y0) * sc)
    im = np.full((H, W, 3), 255, np.uint8)
    u = ((S_[:, ax] - x0) * sc).astype(int); v = ((y1 - S_[:, 1]) * sc).astype(int)
    m = (u >= 0) & (u < W) & (v >= 0) & (v < H); im[v[m], u[m]] = (150, 150, 150)
    img = Image.fromarray(im); d = ImageDraw.Draw(img)
    P = lambda p: ((p[ax] - x0) * sc, (y1 - p[1]) * sc)
    for a, b in EDGES:
        if a in J and b in J: d.line([P(J[a]), P(J[b])], fill=(220, 0, 0), width=2)
    for k, p in J.items():
        if len(p) == 3 and not k.startswith(('palm', 'hand_c')):
            x, y = P(p); d.ellipse([x - 4, y - 4, x + 4, y + 4], outline=(0, 0, 200), width=2)
    return img
full = [view(0, -0.01, 1.0, -0.5, 0.5, S), view(2, -0.01, 1.0, -0.5, 0.5, S)]
L = S[S[:, 0] > 0]
arm = [view(0, 0.33, 0.85, 0.0, 0.3, L), view(2, 0.33, 0.85, -0.15, 0.15, L)]
out = Image.new('RGB', (sum(i.width for i in full + arm), max(i.height for i in full + arm)), 'white')
x = 0
for i in full + arm: out.paste(i, (x, 0)); x += i.width
out.save(sys.argv[2])

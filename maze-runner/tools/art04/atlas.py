"""Atlas PBR 4x4. Rojo oclusión, verde rugosidad, azul metalicidad. UV con margen de 4 px."""
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw
r=np.random.default_rng(411)
n=256
y,x=np.indices((n,n))
def noise(s):
 a=gaussian_filter(r.normal(size=x.shape),s,mode='wrap')
 return a/a.std()
fine,grain,cloud,earth=noise(.65),noise(2),noise(7),noise(18)
wear=np.maximum(0,cloud-.71)*np.abs(grain)
slope=np.sin(.14*x+.65*cloud+1.6*earth)
wave=np.sin(.75*y+.94*cloud+np.floor(x/16)*np.pi)+np.cos(x*np.pi/8)
weave=np.sin(x*np.pi/2)*np.cos(y*np.pi/2)
rim=np.abs(np.cos(x*np.pi/16)*np.cos(y*np.pi/16))**7
fur=np.sin(x*1.14+.59*cloud+earth)+.3*fine
rows=[(.13*grain+.05*fine-wear,.34,.88),(rim+.04*grain-.48*wear,.38,.84),
 (.28*fine+.17*grain,.7,.01),(.32*weave+.17*fine,.88,0),(.49*slope+.13*fine,.74,0),
 (.09*slope+.2*grain,.59,.02),(.98*cloud+.22*fine+.5*grain,.92,0),(.06*cloud,.21,.23),
 (.51*wave+.06*fine,.54,.07),(.09*fine,.73,0),(.44*fur,.91,0),
 (wear+.21*grain,.79,.38),(.4*cloud+.35*grain+.26*fine,.92,0),(.75*earth+.41*grain+.3*fine,.58,0),
 (.62*slope+.23*cloud,.84,.03),(.13*grain+.15*fine,.65,.1)]
normal=np.zeros((4*n,4*n,3))
orm=normal.copy()
for i,(h,rough,metal) in enumerate(rows):
 a,b=np.gradient(h)
 v=np.stack([-b,-a,np.ones_like(h)],-1)
 cut=np.s_[i//4*n:(i//4+1)*n,i%4*n:(i%4+1)*n]
 normal[cut]=.5+.5*v/np.linalg.norm(v,axis=-1,keepdims=True)
 orm[cut]=np.stack([1-.33*np.maximum(0,gaussian_filter(h,3)-h)-.05*np.abs(earth),rough+.047*cloud+.08*wear,metal*np.ones_like(h)],-1)
for name,a in [('relieve',normal),('orm',orm)]:
 Image.fromarray(np.uint8(255*np.clip(a,0,1))).save('art04/'+name+'.webp',quality=93)
im=Image.new('L',(128,256))
d=ImageDraw.Draw(im)
for _ in range(160):
 x=r.normal(64,23)
 t=r.uniform(.62,1)
 d.line([(x*(1-i*.065)+4.2*i+6*np.sin(i*.35+x*.06),i*25*t) for i in range(11)],int(r.integers(93,255)),int(r.integers(1,4)))
im.save('art04/fibras.png')

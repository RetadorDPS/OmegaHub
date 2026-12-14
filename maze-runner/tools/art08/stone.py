"""Losa y sillar de Umbría. Horneado periódico de albedo y campo de normales."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

out=Path('umbria')
N=1024
y,x=np.indices((N,N),dtype='f')
rng=np.random.default_rng(8149)

def noise(n):
    v=rng.standard_normal((n,n),dtype='f')
    return map_coordinates(v,[y*(n/N),x*(n/N)],order=3,mode='grid-wrap')

def sat(x):return np.clip(x,0,1)

def blocks(name, rows):
    long,mid,grain,rough,fine=[noise(k) for k in (7,23,98,220,512)]
    scale=9/rows
    u=(x+scale*(2*noise(17)+1.2*noise(48)+.65*noise(112)+.47*fine))%N
    v=(y+scale*(1.9*noise(17)+noise(56)+.61*noise(108)+.5*rough))%N
    edges=np.cumsum(rng.uniform(.72,1.22,rows))
    edges=np.r_[0,edges*N/edges[-1]]
    dist=np.zeros_like(x); stain=dist.copy(); tint=dist.copy(); crack=dist.copy()
    for r in range(rows):
        sel=(v>=edges[r])&(v<edges[r+1])
        a=u[sel]; b=v[sel]-edges[r]
        h=edges[r+1]-edges[r]
        w=np.cumsum(rng.uniform(.58,1.48,int(rows*.68+rng.uniform(-1,1))))
        cuts=np.r_[0,w*N/w[-1]]
        a=(a+float(rng.random())*N)%N
        col=np.searchsorted(cuts,a,side='right')-1
        left=a-cuts[col]; right=cuts[col+1]-a
        dx=np.minimum(left,right); dy=np.minimum(b,h-b)
        radius=rng.uniform(3,14,len(cuts))[col]*scale
        dist[sel]=np.minimum(np.minimum(dx,dy),(dx+dy-radius*.65)*.71)
        stain[sel]=rng.uniform(.83,1.16,len(cuts))[col]+(left-right)*.00031
        tint[sel]=rng.uniform(-1,1,len(cuts))[col]
        line=abs(left-b*.38-7*mid[sel]-3*grain[sel]-rough[sel]*1.3-7)
        crack[sel]=sat(1-line*.68)*sat(2-b/(h*.35))*rng.choice([0,0,0,1],len(cuts))[col]
    pits=sat((.67*grain+.39*rough+.29*fine-1.08)*1.8)
    d=dist/scale-1.2-pits*1.6-sat((rough*.57+mid-1.06))*1.6
    ramp=sat(d/6.1)
    height=(1-(1-ramp)**2)*6.8*scale+stain*4+mid*.59+grain*.36+rough*.18+fine*.085-pits*1.4-crack*1.8
    relief=gaussian_filter(height,.69,mode='wrap')
    vx=(np.roll(relief,1,1)-np.roll(relief,-1,1))*.68
    vy=(np.roll(relief,-1,0)-np.roll(relief,1,0))*.68
    norm=np.sqrt(vx*vx+vy*vy+1)
    moss=sat((.8*long+.7*mid+grain*.42+rough*.35-1)*.86+.7*(1-ramp))
    ao=(.35+.65*sat((d+1)/4.3)**.64)*(.85+.15*sat(d/13))
    alb=ao*stain*(1+.059*long+.062*mid+.048*grain+.038*fine+.035*rough+.036*rng.standard_normal(x.shape)-.27*pits-.42*crack+.18*sat(1-abs(d-4)*.36))
    base=[157,143,122] if name=='sillar' else [171,152,125]
    layers=[alb*(base[i]+[8,1,-5][i]*tint) for i in range(3)]
    def write(k,img):
        Image.fromarray(np.stack(img,axis=-1).clip(0,255).astype('uint8')).save(out/k,quality=91,method=6)
    write(name+'.webp',layers)
    write(name+'-n.webp',[(1+vx/norm)*127.5,(1+vy/norm)*127.5,moss*255])

blocks('sillar',7)
blocks('losa',11)


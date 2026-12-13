"""blender -b -t 2 -P tools/lab-tree.py — aliso torcido, paleta por vértice."""
import bpy, math, random, os
from mathutils import Vector
from math import cos,sin,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(127)
R=random.uniform
parts=[([],[],[]) for _ in range(2)]
def add(k,v,f,c):
    verts,faces,colors=parts[k]
    faces.extend([[len(verts)+j for j in face] for face in f])
    verts.extend(v)
    colors.extend(c)
def frame(d):
    x=d.orthogonal().normalized()
    return x,d.cross(x).normalized()
def leaves(p,d):
    for j in range(8):
        a=R(0,2*pi)
        q=p+Vector((cos(a)*R(.05,.75),sin(a)*R(.05,.75),R(-.2,.26)))
        u=Vector((cos(a),sin(a),R(-.85,.35)))*R(.18,.42)
        v=Vector((-sin(a),cos(a),R(-.6,.6)))*R(.068,.15)
        k=R(.3,1)*(1+q.z*.08)
        add(1,[q-u,q+v,q+u,q-v,q+Vector((0,0,.065))],[(0,3,4),(3,2,4),(2,1,4),(1,0,4)],[(k*h,k*h,k*h,1) for h in (.28,.72,1,.6,1)])
def limb(p,d,w,n):
    x,y=frame(d);v=[];f=[];c=[]
    N=8 if n>=2 else 5
    kinks=Vector((R(-1,1),R(-1,1),.3))*d.length*.18
    for i in range(5):
        h=i/4;q=p+d*h+kinks*sin(h*pi)
        for j in range(N):
            a=j*2*pi/N
            v.append(q+(x*cos(a)+y*sin(a))*w*(1-h*.65)*R(.84,1.14))
            l=R(.33,.9);c.append((l,l,l,1))
            if i:
                m=(i-1)*N+j;t=(i-1)*N+(j+1)%N
                f.append([m,t,t+N,m+N])
        if n>0 and i>1:
            for j in range(2 if n>1 else 1):
                a=(i*2.39+j*pi)+R(-.8,.8)
                limb(q,Vector((cos(a),sin(a),R(.25,1.4))).normalized()*R(.42,.79)*d.length+d*.14,w*.45,n-1)
        elif n==0 and i>=3:leaves(q,d)
    add(0,v,f,c)
limb(Vector((0,0,-.32)),Vector((.4,-.23,4.55)),.5,3)
for i in range(8):
    a=pi*i/4
    limb(Vector((0,0,.34)),Vector((1.45*cos(a),1.45*sin(a),-.56)),.24,-1)
for name,(v,f,c) in zip(['Corteza','Corona'],parts):
    m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update()
    col=m.color_attributes.new(name='COLOR_0',type='BYTE_COLOR',domain='POINT')
    for a,b in zip(col.data,c):a.color=b
    ob=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(ob)
    if name=='Corteza':
        for poly in m.polygons:poly.use_smooth=True
bpy.ops.export_scene.gltf(filepath=os.path.join(os.getcwd(),'visual-lab/aliso.glb'),export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE')
# LOD para navegadores móviles. Se conserva la bifurcación y se ensancha el follaje.
for ob in bpy.context.scene.objects:
    if ob.name=='Corona':
        v=ob.data.vertices
        for j in range(0,len(v),5):
            for k in range(4):
                v[j+k].co=v[j+4].co+(v[j+k].co-v[j+4].co)*2.3
    dec=ob.modifiers.new('Distancia','DECIMATE')
    dec.ratio=.18 if ob.name=='Corteza' else .23
bpy.ops.export_scene.gltf(filepath=os.path.join(os.getcwd(),'visual-lab/aliso-lod.glb'),export_apply=True,export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE')

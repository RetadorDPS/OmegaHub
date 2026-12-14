import * as T from '../vendor/three.module.js';
import { N, X, Z, lights, ground, clamp, floor, line, index } from './plan.js';

// Un texel de luz cada 25 cm. El canal A contiene el baño de las antorchas.
// Las paredes opacas cortan cada contribución en la preparación, fuera del bucle.
function bake() {
  const n = N * 4,
    a = new Uint8Array(n * n * 4);
  const sky = [
    [0, 6, 6, 103, 71, 41],
    [0, -16, 5.5, 50, 62, 69],
    [-15, -16, 7, 67, 81, 69],
    [-15.6, -30, 6, 37, 106, 141],
    [-26, -18, 4, 138, 76, 39],
    [15, -16, 7, 113, 158, 121],
    [15, -30, 6, 89, 116, 82],
    [0, -43, 10, 101, 63, 59],
    [0, -47, 5, 220, 124, 44],
    [0, -26, 5, 43, 65, 112],
    [14, -6, 5, 52, 79, 71],
  ];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / 4 - X,
        z = (j + 0.5) / 4 - Z,
        k = (j * n + i) * 4;
      if (!floor(x, z)) continue;
      let r = 0,
        g = 0,
        b = 0,
        w = 0;
      for (const [u, v, s, R, G, B] of sky) {
        let h = Math.max(0, 1 - ((x - u) ** 2 + (z - v) ** 2) / (s * s)) ** 2;
        r += R * h;
        g += G * h;
        b += B * h;
      }
      for (const [u, v] of lights) {
        const l = (x - u) ** 2 + (z - v) ** 2;
        if (l < 37 && line(x, z, u, v, true, true)) w += 1 / (1 + 0.24 * l) - 0.1;
      }
      a[k] = Math.min(255, r);
      a[k + 1] = Math.min(255, g);
      a[k + 2] = Math.min(255, b);
      a[k + 3] = Math.min(255, w * 259);
    }
  return grid(a, n, T.RGBAFormat);
}
function grid(a, n, fmt) {
  const t = new T.DataTexture(a, n, n, fmt);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export async function stone() {
  const images = await Promise.all(
    ['losa', 'losa-n', 'sillar', 'sillar-n'].map(async (name) => {
      const t = await new T.TextureLoader().loadAsync('umbria/' + name + '.webp');
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 4;
      return t;
    }),
  );
  const fog = grid(new Uint8Array(N * N * 4), N * 2, T.RedFormat);
  const u = {
    tiles: { value: images[0] },
    tn: { value: images[1] },
    brick: { value: images[2] },
    bn: { value: images[3] },
    radiance: { value: bake() },
    sight: { value: fog },
    hero: { value: new T.Vector3() },
    rear: { value: new T.Vector2() },
    torch: { value: new T.Vector3() },
    time: { value: 0 },
    range: { value: 19 },
    flick: { value: 1 },
  };
  const mat = new T.ShaderMaterial({
    uniforms: u,
    side: T.DoubleSide,
    vertexShader: `attribute vec3 ink; attribute float kind; attribute vec2 shift;
 varying vec3 P,C,V;varying vec2 S; varying float K;
 void main(){P=(modelMatrix*vec4(position,1.)).xyz;C=ink;K=kind;V=mat3(modelMatrix)*normal;S=shift;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader: `varying vec3 P,C,V;varying vec2 S; varying float K;
 uniform sampler2D tiles,tn,brick,bn,radiance,sight;
 uniform vec3 hero,torch;uniform vec2 rear;uniform float time,range,flick;
 void main(){
 vec3 N=normalize(V);vec2 d=P.xz-hero.xz;
 float dist=length(d),back=dot(d,rear);
 vec2 sampleAt=P.xz+S;
 // La reja y el paño cierran la visibilidad desde su cara frontal.
 if(abs(P.x)<2.05&&abs(P.z+22.85)<.23)sampleAt.y+=.62;
 if(abs(P.x+23.55)<.24&&abs(P.z+17.)<1.1)sampleAt.x+=.45;
 vec2 grid=(sampleAt+vec2(35.,56.))/72.;
 float clear=texture2D(sight,grid).r;
 if(dist>range||clear<.015)discard;
 float h=P.y-hero.y;
 // La pared próxima queda seccionada por la proyección del jugador.
 float side=abs(dot(vec2(d.y,-d.x),rear));
 float aperture=1.-smoothstep(.85,1.67,side);
 float cut=.57*back-.15+5.*(1.-aperture);
 if(K>.1 && back>.19 && h>max(.028,cut))discard;
 if(K>.1 && back>2.65 && h>.45 && h>back*.65)discard;
 if(back>1.32 && h>1. && K>2.5 && side<1.28)discard;
 vec4 light=texture2D(radiance,grid);
 float edge=(1.-smoothstep(range*.50,range,dist))*(1.-smoothstep(1.35,4.14,back+h*.48))*(1.-smoothstep(2.4,5.15,h));
 if(K>3.5 && back<0.)edge=max(edge,.73*(1.-smoothstep(11.,range,dist)));
 float shadow=smoothstep(.02,.69,clear);
 float high=1.-smoothstep(1.7,5.1,h);
 vec3 delta=torch-P;
 float near=1./(1.+.38*dot(delta,delta));
 vec3 base=C;
 vec3 sun=normalize(vec3(-.57,.82,-.22));
 float ao=1.;
 if(K<2.5){
 bool paving=K<.5;
 bool top=abs(N.y)>.68;bool east=abs(N.x)>abs(N.z);
 vec2 uv=top?vec2(P.x,-P.z):vec2(east?P.z:P.x,P.y);
 uv=uv/(paving?5.25:4.83);
 vec3 color=paving?texture2D(tiles,uv).rgb:texture2D(brick,uv).rgb;
 vec3 bump=paving?texture2D(tn,uv).rgb:texture2D(bn,uv).rgb;
 vec2 r=bump.rg*2.-1.;
 vec3 tangent=top?vec3(r.x,0.,-r.y):east?vec3(0.,r.y,r.x):vec3(r.x,r.y,0.);
 N=normalize(N+tangent*1.41);
 float moisture=clamp(bump.b*(.15+2.35*(1.-C.b)+light.g*.58),0.,.87);
 base*=mix(color,vec3(.27,.34,.15)*(.42+color.g),moisture);
 }
 if(K>2.5 && K<3.5){
   vec2 wood=vec2(P.x+P.z,P.y);
   if(abs(N.y)>.62)wood=vec2(P.x,P.z);
   vec3 grain=texture2D(tiles,wood*vec2(.127,.48)).rgb;
   base*=.43+.94*grain.r;
   ao*=.65+.35*abs(dot(N,sun));
 }
 float inc=max(0.,dot(N,normalize(delta)));
 float glow=(light.a*.63+near*.87)*flick;
 vec3 lighting=vec3(.094,.10,.118)+vec3(.22,.18,.146)*exp(-dist*.23)+light.rgb*(.82+.58*dot(N,sun))+
 vec3(1.,.61,.28)*glow*(.56+.61*inc)*(.15+.85*high);
 if(K<.5){
 vec2 ray=normalize(hero.xz-torch.xz+vec2(.0001));float s=dot(d,ray);
 float l=length(d-ray*clamp(s,0.,1.62));
 ao*=1.-.62*(1.-smoothstep(.15,.43+max(0.,s)*.09,l))*(1.-smoothstep(.35,2.1,s));
 ao*=.38+.62*smoothstep(0.,.67,dist);
 }
 // La roseta está incrustada en las losas. Sus arcos faltan donde el pavimento se ha erosionado.
 if(K<.5 && (abs(P.z+16.)<3.6||abs(P.z+43.)<5.4)){
  bool altar=P.z< -30.;
  vec2 q=vec2(P.x,P.z+(altar?43.:16.));
  float r=length(q)/(altar?1.52:1.);
  float a=atan(q.y,q.x);
  float etch=min(abs(r-2.85),abs(r-2.64));
  etch=min(etch,abs(r-1.42-.9*cos(a*6.)));
  if(etch<.037)base=mix(base,vec3(.81,.567,.216),.63*smoothstep(.14,.46,base.g));
 }
 if(K<.5&&P.x>12.&&P.z> -20.){
  float wet=1.-smoothstep(1.1,2.4,length((P.xz-vec2(15.,-16.))*vec2(.88,1.))+.16*N.x);
  base=mix(base,vec3(.088,.23,.21)+.075*sin(time*2.+P.z*23.+4.*N.z),wet*.88);
 }
 vec3 rgb=base*lighting*ao;
 if(K>3.5)rgb=base*(.88+.09*sin(time*3.+P.y));
 gl_FragColor=vec4(rgb*edge*shadow,1.);
 }`,
  });
  const explored = new Uint8Array(N * N),
    pixels = fog.image.data;
  let last = '';
  function reveal(p, range) {
    const key = [Math.round(p.x * 6), Math.round(p.z * 6), p.gate, p.secret, range].join(',');
    if (last === key) return;
    last = key;
    pixels.fill(0);
    for (let j = Math.floor((p.z + Z - range) * 2); j <= (p.z + Z + range) * 2; j++)
      for (let i = Math.floor((p.x + X - range) * 2); i <= (p.x + X + range) * 2; i++) {
        const x = (i + 0.5) / 2 - X,
          z = (j + 0.5) / 2 - Z;
        if (
          !floor(x, z) ||
          (x - p.x) ** 2 + (z - p.z) ** 2 > range ** 2 ||
          !line(p.x, p.z, x, z, p.gate, p.secret)
        )
          continue;
        explored[index(x, z)] = 1;
        pixels[j * N * 2 + i] = 255;
      }
    fog.needsUpdate = true;
  }
  return { mat, u, explored, reveal, pixels };
}

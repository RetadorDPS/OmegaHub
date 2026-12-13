// Planos de excavación. Un signo + abre roca de 6 m, el punto conserva el
// trazado original. El centro es un macizo par/par, nunca una puerta.
// No se vuelve a sortear la posición al reordenar un sector.
export const plans054 = [
  null,
  ['claustro', 'El puente de los exvotos', ['..+..','+++++','.+++.','+++++','..+..']],
  ['bastion', 'La casa de guardia', ['.+++.','.+++.','+++++','.+++.','.+++.']],
  ['soto', 'Las dos madres', ['++...','.++++','++++.','.+++.','..+++']],
  ['cripta', 'El archivo de sal', ['..+++','.+++.','.++++','.+++.','+++..']],
  ['estero', 'La lonja anegada', ['.++..','++++.','+++++','.++++','..++.']],
  ['fragua', 'El ascensor roto', ['++.+.','.++++','.+++.','++++.','.+.++']],
  ['sima', 'La garganta azul', ['...++','+++++','.+++.','.+++.','+++..']],
  ['cenit', 'El eclipse de bronce', ['.+++.','+++++','+++++','+++++','.+++.']],
];

export function layout054(resume,solo){
 return solo && (!resume || (resume.wx?.art053===true && resume.wx?.courts===1)) ? 1:0;
}
function choose(w,b,T,D){
 const [id,name,plan]=plans054[b.sector];
 let winner=null,score=-Infinity;
 for(let z=b.y0+4*D+D/2;z<b.y0+b.h-3*D;z+=2*D)
 for(let x=b.x0+4*D+D/2;x<b.x0+b.w-3*D;x+=2*D){
  const c=w.cliffRect;
  if(c && x+17>=c.x0 && x-17<c.x1 && z+17>=c.y0 && z-17<c.y1)continue;
  if(w.pk.near(0,x-10,z-10,x+10,z+10).length)continue;
  if(w.doors.some(d=>Math.hypot(d.x+3-x,d.y+3-z)<24))continue;
  let ok=true, gain=0;
  const cells=[];
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
    const u=x+i*D,v=z+j*D, k=(v-3)*w.W+u-3, l=(v-3)/D*w.lw+(u-3)/D;
    if(w.lgrid[0][l]!==T.WALL && w.lgrid[0][l]!==T.FLOOR)ok=false;
    if(plan[j+2][i+2]!=='+')continue;
    if(w.lgrid[0][l]===T.WALL)gain++;
    cells.push({k,l});
    for(let a=0;a<D && ok;a++)for(let h=0;h<D;h++){
      const n=k+a*w.W+h, t=w.grid[0][n];
      if((t!==T.WALL&&t!==T.FLOOR)||w.region[0][n]!==b.sector||w.ex?.mask?.[0]?.[n]){ok=false;break}
    }
  }
  if(!ok||w.grid[0][z*w.W+x]!==T.WALL)continue;
  const salt=((Math.imul(x,17093)^Math.imul(z,516011)^w.seed)>>>0)/4294967296;
  const distance=b.sector===1?Math.min(...w.doors.filter(d=>d.glade).map(d=>Math.hypot(d.x-x,d.y-z))):0;
  const rank=gain +salt-distance*.045 -w.pk.near(0,x-16,z-16,x+16,z+16).length*2;
  if(rank>score){
    score=rank;
    winner={id:'r01.s0'+b.sector+'.'+id,kind:id,name,sid:b.sector,x,z,cells,gain,parts:[]};
  }
 }
 return winner;
}
export function excavate(w,r,T,D){
 for(const {k,l} of r.cells){
   if(w.lgrid[0][l]===T.WALL)w.lgrid[0][l]=T.FLOOR;
   for(let j=0;j<D;j++)for(let i=0;i<D;i++){
     const n=k+j*w.W+i;
     if(w.grid[0][n]===T.WALL)w.grid[0][n]=T.FLOOR;
   }
 }
}
function volumes(w,r){
 const piece=(type,x,z,width,depth,h,extra={})=>{
   const a=w.pk._add({site:r.id, f:0, k:h<=1.1?'low':'plat',style:type,b:r.kind,climb:0,x0:r.x+x-width/2,x1:r.x+x+width/2,y0:r.z+z-depth/2,y1:r.z+z+depth/2,h,...extra});
   r.parts.push(a);
 };
 const pillar=(x,z,h,w=1.36,type='pilar')=>piece(type,x,z,w,w,h);
 // El desnivel se sube con MOVE.step. Hay un cruce libre bajo el tablero.
 if(r.sid===1||r.sid===2){
   const axis=r.sid===1;
   const step=(x,width,h,extra)=>axis?piece('grada',x,-3,width,2.38,h,extra):piece('grada',-3,x,2.38,width,h,extra);
   step(0,4,3.24,{under:2.77});
   for(const a of [-1,1]){
     for(let i=0;i<8;i++)step(a*(2+.602*(i+.5)),.602, (8-i)*.36);
     for(const b of [-1,1])axis?pillar(a*2.7,-3+b*1.82,5.98,.84):pillar(-3+b*1.82,a*2.7,6.6,.84);
   }
 }
 switch(r.sid){
 case 1:
  for(const x of [-7.65,7.65])for(const z of [-7.6,2.4,7.6])pillar(x,z,7.3);
  for(const x of [-2.7,2.7])pillar(x,3,6.25,1.26);
  piece('tumba',3,-7.65,3,1.42,.84);
  break;
 case 2:
  for(const x of [3.1,8.7])for(const z of [-3.1,3.1])pillar(x,z,10.6,2.5,'torre');
  piece('baluarte',3,7.46,3.64,1.45,2.55,{climb:15});break;
 case 3:
  pillar(-3.45,2.64,16,2.78,'tejo');pillar(3.21,-3.15,18,3.2,'tejo');
  pillar(-7.52,-3.57,6,1.33,'tocón');
  piece('caido',2.92,3.1,3.72,.88,.92);break;
 case 4:
  for(const x of [-3.13,3.13])for(const z of [-7.55,-2.61,2.61,7.55])pillar(x,z,5.95,1.18,'nicho');
  piece('tumba',-7.5,-3.18,1.8,3.56,1);break;
 case 5:
  for(const x of [-4.56,-1.44,1.44,4.56])for(const z of [-4.59,-1.41])pillar(x,z,4.32,.37,'poste');
  for(const x of [-7.6,7.4])pillar(x,2.92,8,1.8,'mangle');
  piece('tarima',-3,-3,3.96,3.94,.37);
  piece('tarima',3,-3,3.96,3.94,.36);break;
 case 6:
  for(const x of [-3.2,3.2])pillar(x,-3.45,9,3.21,'horno');
  piece('baluarte',-3,3.8,3,1.78,2.25,{climb:15});break;
 case 7:
  for(const [x,z,d,h] of [[-3.52,-3.35,2.72,10],[3.49,3.24,2.43,11],[-7.55,2.36,1.71,7],[7.52,-3.65,1.71,9]])pillar(x,z,h,d,'aguja');
  piece('cornisa',-3.05,3,3.37,2.85,2.52,{climb:15});break;
 case 8:
  for(const x of [-3,3])for(const z of [-3,3])pillar(x,z,7.8,1.58,'obelisco');
  for(const x of [-8,8])for(const z of [-8,8])pillar(x,z,11,1.54);
  piece('tumba',-3,-7.47,3.43,1.31,1.02);
 }
}
export function buildCourts(w,T,D){
 const rooms=[];
 for(const b of w.blocks){
  if(!b.sector)continue;
  const room=choose(w,b,T,D);
  if(!room)continue;
  excavate(w,room,T,D);
  volumes(w,room);
  rooms.push(room);
 }
 w.pk.stats.feats=w.pk.feats.length;
 return rooms;
}

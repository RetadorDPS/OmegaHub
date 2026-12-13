import {chromium} from 'playwright-core';
import {World} from '../../src/world.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out=process.env.OUT054||'docs/codex/arte-05/lote4/';
fs.mkdirSync(out,{recursive:true});
const before=process.argv.includes('--antes'),only=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const base=before?'antes-':'', seed=4242;
const w=new World(seed,true,1),legacy=new World(seed);
const shots={area:[187,199,.35,.09,0]};
for(const r of w.courts.slice().sort((a,b)=>a.sid-b.sid)){
 const u=[-6,6].find(a=>!legacy.circleBlocked(0,r.x+a,r.z+6,.38));
 assert.ok(u);
 shots[r.kind]=[r.x+u,r.z+6,Math.atan2(-7,-u),.23,0];
}
if(!before)for(const r of w.courts){
 const extra={
 1:['bajo',0,2,-Math.PI/2,.12,0],
 2:['adarve',-3,1,-.9,.26,3.24],
 3:['copas',4,7,-2.16,.52,0],
 4:['nave',0,6,-Math.PI/2,.16,0],
 5:['lonja',0,7,-1.62,.08,0],
 6:['horno',0,4,-1.56,.31,0],
 7:['veta',-2,7,-1.36,.18,0],
 8:['oculo',0,5,-1.56,.52,0]
 }[r.sid];const [key,x,y,...p]=extra;shots[key]=[r.x+x,r.z+y,...p];
}
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1280,height:768},serviceWorkers:'block'});
 page.setDefaultTimeout(200000);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('console',m=>{if(/THREE|Error|WebGL:/.test(m.text()))console.log(m.text().slice(0,200))});
 await page.route(/googleapis|gstatic|supabase/,q=>q.abort());
 await page.goto('http://127.0.0.1:'+(before?8454:8010)+'/index.html?diagnostico05=1');
 await page.waitForFunction(()=>window.__maze?.diagnostico05);
 await page.evaluate(async seed=>{
 const g=__maze.game;
 await g.startRun({name:'Atalaya',seedMode:'manual',seed,quality:1,difficulty:'normal',sound:false,cls:'guerrero'});
 g.skipIntro(true);g.pause();g.isNight=false;g.cycleT=250;g.player.flashOn=false;
 const r=g.renderer,render=r.render.bind(r);
 r.render=()=>{};
 window.draw54=()=>{r._dt=.04;render(g)};
 draw54();
 },seed);
 await page.waitForFunction(()=>['brann','silas','mara','teo'].every(id=>__maze.game.renderer.vendorModels.get(id).g.userData.face05));
 const file=out+base+'vistas.json', rows=only.length&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
 for(const [name,pose]of Object.entries(shots)){
 if(only.length&&!only.includes(name))continue;
 await page.evaluate(([x,y,dir,pitch,z])=>{
 const g=__maze.game,r=g.renderer;
 Object.assign(g.player,{x,y,dir,pitch,z,body:dir,floor:0,crouch:false,vz:0});
 if(g.world.circleBlocked(0,x,y,.25)&&!z)throw Error('Punto ocupado '+[x,y]);
 r._camZ=z;r._camPos=null;
 draw54();for(let i=0;i<5;i++)r.pk3d?.update(g,1,r.camera);draw54();
 },pose);
 await page.waitForTimeout(380);
 const [jpg,stats]=await page.evaluate(()=>{
 const g=__maze.game,r=g.renderer;draw54();
 return [r.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1],{...r.frameInfo,camera:r.camera.position.toArray(),...r.courts?.stats}];
 });
 fs.writeFileSync(out+base+name+'.jpg',Buffer.from(jpg,'base64'));
 rows[name]={pose,...stats};fs.writeFileSync(file,JSON.stringify(rows,null,2));console.log(name,stats.calls,stats.tris);
 }
 if(!before&&process.argv.includes('--andar')){
 const tests=await page.evaluate(async()=>{
 const g=__maze.game,p=g.player,L=g.world.pk,i=g.input;
 const {snapshot,restoreRun}=await import('./src/save.js');
 const data=JSON.parse(JSON.stringify(snapshot(g,'lote4')));restoreRun(g,data);
 const trials=[];
 for(const a of g.world.courts){
 const course=[['cruce',0,7.85,-Math.PI/2]];
 if(a.sid<=2)course.push(a.sid===1?['puente',-8,-3,0]:['puente',-3,-8,Math.PI/2]);
 for(const [name,x,y,dir]of course){
 if(a.sid===2&&name==='cruce')continue;
 Object.assign(p,{x:a.x+x,y:a.z+y,z:0,floor:0,dir,body:dir,pitch:0,crouch:false,vz:0,moving:false,moveAng:null,stamina:p.maxStamina});
 Object.assign(p.mv,{st:'ground',act:null,t:0,landT:0,buf:0,cd:0});
 i.keys.clear();i.moveX=0;i.moveY=-1;
 let distance=0,top=0;const path=[];
 for(let j=0;j<320&&distance<15.23;j++){
 p.update(1/30,i,g);g.time+=1/30;distance=(p.x-a.x-x)*Math.cos(dir)+(p.y-a.z-y)*Math.sin(dir);top=Math.max(top,p.z);
 if(j%8===0)path.push([p.x,p.y,p.z].map(q=>+q.toFixed(3)));
 }
 i.moveY=0; trials.push({sid:a.sid,name,distance,top,path});
 }
 }
 return {trials,version:data.wx.courts,restored:g.wx.save().courts};
 });
 fs.writeFileSync(out+'marcha.json',JSON.stringify(tests,null,2));
 for(const t of tests.trials)console.log(t.sid,t.name,t.distance,t.top);
 assert.equal(tests.version,1);assert.equal(tests.restored,1);
 assert.ok(tests.trials.every(t=>t.distance>15&& (t.name!=='puente'||t.top>3.2)));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}

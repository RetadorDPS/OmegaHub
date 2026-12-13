import {Kit,tau,sin,cos,oak,strap,iron,gold,bone,gem,dark} from './taller.js'
export function loot(i,q,rarity=0){
 const k=new Kit(q),metal=[iron,gold,[1,0xffd68c]][rarity],jewel=[bone,gem,[7,0xea7749]][rarity]
 const turned=(rows,m,x=0,z=0,n=12)=>k.flow(rows.map(([h,r])=>[x,h,z,r]),m,n)
 if(i===0){
 for(let a=0;a<8;a++){
 let x=a*.088-.35
 k.plate([[-.21,0],[.21,0],[.21,.29],[.16,.39],[.08,.44],[-.08,.44],[-.16,.39],[-.21,.29]],x,.08,a===1||a===6?metal:oak,.004).rotateY(1.571)
 }
 for(let h of [.03,.28])k.cord([[-.35,h,.213],[.35,h,.213]],.017,metal)
 for(let x of [-.22,.22])for(let y of [.09,.24,.31])k.stone([x,y,.218],[.013,.013,.009],gold,0)
 k.plate([[-.053,.32],[.053,.32],[.045,.17],[0,.14],[-.045,.17]],.221,.019,metal)
 k.clasp(0,.239,.24,.035,jewel)
 }else if(i===1){
 turned([[0,.001],[.013,.126],[.081,.157],[.202,.113],[.252,.051],[.299,.093],[.281,.051]],strap)
 k.ring([0,.251,0],.067,.012,metal,'y')
 for(let s of [-1,1])k.cord([[s*.04,.25,.055],[s*.07,.18,.107],[s*.046,.11,.159]],.006,bone)
 }else if(i===2){
 for(let a=0;a<9;a++){
 let x=a<6?0:.1,z=a<6?0:.064,y=a%6*.013
 turned([[y,0],[y,.05],[y+.011,.05],[y+.011,0]],gold,x,z)
 k.ring([x,y+.011,z],.041,.003,metal,'y')
 k.stone([x,y+.012,z],[.021,.003,.021],metal,0)
 }
 }else if(i===3||i===5){
 if(i===5)k.stone([0,.06,0],[.19,.1,.152],[6,0x4f4747])
 for(let l=0;l<(i===5?9:1);l++)turned([[0,.001],[.13,.061],[.18,.05],[.25,.001]],i===5&&l%2?gem:[7,0x9158ed],0,0,6).rotateZ(l?1.06:.13).rotateY(l*2.39).translate(0,i===5?.09:0,0)
 }else if(i===4){
 turned([[0,.001],[.01,.076],[.09,.126],[.16,.1],[.21,.042],[.28,.042],[.28,.001]],[7,0x8e133b],0,0,18)
 turned([[.23,.053],[.267,.056],[.269,.042],[.31,.044],[.31,0]],oak)
 for(let y of [.025,.117,.235])k.ring([0,y,0],y>.2?.049:y>.1?.119:.093,.009,metal,'y')
 k.clasp(0,.117,.122,.025,jewel)
 }else if(i===6){
 for(let l=0;l<3;l++){
 const x=.096*l,h=.14+.052*sin(4*l)
 turned([[0,.035],[h,.02]],bone,x)
 turned([[h-.032,.02],[h-.044,.078],[h,.065],[h+.032,.031],[h+.041,0]],[9,0xc45c1c],x)
 }
 }else if(i===7){
 for(let l=1;l<4;l++)k.ring([0,.2,0],l*.056,.009,metal).rotateY(.7*l)
 k.clasp(0,.2,0,.048,gem)
 k.ring([0,.38,0],.025,.007,gold)
 }else if(i===8){
 turned([[0,.01],[.014,.024],[.54,.02]],oak)
 k.flow([[-.24,.4,0,.001],[-.1,.481,0,.032],[0,.49,0,.053],[.18,.437,0,.017],[.23,.395,0,.001]],metal)
 }else if(i===9){
 for(let l=0;l<25;l++)k.ring([0,0,0],.079,.012,[3,0xa13d28]).rotateY(l*2.4).rotateX(l*.45).translate(0,.09,0)
 }else{
 k.stone([0,.089,0],[.184,.089,.111],[9,0xc17b35],3)
 for(let x of [-.084,0,.084])k.cord([[x-.012,.128,.081],[x,.173,0],[x+.017,.128,-.081]],.009,bone)
 }
 const obj=k.mesh();obj.geometry.computeBoundingBox()
 if(rarity){
 const b=obj.geometry.boundingBox,seal=new Kit(q)
 seal.clasp((b.max.x+b.min.x)/2,b.max.y*.56,b.max.z,.036, jewel)
 if(rarity===2)seal.ring([0,b.max.y*.56,b.max.z],.053,.004,gold)
 obj.add(seal.mesh())
 }
 return obj
}

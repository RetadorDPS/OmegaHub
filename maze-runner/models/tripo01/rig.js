import * as T from '../../vendor/three.module.js';

// Ensayo local, un GLB por cuerpo. Los modelos miran a +Z.
export function articular(source, name, sword) {
  const armor = name === 'Marea', slim = name === 'Iria';
  const geometry = source.geometry.clone(), pos = geometry.attributes.position;
  const bones = [], joints = new Uint16Array(pos.count*4), weights = new Float32Array(pos.count*4);
  function bone(label,parent,x,y,z=0){
    const b = new T.Bone();
    b.name=label;
    b.position.set(x,y,z);
    if(parent){ b.position.sub(parent.userData.rest); parent.add(b); }
    b.userData.rest=new T.Vector3(x,y,z);
    b.userData.index=bones.length;
    bones.push(b);
    return b;
  }
  const hip=bone('Hips',null,0,.49), spine=bone('Spine',hip,0,.56);
  const chest=bone('Chest',spine,0,.67), head=bone('Head',chest,0,.803);
  const sides=[-1,1].map(s=>{
    const id=s<0?'Right':'Left';
    const arm=bone(id+'Arm',chest,s*(slim?.096:.11),.735);
    const elbow=bone(id+'ForeArm',arm,s*(armor?.165:slim?.135:.145),armor?.63:.60,-.01);
    const hand=bone(id+'Hand',elbow,s*(armor?.207:.184),armor?.515:.463,.012);
    const thigh=bone(id+'UpLeg',hip,s*.057,.475);
    const knee=bone(id+'Leg',thigh,s*(armor?.092:.08),.265,-.005);
    const foot=bone(id+'Foot',knee,s*(armor?.112:.09),.065,-.02);
    return {arm,elbow,hand,thigh,knee,foot};
  });
  const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
  for(let i=0;i<pos.count;i++){
    const x=Math.abs(pos.getX(i)), y=pos.getY(i);
    const {arm,elbow,hand,thigh,knee,foot}=sides[+(pos.getX(i)>0)];
    let a,b,w;
    const edge=armor ? .151-.31*Math.max(0,y-.51) : .129-.235*Math.max(0,y-.465)-(slim?.004:0);
    if(y>(armor?.396:.345) && y<.823 && x>Math.max(slim?.078:.087,edge)){
      if(y>.68){ a=arm;b=chest;w=Math.max(smooth(y,.727,.82),1-smooth(x,slim?.076:.088,slim?.113:.135)); }
      else if(y>(armor?.57:.534)){ a=elbow;b=arm;w=smooth(y,armor?.59:.56,armor?.67:.64); }
      else {a=hand;b=elbow;w=smooth(y,armor?.491:.439,armor?.54:.49);}
    } else if(y<.19){a=foot;b=knee;w=smooth(y,.04,.092);}
    else if(y<.378){a=knee;b=thigh;w=smooth(y,.215,.315);}
    else if(y<.53){a=thigh;b=hip;w=smooth(y,.397,.53);}
    else if(y<.60){a=hip;b=spine;w=smooth(y,.53,.60);}
    else if(y<.75){a=spine;b=chest;w=smooth(y,.60,.705);}
    else {a=chest;b=head;w=smooth(y,.78,.847);}
    joints[4*i]=a.userData.index;joints[4*i+1]=b.userData.index;
    weights[4*i]=1-w;weights[4*i+1]=w;
  }
  geometry.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
  const body=new T.SkinnedMesh(geometry,source.material);
  body.name=name;body.add(hip);body.bind(new T.Skeleton(bones));
  body.frustumCulled=false;
  const grip=new T.Group();
  grip.name='FraguaGrip';
  grip.position.set(-.013,-.04,.012);
  sides[0].hand.add(grip);
  const blade=sword.clone();
  blade.scale.setScalar(.68);
  blade.position.y=.856*.68;
  blade.rotation.z=Math.PI;
  grip.add(blade);
  function pose(t, pace=0, attack=0){
    const phase=t*(pace>.7?11:7), swing=Math.sin(phase)*pace;
    const hit=Math.sin(attack*Math.PI), cut=hit*Math.cos(attack*Math.PI);
    hip.position.y=.49+.002*Math.sin(t*2)+pace*.013*Math.abs(Math.sin(phase));
    hip.rotation.y=.13*swing;
    spine.rotation.x=.14*pace+.08*hit;
    chest.rotation.y=-.24*swing+1.6*cut;
    head.rotation.y=.08*swing-.6*cut;
    for(let i=0;i<2;i++){
      const s=i?1:-1, k=sides[i];
      k.thigh.rotation.x=s*swing*.75-.16*pace;
      k.knee.rotation.x=.05+pace*(.22+.83*Math.max(0,-s*Math.cos(phase)));
      k.foot.rotation.x=-.07-.2*pace;
      k.arm.rotation.z=s*.045;
      k.arm.rotation.x=i?-.56*swing:-.25+.28*swing-1.17*hit-.88*cut;
      k.elbow.rotation.x=i?-.22-.55*pace:-.48-.18*pace-.3*hit;
    }
    grip.rotation.set(1.58+.93*hit,.075+1.14*cut,-.10-.44*hit,'YXZ');
  }
  pose(0);
  return {body,grip,pose};
}

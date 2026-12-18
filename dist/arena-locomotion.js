// Heliac motion controller: visible displacement drives the gait. The combat
// simulation owns his root, hitbox, floor height, shots, and response timing.
import {Quaternion,Vector3} from './vendor/three.module.min.js';

const PI=Math.PI, TAU=2*PI, STRIDE=2.56, CONTACT=.354;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const mod=(x,y)=>(x%y+y)%y;
const lerp=(a,b,u)=>a+(b-a)*u;
const fade=(dt,hz)=>1-Math.exp(-dt*hz);
const restZ=[-.137,.160];
const names=['R','L'];
const tip=[new Vector3(-.036,-.394,.055),new Vector3(.036,-.394,.055)];

export function createLocomotion(){
  return {
    scene:null,t:-1,x:0,face:1,wasGrounded:true,mode:'stand',cycle:0,
    drive:0,velocity:0,land:9,fall:0,stop:9,stopFoot:0,advance:0,
    hold:[{z:0,y:0},{z:0,y:0}],
    foot:[{z:0,y:0},{z:0,y:0}],plant:[true,true],
    scratch:{d:new Vector3(),n:new Vector3(),elbow:new Vector3(),bone:new Vector3(),cast:new Vector3(),
      q1:new Quaternion(),q2:new Quaternion(),qi:new Quaternion(),basis:new Quaternion()}
  };
}

// Analytic stance travels backward in root space at exactly the same rate as
// the gameplay root advances: their world-space X terms cancel. Lift and return
// use a Hermite swing with the same endpoint velocity, avoiding a hard snap.
export function sampleStride(cycle,side=0){
  const q=mod(cycle+side*.5,1);
  if(q<CONTACT)return {z:STRIDE*(CONTACT*.5-q),y:0,ground:true};
  const u=(q-CONTACT)/(1-CONTACT),u2=u*u,u3=u2*u;
  const a=STRIDE*CONTACT*.5,k=-STRIDE*(1-CONTACT);
  const z= -a*(2*u3-3*u2+1)+a*(-2*u3+3*u2)+k*((u3-2*u2+u)+(u3-u2));
  return {z,y:.268*Math.sin(PI*u)**1.55,ground:false};
}

function twoBones(thigh,shin,end,x,y,z,g){
  const {d,n,elbow,bone,cast,q1,q2,qi}=g;
  const a=shin.position.length(),b=end.length();
  if(a<.01||b<.01)return;
  d.set(x,y,z).sub(thigh.position);
  const L=d.length();if(L<.01)return;
  d.multiplyScalar(1/L);
  const len=clamp(L,Math.abs(a-b)+.005,a+b-.008);
  // The knees face forward, even though the feet cross or face the camera.
  n.set(0,.02,1).addScaledVector(d,-(.02*d.y+d.z)).normalize();
  if(n.lengthSq()<.01)n.set(1,0,0).addScaledVector(d,-d.x).normalize();
  const across=(a*a+len*len-b*b)/(2*len);
  elbow.copy(d).multiplyScalar(across).addScaledVector(n,Math.sqrt(Math.max(0,a*a-across*across)));
  q1.setFromUnitVectors(bone.copy(shin.position).normalize(),cast.copy(elbow).normalize());
  qi.copy(q1).invert();
  cast.copy(d).multiplyScalar(len).sub(elbow).applyQuaternion(qi).normalize();
  q2.setFromUnitVectors(bone.copy(end).normalize(),cast);
  thigh.quaternion.copy(q1);shin.quaternion.copy(q2);
}

function update(g,s){
  const p=s.player,clock=s.clock||0,direction=Math.sin(p.yaw||0)<0?-1:1;
  const fresh=g.scene!==s||clock+1e-7<g.t||Math.abs(p.x-g.x)>3.5;
  if(fresh){
    g.scene=s;g.t=clock;g.x=p.x;g.face=direction;g.wasGrounded=!!p.grounded;g.mode='stand';
    g.cycle=0;g.drive=0;g.velocity=0;g.land=9;g.stop=9;g.fall=0;g.advance=0;
    for(let i=0;i<2;i++){g.foot[i].z=restZ[i];g.foot[i].y=0;g.plant[i]=true;}
  }
  const dt=clamp(clock-g.t,0,.12);
  if(dt<=1e-7&&!fresh)return;
  const moved=p.x-g.x,lastDir=g.face,speed=dt>1e-7?moved/dt:0;
  const cast=p.advancedMove?.kind==='mana', locomotor=p.hp>0&&!p.stun&&!p.dashLeft&&
    (!p.advancedMove||cast)&&!p.slam&&!p.charging&&
    (p.pose==='run'||p.pose==='idle'||p.pose==='jump'||cast);
  const moving=locomotor&&p.grounded&&!cast&&p.pose==='run'&&Math.abs(speed)>.09;
  const mode=!locomotor?'attack':!p.grounded?'air':moving?'run':'stand';
  if(mode==='air')g.fall=Math.min(g.wasGrounded?0:g.fall,Number.isFinite(p.vy)?p.vy:0);
  if(p.grounded&&!g.wasGrounded&&locomotor){g.land=0;}
  if(p.grounded)g.land+=dt;

  if(mode==='run'){
    if(g.mode!=='run'||lastDir!==direction){
      // From stillness or a turn, start with one stance foot and one lifting.
      // Blend into travel rather than visibly switching the leg at an arbitrary time.
      g.cycle=lastDir!==direction?(mod(g.cycle,1)<.5?.06:.56):.13;
      g.drive=Math.min(g.drive,lastDir!==direction?.25:.45);
    }
    g.cycle=mod(g.cycle+Math.abs(moved)/STRIDE,1);
    g.drive=lerp(g.drive,1,fade(dt,24));g.stop=9;
    g.velocity=lerp(g.velocity,Math.abs(speed),fade(dt,17));
    for(let i=0;i<2;i++){
      const step=sampleStride(g.cycle,i);
      g.foot[i].z=lerp(restZ[i],step.z,g.drive);
      g.foot[i].y=step.y*g.drive;
      g.plant[i]=step.ground&&g.drive>.965;
    }
  }else{
    if(mode==='stand'&&(g.mode==='run'||g.mode==='air')){
      g.stop=0;g.advance=0;
      g.stopFoot=Number(g.foot[1].y<g.foot[0].y||g.foot[1].y===g.foot[0].y&&g.foot[1].z<g.foot[0].z);
      for(let i=0;i<2;i++){g.hold[i].z=g.foot[i].z;g.hold[i].y=g.foot[i].y;}
    }else if(mode==='stand'&&g.mode==='attack')g.stop=9;
    g.drive=lerp(g.drive,0,fade(dt,14));g.stop+=dt;
    g.velocity=lerp(g.velocity,0,fade(dt,15));
    if(mode==='stand'){
      g.advance+=moved*direction;
      for(let i=0;i<2;i++){
        const planted=i===g.stopFoot, start=planted?.105:0, len=planted?.135:.155;
        const u=clamp((g.stop-start)/len);
        g.foot[i].z=lerp(g.hold[i].z-g.advance,restZ[i],ease(u));
        g.foot[i].y=lerp(g.hold[i].y,0,ease(u))+Math.sin(PI*u)*(!planted?.12:.037);
        g.plant[i]=u===0&&planted||u===1;
      }
    }else {
      for(let i=0;i<2;i++){g.foot[i].z=restZ[i];g.foot[i].y=0;g.plant[i]=false;}
    }
  }
  g.face=direction;g.t=clock;g.x=p.x;g.wasGrounded=!!p.grounded;g.mode=mode;
  return true;
}

function applyArms(n,phase,driving,brake,p,reduced){
  const m=p.advancedMove;
  if(m&&m.kind!=='mana')return;
  const amount=clamp(driving+.66*brake)*(reduced?.82:1);
  for(const [i,k] of names.entries()){
    const arm=n['Arm'+k],fore=n['Forearm'+k];if(!arm||!fore)continue;
    const swing=Math.sin(phase+(i===0?0:PI))*driving;
    const armed=(p.weapon==='sword'||p.weapon==='chain')&&i===0||p.weapon==='gun'&&i===1;
    // Actor carries the weapon rather than flailing it; free arm counter-swings.
    arm.rotation.x=lerp(arm.rotation.x,armed?-.18+.43*swing+.13*brake:-.12+.72*swing-.37*brake,amount);
    arm.rotation.z=lerp(arm.rotation.z,(i===0?-1:1)*(.19+.08*brake),amount);
    fore.rotation.x=lerp(fore.rotation.x,armed?-.50-.19*swing:-.67-.38*swing,amount);
  }
}

export function applyLocomotion(g,root,n,s,reduced=false,turnWeight=null){
  if(!g||!root||!n?.Body||!n.LegL||!n.LegR||!n.ShinL||!n.ShinR)return false;
  const p=s.player;if(!p)return false;
  update(g,s);
  if(g.mode==='attack')return false;  // Existing combat poses and weapon timings are authoritative.
  const wave=g.cycle*TAU, tint=reduced?.55:1;
  const v=clamp(g.velocity/6.35), moving=clamp(g.drive)*(g.mode==='run'?1:.32);
  const brake=g.mode==='stand'?ease(g.stop/.040)*(1-ease((g.stop-.04)/.19)):0;
  const landing=Math.sin(PI*clamp(g.land/.20))*(g.land<.20?clamp(Math.abs(g.fall)/9,.3,1):0);
  const bob=.035*Math.cos(2*wave+.88)*moving*tint;
  if(g.mode==='air'){
    if(p.advancedMove)return false;
    const arc=clamp((p.vy||0)/9,-1,1);
    n.Body.rotation.x=.18+.14*v-.27*arc;n.Body.rotation.y=.12-.18*arc;
    n.Head.rotation.x=.15*arc-.08;
    n.LegR.rotation.x=-.34+.51*arc;n.LegL.rotation.x=-.80-.30*arc;
    n.ShinR.rotation.x=.71-.21*arc;n.ShinL.rotation.x=.98-.13*arc;
    n.TailR.rotation.x+=.21+.22*v;n.TailL.rotation.x+=.26+.18*v;
    return false;
  }
  const turning=turnWeight??0;
  const breath=.011*Math.sin(s.clock*3.2)*(1-moving)*tint;
  // Compression gives the stance foot room to reach: the hips stay lower
  // during quick travel, then settle upward independently of the hit box.
  n.Body.position.y=n.base-.186*moving-.108*brake-.151*landing+bob+breath-.05*turning;
  n.Body.rotation.set(.045+.258*moving*v-.22*brake+.27*landing,
    Math.cos(wave)*.215*moving*tint+.13*brake,
    -.075*Math.cos(wave-.55)*moving*tint);
  n.Head.rotation.set(-.41*n.Body.rotation.x-.07,
    -.75*n.Body.rotation.y,-.76*n.Body.rotation.z);
  applyArms(n,wave,moving,brake,p,reduced);
  for(const [i,k] of names.entries()){
    const tail=n['Tail'+k];if(!tail)continue;
    const tailWave=Math.sin(wave-.7+(i===0?0:PI));
    tail.rotation.set(.12+.85*moving*v+.26*brake+.32*landing+tailWave*.225*moving*tint,
      (i===0?-1:1)*(.10+.22*moving)+(reduced?0:.12*Math.cos(wave-.9)*moving),
      (i===0?-1:1)*(.12+.27*moving+.18*brake)+tailWave*.13*moving*tint);
  }
  const q=g.scratch; q.basis.copy(n.Body.quaternion).invert();
  const yaw=root.rotation.y,dyaw=Math.sin(yaw),cyaw=Math.cos(yaw);
  for(let i=0;i<2;i++){
    const k=names[i],foot=g.foot[i], lateral=(i===0?-1:1)*(.115+.023*brake);
    // The rig is 21° off a strict profile for silhouette readability. Solve the
    // intended horizontal offset in that root basis, not as a local-Z shortcut.
    const projected=foot.z*g.face;
    const localZ=Math.abs(dyaw)>.5?(projected-cyaw*lateral)/dyaw:foot.z;
    const f=q.cast.set(lateral,.022+foot.y*(reduced?.81:1),localZ)
      .sub(n.Body.position).applyQuaternion(q.basis);
    twoBones(n['Leg'+k],n['Shin'+k],tip[i],f.x,f.y,f.z,q);
  }
  return true;
}

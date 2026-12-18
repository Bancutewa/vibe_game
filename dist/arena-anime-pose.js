// Render-only palm choreography for the original Heliac rig. Distances are
// authored in the same world units as the rig; ArenaCore remains authoritative.
import { Quaternion, Vector3 } from './vendor/three.module.min.js';

const PI = Math.PI;
const clamp = (x, lo=0, hi=1) => Math.max(lo, Math.min(x,hi));
const ease = t => (t=clamp(t), t*t*(3-2*t));
const lerp = (a,b,u) => a+(b-a)*u;
const profiles = Object.freeze({
  mana:     {start:.09,  active:.21, beats:[0,.085,.17]},
  manaUp:   {start:.105, active:.21, beats:[0,.16]},
  manaDown: {start:.12,  active:.27, beats:[0,.12,.24]},
});
const near = (a,b,u) => a.map((v,i)=>lerp(v,b[i],u));

function castMove(p) {
  const move=p?.advancedMove;
  return p?.hp>0&&p.pose!=='hurt'&&p.pose!=='dead'&&move?.kind==='mana'&&
    Object.hasOwn(profiles,move.id)?move:null;
}

export function animeCastPoseSample(move) {
  const d=profiles[move?.id];
  if(!d)return null;
  const age=Math.max(0,move.age||0);
  const start=move.startup>0?move.startup:d.start;
  const active=move.activeTime>0?move.activeTime:d.active;
  const end=Math.max(start+active+.02, move.duration||start+active+.18);
  const release=age-start;
  const ignition=ease((release+.028)/.046);
  const weight=ease(age/(start*.55))*(1-ease((age-start-active)/(end-start-active)));
  // A brief secondary snap at each real hit repeat, rather than a time-based
  // oscillation that would present fake pulses during hold and recovery.
  let kick=0;
  for(const beat of d.beats){
    const dt=release-beat;
    if(dt>=0&&dt<.068)kick=Math.max(kick,ease((1-dt/.068))*ease((dt+.005)/.023));
  }
  return {age,release,ignition,weight,kick,phase:release<0?'charge':age<start+active?'strike':'settle'};
}

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const upperDir=V(),lowerDir=V(),axis=V(),bend=V(),elbow=V(),elbowDir=V(),target=V(),local=V();
const qUpper=new Quaternion(),qLower=new Quaternion(),inverse=new Quaternion();

// Closed-form two-bone IK. Solve in the rig's parent coordinates, keeping the
// bend in the chosen plane. Never rotate an offset or move the animated root.
function solve(upper,lower,tip,xyz,pole,weight) {
  if(!upper||!lower||!tip)return;
  const len1=lower.position.length(),len2=tip.length();
  if(len1<1e-5||len2<1e-5)return;
  axis.set(...xyz).sub(upper.position);
  const raw=axis.length();
  if(raw<1e-5)return;
  axis.multiplyScalar(1/raw);
  const d=clamp(raw,Math.abs(len1-len2)+.001,len1+len2-.006);
  bend.set(...pole).addScaledVector(axis,-bend.dot(axis));
  if(bend.lengthSq()<1e-5){
    bend.set(0,1,0).addScaledVector(axis,-axis.y);
    if(bend.lengthSq()<1e-5)bend.set(1,0,0).addScaledVector(axis,-axis.x);
  }
  const along=(len1*len1+d*d-len2*len2)/(2*d);
  const corner=Math.sqrt(Math.max(0,len1*len1-along*along));
  elbow.copy(axis).multiplyScalar(along).addScaledVector(bend.normalize(),corner);
  qUpper.setFromUnitVectors(upperDir.copy(lower.position).normalize(),elbowDir.copy(elbow).normalize());
  inverse.copy(qUpper).invert();
  target.copy(axis).multiplyScalar(d).sub(elbow).applyQuaternion(inverse).normalize();
  qLower.setFromUnitVectors(lowerDir.copy(tip).normalize(),target);
  upper.quaternion.slerp(qUpper,weight);
  lower.quaternion.slerp(qLower,weight);
}

const poses={
  mana:{
    load:{body:[-.23,-.41,-.05],y:-.19,head:[.18,.24,.07],r:[-.13,.31,.18],l:[.15,.46,.21],tail:[.40,.18]},
    fire:{body:[.48,.10,.11],y:-.085,head:[-.29,-.09,-.06],r:[-.075,.39,.55],l:[.072,.46,.53],tail:[.96,.28]},
    poleR:[-.86,-.78,-.18],poleL:[.86,-.83,-.17],front:.30,rear:-.27
  },
  manaUp:{
    load:{body:[.32,-.42,-.06],y:-.225,head:[.08,.30,.10],r:[-.15,.28,.25],l:[.24,.20,.231],tail:[.38,.17]},
    fire:{body:[-.11,.18,-.075],y:.040,head:[-.48,-.11,.065],r:[-.20,.963,.32],l:[.49,.25,-.13],tail:[.77,.34]},
    poleR:[-.94,.06,-.46],poleL:[.74,-.91,-.49],front:.21,rear:-.23
  },
  manaDown:{
    load:{body:[.24,.49,.10],y:-.21,head:[.22,-.41,-.08],r:[-.19,.17,.288],l:[.08,.32,.33],tail:[.48,.42]},
    fire:{body:[.42,-.20,-.108],y:-.25,head:[.12,.15,.07],r:[-.47,.11,.36],l:[.51,.13,.30],tail:[1.00,.56]},
    poleR:[-.84,-.59,-.48],poleL:[.89,-.52,-.46],front:.30,rear:-.26
  }
};

function bendCoat(node, name, x,y,z,w){
  const part=node[name]; if(!part)return;
  part.rotation.set(lerp(part.rotation.x,x,w),lerp(part.rotation.y,y,w),lerp(part.rotation.z,z,w));
}

const footTipR=V(-.036,-.394,.055),footTipL=V(.036,-.394,.055);

export function applyAnimeCastPose(rig,p,reduced=false,polish=true) {
  const move=castMove(p);
  if(!move||!rig?.Body||!rig.Head)return false;
  const t=animeCastPoseSample(move),{ignition:u,weight:w,kick,age}=t,k=reduced?kick*.40:kick;
  if(w<=1e-5)return true;
  const curve=poses[move.id],ordinary=curve.load,basicFire=curve.fire,air=!p.grounded;
  const shaped=polish&&move.id==='mana';
  // Chamber the arms behind the chest plane, then drive the leading shoulder
  // through the front foot. The secondary hand lands slightly later/higher.
  const a=shaped?{...ordinary,body:[-.31,-.53,-.04],y:-.245,r:[-.227,.30,.095],l:[.17,.46,.19]}:ordinary;
  const b=shaped?{...basicFire,body:[.65,.19,.095],y:-.22,
    r:[-.092,.56,.67],l:[.125,.68,.54],tail:[.77,.23]}:basicFire;
  const body=near(a.body,b.body,u),head=near(a.head,b.head,u);
  const recoil=k*(move.id==='mana'?.20:.115);
  body[0]-=recoil;
  body[2]-=recoil*.21;
  // Repeated pulse energy settles with ca. 65 ms of recoil; contour remains
  // readable at long camera distance and is damped in reduced motion.
  rig.Body.position.y=lerp(rig.Body.position.y,rig.base+lerp(a.y,b.y,u)*(air?.59:1)-k*.024,w);
  bendCoat(rig,'Body',...body,w);
  bendCoat(rig,'Head',head[0]+recoil*.20,head[1],head[2],w);

  const drift=reduced?0:Math.sin(age*30)*(1-u)*(move.id==='manaDown'?.078:.024);
  const r=near(a.r,b.r,u),l=near(a.l,b.l,u);
  const backward=k*(move.id==='mana'?.087:.035);
  r[0]+=drift;r[1]+=drift*.56;r[2]-=backward;
  l[0]-=drift*.72;l[1]-=drift*.55;l[2]-=backward*.83;
  solve(rig.ArmR,rig.ForearmR,(rig.GloveR||rig.Sword)?.position,r,curve.poleR,w);
  solve(rig.ArmL,rig.ForearmL,(rig.GloveL||rig.Pistol)?.position,l,curve.poleL,w);

  const x=lerp(a.tail[0],b.tail[0],u),z=lerp(a.tail[1],b.tail[1],u);
  const flare=reduced?0:.076*Math.sin(age*24)*u;
  bendCoat(rig,'TailR',x*.79+k*.22, -.21*u,-z+flare,w);
  bendCoat(rig,'TailL',x*1.08+k*.17, .17*u,z+flare,w);

  if(air){
    bendCoat(rig,'LegR',.51-.28*u,0,-.15,w);
    bendCoat(rig,'LegL',-.64-.20*u,0,.20,w);
    bendCoat(rig,'ShinR',.73+.10*u,0,0,w);
    bendCoat(rig,'ShinL',.99-.18*u,0,0,w);
  }else{
    // Feet are authored in root coordinates and transformed back into torso
    // space; the crouch bends at the knees instead of sinking into the floor.
    const groundInverse=rig.Body.quaternion.clone().invert();
    const front=shaped?lerp(.295,.46,u):lerp(curve.front*.68,curve.front,u);
    const rear=shaped?lerp(-.29,-.40,u):lerp(curve.rear*.63,curve.rear,u);
    const wide=move.id==='manaDown'?.218:.169;
    const toBody=(x,y,z)=>local.set(x,y,z).sub(rig.Body.position).applyQuaternion(groundInverse).toArray();
    solve(rig.LegR,rig.ShinR,footTipR,toBody(-wide,.018,rear),[0,.02,1],w);
    solve(rig.LegL,rig.ShinL,footTipL,toBody(wide,.018,front),[0,.02,1],w);
  }

  // The installed sword, gun and chain are not rotated into the palm VFX.
  // poseHero sets these visibility flags normally again on the next frame.
  if(w>.12)for(const held of [rig.Sword,rig.Pistol,rig.Crescent])if(held)held.visible=false;
  return true;
}

const palmLeft=V(),palmRight=V();

export function animeCastHand(rig,p) {
  const move=castMove(p);
  if(!move)return null;
  const right=rig.GloveR||rig.Sword,left=rig.GloveL||rig.Pistol;
  if(!right||!left)return null;
  // Use true posed coordinates after the renderer applies quaternion blending.
  // The vertical cast uses the leading right palm; the other two read as paired.
  right.getWorldPosition(palmRight);
  if(move.id==='manaUp')return palmRight.clone();
  left.getWorldPosition(palmLeft);
  return palmRight.clone().lerp(palmLeft,.5);
}

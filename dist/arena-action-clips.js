// Heliac's combat clips. Authoring coordinates are local to the rig, not
// animation-side hitboxes. 0/1 horizon keys are guard; the contact is synced
// to each move's actual first active tick.
import {Quaternion,Vector3} from './vendor/three.module.min.js';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const keys=[0,.22,.37,.52,.75,1];
// hips(y,z), torso(pitch, twist, bank), lead arm(pitch, twist, spread, elbow),
// trail arm(same), both floor contacts(z), coat throw. Angles are radians.
const guard=[-.08,0,.10,-.15,0, -.35,0,-.12,-.62, -.40,0,.16,-.75, .25,-.23,.19];
const clips={
 sword:[guard,
  [-.34,-.24,-.35,-.82,-.14, .53,-.31,-.48,-1.32, -1.15,.26,.24,-.92, .27,-.40,.96],
  [-.23,.33,.69,.90,.18, -1.92,-.53,-.38,-.18, .87,.19,.49,-.54, .70,-.27,1.06],
  [-.31,.42,.83,1.02,.23, -1.47,-.72,-.42,-.53, .93,.21,.46,-.28, .77,-.33,1.33],
  [-.17,.15,.23,.37,.06, -.39,-.43,-.33,-.97, -.25,-.11,.22,-.82, .60,-.26,.72],guard],
 gun:[guard,
  [-.26,-.29,-.44,.36,-.08, -.20,.15,-.17,-1.36, -1.44,-.18,.40,-1.63, .27,-.58,.59],
  [-.32,.23,.47,-.63,.16, -1.36,-.12,-.24,-.38, -1.54,-.27,.24,-.15, .57,-.42,1.02],
  [-.25,.05,-.22,-.41,-.15, -1.16,.14,-.40,-.78, -1.38,-.23,.30,-.61, .60,-.42,.89],
  [-.23,-.14,.31,.05,.03, -.34,-.11,-.13,-.91, -.84,.11,.24,-.77, .46,-.39,.55],guard],
 chain:[guard,
  [-.29,-.27,.37,-1.05,-.19, -2.53,.44,-.62,-1.48, -.04,-.21,.59,-.62, .28,-.51,.79],
  [-.31,.33,.74,.76,.21, -1.55,-.52,-.57,-.16, .94,-.14,.67,-.38, .69,-.28,1.30],
  [-.35,-.07,-.45,-.23,-.19, -.65,.29,-.48,-1.20, -1.36,.11,.38,-.76, .73,-.53,1.01],
  [-.19,-.14,.36,.51,.09, -.80,-.16,-.33,-.75, -.42,.05,.17,-.89, .48,-.42,.64],guard],
 fist:[guard,
  [-.39,-.27,.27,-.67,-.14, .58,.20,-.28,-1.82, -1.43,-.14,.49,-1.18, .27,-.48,.79],
  [-.25,.44,.77,.65,.19, -1.66,-.29,-.25,-.18, .68,.14,.43,-1.50, .72,-.27,1.33],
  [-.32,.27,.47,-.47,-.12, -.53,.13,-.31,-1.61, -1.52,-.26,.31,-.24, .76,-.42,1.13],
  [-.18,.15,.13,.31,.04, -.64,-.06,-.20,-1.22, -.67,.03,.26,-1.18, .55,-.36,.71],guard],
 palm:[guard,
  [-.39,-.30,-.49,-.66,-.16, -.38,.46,-.58,-1.95, -.81,-.45,.63,-1.97, .29,-.51,.69],
  [-.19,.40,.77,.18,.16, -1.92,-.08,-.30,-.16, -1.30,.07,.28,-.18, .72,-.26,1.21],
  [-.34,.35,.64,.39,.21, -1.75,-.19,-.43,-.35, -1.09,.17,.41,-.41, .76,-.39,1.31],
  [-.21,.17,.25,-.26,-.08, -.79,.11,-.54,-1.02, -.74,-.11,.56,-1.02, .50,-.32,.71],guard]
};

function targetKey(m,w,i,j){
 let v=clips[w][i][j];
 if(i===0||i===5)return v;
 const amp=m.kind==='attack'?.73:m.kind==='fusion'?1.09:1;
 const up=m.dir==='up',down=m.dir==='down',take=i===2||i===3,coil=i===1;
 v=mix(guard[j],v,amp);
 if(up){
  if(j===0)v+=take?.15:coil?-.06:.07;
  if(j===1)v-=take?.23:0;
  if(j===2)v-=take?.91:.24;
  if(j===5)v-=take?.97:.28;
  if(j===9)v-=w==='gun'||w==='palm'?(take?.84:.27):take?.25:0;
  if(j===13&&take)v-=.31;
  if(j===14&&take)v+=.06;
 }else if(down){
  if(j===0)v-=take?.14:.045;
  if(j===1)v-=take?.025:0;
  if(j===2)v+=take?.33:.09;
  if(j===5||j===9)v+=take?.67:.21;
  if(j===13&&take)v+=.035;
 }else if(m.kind==='mana'&&w==='gun'){
  if(j===1)v+=coil?.41:take?-.38:0;
  if(j===2)v+=coil?.33:take?-.40:0;
  if(j===5)v=coil?-.47:take?-1.62:v;
 }
 if(m.kind==='mana'&&w==='fist'){
  // Open both striking arms into the energy wave rather than repeating U's jab.
  if(j===9)v=coil?-.76:take?up?-1.68:down?-.82:-1.38:v;
  if(j===12)v=coil?-1.72:take?-.24:v;
  if(j===11&&take)v=.54;
  if(j===3&&take)v*=.60;
 }
 if(m.kind==='fusion'&&take){
  if(j===11)v+=w==='palm'?.24:.16;
  if(j===15)v+=.19;
 }
 return v;
}

// Phase remapping allows the release frame to match every definition, even
// a 45 ms opener. The silhouette keeps changing across active and recovery.
export function actionSample(m){
 if(!m||!clips[m.weapon])return null;
 const w=m.weapon==='sword'&&m.kind==='mana'?'palm':m.weapon;
 const a=Math.max(.016,m.startup),b=Math.max(.016,m.activeTime),r=Math.max(.016,m.duration-a-b);
 const t=clamp(m.age,0,a+b+r);
 const u=t<a?.37*(t/a):t<a+b?.37+.38*((t-a)/b):.75+.25*((t-a-b)/r);
 let i=0;while(i<4&&u>keys[i+1])i++;
 const span=keys[i+1]-keys[i],x=clamp((u-keys[i])/span);
 const e=smooth(x);
 const pose=guard.map((_,j)=>mix(targetKey(m,w,i,j),targetKey(m,w,i+1,j),e));
 let kick=0;
 for(const beat of m.beats||[0]){
  const lapse=t-a-beat;
  if(lapse>=0&&lapse<.085)
   kick=Math.max(kick,smooth(lapse/.021)*smooth((.085-lapse)/.064));
 }
 return {pose,u,kick,w,frontLift:.20*Math.sin(Math.PI*smooth((u-.10)/.29)),
  rearLift:.15*Math.sin(Math.PI*smooth((u-.59)/.33)),
  plant:smooth(u/.115)*smooth((1-u)/.135)};
}
const axis=new Vector3(),bend=new Vector3(),elbow=new Vector3(),d=new Vector3(),tip=new Vector3(),foot=new Vector3();
const inverse=new Quaternion(),upperQ=new Quaternion(),lowerQ=new Quaternion(),basis=new Quaternion();
const tips={L:new Vector3(.036,-.394,.055),R:new Vector3(-.036,-.394,.055)};
// Two linked bones turn toward an animated foot contact. The rear foot does
// not follow the pelvis during the lunge. It only steps in after release.
function leg(upper,lower,to,p,weight){
 const u=lower.position.length(),v=p.length();
 axis.copy(to).sub(upper.position);
 const raw=axis.length();if(raw<.001||!u||!v)return;
 axis.multiplyScalar(1/raw);
 const length=clamp(raw,Math.abs(u-v)+.005,u+v-.008);
 bend.set(0,.06,1).addScaledVector(axis,-(.06*axis.y+axis.z)).normalize();
 const x=(u*u-v*v+length*length)/(2*length);
 elbow.copy(axis).multiplyScalar(x).addScaledVector(bend,Math.sqrt(Math.max(0,u*u-x*x)));
 upperQ.setFromUnitVectors(d.copy(lower.position).normalize(),tip.copy(elbow).normalize());
 lowerQ.setFromUnitVectors(d.copy(p).normalize(),
  tip.copy(axis).multiplyScalar(length).sub(elbow).applyQuaternion(inverse.copy(upperQ).invert()).normalize());
 upper.quaternion.slerp(upperQ,weight);lower.quaternion.slerp(lowerQ,weight);
}

export function actionClip(root,n,p,aim,swordAxis,gunAxis,reduced){
 const m=p.advancedMove, q=actionSample(m);
 if(!q||p.hp<=0||p.pose==='hurt'||p.pose==='dead')return null;
 const {u,w,pose:k,plant}=q,kick=q.kick*(reduced?.65:1);
 const {Body,Head,ArmL,ArmR,ForearmL,ForearmR,TailL,TailR}=n;
 const turn=m.id==='ground2'||m.id==='air2'?-1:1;
 const direction=m.dir==='up'?1:m.dir==='down'?-1:0;
 // Actual travel remains in simulation. This weight shift is only the pelvis,
 // followed by shoulders, head, wrists and the trailing split coat.
 Body.position.set(0,n.base+k[0]+(!p.grounded?.13:0)-.025*kick,k[1]-.095*kick);
 Body.rotation.set(k[2]-.18*kick,k[3]*turn,k[4]*turn);
 Head.rotation.set(-.48*k[2]-.24*direction*plant,-.58*k[3]*turn,-.75*k[4]*turn);
 // The weapon pivot is on the left hand for Vesper; the rear arm counterbalances it.
 const main=w==='gun'?ArmL:ArmR,off=w==='gun'?ArmR:ArmL;
 const mainElbow=w==='gun'?ForearmL:ForearmR,offElbow=w==='gun'?ForearmR:ForearmL;
 const sign=w==='gun'?-1:1;
 main.rotation.set(k[5]+.21*kick,k[6]*sign*turn,k[7]*sign);
 off.rotation.set(k[9]+.16*kick,k[10]*sign*turn,k[11]*sign);
 mainElbow.rotation.set(k[8]-.28*kick,0,0);
 offElbow.rotation.set(k[12]-.13*kick,0,0);
 TailR.rotation.set(k[15]*.88+.21*kick,-.28*k[3],-.19-.14*plant);
 TailL.rotation.set(k[15]*1.04+.16*kick,-.36*k[3],.20+.14*plant);
 if(p.grounded){
  const move=(Number.isFinite(m.originX)?(p.x-m.originX)*m.facing:0);
  const lateral=.14+(m.dir==='down'?.045:0);
  const zFront=k[13]-clamp(move*(1-smooth((u-.08)/.37)),-.32,.48);
  const zRear=k[14]-clamp(move*(1-smooth((u-.54)/.38)),-.48,.53);
  // Separate scratch basis; the bone solver writes its own inverse.
  basis.copy(Body.quaternion).invert();
  for(const [suffix,x,y,z] of [
   ['L',lateral,.026+q.frontLift,zFront],['R',-lateral,.026+q.rearLift,zRear]]){
   foot.set(x,y,z).sub(Body.position).applyQuaternion(basis);
   leg(n['Leg'+suffix],n['Shin'+suffix],foot,tips[suffix],1);
  }
 }else{
  const tuck=Math.sin(Math.PI*u);
  n.LegL.rotation.set(-.43-.58*tuck,.06,.14+.08*direction);
  n.LegR.rotation.set(.29+.37*tuck,-.23,-.20);
  n.ShinL.rotation.x=.63+.58*tuck;
  n.ShinR.rotation.x=.93-.30*tuck+.27*direction;
 }
 if(w==='palm'){
  if(u<.93)n.Sword.visible=false;
 }else if(w==='sword'){
  const angle=m.dir==='up'?mix(-.73,1.56,smooth((u-.18)/.34)):
   m.dir==='down'?mix(.85,-.87,smooth((u-.17)/.30)):turn*mix(1.65,-.56,smooth((u-.20)/.32));
  const a=mix(-.32,angle,plant);
  aim(n.Sword,swordAxis,new Vector3(-.11,Math.sin(a),Math.cos(a)).normalize());
 }else if(w==='gun'){
  const a=direction*.66+.16*kick;
  aim(n.Pistol,gunAxis,new Vector3(0,Math.sin(a),Math.cos(a)).normalize());
 }
 // Visual emissions follow the leading glove or pistol, never the hip.
 const handR=n.GloveR||n.Sword, handL=n.GloveL||n.Pistol;
 return {hand:w==='gun'?n.Pistol:handR,second:w==='palm'&&m.dir!=='up'?handL:null};
}

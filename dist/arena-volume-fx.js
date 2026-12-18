// The lane stays planar. These pooled spell meshes occupy world XYZ and use
// the same camera and depth buffer as Heliac, in both WebGL and CPU renderers.
import * as T from './vendor/three.module.min.js';

const TAU=2*Math.PI,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const out=x=>1-(1-clamp(x))**3;
const blue=['#187cfd','#64e1ff','#e9ffff'],amber=['#eb5a20','#ffb82a','#fff4ca'];
const violet=['#672cbc','#bd83ff','#f0dfff'],coral=['#c52a34','#ff6a44','#fff0b6'];
const colors={sword:blue,gun:amber,chain:violet,fist:coral};
const axis=new T.Vector3(1,0,0),stepDir=new T.Vector3(),angle=new T.Quaternion();
const turn=new T.Quaternion(),roll=new T.Quaternion();
const weapon=f=>f.weapon||f.artWeapon||'sword';
const palette=f=>f.spell==='manaUp'||f.advanced==='manaUp'&&weapon(f)==='sword'?amber:
 f.spell==='manaDown'||f.advanced==='manaDown'&&weapon(f)==='sword'?violet:colors[weapon(f)]||blue;

function helix(){
 const pts=[];
 for(let j=0;j<=36;j++){
  const t=j/36, a=t*TAU*1.18,r=Math.sin(Math.PI*(.045+.91*t))*.49;
  pts.push(new T.Vector3(.64-t*2.83,Math.cos(a)*r,Math.sin(a)*r));
 }
 return new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.038,4,false);
}
const keyMeshes=()=>({
 core:new T.IcosahedronGeometry(1,1),
 shard:new T.OctahedronGeometry(1,0),
 ring:new T.TorusGeometry(1,.045,5,24),
 link:new T.TorusGeometry(1,.105,5,18),
 coil:helix(),
 crown:new T.TorusGeometry(1,.055,5,22,Math.PI*1.36)
});
export function volumePass(scene){
 const pass=new T.Group();pass.name='Depth-tested elemental spell meshes';scene.add(pass);
 const geo=keyMeshes(),pools={};const lit=new T.Color();
 const visibleShots=new Set();
 let num=0,budget=0,first=0,after=0;
 function light(m,ink,alpha){
  // Match fade across the opaque software and hardware depth paths. The
  // apparent translucency is achieved by shedding geometry as it fades.
  const c=m.material;lit.set(ink);
  c.color.copy(lit).multiplyScalar(.27+.58*alpha);
  c.emissive.copy(lit);c.emissiveIntensity=.043+alpha*.30;
 }
 function mesh(k,x,y,z,sx,sy,sz,ink,a,orient){
  if(num>=budget||Math.min(sx,sy,sz)<.005||a<.04)return;
  const pool=pools[k]??={items:[],used:0};
  let m=pool.items[pool.used++];
  if(!m){
   m=new T.Mesh(geo[k],new T.MeshLambertMaterial({color:ink,emissive:ink}));pool.items.push(m);pass.add(m);
  }
  m.visible=true;m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.quaternion.copy(orient);
  light(m,ink,a);num++;return m;
 }
 function orient(x,y,z){
  return turn.setFromEuler(new T.Euler(x,y,z,'YXZ'));
 }
 function flight(b,k,low,clock){
  const a=clamp((b.elapsed??(.77-b.life))*13,.22,1),f=clamp(b.life*9,.12,1);
  const col=palette(b),x=b.x,y=b.y,z=b.z||0;
  const st=b.projectileStyle,nova=st==='ember',bright=b.kind==='charged';
  // Point the local X axis along actual velocity. Rain and rising shots turn
  // through a full 90°; recall projectiles turn with the chain head.
  stepDir.set(b.vx||0,b.vy||0,b.vz||0);
  if(stepDir.lengthSq()<.00001)stepDir.set(1,0,0);
  stepDir.normalize();angle.setFromUnitVectors(axis,stepDir);
  const spin=clock*(k==='chain'?12:17)+b.id*.45;
  const radius=(nova?(bright?.37:.26):k==='fist'?.39:k==='chain'?.35:bright?.20:.106)*f;
  let count=num;
  if(k==='chain'){
   mesh('ring',x,y,z,radius*.91,radius*1.31,radius*.90,col[1],f,angle.clone().multiply(orient(.56,1.08,spin)));
   mesh('shard',x+stepDir.x*.10,y+stepDir.y*.10,z,.43*f,.26*f,.13*f,col[2],f,angle.clone().multiply(orient(spin,0,.66)));
   for(let i=1;i<=(low?2:5);i++){
    const j=.27*i*a,off=Math.sin(spin+i*.67)*.17*a;
    mesh('link',x-stepDir.x*j,y-stepDir.y*j+off,z+Math.cos(spin+i*.67)*.33*a,.145*f,.090*f,.16*f,col[i%2],f,angle.clone().multiply(orient(i%2*1.52,.74,i*.22)));
   }
  }else if(k==='fist'){
   const far=st==='quake';
   for(let i=0;i<(low?2:3);i++){
    const j=i*.27*a;
    mesh(i===0?'ring':'crown',x-stepDir.x*j,far?Math.max(.18,y-stepDir.y*j):y-stepDir.y*j,z,
     radius*(.85+.44*i),radius*(1+.32*i)*(far?.54:1),radius,col[i%3],f,angle.clone().multiply(orient(.15+spin*.17,Math.PI*.36,.13*i)));
   }
   mesh('core',x,y,z,radius*.93,radius*(far?.48:.83),radius*.75,col[1],f,angle);
  }else{
   mesh('core',x,y,z,radius*(nova?1.34:1.94),radius*.96,radius*.92,col[0],f,angle);
   const hot=.62+Math.sin(spin)*.095;
   mesh('shard',x+stepDir.x*radius*.49,y+stepDir.y*radius*.49,z,radius*1.16,radius*hot,radius*.62,col[2],f,angle.clone().multiply(orient(spin*.52,0,0)));
   if(nova){
    for(let i=0;i<(low?1:2);i++){
     const q=angle.clone().multiply(roll.setFromAxisAngle(axis,spin+i*Math.PI));
     mesh('coil',x,y,z,.69*a*(bright?1.37:1),radius*2.52,radius*2.52,col[i+1],f,q);
    }
   }else{
    const length=(st==='pierce'?1.18:st==='rain'?.74:.48)*a;
    mesh('shard',x-stepDir.x*length*.63,y-stepDir.y*length*.63,z,length,radius*.48,radius*.43,col[1],f,angle);
    if(!low&&bright)mesh('ring',x-stepDir.x*.28,y-stepDir.y*.28,z,radius*1.30,radius*1.57,radius,col[1],f,angle.clone().multiply(orient(spin,1.06,.10)));
   }
  }
  if(num>count)visibleShots.add(b.id);
 }
 function spiral(f,q,intense,low){
  const c=palette(f),dir=Math.sin(f.yaw||0)<0?-1:1;
  const up=f.advanced.endsWith('Up'),down=f.advanced.endsWith('Down'),k=weapon(f);
  const reach=clamp(f.radius||2,1,5);
  const x=f.x+dir*(up?1.24:down?.02:.78),y=f.y+(up?.11:down?.07:.78),z=f.z||0;
  const fade=1-ease((q-.22)/.78),growth=out(q/.73);
  if(up&&k==='sword'&&f.skill==='mana'){
   const H=.60+2.35*out(q/.43);
   for(let i=0;i<(low?3:6);i++){
    const theta=i*TAU/6+q*2.25+(f.seq||0)*.24,h=H*(.64+.36*Math.sin(i*7.31)**2)*fade;
    const ring=.33+.36*growth;
    mesh('shard',x+Math.cos(theta)*ring,y+h*.79,z+Math.sin(theta)*ring,
     (.11+.19*fade),Math.max(.018,h*.67),.18+fade*.08,c[i%3],fade,orient(theta*.16,theta,-Math.cos(theta)*.27));
   }
   mesh('ring',x,y+.08,z,reach*.43*growth+.33,reach*.43*growth+.33,.97,c[1],fade,orient(1.27,0,0));
   return;
  }
  const r=(down?Math.min(reach*.74,2.85):intense?1.54:1.12)*(.33+.67*growth);
  const n=low?1:intense?3:2;
  for(let i=0;i<n;i++){
   const width=r*(i===0?1:.75+i*.16),h=down?.70:.87;
   const pitch=down?1.34+i*.20:up?.25+i*.38:.58+i*.44;
   const qn=orient(pitch,dir*(.26+q*(down?0:.80)+.72*i),(q*.95+i*1.32)*dir);
   mesh(k==='chain'?'crown':i===0?'crown':'ring',x+dir*i*.16,y+i*.13,z,width,Math.max(.07,width*h),Math.max(.10,fade*.72),c[(i+(k==='fist'?1:0))%3],fade,qn);
  }
  const shards=low?3:intense?7:5;
  for(let i=0;i<shards;i++){
   const a=i*TAU/shards+(f.seq||0)*.39+q*.43,spread=r*(.73+.36*Math.sin(i*6.7)**2);
   const upH=up?.20+growth*(.44+.76*Math.sin(i*1.67)**2):Math.sin(a)*r*(down?.13:.53);
   const bx=x+Math.cos(a)*spread,by=y+upH,bz=z+Math.sin(a)*spread*.65;
   const sz=(.15+.09*Math.sin(i*12.1)**2)*fade;
   mesh('shard',bx,by,bz,sz*.51,sz*1.36,sz*.69,c[(i+1)%3],fade,orient(q*3+a,a*.7,a*.8));
  }
 }
 function burst(f,q,low){
  const c=palette(f),fierce=f.finisher||f.defeat||f.power>=4;
  const fade=(1-q)**1.05,x=f.x,y=f.y,z=f.z||0,r=(.22+out(q)*1.12)*(fierce?1.28:.90);
  if(fierce)mesh('crown',x,y,z,r,r,.70,c[1],fade,orient(.42+q*.89,.74,q*2.18));
  const n=low?3:fierce?8:5;
  for(let i=0;i<n;i++){
   const a=i*2.399+(f.id||1)*.49,h=.24+.76*Math.sin(i*3.9)**2,r2=r*(.52+h*.48);
   const X=x+r2*Math.cos(a),Y=y+r2*Math.sin(a)*.62+q*.35,Z=z+Math.sin(a+.87)*r2*.88;
   mesh('shard',X,Y,Z,.10*fade,.26*h*fade,.11*fade,c[i%3],fade,orient(q*2+a*.25,a,q*2+a));
  }
 }
 function update(s,{enabled=true,low=false,reduced=false,focusX=0,half=24,hand=null}={}){
  visibleShots.clear();num=first=after=0;
  for(const p of Object.values(pools)){for(let j=0;j<p.used;j++)p.items[j].visible=false;p.used=0}
  pass.visible=!!(enabled&&s?.side&&s.advanced);
  if(!pass.visible)return visibleShots;
  low||=reduced;budget=low?35:66;
  const clock=s.clock||0,seen=x=>Math.abs(x-focusX)<half+4;
  const m=s.player.advancedMove;
  if(m&&['mana','fusion'].includes(m.kind)&&m.phase==='startup'&&hand&&seen(hand.x)){
   const c=palette(m),q=ease(m.age/Math.max(.016,m.startup)),r=.14+.26*q;
   const X=hand.x+(m.facing<0?-.12:.12),Y=hand.y,Z=hand.z||0;
   mesh('core',X,Y,Z,r,r*.94,r,c[0],q,orient(clock*5,clock*3,.2));
   mesh('shard',X+.02,Y,Z+.07,r*.57,r*.57,r*.53,c[2],q,orient(clock*5,.14,clock*6));
   mesh('ring',X,Y,Z,r*1.44,r*1.44,.75,c[1],q,orient(1.11,.69,clock*4));
   if(!low)mesh('crown',X,Y,Z,r*1.70,r*1.70,.78,c[1],q,orient(.21,1.05-clock*7,clock*5));
  }
  for(let i=s.projectiles.length-1;i>=0&&first<(low?6:9);i--){
   const b=s.projectiles[i];
   if(b.hostile||!seen(b.x)||!b.projectileStyle||b.life<=0)continue;
   flight(b,weapon(b),low,clock);first++;
  }
  for(let i=s.effects.length-1;i>=0&&after<(low?4:7)&&num<budget;i--){
   const f=s.effects[i];
   if(f.hostile||!seen(f.x)||!(f.life>0))continue;
   const t=clamp(f.t/f.life);
   if(t>=.96)continue;
   if(f.kind==='impact'&&(f.artWeapon||f.projectileStyle||f.spell)){burst(f,t,low);after++}
   else if(f.beat&&f.advanced&&['launch','slash','chain','burst','slam','fist','pull'].includes(f.kind)&&f.skill!=='attack'){
    // More than one beat can emit simultaneously; older beats are naturally
    // displaced by the latest ones at the load cap.
    spiral(f,t,f.skill==='fusion'||f.skill==='mana',low);after++;
   }
  }
  return visibleShots;
 }
 return {update,pass,get visibleCount(){return num}};
}

import * as T from '../vendor/three.module.min.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {software} from './arena-fallback.js';

const pi=Math.PI,tau=2*pi,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const tint=['#ff724f','#f5b26d','#4fe4ef','#ff8764','#9c99ff','#ff5e38','#ffba61','#ff3962'];
const dim=['#582a43','#564356','#194c60','#472940','#2f3460','#6e2931','#593148','#671e39'];
const dark=['#140f22','#221727','#101c32','#1e1428','#121432','#210f21','#1a1424','#210d20'];
const fog=['#ed9271','#cf8775','#497ca1','#8c5a6e','#777cb7','#fa6739','#cd9076','#da4864'];
const point=new T.Vector3(),swordAxis=new T.Vector3(-.545,-.831,.112).normalize(),gunAxis=new T.Vector3(.802,-.496,.324).normalize();
const clip=(x,y,z)=>new T.Vector3(x,y,z).normalize();
const shape=(c,pts,fill,edge,width=1)=>{c.beginPath();for(let i=0;i<pts.length;i++)i?c.lineTo(...pts[i]):c.moveTo(...pts[i]);c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}};
function line(c,x,y,a,b,color,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
function ell(c,x,y,w,h,fill,stroke,lw=1){c.beginPath();c.ellipse(x,y,Math.abs(w),Math.abs(h),0,0,tau);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}}
function glow(c,x,y,r,col,alpha=1){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');c.save();c.globalAlpha*=alpha;ell(c,x,y,r,r,g);c.restore()}
function grad(c,y,y2,colors){const g=c.createLinearGradient(0,y,0,y2);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function layer(w,h){const a=document.createElement('canvas');a.width=Math.round(w);a.height=Math.round(h);return a}
function backdrop(w,h,i){
 const b=layer(w,h),c=b.getContext('2d');c.scale(w/1600,h/900);
 let seed=1577+i*83;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const accent=tint[i],shade=dim[i],night=dark[i],light=fog[i],sky=grad(c,0,620,[night,shade,light,shade,night]);
 c.fillStyle=sky;c.fillRect(0,0,1600,900);
 const sx=i%2?1080:660;
 glow(c,sx,197,416,accent,.36);ell(c,sx,197,83,83,accent+'b3');ell(c,sx+2,190,75,72,night+'ca');ell(c,sx,197,99,99,null,accent+'58',1.1);
 for(let k=0;k<145;k++){let x=rnd()*1600,y=rnd()*230;ell(c,x,y,1.7*rnd(),1.4*rnd(),'#fff5d789')}
 for(let k=0;k<4;k++){
  c.globalAlpha=.25+k*.18;
  for(let x=-90;x<1660;){
   const top=104+k*50+rnd()*140,w=18+rnd()*91;
   c.fillStyle=k<2?shade:night;c.fillRect(x,top,w,660-top);
   shape(c,[[x-6,top+2],[x+w*.43,top-18-rnd()*53],[x+w+6,top+2]],night);
   for(let a=top+8;a<442;a+=17)for(let j=x+6;j<x+w-4;j+=10)if(rnd()>.67){c.fillStyle=accent+'96';c.fillRect(j,a,4,7)}
   if(rnd()>.26)line(c,x+w*.6,top-61,x+w*.6,top,night,2);
   x+=w+rnd()*22;
  }
 }
 c.globalAlpha=1;
 for(const [cx,span] of [[100,250],[580,258],[943,274],[1460,260]]){
  c.beginPath();c.moveTo(cx-span,-10);c.quadraticCurveTo(cx,169,cx+span,4);c.strokeStyle='#161023be';c.lineWidth=4;c.stroke();
  for(let t=.1;t<1;t+=.04){const x=cx-span+2*span*t,y=-10*(1-t)**2+338*t*(1-t)+4*t*t;line(c,x,y,x+2,y+14+16*rnd(),night,1)}
 }
 for(let j=-1;j<=6;j++){
  let x=j*275+5,base=390;const sw=15;
  const col=grad(c,0,414,['#120d1f','#201830',night]);
  c.fillStyle=col;c.fillRect(x-sw,-10,2*sw,430);
  shape(c,[[x-42,base],[x-27,300],[x-23,295],[x-20,202],[x+20,202],[x+23,295],[x+27,300],[x+42,base]],col,'#6c4f6340',2);
  for(const y of [102,180,207,289,305,360]){
   c.fillStyle='#21182c';c.fillRect(x-27,y,54,8);line(c,x-25,y,x+25,y,light+'6a',1.4);
  }
  c.beginPath();c.moveTo(x,252);c.bezierCurveTo(x,123,x+42,90,x+137,34);c.bezierCurveTo(x+228,90,x+275,123,x+275,252);c.strokeStyle='#161222d9';c.lineWidth=24;c.stroke();c.strokeStyle=light+'40';c.lineWidth=1.6;c.stroke();
  if(i===2||i===4){for(let k=-1;k<=1;k++){const xx=x+k*48,yy=292+22*k;shape(c,[[xx,yy+50],[xx-14,yy-30],[xx+9,yy-72],[xx+22,yy-14]],accent+'58',accent+'ad',1.5);line(c,xx,yy+24,xx+8,yy-62,'#edf8ffff',1.2)}}
  else if(i===6||i===7||i===3){shape(c,[[x+21,86],[x+64,86],[x+64,235],[x+43,256],[x+21,225]],shade+'df',accent+'70',1);shape(c,[[x+42,115],[x+50,143],[x+42,167],[x+35,143]],accent+'85')}
  else if(i===1||i===5){for(let k=0;k<3;k++){const xp=x+51+k*13;line(c,xp,340,xp,101+k*21,night,9);line(c,xp-4,340,xp-4,101+k*21,light+'65',1.5)}}
  glow(c,x,238,65,accent,.55);shape(c,[[x,223],[x+6,234],[x+3,243],[x-5,243],[x-7,238]],'#fff1bd');line(c,x-10,247,x+10,247,'#9a694e',5);
 }
 c.fillStyle=grad(c,204,520,[night+'00',night,night]);c.fillRect(0,204,1600,700);
 return b;
}
function arena(c,P,w,h,m,t){
 const accent=tint[m],night=dark[m],steel=dim[m],u=w/1300;
 const tile=(x,z,X,Z,y,col,border)=>shape(c,[P(x,y,z),P(X,y,z),P(X,y,Z),P(x,y,Z)],col,border,.8*u);
 for(let j=-3;j<=3;j++){
  let x=j*3.14,base=P(x,0,-6.96),cap=P(x,1.2,-6.96);
  shape(c,[P(x-.23,-.3,-6.9),P(x+.23,-.3,-6.9),P(x+.21,1,-6.9),P(x-.21,1,-6.9)],'#252036','#524359',1);
  line(c,cap[0]-12*u,cap[1],cap[0]+12*u,cap[1],accent+'af',3*u);
  glow(c,cap[0],cap[1],(27+Math.sin(t*3+j)*5)*u,accent,.53);
  if(j<3){
   for(let k of [.2,.55]){const a=P(x,k,-6.9),b=P(x+3.14,k,-6.9);line(c,...a,...b,'#22182b',4*u);line(c,a[0],a[1]-2*u,b[0],b[1]-2*u,accent+'68',1*u)}
  }
 }

 for(const k of [-1,1]){
  for(let j=0;j<3;j++){
   const x=k*(9.41+j*.66),z=-6.6+j*3.5,H=5.2-j*.9;
   const profile=(r,y)=>P(x+k*r,y,z),tone=dim[m];
   const slab=(r,l,h,f)=>shape(c,[profile(-r,l),profile(r,l),profile(r,h),profile(-r,h)],f,'#77617070',u);
   slab(.42,-20,H,'#181528');slab(.34,-.25,H*.88,'#2c2136');
   for(const v of [.03,.27,.72,.78,.83,1])slab(v===1?.57:.47,v*H,v*H+.105,'#241b2d');
   shape(c,[profile(0,H*.29),profile(.17,H*.47),profile(0,H*.68),profile(-.17,H*.47)],tone,accent+'8e',u);
   const [px,py]=profile(0,H*.47);glow(c,px,py,u*38,accent,.4);ell(c,px,py,2*u,5*u,'#fff4c8');
   if(m===1||m===5){for(let j=0;j<3;j++)glow(c,...profile(.05*Math.sin(t+j),H+.21+j*.18),u*33,'#ff8548',.25)}
  }
 }
 const corners=[P(-8.64,0,-6.7),P(8.64,0,-6.7),P(8.64,0,6.7),P(-8.64,0,6.7)];
 shape(c,[corners[2],corners[3],P(-8.64,-1.5,6.7),P(8.64,-1.5,6.7)],night,'#8b6658',u);

 const lip=(x,y)=>P(x,y,6.7);
 for(let i=-9;i<9;i++){
   const x=i*.96;
   shape(c,[lip(x,-.18),lip(x+.95,-.18),lip(x+.84,-1.48),lip(x+.11,-1.48)],'#1d192b','#594358',1.05*u);
   shape(c,[lip(x+.12,-.35),lip(x+.84,-.35),lip(x+.68,-1.17),lip(x+.29,-1.17)],'#0e0918');
   if(i%3!==0){
    line(c,...lip(x+.49,-.49),...lip(x+.49,-.94),accent+'b5',u*3);
    glow(c,...lip(x+.49,-.69),u*(21+Math.sin(t*4+i)*4),accent,.44);
   }
 }
 for(const y of [-.12,-.24,-1.34])line(c,...lip(-8.64,y),...lip(8.64,y),accent+'55',1.6*u);
 shape(c,corners,'#282436','#91776b',4*u);
 const g=grad(c,corners[0][1],corners[2][1],['#272237','#3b3344','#312a3e','#1d1a2c']);shape(c,corners,g);
 for(let j=0;j<8;j++)for(let i=0;i<11;i++){
  const x=-8.53+i*1.55,z=-6.6+j*1.65;
  const k=(i*3+j*11+i*j)%6;
  tile(x,z,x+1.55,z+1.65,.001,k===1?steel+'32':k===0?'#b6a6ea0b':'#06061c0e','#0e0c1e66');

  line(c,...P(x+.02,.003,z+.03),...P(x+1.53,.003,z+.03),'#d5cbff1c',1.1*u);
  line(c,...P(x+.03,.003,z+.03),...P(x+.03,.003,z+1.63),'#deceff10',1.1*u);
  if(i===0||i===10||j===0||j===7){
    const a=i===0?x+.61:i===10?x+.89:x+.74,b=j===0?z+.92:j===7?z+.7:z+.75;
    shape(c,[P(a-.09,.01,b),P(a,.01,b-.12),P(a+.09,.01,b),P(a,.01,b+.12)],'#120f24',accent+'8f',u*.76);
  }
  if(k<2){const a=P(x+.15,.003,z+.1),b=P(x+1.1,.003,z+.1);line(c,...a,...b,'#e1c7e21d',.85*u)}
 }
 for(const side of [-1,1]){
  const x=side*8.18;
  for(const delta of [0,.16]){let a=P(x-side*delta,.02,-6.1),b=P(x-side*delta,.02,6.1);line(c,...a,...b,accent+'8d',1.42*u)}
  for(let z=-6;z<6.2;z+=1){const a=P(x,.04,z);shape(c,[[a[0],a[1]-3*u],[a[0]+3*u,a[1]],[a[0],a[1]+3*u],[a[0]-3*u,a[1]]],accent+'b0')}
 }
 for(const z of [-6,6]){line(c,...P(-8.18,.02,z),...P(8.18,.02,z),accent+'96',1.6*u)}
 for(const r of [1.36,2.36,2.5,4.14,4.22]){
  const pts=[];for(let j=0;j<80;j++)pts.push(P(Math.cos(tau*j/80)*r,.035,Math.sin(tau*j/80)*r));
  shape(c,pts,null,accent+(r<2?'58':'4a'),u*(r===2.5?2.4:1.05))
 }

 for(let j=0;j<72;j++){
  const a=tau*j/72,d=(r,b=0)=>P(Math.cos(a+b)*r,.04,Math.sin(a+b)*r);
  line(c,...d(j%3===0?3.95:4.06),...d(4.14),accent+'5b',1.28*u);
 }
 for(let j=0;j<8;j++){
  const a=pi*j/4,d=(r,b=0)=>P(Math.cos(a+b)*r,.04,Math.sin(a+b)*r);
  shape(c,[d(1.3),d(2.4,-.17),d(3.9),d(2.4,.17)],steel+'28',accent+'48',u);

  shape(c,[d(1.36,.393),d(2.43,.32),d(3.27,.393),d(2.43,.47)],steel+'20',accent+'39',u*.9);
  line(c,...d(2.75),...d(3.55),accent+'58',1.75*u);
 }
}
const coreGeo={
 head:new T.IcosahedronGeometry(.5,0),box:new T.BoxGeometry(1,1,1),
 torso:new T.CylinderGeometry(.50,.31,1,7),spike:new T.ConeGeometry(.5,1,5),
 prism:new T.OctahedronGeometry(.5,0)
};
function piece(parent,key,mat,x,y,z,w,h,d,rz=0,rx=0){
 const obj=new T.Mesh(coreGeo[key],mat);obj.scale.set(w,h,d);obj.position.set(x,y,z);obj.rotation.set(rx,0,rz);parent.add(obj);return obj;
}
const metal=(color,glow=0)=>new T.MeshStandardMaterial({color,roughness:.59,metalness:.24,emissive:glow?color:0,emissiveIntensity:glow});
function foe(kind){
 const group=new T.Group(),upper=new T.Group();group.add(upper);
 const red=kind==='boss',brute=kind==='brute',moth=kind==='moth',sniper=kind==='sniper',shield=kind==='shield';
 const ink=metal('#24192f'),trim=metal(red?'#cf4563':brute?'#d57a56':shield?'#668bd3':sniper?'#85a8cc':moth?'#af61ce':'#955776'),shell=metal('#4e455e'),light=metal(sniper||shield?'#83eaff':moth?'#ffa6ee':'#ff7847',1.15),gold=metal('#e9b48a');
 const arms=[],legs=[];
 if(moth){
  piece(upper,'prism',ink,0,.56,0,.7,.83,.58);
  piece(upper,'prism',light,0,.57,.27,.27,.32,.12);
  for(const k of [-1,1]){
   let wing=new T.Group();wing.position.set(k*.14,.58,0);upper.add(wing);arms.push(wing);
   piece(wing,'prism',trim,k*.42,.17,0,.51,1.14,.15,-k*.88);
   piece(wing,'prism',trim,k*.34,-.15,.03,.39,.79,.11,k*.94);
   piece(wing,'prism',light,k*.48,.26,.08,.19,.58,.09,-k*.88);
  }
 }else{
  piece(upper,'torso',ink,0,.95,0,.66,.78,.57);
  piece(upper,'head',shell,0,1.22,0,.87,.54,.55);
  piece(upper,'prism',trim,0,1.13,.2,.55,.66,.29);
  piece(upper,'prism',light,0,1.15,.35,.13,.29,.08);
  piece(upper,'head',ink,0,1.57,.045,.55,.51,.48);
  piece(upper,'box',light,0,1.58,.23,.30,.043,.025);
  piece(upper,'prism',trim,0,1.77,.035,.3,.42,.38);
  for(const k of [-1,1]){
   piece(upper,'spike',red||brute?gold:trim,k*.23,1.78,.02,.14,red?.56:.35,.17,-k*.52);
   const arm=new T.Group(),leg=new T.Group();arms.push(arm);legs.push(leg);upper.add(arm);group.add(leg);
   arm.position.set(k*.40,1.29,0);leg.position.set(k*.145,.70,0);
   piece(leg,'box',shell,0,-.32,0,.19,.57,.20,k*.11);piece(leg,'box',ink,0,-.63,.075,.24,.14,.37);
   piece(arm,'box',ink,k*.06,-.29,.055,.21,.64,.23,k*.15);
   piece(arm,'head',trim,k*.03,0,0,.43,.38,.47);
   piece(arm,'prism',sniper?light:shell,k*.10,-.51,.1,.29,.59,.34);
   if((brute||red)&&!moth)piece(arm,'spike',trim,k*.13,.13,0,.23,.46,.26,-k*.63);
  }
  if(shield){piece(arms[1],'prism',shell,0,-.23,.4,.92,1.35,.27);piece(arms[1],'prism',light,0,-.23,.52,.23,.77,.1)}
  else if(sniper){piece(arms[1],'prism',trim,0,-.44,.36,.23,.25,.95);piece(arms[1],'prism',light,0,-.45,.8,.14,.14,.36)}
  else piece(arms[0],'prism',gold,-.14,-.18,.48,.12,.23,red?1.55:.93,0,.14);
 }
 group.userData={kind,upper,legs,arms,light};return group;
}
function moveFoe(g,e,s){
 const {legs,arms,upper,light}=g.userData,phase=s.clock*10+e.id,wind=e.pose==='wind',fly=e.kind==='moth',rush=e.pose==='strike';
 const scale=e.kind==='boss'?1.56:e.kind==='brute'?1.3:1;
 g.scale.setScalar(scale);g.position.set(e.x,e.y,e.z);g.rotation.y=e.yaw||0;
 upper.position.y=fly?.12*Math.sin(phase):e.pose==='run'?.044*Math.sin(phase*2):0;
 upper.rotation.x=rush?.32:wind?-.2:0;upper.rotation.y=wind?.37:0;
 for(let i=0;i<2;i++){
  const k=i?1:-1;
  arms[i].rotation.z=fly?k*Math.sin(phase*1.6)*.45:wind?k*.58:0;
  arms[i].rotation.x=fly?0:rush?-1.43:wind?-1.75:k*.28*Math.sin(phase);
  if(legs[i])legs[i].rotation.x=e.pose==='run'?k*.53*Math.sin(phase):0;
 }
 light.emissiveIntensity=wind?2.0:1.12;
}

// Articulate the rigid parts around the pivots authored in hunter.glb.
function poseHero(root,n,p,t,title){
 const tag=title?'idle':p.pose,age=p.poseT||0,run=tag==='run',dash=tag==='dash',jump=tag==='jump';
 const cut=tag.startsWith('slash'),rise=tag==='launch',drop=tag==='slam',shoot=tag.startsWith('shot')||tag.startsWith('charg');
 const dead=tag==='dead',combo=tag==='slash2'?-1:1;
 const stride=run?Math.sin(t*14):0,breath=.015*Math.sin(t*2.7),u=clamp(age/(tag==='slash3'?.32:rise?.3:.21));
 const sweep=(1-Math.cos(u*pi))*.5,arc=(sweep-.5)*combo;
 root.position.set(title?0:p.x,title?0:p.y,title?0:p.z);
 root.rotation.y=title?-.14+.5*Math.sin(t*.47):p.yaw;
 n.Body.position.y=n.base+breath+(run?.065*Math.abs(stride):0)-(dash?.21:drop?.16:dead?.63:0);
 n.Body.rotation.set(dead?-1.48:dash?.85:run?.24:tag==='hurt'?-.26:drop?.59:rise?.32-.58*sweep:.02,cut?arc*1.3:shoot?-.25:stride*.14,cut?.14*combo:0);
 n.Head.rotation.set(run||dash?-.16:0,cut?-arc*.93:shoot?.24:title?.09*Math.cos(t):0,title?-.045:0);
 for(const k of [1,-1]){
  const suffix=k===1?'L':'R',leg=n['Leg'+suffix],shin=n['Shin'+suffix],tail=n['Tail'+suffix];
  leg.rotation.set(run?k*stride*.83:dash||jump?-.38+k*.73:cut||drop?-.2+k*.36:-.07*k,0,k*.045);
  shin.rotation.x=run?Math.max(0,-k*stride)*.8:dash||jump?.67:drop?.39:.03;
  tail.rotation.set(.08+breath*3+(run?.68:dash?.95:jump?.52:cut?.46:0),k*.06,k*(.06+.08*Math.sin(t*4+k)));
 }
 n.ArmL.rotation.set(shoot?-1.26-Math.max(0,.19-age)*1.65:run?-stride*.66:cut?.54:dash?.53:breath,0,shoot?-.25:dash?.2:.025);
 n.ForearmL.rotation.x=shoot?-.18:run?-.57:-.07;
 n.ArmR.rotation.set(cut?-1.14:rise?-.41-1.65*sweep:drop?-.38:dash?.31:run?stride*.65:breath,cut?arc*.72:0,cut?-.16:-.035);
 n.ForearmR.rotation.x=cut||rise?-.18:run?-.33:-.04;
 n.Sword.visible=title||p.weapon==='sword';n.Pistol.visible=title||p.weapon==='gun';
 n.Sword.quaternion.identity();n.Pistol.quaternion.identity();
 function aim(item,axis,direction){
  const q=new T.Quaternion();item.parent.getWorldQuaternion(q);
  direction.applyQuaternion(root.quaternion).applyQuaternion(q.invert());
  item.quaternion.setFromUnitVectors(axis,direction);
 }
 if(shoot)aim(n.Pistol,gunAxis,clip(0,tag==='charge'?0:Math.max(.01,.16-age),1));
 if(cut)aim(n.Sword,swordAxis,clip(Math.sin(arc*3.7),combo*.18,Math.cos(arc*3.7)));
 else if(rise)aim(n.Sword,swordAxis,clip(-.19,Math.sin(sweep*2.64-1.04),Math.cos(sweep*2.64-1.04)));
 else if(drop)aim(n.Sword,swordAxis,clip(-.22,-.72,.58));
 else if(!title)aim(n.Sword,swordAxis,clip(-.96,-.38,dash||run?-.83:.22));
}
function ring(c,P,x,y,z,r,fill,stroke,lw){
 const pts=[];for(let j=0;j<54;j++){const a=j*tau/54;pts.push(P(x+r*Math.sin(a),y,z+r*Math.cos(a)))}
 shape(c,pts,fill,stroke,lw);
}
function ground(c,P,s,u){
 for(const a of [s.player,...s.enemies]){
  const [x,y]=P(a.x,0,a.z),w=(P(a.x+1,0,a.z)[0]-x)*(a.kind==='boss'?.98:.61);
  ell(c,x,y,w,w*.4,'#0400147e');ell(c,x,y,.69*w,w*.24,'#00001d65');
  if(!a.kind)ring(c,P,a.x,.04,a.z,.59,'#17c9f023',a.weapon==='sword'?'#8efaff':'#ffce78',1.6*u);
 }
 for(const f of s.effects){
  const v=clamp(f.t/f.life),col=f.hostile?'#ff4361':'#75eaff';
  if(f.kind==='warning'){
   ring(c,P,f.x,.027,f.z,f.radius,'#fd163535',col,2.5*u);
   ring(c,P,f.x,.033,f.z,f.radius*v,'#ff491d4a','#ffcc8f',1.5*u);
  }
  if(['spawn','slam','swap'].includes(f.kind)){
   c.save();c.globalAlpha=1-v;
   ring(c,P,f.x,.08,f.z,f.radius*Math.sqrt(v),col+'30',col,5*u);
   ring(c,P,f.x,.09,f.z,f.radius*Math.sqrt(v)*.92,null,'#fff4c9',1.7*u);c.restore();
  }
 }
}
function effects(c,P,s,u){
 for(const a of s.enemies){
  if(!a.hp)continue;
  const [x,y]=P(a.x,a.y+(a.kind==='boss'?3.37:a.kind==='brute'?2.86:a.kind==='moth'?1.39:2.21),a.z),w=(a.kind==='boss'?98:46)*u;
  c.fillStyle='#080718';c.fillRect(x-w*.5-2,y-2,w+4,4*u+4);
  c.fillStyle=a.pose==='wind'?'#ffb15a':'#ff5273';c.fillRect(x-w*.5,y,w*clamp(a.hp/a.maxHp),4*u);
  if(a.pose==='wind'){
   glow(c,x,y-14*u,24*u,'#ff3c2a',.8);c.font='900 '+Math.round(21*u)+'px sans-serif';c.textAlign='center';c.fillStyle='#fff4cd';c.fillText('!',x,y-7*u);
  }
 }
 c.save();c.globalCompositeOperation='lighter';
 for(const a of s.projectiles){
  const col=a.hostile?'#ff2748':a.kind==='charged'?'#4defff':'#ffbb51';
  const [x,y]=P(a.x,a.y,a.z),q=P(a.x-a.vx*.077,a.y-a.vy*.077,a.z-a.vz*.077),r=(a.hostile?11:a.kind==='charged'?16:5)*u;
  line(c,...q,x,y,col+'70',1.7*r);line(c,...q,x,y,'#fff8df',.5*r);
  glow(c,x,y,r*3,col,.93);ell(c,x,y,r*.72,r*.72,'#fffad4',col,2*u);
 }
 const p=s.player;
 if(p.charging){const [x,y]=P(p.x+.82*Math.sin(p.yaw),p.y+1.31,p.z+.82*Math.cos(p.yaw));glow(c,x,y,u*(22+41*p.charge),'#3be9ff');ell(c,x,y,(14+7*Math.sin(s.clock*21))*u,16*u,null,'#71eaff',2*u)}
 for(const f of s.effects){
  const {x,y,z,kind,radius:r,yaw:a}=f,[X,Y]=P(x,y,z),v=clamp(f.t/f.life),q=1-v;
  const color=f.hostile?'#ff394b':kind==='shot'||f.weapon==='gun'?'#ffb536':f.stage===3?'#a96aff':'#38dcff';
  c.globalAlpha=q;
  if(kind==='slash'||kind==='launch'){
   const blade=(i,d)=>{
    const b=(i-.5)*(f.stage===3?4.04:2.78)+(v-.5)*.45;
    const h=kind==='launch'?1.32+Math.sin(b)*1.43:.99+.35*Math.sin(b)*(f.stage===2?-1:1);
    const angle=kind==='launch'?a:a+b;
    const len=d*r*(.89+.14*v)*(kind==='launch'?Math.cos(b):1);
    return P(x+Math.sin(angle)*len,y+h,z+Math.cos(angle)*len);
   };
   for(const [d,col] of [[.36,color+'56'],[.14,color+'c3'],[.055,'#f0ffff']]){
    const pts=[];for(let i=0;i<=32;i++)pts.push(blade(i/32,1));
    for(let i=32;i>=0;i--)pts.push(blade(i/32,1-Math.sin(i*pi/32)*d));
    shape(c,pts,col);
   }
   for(let i=2;i<29;i+=4){const p=blade(i/32,1);glow(c,...p,21*u,color,.42)}
  }else if(kind==='dash'){
   for(let i=-3;i<4;i++){const dx=Math.cos(a)*i*.13,dz=-Math.sin(a)*i*.13,h=y+.55+(i%3)*.19;
    line(c,...P(x+dx,h,z+dz),...P(x+dx+r*Math.sin(a),h+.13,z+dz+r*Math.cos(a)),color+'a9',u*2.3)}
  }else if(kind!=='warning'){
   glow(c,X,Y,(v+.45)*49*u*r,color,.78);
   const n=kind==='impact'?13:kind==='slam'?24:7;
   for(let i=0;i<n;i++){
    const b=tau*i/n+f.id,d=(.12+Math.sqrt(v))*(.55+.45*Math.sin(i*17.3+3))*r;
    const p=k=>P(x+Math.cos(b)*d*k,y+Math.sin(b)*d*k+(kind==='spawn'||kind==='swap'?1.67*v:0),z+Math.sin(b*3)*d*k);
    line(c,...p(.48),...p(1),color,3*u);line(c,...p(.56),...p(.88),'#fffac3',1.4*u);
   }
  }
 }
 c.restore();
}

export function create(canvas,opts={}){
 const c=canvas.getContext('2d',{alpha:false}),scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,90);
 let surface=layer(2,2),renderer,hardware=false,hero,n={},bg,w=0,h=0,last=-1,clock=0;
 const pool=[],pre=new Image();pre.src=new URL('./assets/hunter.png',import.meta.url).href;
 const fallback=()=>{hardware=false;surface=layer(2,2);renderer=software(surface);w=h=0};
 try{
  const context=opts.cpu?null:surface.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
  if(context){
   renderer=new T.WebGLRenderer({canvas:surface,context,alpha:true,antialias:true});
   renderer.setClearColor(0,0);hardware=true;
   surface.addEventListener('webglcontextlost',fallback,{once:true});
  }else fallback();
 }catch{fallback()}
 const key=new T.DirectionalLight(0xffeedf,2.1),rim=new T.DirectionalLight(0x77dfff,3.6),fill=new T.HemisphereLight(0xfffbff,0xbe90c8,1.7);
 key.position.set(-3,6,5);rim.position.set(2,4,-4);scene.add(key,rim,fill);
 new GLTFLoader().load(new URL('./assets/hunter.glb',import.meta.url).href,g=>{
  const rig={};g.scene.traverse(o=>{rig[o.name]=o;if(o.isMesh){o.material.vertexColors=!!o.geometry.attributes.color;o.material.needsUpdate=true}});
  if(!rig.Body||!rig.Pistol||!rig.Sword)return;
  n=rig;n.base=n.Body.position.y;hero=g.scene;scene.add(hero);
 },undefined,()=>{});
 function resize(){
  const W=canvas.clientWidth||innerWidth,H=canvas.clientHeight||innerHeight;
  const scale=Math.min(devicePixelRatio||1,hardware?1.55:1.15,(hardware?1880:1220)/Math.max(W,H));
  const W2=Math.max(1,Math.round(W*scale)),H2=Math.max(1,Math.round(H*scale));
  if(w===W2&&h===H2)return;
  canvas.width=w=W2;canvas.height=h=H2;renderer.setSize(w,h,false);bg=null;
 }
 function P(x,y,z){point.set(x,y,z).project(camera);return [(1+point.x)*w*.5,(1-point.y)*h*.5]}
 function render(s,dt=0,mode='fight'){
  resize();clock+=Math.min(dt||0,.08);
  const title=mode==='title',p=s.player,m=clamp(s.mission|0,0,7),aspect=w/h,u=Math.max(.54,w/1300),portrait=aspect<.96;
  const pitch=title?.07:aspect<1.32?.63:.5,D=title?6:25,cy=title?.96:.84;
  const v=title?Math.max(2.54,3.55/aspect):Math.max(11.35,21.7/aspect);
  const sx=title?0:p.x*.15,sz=title?0:p.z*.16;
  camera.aspect=aspect;camera.fov=360/pi*Math.atan(v*.5/D);
  camera.position.set(sx,cy+D*Math.sin(pitch),sz+D*Math.cos(pitch));camera.lookAt(sx,cy,sz);
  camera.updateProjectionMatrix();
  if(title){camera.projectionMatrix.elements[8]=-.46;camera.projectionMatrix.elements[9]=portrait?-.20:.07}
  camera.updateMatrixWorld();
  if(!bg||last!==m){bg=backdrop(w,h,m);last=m}
  c.drawImage(bg,0,0);
  let shake=0;
  c.save();
  if(title){
   const [x,y]=P(0,.96,0),r=h/v;
   const bg=grad(c,y-r*.45,y+r*1.46,['#1a112000','#211629','#0e0917']);c.fillStyle=bg;c.fillRect(0,y-.45*r,w,h);
   glow(c,x,y,r*1.49,tint[m],.28);
   for(const rr of [.73,.76,.96,1.04])ell(c,x,y,r*rr,r*rr,null,tint[m]+'5d',u);
   for(let j=0;j<72;j++){
    const b=j*tau/72+clock*.024,d=j%6===0?.91:.985;
    line(c,x+Math.cos(b)*r*d,y+Math.sin(b)*r*d,x+Math.cos(b)*r*1.022,y+Math.sin(b)*r*1.022,tint[m]+'94',u);
   }
   ell(c,...P(0,0,0),r*.72,r*.075,'#080615ba');
  }else{
   for(const f of s.effects)if(f.kind==='impact'||f.kind==='slam')shake=Math.max(shake,clamp(1-f.t/.14)*Math.min(6,f.radius*5));
   c.translate(shake*u*Math.sin(81*clock),shake*u*Math.cos(117*clock));
   arena(c,P,w,h,m,s.clock);ground(c,P,s,u);
  }
  pool.forEach(o=>o.visible=false);
  if(!title)for(const e of s.enemies){
   let o=pool.find(a=>!a.visible&&a.userData.kind===e.kind);
   if(!o){o=foe(e.kind);scene.add(o);pool.push(o)}
   o.visible=true;moveFoe(o,e,s);
   if(e.hp<=0)o.scale.multiplyScalar(clamp(1-e.poseT/.32));
   if(e.flash>0)o.rotation.z=.15*Math.sin(e.poseT*43);else o.rotation.z=0;
  }
  if(hero)poseHero(hero,n,p,title?clock:s.clock,title);
  try{renderer.render(scene,camera);c.drawImage(surface,0,0,w,h)}
  catch(err){if(!hardware)throw err;fallback();resize();renderer.render(scene,camera);c.drawImage(surface,0,0,w,h)}
  if(!hero&&pre.naturalWidth){
   const [x,y]=title?P(0,0,0):P(p.x,p.y,p.z),H=title?h/v*2.23:(y-P(p.x,p.y+1.94,p.z)[1])*1.12,W=H*pre.naturalWidth/pre.naturalHeight;
   c.drawImage(pre,x-W*.555,y-H*.92,W,H);
  }
  if(!title)effects(c,P,s,u);
  c.restore();
  c.save();c.globalCompositeOperation='lighter';
  for(let j=0;j<68;j++){
   const x=(w*(j*.618033989%1)+Math.sin(clock*.69+j*7)*u*21+w)%w;
   const y=h*(1-((j*.7947+clock*(.038+.005*(j%9)))%1));
   c.globalAlpha=.44+.28*Math.sin(clock*1.64+j*1.34);
   line(c,x,y,x+u*(j%3),y-u*(2+j%4),tint[m],u*(.7+.36*(j%4)));
  }
  c.restore();
 }
 return {render,resize,get info(){return hardware?'webgl':'cpu'},get heroReady(){return !!hero}};
}
window.ArenaScene={create};

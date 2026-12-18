import {volumePass} from './arena-volume-fx.js?v=depth-1';
import {actionClip} from './arena-action-clips.js?v=huyetan-6';
import * as T from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {software} from './arena-fallback.js?v=requiem-1';
import {drawAnimeCast} from './arena-anime-fx.js?v=depth-1';
import {applyAnimeCastPose,animeCastHand} from './arena-anime-pose.js?v=huyetan-5';
import {washWorld,drawLandmarks,paintPlatform} from './arena-world-art.js?v=huyetan-4';
import {createLocomotion,applyLocomotion} from './arena-locomotion.js?v=huyetan-5';
import {bindHeroSkin} from './arena-hero-skin.js?v=huyetan-4';
import {createBodyMotion,bodyFacing,renderBudget,adaptBudget,budgetScale} from './arena-motion-polish.js?v=huyetan-5';
import {drawWeaponCrescendos,drawArtProjectile} from './arena-weapon-fx.js?v=huyetan-6';

const pi=Math.PI,tau=2*pi,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const tint=['#ff724f','#f5b26d','#4fe4ef','#ff8764','#9c99ff','#ff5e38','#ffba61','#ff3962'];
const dim=['#582a43','#564356','#194c60','#472940','#2f3460','#6e2931','#593148','#671e39'];
const dark=['#140f22','#221727','#101c32','#1e1428','#121432','#210f21','#1a1424','#210d20'];
const fog=['#ed9271','#cf8775','#497ca1','#8c5a6e','#777cb7','#fa6739','#cd9076','#da4864'];
const point=new T.Vector3(),swordAxis=new T.Vector3(-.545,-.831,.112).normalize(),gunAxis=new T.Vector3(.802,-.496,.324).normalize();
const clip=(x,y,z)=>new T.Vector3(x,y,z).normalize();
const follow=(from,to,dt,rate)=>from+(to-from)*(-Math.expm1(-dt*rate));
// Use simulation time so tracking comes to rest with a confirmed hit-stop.
// A minimum horizontal field keeps portrait play navigable; the title camera
// and the separately preserved perspective arena don't use this framing.
export function frameSideCamera(track,s,aspect,reduced=false){
 const p=s.player,b=s.bounds||{left:-8,right:8},clock=s.clock||0;
 const base=s.training?14.65:s.expedition?17.8:16.25;
 const span=Math.max(base-.75*clamp((aspect-1.82)/.85),14.5/aspect),half=span*aspect/2;
 const coverage=Math.min(Math.max(0,half-3.1),(b.right-b.left)*.5);
 const left=b.left+coverage,right=b.right-coverage;
 const facing=Math.sin(p.yaw||0)<0?-1:1;
 const moving=clamp((p.vx||0)*.19,-2.55,2.55);
 const ahead=(s.training||reduced?0:facing*clamp(half*.10,.75,1.55)+moving);
 const lookY=span*.205+Math.max(0,p.y-2.45)*.57;
 const reset=track.state!==s||track.mission!==s.mission||clock<track.time||
   Math.abs(track.x-p.x)>Math.max(10,half*.90);
 const dt=reset?0:clamp(clock-track.time,0,.10);
 if(reset){track.lead=ahead;track.x=clamp(p.x+ahead,left,right);track.y=lookY}
 else{
  track.lead=follow(track.lead,ahead,dt,6.7);
  const x=clamp(p.x+track.lead,left,right);
  track.x=clamp(follow(track.x,x,dt,9.8),left,right);
  track.y=follow(track.y,lookY,dt,p.y>2.45?8.5:5.5);
 }
 track.state=s;track.time=clock;track.mission=s.mission;
 return {span,half};
}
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
// Side-scrolling rail viaduct. Three separately painted depth planes are cached;
// all platform collision edges, shadows and combat cues use the game projection.
const steelSky=['#f6865f','#ffb762','#6ce9ef','#dc6c99','#978cff','#ff5732','#ffd48c','#ff3557'];
const laneMist=['#ab584d','#a56e5b','#276686','#93415d','#4b458c','#b53b29','#92705c','#8f2950'];
const forgeInk=['#231628','#231927','#101832','#21152b','#101333','#210e1f','#24162d','#210b22'];
// The background is painted on three retained layers in normalized coordinates.
// Character and platform outlines intentionally occupy the darkest, nearest plane.
const heavens=[
 ['#1c193a','#763f69','#df756b','#ffba7b','#5a374f'],
 ['#17182b','#523661','#b8656b','#f6b570','#564464'],
 ['#06122e','#153671','#18619a','#59dfdf','#20427a'],
 ['#100d29','#382145','#8c395b','#de6881','#5e335b'],
 ['#0b1136','#303468','#635dba','#b4afff','#605586'],
 ['#210c1b','#691628','#b73426','#f88d42','#41122c'],
 ['#2a1e32','#623952','#a15965','#f9c283','#774156'],
 ['#130d27','#501130','#9b1639','#f34452','#831444']
];
function paintLane(w,h,m){
 const W=Math.round(clamp(w*1.14,920,2064)),H=Math.round(W*.5625);
 let seed=43732+m*91;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const night=forgeInk[m],warm=steelSky[m],mist=heavens[m][2],twilight=heavens[m][1],pale=heavens[m][3];
 function paint(){
  const b=layer(W,H),c=b.getContext('2d');c.scale(W/1600,H/900);return [b,c];
 }
 const [far,c]=paint(),[middle,d]=paint(),[near,n]=paint();
 const curve=(g,pts,color,width)=>{
  g.beginPath();g.moveTo(pts[0],pts[1]);g.quadraticCurveTo(...pts.slice(2));g.lineWidth=width;g.strokeStyle=color;g.stroke();
 };
 const circle=(g,x,y,r,color,width=2)=>ell(g,x,y,r,r,null,color,width);
 const box=(g,x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 function cog(g,x,y,r,teeth=27){
  g.save();g.translate(x,y);
  for(let j=0;j<teeth;j++){g.rotate(tau/teeth);box(g,-r*.063,r*.916,r*.126,r*.167,night)}
  for(let j=0;j<8;j++){g.rotate(pi/4);box(g,-r*.049,r*.123,r*.098,r*.78,night)}
  for(const q of [.17,.39,.89,.97])circle(g,0,0,r*q,night,r*(q===.39?.045:.10));
  circle(g,0,0,.94*r,warm+'69',r*.012);circle(g,0,0,.17*r,warm+'84',r*.015);g.restore();
 }
 function cable(g,x,y,X,Y,sag,bold=3,links=false){
  const mid=(x+X)/2,drop=(y+Y)/2+sag;
  curve(g,[x,y,mid,drop,X,Y],night,bold);
  if(!links)return;
  const count=Math.floor(Math.hypot(X-x,Y-y)/14);
  for(let j=1;j<count;j++){
   const a=j/count,b=1-a,A=x*b+X*a,B=y*b*b+2*drop*b*a+Y*a*a;
   g.save();g.translate(A,B);g.rotate(Math.atan2(Y-y+2*sag*(1-2*a),X-x));
   ell(g,0,0,8,j%2?3:6,null,night,4.6);line(g,-4,-5,4,-5,warm+'52',1);g.restore();
  }
 }
 function turret(g,x,base,w,h,col=night,chimney=false){
  const y=base-h,skyline=y-w*(chimney?.12:.97+rnd()*.83);
  box(g,x-w*.5,y,w,h,col);box(g,x-w*.46,y,w*.091,h,pale+'17');box(g,x+w*.13,y,w*.26,h,'#11071428');
  for(let k of [-1,1]){
   box(g,x+k*.47*w-w*.058,y-w*.15,w*.116,h+w*.15,col);
   line(g,x+k*.49*w,y-w*.15,x+k*.49*w,base,pale+'37',1.7);
  }
  if(!chimney){
   shape(g,[[x-.59*w,y],[x-.24*w,y-w*.38],[x,skyline],[x+.23*w,y-w*.36],[x+.58*w,y]],col);
   shape(g,[[x-.57*w,y],[x-.21*w,y-w*.34],[x,skyline],[x-.12*w,y]],warm+'14');
   line(g,x,skyline-24,x,skyline+15,col,2);line(g,x-8,skyline-12,x+8,skyline-12,col,2.5);
  }else box(g,x-w*.63,y-w*.14,w*1.26,w*.19,col);
  for(let j=0;j<3;j++){const yy=y+w*(j*.72+.05);
   line(g,x-w*.63,yy,x+w*.63,yy,col,Math.max(4,w*.1));line(g,x-w*.61,yy-w*.04,x+w*.61,yy-w*.04,warm+'39',1);
  }
  if(chimney)return;
  for(let i=-1;i<=1;i++){
   const a=x+w*i*.224,b=y+w*.23;
   shape(g,[[a-w*.033,b],[a,b-w*.085],[a+w*.034,b],[a+w*.034,b+w*.27],[a-w*.033,b+w*.27]],pale+(i?'93':'dc'));
  }
  glow(g,x,y+w*.33,w*.54,warm,.28);
 }
 function crossing(g,x,y,X,r,thick=22){
  const span=(X-x)/r;
  for(let j=0;j<r;j++){
   const a=x+span*j;
   curve(g,[a,y+180,a+span*.02,y+29,a+span*.5,y+6],night,thick);
   curve(g,[a+span,y+180,a+span*.98,y+29,a+span*.5,y+6],night,thick);
   box(g,a-thick*.5,y,thick,433,night);
  }
  box(g,x,y-14,X-x,22,night);line(g,x,y-14,X,y-14,warm+'40',1.8);
  for(let xx=x;xx<X;xx+=22)box(g,xx,y-35,4,24,night);
  line(g,x,y-30,X,y-30,night,3.1);
 }
 function crystal(g,x,y,r,theta){
  g.save();g.translate(x,y);g.rotate(theta);
  shape(g,[[-r*.34,0],[-r*.27,-r*.68],[0,-r],[r*.22,-r*.61],[r*.27,0]],twilight,pale+'ac',2);
  shape(g,[[-r*.34,0],[-r*.27,-r*.68],[0,-r],[-r*.09,-r*.43],[r*.02,0]],warm+'85');
  shape(g,[[0,-r],[r*.22,-r*.61],[r*.27,0],[-r*.09,-r*.43]],pale+'52');
  line(g,0,-r,-r*.09,-r*.43,'#dbffffff',1.45);
  glow(g,0,-r*.79,r*.47,warm,.28);g.restore();
 }
 c.fillStyle=grad(c,0,758,heavens[m]);c.fillRect(0,0,1600,900);
 for(let i=0;i<480;i++)ell(c,rnd()*1600,rnd()*327,.5+rnd(),.5+rnd(),'#fff1d64b');
 const cx=[1060,548,1220,1110,959,1218,735,800][m],cy=[273,225,255,251,201,207,231,281][m],r=m===7?166:m===0?122:92;
 glow(c,cx,cy,3.6*r,pale,.51);glow(c,cx,cy,1.76*r,warm,.67);
 ell(c,cx,cy,r,r,grad(c,cy-r,cy+r,['#fff2c6',pale]));
 if(m!==1&&m!==5&&m!==6)ell(c,cx+(m===7?0:r*.18),cy-r*.096,r*.934,r*.934,grad(c,cy-r,cy+r,[night,twilight]));
 for(const q of [1.08,1.14,1.35])circle(c,cx,cy,q*r,pale+'7e',1);
 for(let i=0;i<80;i++){
  const b=i*tau/80,q=i%5===0?1.04:1.12;
  line(c,cx+Math.cos(b)*r*q,cy+Math.sin(b)*r*q,cx+Math.cos(b)*r*1.16,cy+Math.sin(b)*r*1.16,pale+'94',1.2);
 }
 // Layered, tapering clouds and fine painted streaks.
 for(let i=0;i<44;i++){
  const x=rnd()*1770-210,y=124+rnd()*319,span=110+rnd()*446;
  const a=[[x,y]];
  for(let j=1;j<16;j++)a.push([x+span*j/16,y-Math.sin(pi*j/16)*(rnd()*17+7)-j]);
  a.push([x+span,y-21],[x+span*.21,y+1]);shape(c,a,i%4?twilight+'50':pale+'44');
  line(c,x+span*.26,y-7,x+span*.92,y-19,pale+'2d',1+rnd()*2);
 }
 for(let j=0;j<4;j++){
  const a=[];for(let x=-16;x<1668;x+=21)a.push([x,403+j*71+79*Math.sin(.011*x+j)+rnd()*36]);
  a.push([1668,900],[-16,900]);shape(c,a,[twilight+'37',twilight+'69',night+'75',night+'a6'][j]);
 }
 if([0,1,3,6,7].includes(m)){
  for(let i=0;i<42;i++){
   const x=i*41+17*rnd(),y=420+126*rnd()-44*Math.cos(.009*x);
   c.globalAlpha=.24+.2*rnd();turret(c,x,752,14+rnd()*22,754-y,night,m===1||m===3);
  }
  c.globalAlpha=1;
 }
 // Each district has a distinct skyline and landmark, not just a palette.
 d.globalAlpha=.83;
 if(m===0){
  crossing(d,-30,475,1640,10,18);
  for(const [x,z] of [[288,300],[418,417],[502,313],[572,263],[106,246],[1340,257],[1481,349]]){
   turret(d,x,683,68,z);turret(d,x+42,687,22,z+38);
  }
  turret(d,397,712,100,440);turret(d,462,722,53,466);
  for(let j=0;j<12;j++){
   const x=677+rnd()*188,y=211+rnd()*112;
   curve(d,[x-9,y-4,x-3,y-2,x,y+2],night,2);curve(d,[x,y+2,x+4,y-4,x+11,y-5],night,2);
  }
  cable(d,483,298,1356,363,187,3.5);cable(d,483,331,1356,363,208,1.6);
 }else if(m===1){
  crossing(d,0,468,1600,8);
  for(let j=0;j<12;j++){
   const x=j<7?899+j*61:46+(j-7)*49,y=184+184*rnd();
   turret(d,x,652,28+rnd()*24,652-y,night,true);
   for(let k=0;k<16;k++)ell(d,x+1.22*k*k,y-k*8-15,11+3*k,13+1.9*k,night+'34');
  }
  cog(d,812,371,126,32);cog(d,1482,262,208,36);cog(d,277,474,144);
 }else if(m===2){
  for(let j=0;j<21;j++){
   const x=j*79,y=601+92*rnd(),r=(1+Math.cos(x*.007))*121+118*rnd();
   crystal(d,x,y,r+.5,rnd()*.84-.42);
  }
  for(const [x,y,w] of [[380,286,107],[875,375,126],[592,209,65],[1433,320,107]]){
   shape(d,[[x-w,y],[x+w,y-7],[x+.29*w,y+.41*w],[x+.12*w,y+.89*w],[x-.52*w,y+.4*w]],night);
   for(let j=-2;j<3;j++)crystal(d,x+j*.32*w,y,w*(1.23-.32*Math.abs(j)),j*.24);
   line(d,x-w,y,x+w,y-7,pale,2.3);
  }
 }else if(m===3){
  for(const [x,y,r] of [[307,220,156],[559,438,203],[1338,351,255],[907,509,134]]){
   cable(d,x,-13,x,y,0,4,true);cog(d,x,y,r,31);
  }
  for(let i=0;i<3;i++)cable(d,-20,-28+i*68,1610,8+i*97,433+i*61,3,true);
 }else if(m===4){
  for(const x of [257,520,1260,1462]){
   const y=174+rnd()*164;
   turret(d,x,699,70,699-y);circle(d,x,y-105,41,pale+'b2',2);circle(d,x,y-105,57,pale+'82',1);
   glow(d,x,y-105,120,'#b198ff',.68);
   let a=x,b=y-105;
   for(let j=0;j<13;j++){const X=a+(rnd()-.5)*70,Y=b-28;line(d,a,b,X,Y,'#cacdffb2',1.88);a=X;b=Y}
  }
  crossing(d,-80,487,1640,5);
 }else if(m===5){
  for(const [x,y,r] of [[1084,329,770],[472,202,799]]){
   shape(d,[[x-r,679],[x-.25*r,y+127],[x-.08*r,y],[x+.08*r,y],[x+.31*r,y+178],[x+r,686]],night);
   glow(d,x,y,166,'#ff471a',.9);line(d,x-r*.08,y,x+r*.08,y,'#ffdf9e',6);
   for(let j=-3;j<4;j++){
    let X=x+j*r*.021,Y=y;
    for(let i=0;i<14;i++){const a=X+j*9+32*rnd()-16,b=Y+21;line(d,X,Y,a,b,'#ff39137f',7);line(d,X,Y,a,b,'#ffb75e',1.7);X=a;Y=b}
   }
  }
  crossing(d,-30,466,1640,6);
 }else if(m===6){
  for(let j=0;j<3;j++){
   const y=314+j*121;
   crossing(d,0,y,1600,12);
   for(let a=0;a<13;a++){
    const x=133.33*a;box(d,x-12,y-104,24,109,night);
    glow(d,x,y-111,53,warm,.56);shape(d,[[x-9,y-96],[x+2,y-135],[x+6,y-118],[x+11,y-96]],pale);
   }
  }
 }else{
  for(const k of [-1,1]){
   for(let j=0;j<7;j++){
    const x=800+k*(141+j*48),y=470-j*8;
    shape(d,[[x-k*57,y+52],[x+k*162,y-132],[x+k*(149+j*16),y-344+j*35],[x+k*75,y-178]],night,warm+'56',1.7);
   }
   turret(d,800+k*526,700,96,388);
  }
  circle(d,800,281,233,night,12);circle(d,800,281,220,warm,1.82);
  for(let j=0;j<16;j++){
   const b=tau*j/16,A=(r,a=0)=>[800+r*Math.cos(b+a),281+r*Math.sin(b+a)];
   shape(d,[A(211),A(236,-.042),A(282),A(236,.042)],night,warm+'9d',1.35);
  }
  shape(d,[[670,281],[800,215],[930,281],[800,348]],warm+'67',warm,2);
  ell(d,800,281,28,76,'#130a1c');ell(d,800,281,8,47,'#ffb087');glow(d,800,281,105,warm,.49);
 }
 d.globalAlpha=1;d.fillStyle=grad(d,324,704,[mist+'00',mist+'70',night+'dc']);d.fillRect(0,324,1600,576);
 // Near-plane obstructions stay well clear of the center during play.
 for(let j=0;j<2;j++){
  const x=j?1513:68,k=j?-1:1;
  if(m===2||m===5){
   for(let a=0;a<6;a++){
    const X=x+a*k*54,Y=113+91*rnd();
    shape(n,[[X-94,-5],[X+47,-6],[X+13,Y*.61],[X-15,Y],[X-18,Y*.34]],night);
   }
  }else{
   box(n,x-29,-1,58,784,night);box(n,x-20,-1,10,784,'#100b1989');
   for(const y of [97,109,251,258,337,421,475,580]){
    line(n,x-42,y,x+42,y,night,14);line(n,x-42,y-6,x+42,y-6,pale+'43',2);
   }
   curve(n,[x,322,x+47*k,77,x+315*k,-30],night,55);curve(n,[x,322,x+47*k,77,x+315*k,-30],pale+'45',1.74);
   if(m===0||m>=6||m===3){
    const X=x+k*68;
    line(n,x,157,X+49*k,157,night,9);
    shape(n,[[X-27,159],[X+27,159],[X+27,372],[X+10,339],[X-5,366],[X-27,391]],dim[m],warm+'91',1.5);
    shape(n,[[X,204],[X+14,251],[X,320],[X-14,251]],null,pale+'ba',2);ell(n,X,253,7,12,pale+'c1');
   }
  }
  const A=x+196*k;
  cable(n,x,74,A+103*k,-3,98,3,m===3);line(n,A,81,A,227,night,2);
  shape(n,[[A-12,228],[A,209],[A+12,228],[A+9,254],[A,264],[A-9,254]],night);
  glow(n,A,240,73,pale,.58);ell(n,A,240,5,11,'#fff2c8');line(n,A-13,226,A+13,226,night,4);
 }
 n.fillStyle=grad(n,420,753,[night+'00',night+'53','#0f0d1ce0']);n.fillRect(0,420,1600,480);
 return [far,middle,near];
}
// Rain district. These scenery plates are baked once on first use. Actor-sized
// surfaces scroll at full speed; ironwork, trees and mist recede independently.
function cemeteryArt(){
 const make=(w,h)=>{const a=layer(w,h);return [a,a.getContext('2d')]};
 let state=81291;
 const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 const [rock,c]=make(1536,216),[yard,d]=make(2048,336),[grove,g]=make(2048,592),[spray,v]=make(768,176);
 const stone=['#23303d','#293543','#1b2735','#384451','#27303d','#192434'];
 const gray=['#414d57','#283440','#344453','#28333f','#18252e'];
 const ink='#09101a',blue='#506278',cold='#9eb1bf',fire='#ff7c32';
 function ash(a,w,h,strength){
  // Fine mineral texture in a single CPU pass, not a per-frame noise filter.
  if(!a.getImageData)return;
  const im=a.getImageData(0,0,w,h);if(!im?.data)return;
  const b=im.data;
  for(let j=0;j<b.length;j+=4)if(b[j+3]){
   const n=(rnd()+rnd()-1)*strength;
   b[j]+=n;b[j+1]+=n;b[j+2]+=n;
  }
  a.putImageData(im,0,0);
 }
 function block(a,x,y,w,h,fill,detail=0){
  const r=Math.min(w,h)*.16,dr=()=>.5+rnd()*r;
  const p=[[x+dr(),y+1],[x+w*.6,y+dr()*.2],[x+w-dr(),y+.4],[x+w-.5,y+dr()],[x+w-dr()*.3,y+h-dr()],[x+w-dr(),y+h-1],[x+dr(),y+h-.9],[x+.6,y+h-dr()],[x+.8,y+dr()]];
  shape(a,p,fill,'#090f19d4',1);
  line(a,...p[0],...p[1],cold+'72',1.25);line(a,...p[1],...p[2],cold+'52',1.1);
  line(a,...p[7],...p[8],cold+'42',.75);line(a,...p[5],...p[6],'#05091181',2);
  if(detail>0){
   for(let i=0;i<detail;i++){
    const X=x+3+rnd()*(w-8),Y=y+3+rnd()*(h-6);
    line(a,X,Y,X+Math.min(x+w-X-1,2+w*.41*rnd()),Y+rnd()*1.4-.7,rnd()>.63?'#d8e8f44a':'#08131d5e',1.3*rnd()+.35);
   }
   if(rnd()>.64){
    const X=x+w*(.3+.42*rnd());
    line(a,X,y,X-w*.07,y+h*.32,'#0a101acc',1.3);
    line(a,X-w*.07,y+h*.32,X-w*.05,y+h*.57,'#070b155c',.94);
   }
  }
 }
 c.fillStyle=ink;c.fillRect(0,0,1536,216);
 for(let j=0;j<13;j++){
  const y=j*14,h=14;
  for(let x=-rnd()*54;x<1536;){
   const w=25+rnd()*54;block(c,x,y,w,h,gray[~~(rnd()*5)],6);x+=w;
  }
 }
 for(let i=0;i<26;i++){
  const x=rnd()*1536,y=rnd()*122,R=15+rnd()*209;
  ell(c,x,y,R,2+13*rnd(),'#0c142951');
  for(let j=0;j<15;j++){
   const b=x+R*(rnd()-.5),q=y+9*rnd()-4;
   line(c,b,q,b+R*.17*rnd(),q,cold+'36',.9*rnd());
  }
 }
 c.fillStyle=grad(c,0,209,['#8996a440','#151f2a03','#090c16c5','#080c13']);c.fillRect(0,0,1536,216);ash(c,1536,216,17);
 function tree(a,X,Y,z,h,col){
  function fork(x,y,r,dir,len,n){
   let dx,dy;
   for(let j=0;j<4;j++){
    dir+=(rnd()-.48)*.7;
    const A=x+len*Math.sin(dir)*.25,B=y-len*Math.cos(dir)*.25;
    dx=Math.cos(dir)*r;dy=Math.sin(dir)*r;
    shape(a,[[x-dx,y-dy],[x+dx,y+dy],[A+.95*dx,B+.95*dy],[A-.95*dx,B-.95*dy]],col);
    if(n>2){
     ell(a,x,y,r,r,col);
     line(a,x-.7*dx,y-.7*dy,A-.74*dx,B-.74*dy,'#c5d9ee17',r*.18);
    }
    if(j===2&&n>0)fork(x,y,r*.48,dir+(rnd()>.5?1:-1)*(.34+.74*rnd()),len*.57,n-1);
    x=A;y=B;r*=.91;
   }
   if(n>0)for(const k of [-1,1])fork(x,y,r*(k<0?.61:.72),dir*.6+k*(.27+rnd()*.62),len*(.55+rnd()*.28),n-1);
  }
  fork(X,Y,z,(rnd()-.5)*.55,h,5);
 }
 for(let i=0;i<17;i++)tree(g,i*137+rnd()*66,601,6+rnd()*9,70+138*rnd(),'#212e3c');
 g.fillStyle=grad(g,75,590,['#859eb800','#58718526','#3e586791','#1c2836']);g.fillRect(0,0,2048,592);
 for(const [x,j] of [[92,24],[446,15],[1538,18],[1958,29]])tree(g,x,605,j,176+j*1.83,'#101926');
 // A wrought fence with octagonal stone piers. Broken finials and tilted slates
 // break the grid; the pale rim remains visible on small displays.
 for(let j=0;j<76;j++){
  const x=rnd()*2048,Y=254+rnd()*61,H=27+rnd()*98,W=19+rnd()*34;
  d.save();d.translate(x,Y);d.rotate((rnd()-.5)*.72);
  if(j%3){
   shape(d,[[-W*.5,0],[-W*.5,-H*.83],[0,-H],[W*.5,-H*.83],[W*.5,0]],'#202c36','#4c5960',1);
   line(d,0,-H*.7,0,-H*.23,'#556066',2.3);line(d,-W*.29,-H*.56,W*.29,-H*.56,'#556066',2.3);
  }else{
   line(d,0,-H,0,0,'#222933',10);line(d,-W*.48,-H*.69,W*.48,-H*.69,'#222933',9);
  }
  d.restore();
 }
 for(let i=0;i<8;i++){
  const x=i*256,Y=212;
  for(let j=0;j<17;j++){
   const X=x+15*j,H=Y-(rnd()>.87?rnd()*58:0);
   line(d,X,313,X,313-H*.43,ink,3.2);line(d,X+1,294,X+1,313-H*.43,'#c1e5f62e',.8);
   const y=313-H*.43;
   shape(d,[[X-4,y+1],[X-1,y-6],[X,y-17],[X+2,y-7],[X+4,y+1],[X,y+5]],ink);
   if(j%2===0)ell(d,X+6,261,6,15,null,ink,2);
  }
  for(let j of [238,246,279,287]){line(d,x,j,x+256,j,ink,4);line(d,x,j-2,x+256,j-2,'#8498a04a',1)}
  const h=i%2?142:112;
  for(let j=0;j<7;j++)block(d,x-18,h+j*24,36,24,stone[j%5],3);
  for(let j of [h-22,h-13,h+8,h+83,h+125])block(d,x-23,j,46,10,'#1e2835',3);
  shape(d,[[x-20,h-23],[x,h-53],[x+20,h-23]],'#161d29','#425363',1.2);
  ell(d,x,h-53,6,6,'#182331','#667785');
 }
 for(let i=0;i<1650;i++){
  const X=rnd()*2048,y=298+31*rnd(),r=3+6*rnd();
  shape(d,[[X-r,y],[X-r*.3,y-r*.51],[X+r,y],[X,y+r]],stone[~~(rnd()*6)]);
  if(i%4)line(d,X,y,X-9+rnd()*18,y-7-rnd()*25,ink+'9b',1+rnd());
 }
 d.fillStyle=grad(d,210,336,['#0f152000','#10182233','#0e121d']);d.fillRect(0,210,2048,126);
 ash(d,2048,336,11);
 // Misted cloud sprite made from optically thin overlapping cushions.
 for(let j=0;j<125;j++){
  const x=75+rnd()*618,y=84+(rnd()-.5)*69,R=21+rnd()*68;
  glow(v,x,y,R,'#a7c2de',.045+.089*rnd());
 }
 ash(v,768,176,6);
 return {rock,yard,grove,spray};
}
function tileStrip(c,image,x,y,w,h,alpha){
 c.save();c.globalAlpha*=alpha;
 for(let a=(x%w+w)%w-w;a<c.canvas.width;a+=w)c.drawImage(image,a,y,w+.5,h);
 c.restore();
}
function solemn(c,a,w,h,base,cx,M,t,m,reduce,lite){
 const mist=m===5?'#c04723':m===7?'#992a55':'#7397b1';
 c.imageSmoothingEnabled=true;
 c.fillStyle=grad(c,0,h,['#06112455','#0717291c','#06102166','#0c1425c6']);
 c.fillRect(0,0,w,h);
 const band=(scale,speed,Y,A,img)=>{const W=M*scale,H=W*img.height/img.width;
  tileStrip(c,img,w*.5-W*.5-M*cx*speed,base-H+M*Y,W,H,A)};
 band(32,.398,.55,m===0?.36:m===2?.07:.19,a.grove);
 c.fillStyle=grad(c,base-6*M,base,[mist+'00',mist+'39','#141e2c65']);c.fillRect(0,base-6*M,w,6*M);
 tileStrip(c,a.spray,M*(3*Math.sin(t*.11)-cx*.3),base-M*5.22,M*17,M*4.8,.15);
 band(28,.61,.26,m===0?.50:.32,a.yard);
 tileStrip(c,a.spray,M*(1.44*Math.cos(t*.22)-cx*.49),base-1.48*M,M*12,M*2.03,.19);
 // Low front lip of the floor is wet enough to catch both characters and fires.
 tileStrip(c,a.rock,w*.5-cx*M,base-.105*M,24*M,3.35*M,1);
 line(c,0,base,w,base,'#cbdddf8c',1.32);
 c.fillStyle=grad(c,base+M*.14,base+M*3.7,['#0c172000','#11182139','#060a12']);c.fillRect(0,base+M*.14,w,h);
 // Local warm-light sources: the basket, updraft and specular broken reflection.
 const range=7.7;
 for(let i=Math.floor((cx-w*.5/M)/range)-1;i<=(cx+w*.5/M)/range+1;i++){
  const X=(i*range-5.9-cx)*M+w*.5;
  if(X<-M*3||X>w+M*3)continue;
  const flicker=(Math.sin(t*7+i*11)*.054+Math.cos(t*9.34+i)*.038);
  const amber=i%3===1?'#ff904f':'#ff751f',Y=base-M*(i%2?.85:1.17);
  c.save();c.translate(X,Y);c.scale(M/64,M/64);
  const sy=(base-Y)*64/M;
  glow(c,0,-5,159,amber,.22+flicker*.48);glow(c,0,-3,79,amber,.35+flicker);
  shape(c,[[-22,sy],[-12,sy-8],[-7,11],[7,11],[12,sy-8],[22,sy]],'#171923','#674335',1.3);
  for(let y of [12,19,27,sy-14,sy-9])line(c,-13,y,13,y,'#514339',3.6);
  for(let j=0;j<5;j++){
   const x=(j-2)*5,V=-19-Math.sin(j+4*t)*5-16*Math.cos((j-2)*.74),q=6*Math.sin(t*3.6+j);
   shape(c,[[x-9,4],[x-5,-11],[x-9+q,V*.56],[x+q,V],[x+2,V*.64],[x+10,-9],[x+6,5]],j%2?'#ff9735db':'#ff531de4');
  }
  glow(c,0,-6,43,amber,.82+flicker);ell(c,0,-2,15,10,'#fff5bd');
  for(let k=-3;k<=3;k++)line(c,k*7,-5,k*3.4,13,'#221e1c',2.8);
  for(const y of [-6,8,12])line(c,y<0?-22:-14,y,y<0?22:14,y,'#2b211e',3.1);
  for(let j=0;j<(reduce?0:8);j++){
   const a=(t*.57+.127*j)%1,b=Math.sin(a*8+j*5)*11+5*a;
   line(c,b,-17-52*a,b+1,-20-52*a,'#ffb962ab',1.37);
  }
  c.globalCompositeOperation='lighter';
  c.save();c.translate(0,sy);c.scale(1.48,.57);glow(c,0,0,73,amber,.26+flicker);c.restore();
  const gleams=lite?10:21;
  for(let j=0;j<gleams;j++){
   const v=j/gleams,y=sy+v*85,dx=Math.cos(j*5.16+i*4+t*2.6)*8*(1+1.54*v);
   c.globalAlpha=(1-v)*(.18+.28*Math.cos(j*7)**2);
   line(c,dx-8-v*10,y,dx+Math.sin(j*2.08)*19+11,y,'#ffaf5d',1.12);
  }
  c.restore();
 }
}
function drizzle(c,w,h,cx,M,t,base,m,lite){
 if(m===5||m===7)return;
 c.save();
 const count=clamp((w*(lite?.047:.078))|0,lite?28:42,lite?76:145),scale=clamp(M/62,.58,1.6);
 for(let l=0;l<2;l++){
  c.beginPath();
  for(let j=0;j<count;j++){
   const v=(t*(1.04+.57*l+.19*Math.sin(j*5))+j*.87159)%1;
   const x=(((j*.61803+.123*l-M*cx*(.6+.16*l)/w-.076*v)%1+1)%1)*w,y=v*h;
   c.moveTo(x,y);c.lineTo(x-scale*(l?3.1:1.4),y+scale*(l?19:9));
  }
  c.strokeStyle=l?'#baefff2e':'#aacde51d';c.lineWidth=scale*(l?.79:.64);c.stroke();
 }
 c.strokeStyle='#bddced69';c.lineWidth=.87*scale;
 for(let j=0;j<18;j++){
  const v=(j*.792+t*1.04)%1, x=(j*.49851+Math.floor(j*.792+t*1.04)*.3457+cx*.019)%1*w,y=base+M*(.04+(j*.31674%1)*1.5);
  c.globalAlpha=(1-v)*.79;ell(c,x,y,12*scale*v,2.2*scale*v,null,'#b6d9e58f',.92*scale);
 }
 c.restore();
}

function lane(c,P,s,sky,w,h,m,cx,cy,unit,art,vista,reduce,lite){
 const warm=m===0?"#ffb36c":steelSky[m],night=m===0?"#141b24":forgeInk[m],t=reduce?0:s.clock,base=P(0,0,0)[1],l=cx-w*.5/unit,r=cx+w*.5/unit;
 if(vista.naturalWidth&&m===0){
  const W=Math.max(w*1.135,h*1.805),H=W*.5625;
  const sx=clamp(.016*w+cx*unit*.051,0,W-w);
  c.drawImage(vista,-sx,Math.min(0,base-.795*h),W,Math.max(h*1.13,H));
 }else for(let i=0;i<3;i++){
  const width=Math.max(w*1.04,h*1.74),height=Math.max(h,base/.764),x=-(cx+1.25)*unit*[.043,.137,.295][i];
  const shift=x-(width-w)*.43,start=Math.floor(-shift/width);
  for(let j=start;j<=start+1;j++){
   const x0=shift+j*width;
   if(x0>w||x0+width<0)continue;
   if(j%2){c.save();c.translate(x0+width,0);c.scale(-1,1);c.drawImage(sky[i],0,0,width+1,height);c.restore()}
   else c.drawImage(sky[i],x0,0,width+1,height);
  }
 }
 const beam=(x,y,W,H,col,border)=>{
  const [a,b]=P(x,y,0);c.fillStyle=col;c.fillRect(a,b,W*unit,H*unit);
  if(border){c.strokeStyle=border;c.lineWidth=1;c.strokeRect(a,b,W*unit,H*unit)}
 };
 washWorld(c,{w,h,base,index:m,x:cx,unit,t,reduced:reduce,lite});
 solemn(c,art,w,h,base,cx,unit,t,m,reduce,lite);
 drawLandmarks(c,P,s,{w,base,index:m,x:cx,unit,t,reduced:reduce,lite});
 for(const p of s.platforms||[]){
  if(p.x+p.width*.5<l||p.x-p.width*.5>r)continue;
  paintPlatform(c,P,p,m,t,reduce,lite);
 }
 if(Number.isFinite(s.gate)){
  const [x,y]=P(s.gate,0,0),U=unit;
  if(x>=-U&&x<=w+U){
   glow(c,x,y-U*1.4,U*2.45,'#62f5ce',.25);
   const p=(a,b)=>[x+U*a,y-U*b];
   shape(c,[p(-.69,0),p(-.69,1.95),p(0,2.93),p(.69,1.95),p(.69,0)],
     '#0b282ed8','#81cbbcc8',Math.max(1.35,U*.049));
   shape(c,[p(-.45,.08),p(-.45,1.88),p(0,2.58),p(.45,1.88),p(.45,.08)],
     '#53ddbd26','#9bffe0b8',Math.max(1,U*.026));
   ell(c,x,y-U*1.21,U*.22,U*.34,'#a9f6e426','#a5f0dcb8',Math.max(1,U*.023));
  }else{
   const k=x<0?-1:1,X=k<0?U*.4:w-U*.4,Y=y-U*1.35;
   shape(c,[[X+k*U*.12,Y],[X-k*U*.12,Y+U*.17],[X-k*U*.12,Y-U*.17]],'#a5f6df');
  }
 }
 for(const edge of [s.bounds?.left,s.bounds?.right]){
  if(!Number.isFinite(edge)||edge<l-.4||edge>r+.4)continue;
  const [x,y]=P(edge,0,0);
  beam(edge-.29,3.09,.58,3.1,night,'#6e4a59');beam(edge-.39,2.75,.78,.15,'#5b4352');
  shape(c,[P(edge-.41,3,0),P(edge,3.9,0),P(edge+.41,3,0)],'#211729',warm+'a4',1);
  glow(c,x,y-2.58*unit,.55*unit,warm,.61);ell(c,x,y-2.58*unit,.07*unit,.18*unit,'#ffdfad');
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
// Author each character once, then bake static armour plates to one mesh per
// articulation. Both rasterizers see the same silhouettes, normals and colours.
function bake(parent){
 const pos=[],col=[],norm=[],v=new T.Vector3(),N=new T.Matrix3(),meshes=parent.children.filter(o=>o.isMesh);
 if(!meshes.length)return;
 for(const o of meshes){
  o.updateMatrix();N.getNormalMatrix(o.matrix);
  const g=o.geometry,a=g.attributes.position,b=g.attributes.normal,I=g.index?.array;
  const rgb=o.material.color.clone().multiplyScalar(1+o.material.emissiveIntensity);
  for(let j=0;j<(I?I.length:a.count);j++){
   const i=I?I[j]:j;
   v.fromBufferAttribute(a,i).applyMatrix4(o.matrix);pos.push(v.x,v.y,v.z);
   v.fromBufferAttribute(b,i).applyMatrix3(N).normalize();norm.push(v.x,v.y,v.z);
   col.push(rgb.r,rgb.g,rgb.b);
  }
  parent.remove(o);
 }
 const geometry=new T.BufferGeometry();
 for(const [name,data] of [['position',pos],['color',col],['normal',norm]])geometry.setAttribute(name,new T.Float32BufferAttribute(data,3));
 parent.add(new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.12})));
}
const templates=new Map();
coreGeo.helm=new T.DodecahedronGeometry(.5,0);
coreGeo.rim=new T.TorusGeometry(.46,.043,5,24);
function foe(kind){
 if(templates.has(kind)){
  const g=templates.get(kind).clone();return groupRig(g,kind);
 }
 const group=new T.Group(),upper=new T.Group();upper.name='upper';group.add(upper);
 const boss=kind==='boss',brute=kind==='brute',moth=kind==='moth',sniper=kind==='sniper',shield=kind==='shield',big=boss||brute;
 const ink=metal('#161428'),voids=metal('#0f0b19'),ivory=metal('#e2cbba'),gold=metal(boss?'#ffca6d':'#daa175');
 const trim=metal(boss?'#db174f':brute?'#c05e28':shield?'#366dbc':sniper?'#174a62':moth?'#9560e7':'#983451');
 const shell=metal(boss?'#56245d':brute?'#655362':shield?'#556b9f':sniper?'#41506c':'#53415e');
 const light=metal(shield?'#6ed8ff':sniper?'#3effce':moth?'#f5a4ff':boss?'#ff284c':'#ff6a24',1.32),hot=metal('#fff6ca',.7);
 const part=(...v)=>piece(upper,...v);
 if(moth){
  part('helm',ink,0,.62,0,.63,.68,.45);part('prism',gold,0,.64,.16,.51,.59,.2);
  part('prism',voids,0,.64,.21,.44,.51,.19);part('prism',light,0,.64,.31,.26,.37,.08);
  part('prism',hot,0,.64,.35,.066,.23,.049);
  for(let j=0;j<4;j++)part('prism',j%2?trim:ink,0,.39-.116*j,0,.23-.039*j,.3,.18);
 }else{
  const w=big?1.23:sniper?.86:1;
  part('torso',ink,0,.97,0,.72*w,.84,.56);
  part('helm',shell,0,1.21,0,.88*w,.55,.62);
  part('prism',trim,0,1.16,.19,.8*w,.65,.38);
  part('prism',gold,0,1.17,.34,.26,.43,.14);part('prism',light,0,1.17,.39,.13,.29,.08);
  for(let j=0;j<3;j++)part('torso',j===1?gold:ink,0,.74+j*.077,0,.58*w,.093,.48);
  part('helm',ink,0,1.57,.042,.57,.57,.55);
  part('helm',shell,0,1.689,.03,.65,.38,.60);
  part('prism',trim,0,1.78,.067,.34,.43,.43);
  part('prism',gold,0,1.75,.256,.11,.29,.15);
  part('prism',voids,0,1.568,.219,.63,.33,.31);
  part('prism',sniper?ivory:shell,0,1.427,sniper?.36:.247,.29,sniper?.69:.36,.29,0,sniper?-1.08:-.38);
  if(sniper){
   part('prism',trim,0,1.74,-.25,.43,.44,.87,0,.26);
   part('prism',ink,0,.89,-.34,.69,1.46,.39,0,.38);
   part('prism',light,0,1.56,.387,.21,.15,.07);
  }
  if(boss){
   part('rim',gold,0,1.46,-.38,1.89,1.89,1);
   part('rim',trim,0,1.46,-.38,1.71,1.71,.42);
   for(let j=-5;j<=5;j++){
    const a=j*pi/8;part('prism',j%2?gold:light,.918*Math.sin(a),1.46+.918*Math.cos(a),-.38,.068,j%2?.26:.4,.085,-a);
   }
   part('spike',gold,0,2.07,.04,.131,.51,.13);part('prism',light,0,1.87,.249,.16,.33,.12);
  }
 }
 for(const k of [-1,1]){
  const arm=new T.Group();arm.name='arm'+k;upper.add(arm);
  const hand=(...v)=>piece(arm,...v);
  if(moth){
   arm.position.set(k*.14,.61,0);
   for(let j=0;j<4;j++){
    const x=.45+.1*Math.cos(j),y=.37-j*.21,a=k*(-.89-j*.27);
    hand('prism',ink,k*x,y,0,.49,1.22-.076*j,.19,a);
    hand('prism',trim,k*x,y,.053,.36,1.09-.08*j,.15,a);
    hand('prism',light,k*x,y,.12,.14,.74-.08*j,.035,a);
   }
   hand('prism',ink,k*.54,-.29,-.05,.38,.81,.14,k*.91);
   hand('prism',light,k*.53,-.29,.04,.12,.61,.07,k*.91);
   part('spike',ivory,k*.175,1.014,0,.049,.51,.058,-k*.56);
  }else{
   part('prism',light,k*.127,1.585,.338,.27,.077,.077,k*.31);
   part('prism',hot,k*.092,1.582,.371,.076,.052,.044,k*.31);
   part('prism',shell,k*.23,1.52,.204,.15,.316,.14,-k*.21);
   if(sniper)part('prism',gold,k*.195,1.75,-.147,.107,.55,.086,-.25*k,-.93);
   else{
    part('spike',gold,k*.284,1.765,.069,.166,.31,.15,-k*(brute?1.13:.75));
    part('spike',big?ivory:trim,k*(brute?.47:.388),1.884,.04,.128,boss?.61:brute?.49:.34,.14,-k*.24,-.25);
   }
   part('prism',trim,k*.25,.673,-.04,.34,.56,.48,-k*.34);
   if(big||!shield)part('prism',boss?trim:ink,k*.27,.863,-.284,.45,1.27,.27,-k*.33,.393);
   const leg=new T.Group();leg.name='leg'+k;group.add(leg);leg.position.set(k*.162,.72,0);
   piece(leg,'torso',ink,0,-.315,0,.248,.63,.27,k*.09);
   piece(leg,'prism',shell,0,-.456,.04,.274,.53,.275);
   piece(leg,'prism',trim,0,-.31,.118,.255,.24,.139);
   piece(leg,'box',voids,0,-.648,.064,.22,.143,.37);
   piece(leg,'prism',shell,0,-.625,.18,.29,.169,.29);
   arm.position.set(k*(big?.44:.355),1.288,0);
   hand('torso',ink,k*.06,-.275,.052,.24,.61,.2,k*.15);
   hand('helm',shell,k*.041,0,0,big?.65:.46,big?.51:.37,.5);
   hand('prism',trim,k*.098,.057,.093,big?.66:.46,big?.41:.3,.51,-k*.18);
   hand('prism',gold,k*.15,-.036,.129,big?.61:.38,.081,.36,-k*.18);
   hand('helm',ink,k*.1,-.592,.157,.244,.242,.27);
   hand('prism',brute?trim:shell,k*.089,-.436,.088,brute?.48:.304,.49,brute?.48:.33);
   if(big){
    hand('spike',gold,k*.19,.192,.024,.16,.466,.172,-k*.59);
    hand('spike',ivory,k*.333,.137,.052,.12,.351,.143,-k*.93);
    hand('prism',light,k*.137,-.434,.278,.094,.211,.078);
   }
   if(shield&&k===1){
    hand('prism',gold,0,-.29,.397,.971,1.43,.27);
    hand('prism',trim,0,-.29,.457,.877,1.321,.27);hand('prism',ink,0,-.29,.538,.651,1.15,.22);
    hand('prism',light,0,-.29,.609,.269,.736,.142);
    hand('rim',gold,0,-.29,.645,.481,.481,.53);
   }else if(sniper&&k===1){
    hand('prism',shell,0,-.502,.527,.28,.261,1.139);
    hand('prism',light,0,-.496,.869,.115,.118,.81);
    hand('rim',gold,0,-.493,.885,.327,.327,1);
   }else if(k===-1&&!brute&&!sniper){
    hand('box',gold,-.014,-.571,.328,.111,.38,.059,0,-.34);
    hand('prism',boss?trim:ivory,0,-.391,boss?1.041:.782,.107,.247,boss?1.68:1.11,0,-.32);
    hand('prism',light,0,-.34,boss?1.103:.799,.12,.056,boss?1.49:.986,0,-.32);
   }
   bake(leg);
  }
  bake(arm);
 }
 bake(upper);templates.set(kind,group);return groupRig(group.clone(),kind);
}
function groupRig(g,kind){
 const lookup=n=>g.getObjectByName(n),upper=lookup('upper'),arms=[lookup('arm-1'),lookup('arm1')],legs=[lookup('leg-1'),lookup('leg1')];
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.1,emissive:0xff4022,emissiveIntensity:0});
 g.traverse(o=>{if(o.isMesh)o.material=mat});
 g.userData={kind,upper,legs,arms,mat};return g;
}
function moveFoe(g,e,s){
 const {legs,arms,upper,mat}=g.userData,phase=s.clock*10+e.id,wind=e.pose==='wind',fly=e.kind==='moth',rush=e.pose==='strike';
 const scale=e.kind==='boss'?1.41:e.kind==='brute'?1.29:1;
 g.scale.setScalar(scale);g.position.set(e.x,e.y,e.z);
 g.rotation.y=s.side?(Math.sin(e.yaw)>=0?1:-1)*(fly?.22:e.kind==='shield'?.80:.924):(e.yaw||0);
 upper.position.y=fly?.089*Math.sin(phase):e.pose==='run'?.044*Math.sin(phase*2):.014*Math.sin(phase*.37);
 upper.rotation.x=rush?.33:wind?-.13:e.pose==='hurt'?-.21:0;
 upper.rotation.y=wind?.17:0;
 for(let i=0;i<2;i++){
  const k=i?1:-1;
  arms[i].rotation.z=fly?k*Math.sin(phase*1.4)*.279:wind?k*.56:k*.07;
  arms[i].rotation.x=fly?0:rush?-.27:wind?-.66:k*.181*Math.sin(phase);
  arms[i].rotation.y=fly?k*Math.sin(phase)*.67:0;
  if(legs[i])legs[i].rotation.x=e.pose==='run'?k*.51*Math.sin(phase):k*.125;
 }
 if(s.advanced){
  // Compact wind-up and a committed forward lean contrast with the stagger.
  const tell=wind?ease(1-e.timer/(e.wind||1)):0,drive=rush?Math.sin(pi*clamp(e.poseT/.24)):0;
  const recoil=e.pose==='hurt'?1-ease(e.poseT/.24):0;
  upper.rotation.x+=-.17*tell+.22*drive-.23*recoil;
  upper.rotation.z=(Math.sin(e.yaw)>0?1:-1)*recoil*.19;
  upper.position.y-=.091*tell+.075*drive;
  if(!fly){
   arms[0].rotation.x-=.84*tell+.43*drive;
   arms[1].rotation.x-=(e.kind==='sniper'?.69:.54)*tell+.41*drive;
   legs[0].rotation.x-=tell*.34+drive*.36;
   legs[1].rotation.x+=tell*.17+drive*.22;
  }
  mat.emissive.set(e.broken>0?'#68dfff':e.flash>0?'#ffcb93':'#ff3518');
  mat.emissiveIntensity=e.flash>0?.29:e.broken>0?.09:wind?.10+.19*tell:e.angry?.08:0;
  return;
 }
 upper.rotation.z=0;mat.emissive.setHex(0xff4022);
 mat.emissiveIntensity=e.flash>0?Math.min(.33,e.flash*2.4):wind?.126:e.angry?.084:0;
}

// Articulate the rigid parts around the pivots authored in hunter.glb.
// Advanced-mode fight choreography. Each clip has its own weight transfer,
// twist, lead arm, rear counterbalance and recovery, on the simulation clock.
const schools={
 attack:['#65eaff','#b8fbff'],basic:['#f89042','#ffdfa0'],
 mana:['#ab68ff','#f0b2ff'],fusion:['#ff4261','#ffe875']
};
const animeMana=(id,weapon)=>weapon==='sword'&&(id==='mana'||id==='manaUp'||id==='manaDown');
const animeLight={mana:'#259cff',manaUp:'#ff6038',manaDown:'#8b4bfa'};
function school(id){
 return id.startsWith('fusion')?'fusion':id.startsWith('mana')?'mana':id.startsWith('basic')?'basic':'attack';
}
function advancedPose(n,p,t,aim,reduced,polish=false){
 const a=p.advancedMove,tag=p.pose,air=!p.grounded;
 if(p.hp<=0||tag==='hurt'||tag==='dead')return;
 const up=clamp((p.vy||0)/9,-1,1);
 if(!a){
  if(tag==='jump'){
   const kick=(p.jumps||0)>1?1:0,fly=clamp(p.poseT/.49);
   n.Body.rotation.x=.21-.21*up;
   n.ArmR.rotation.x=.61*up-.38;n.ArmL.rotation.x=-.64-up*.67;
   n.LegR.rotation.x=-.57-.42*up;n.LegL.rotation.x=.29-.29*up;
   n.ShinR.rotation.x=.67+.23*up;n.ShinL.rotation.x=.86+.2*up;
   if(kick){
    const lift=Math.sin(pi*fly);
    n.Body.rotation.x-=.46*lift;n.ArmL.rotation.z=1.49*lift;n.ArmR.rotation.z=-1.33*lift;
    n.LegR.rotation.x-=.6*lift;n.TailR.rotation.x+=.56*lift;n.TailL.rotation.x+=.65*lift;
   }
  }else if(tag==='dash'){
   n.Body.rotation.x=1.03;n.Body.position.y-=.104;
   n.ArmR.rotation.x=.95;n.ArmL.rotation.x=.88;n.LegR.rotation.x=-1.24;n.LegL.rotation.x=.38;
   if(polish){
    const a=clamp(p.poseT/.15),whip=Math.sin(pi*a);
    n.Body.rotation.set(air?.65+.58*whip:.97+.16*whip,-.24*whip,-.08);
    n.Head.rotation.x=-.36-.15*whip;
    n.ArmL.rotation.x=.68+.35*whip;n.ArmR.rotation.x=.56+.61*whip;
    n.ForearmL.rotation.x=-.50+.32*whip;n.ForearmR.rotation.x=-.32;
    n.LegR.rotation.x=air?-.94-.29*whip:-1.12;
    n.LegL.rotation.x=air?.72+.24*whip:.39;
    n.ShinR.rotation.x=air?.96-.60*whip:.64;
    n.ShinL.rotation.x=air?.79+.30*whip:.53;
    n.TailL.rotation.x+=.30+.44*whip;n.TailR.rotation.x+=.29+.56*whip;
   }
  }else if(tag==='idle'){
   n.Body.rotation.x=.08;n.Body.rotation.y=-.18;
   n.LegL.rotation.x=-.19;n.LegR.rotation.x=.17;n.ShinL.rotation.x=.13;
   n.Body.position.y-=.031;n.Head.rotation.x=-.055;
   if(p.weapon==='sword'){n.ArmR.rotation.x=-.29;n.ForearmR.rotation.x=-.25}
  }
  return;
 }
 const v=clamp(a.age/Math.max(.06,a.duration)),wind=ease(v/.27),cut=ease((v-.19)/.31),rest=ease((v-.59)/.41);
 const load=wind*(1-cut),thrust=cut*(1-rest),swing=load-thrust,bell=Math.sin(pi*v);
 const upMove=a.dir==='up'||a.id==='launcher',low=a.dir==='down'||a.id==='sweep';
 const fusion=a.kind==='fusion',magic=a.kind==='mana',skill=a.kind==='basic',turn=a.id==='ground2'||a.id==='air2'||low?-1:1;
 const finish=a.id==='ground4'||a.id==='air3'||fusion;
 const power=finish?1.17:1,extension=(thrust*.95+bell*.31)*power;
 // A shorter silhouette on low moves and deep plant on finishers.
 n.Body.position.y=n.base+(air?.04:low?-.25:upMove?-.19*load+.09*thrust:-.15*load-.12*thrust);
 n.Body.rotation.set((low?.45:.045)+thrust*(upMove?-.31:skill?.53:.31)-.19*load,
   turn*(.57*load-.66*thrust)*power,turn*bell*.077);
 n.Head.rotation.set(upMove?-.32:low?-.24:-.13*thrust,-.56*n.Body.rotation.y,0);
 n.LegL.rotation.x=air?-.76-.3*bell:-.28-.40*thrust-.31*load;
 n.LegR.rotation.x=air?.34-.34*load:.19+.25*thrust;
 n.ShinL.rotation.x=air?.71:.29+.32*load+(low?.53:0);
 n.ShinR.rotation.x=air?.91:.087+.31*load+(low?.31:0);
 n.TailL.rotation.x=.27+bell*.81;n.TailR.rotation.x=.19+thrust*.98+load*.42;
 n.TailR.rotation.z=-.09-.21*load;n.TailL.rotation.z=.14+.18*thrust;
 n.ArmL.rotation.set(.68*thrust-.86*load,0,.12+bell*.39);
 n.ForearmL.rotation.x=-.26-.77*load;
 n.ArmR.rotation.set(-.23-.93*extension-.38*load,turn*(.56*load-.18*thrust),-.19-.35*load);
 n.ForearmR.rotation.x=-.08-.83*load;
 if(a.weapon==='sword'){
  let angle=(upMove?-.91+2.29*cut:low?-.5+.67*cut:turn*(1.07-2*cut))*(1-rest)-.36*rest;
  if(a.id==='ground3')angle=.02-.21*swing;
  if(magic||fusion)angle=(upMove?1.43:low?-.66:.18)*thrust+1.77*load-.29*rest;
  n.ArmR.rotation.x-=angle*.41;
  aim(n.Sword,swordAxis,clip(-.13,Math.sin(angle),Math.cos(angle)));
 }else if(a.weapon==='gun'){
  const ang=(upMove?.84:low?-.44:0)+.14*Math.sin((a.age||0)*44)*thrust;
  n.ArmL.rotation.set(-.66-.82*wind-ang+.78*rest,.28*swing,-.14-.16*thrust);
  n.ForearmL.rotation.x=-.27-.91*load;
  n.ArmR.rotation.x=.39*thrust-.43*load;
  aim(n.Pistol,gunAxis,clip(0,Math.sin(ang),Math.cos(ang)));
 }else if(a.weapon==='chain'&&n.Crescent){
  n.ArmR.rotation.x=-.31-2.33*load-.97*thrust;
  n.ArmR.rotation.z-=.38*thrust;
  const q=new T.Quaternion();n.Crescent.parent.getWorldQuaternion(q);
  const k=Math.sin(p.yaw)>=0?1:-1;
  n.Crescent.quaternion.copy(q.invert()).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-k*(1.67-1.39*load+.78*thrust)));
 }else if(a.weapon==='fist'){
  for(const [k,arm,wrist] of [[1,n.ArmR,n.ForearmR],[-1,n.ArmL,n.ForearmL]]){
   const strike=k===turn||fusion?thrust:0;
   arm.rotation.set(-.27-1.18*strike+.13*load+(upMove?-.79*strike:0),k*.08,-k*.18);
   wrist.rotation.x=-1.46+1.31*strike;
  }
 }
 if(!reduced&&fusion){
  n.TailR.rotation.z-=.19*bell;n.TailL.rotation.z+=.19*bell;
 }
}

function poseHero(root,n,p,t,title,side,advanced=false,reduced=false,yawVisual=null,clips=false){
 const tag=title?'idle':p.pose,age=p.poseT||0,run=tag==='run',dash=tag==='dash',jump=tag==='jump';
 const cut=tag.startsWith('slash'),rise=tag==='launch',drop=tag==='slam',shoot=tag.startsWith('shot')||tag.startsWith('charg');
 const dead=tag==='dead',combo=tag==='slash2'?-1:1;
 const stride=run?Math.sin(t*14):0,breath=.015*Math.sin(t*2.7),u=clamp(age/(tag==='slash3'?.32:rise?.3:.21));
 const sweep=ease((u-.025)/.87),arc=(sweep-.5)*combo;
 root.position.set(title?0:p.x,title?0:p.y,title?0:p.z);
 root.rotation.y=title?-.14+.5*Math.sin(t*.47):side?(yawVisual??(Math.sin(p.yaw)>=0?1:-1)*1.21):p.yaw;
 n.Body.position.set(0,n.base,0);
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
 if(n.GloveL&&n.GloveR)n.GloveL.visible=n.GloveR.visible=!title&&p.weapon==='fist';
 if(n.Crescent)n.Crescent.visible=!title&&p.weapon==='chain';
 n.Sword.quaternion.identity();n.Pistol.quaternion.identity();
 function aim(item,axis,direction){
  const q=new T.Quaternion();item.parent.getWorldQuaternion(q);
  direction.applyQuaternion(root.quaternion).applyQuaternion(q.invert());
  item.quaternion.setFromUnitVectors(axis,direction);
 }
 const cast=tag.startsWith('chain')||tag==='pull',punch=tag.startsWith('fist')||tag==='burst';
 if(!title&&p.weapon==='fist'){
  const both=tag==='burst',left=tag==='fist2',power=punch?Math.sin(pi*clamp(age/(both?.40:tag==='fist3'?.32:.16))**.69):0;
  for(const suffix of ['L','R']){
   const lead=(suffix==='L')===left||both,drive=lead?power:0;
   n['Arm'+suffix].rotation.x=run?n['Arm'+suffix].rotation.x:-.39-drive*1.11;
   n['Forearm'+suffix].rotation.x=-1.57+drive*1.41;
  }
  n.Body.rotation.y=power*(left?-.37:.37);n.Body.rotation.x+=power*.21;
 }
 if(n.Crescent?.visible){
  const power=cast?Math.sin(pi*clamp(age/(tag==='pull'?.39:tag==='chain3'?.42:.27))**.68):0;
  if(cast){n.ArmR.rotation.x=-.21-1.11*power;n.ForearmR.rotation.x=-.37;n.Body.rotation.y=.21*power}
  // Face the filigree towards the viewer, including on left-facing frames.
  const q=new T.Quaternion();n.Crescent.parent.getWorldQuaternion(q);
  const k=Math.sin(p.yaw)>=0?1:-1;
  n.Crescent.quaternion.copy(q.invert()).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-k*(1.83-power*.58)));
 }
 if(!title&&side){
  const lean=cut||rise?Math.sin(u*pi):0;
  n.Body.rotation.x+=lean*.27;
  n.Body.position.y-=.059*lean;
  n.TailL.rotation.x+=.24*lean;n.TailR.rotation.x+=.27*lean;
  if(cut){n.ArmR.rotation.x=-.39-1.09*lean;n.ArmR.rotation.z-=.22*lean}
  if(shoot&&tag!=='charge')n.Body.rotation.x-=.22*Math.sin(pi*clamp(age/.16));
  if(jump){n.LegL.rotation.x+=.22*Math.cos(age*6);n.LegR.rotation.x-=.17*Math.cos(age*6)}
 }
 const m=side&&p.motion;
 if(m&&(m.id==='signature'||m.id==='reverse')&&age<.69&&t-m.time<(m.id==='signature'?.66:.48)){
  const progress=clamp((t-m.time)/(m.id==='signature'?.66:.48)),power=Math.sin(pi*progress);
  const up=ease(progress*3.8),swing=ease((progress-.28)*2.4);
  n.Body.position.y+=power*(m.id==='signature'?.16:-.105);
  n.Body.rotation.x+=power*(swing*.52-.32);
  n.Body.rotation.y+=power*(up*.43-swing*.76);
  n.TailL.rotation.x+=.55*power;n.TailR.rotation.x+=.41*power;
  n.ArmR.rotation.x-=power*(m.weapon==='sword'?1.65:.51);
  n.ArmL.rotation.x-=power*(m.weapon==='gun'?.11:.72);
  n.LegL.rotation.x-=power*.35;n.LegR.rotation.x+=power*.32;
 }
 if(shoot)aim(n.Pistol,gunAxis,clip(0,tag==='charge'?0:Math.max(.01,.16-age),1));
 if(cut&&side)aim(n.Sword,swordAxis,clip(-.17,Math.sin(arc*2.34),Math.cos(arc*2.34)));
 else if(cut)aim(n.Sword,swordAxis,clip(Math.sin(arc*3.7),combo*.18,Math.cos(arc*3.7)));
 else if(rise)aim(n.Sword,swordAxis,clip(-.19,Math.sin(sweep*2.64-1.04),Math.cos(sweep*2.64-1.04)));
 else if(drop)aim(n.Sword,swordAxis,clip(-.22,-.72,.58));
 else if(side)aim(n.Sword,swordAxis,run||dash?clip(-.23,-.24,-.92):clip(-.16,-.37,.93));
 else if(!title)aim(n.Sword,swordAxis,clip(-.96,-.38,dash||run?-.83:.22));
 if(!title&&side&&advanced){
  if(clips&&p.advancedMove){
   advancedPose(n,p,t,aim,reduced,true);
   return actionClip(root,n,p,aim,swordAxis,gunAxis,reduced);
  }
  if(!animeMana(p.advancedMove?.id,p.advancedMove?.weapon))advancedPose(n,p,t,aim,reduced,yawVisual!==null);
 }
 return null;
}
function ring(c,P,x,y,z,r,fill,stroke,lw){
 const pts=[];for(let j=0;j<54;j++){const a=j*tau/54;pts.push(P(x+r*Math.sin(a),y,z+r*Math.cos(a)))}
 shape(c,pts,fill,stroke,lw);
}
function ground(c,P,s,u){
 if(s.side){
  const M=P(1,0,0)[0]-P(0,0,0)[0];
  for(const a of [s.player,...s.enemies]){
   let floor=0;
   if(a===s.player)for(const p of s.platforms||[])if(Math.abs(a.x-p.x)<=p.width*.5&&a.y>=p.y-.036)floor=Math.max(floor,p.y);
   const [x,y]=P(a.x,floor,0),w=M*(a.kind==='boss'?.88:.56)/(1+.25*Math.abs(a.y-floor));
   const [hx,hy]=P(a.x,a.y+(a.kind==='moth'?.63:a.kind==='boss'?1.57:.99),0);
   if(hx<-2*M||hx>c.canvas.width+2*M)continue;
   if(a===s.player){
    glow(c,hx,hy,M*1.62,'#070820',.44);
    glow(c,hx,hy,M*1.09,'#76d8ff',.20);
   }else glow(c,hx,hy,M*(a.kind==='boss'?2.24:1.46),'#0b041c',.58);
   ell(c,x,y,w,w*.099,'#0b0619c0');
   if(a===s.player){
    const ink=a.weapon==='gun'?'#ffe09d':a.weapon==='chain'?'#dbb5ff':a.weapon==='fist'?'#ffb38b':'#a5efff';
    const width=Math.max(7,w*.85);
    ell(c,x,y,width,width*.13,ink+'36');
    line(c,x-width*.67,y-.7,x+width*.67,y-.7,ink+'bb',Math.max(1.15,M*.026));
   }
  }
  for(const f of s.effects)if(f.kind==='warning'){
   const [x,y]=P(f.x,f.y,0),r=f.radius*M,v=clamp(f.t/f.life);
   c.fillStyle=grad(c,y-.82*M,y,['#ff163000','#ff163074']);c.fillRect(x-r,y-.82*M,r*2,.82*M);
   line(c,x-r,y-3,x+r,y-3,'#f1324e',6*u);line(c,x-r*v,y-3,x+r*v,y-3,'#ffdfac',2.7*u);
   for(const k of [1,-1])line(c,x+r*k,y,x+r*k,y-.2*M,'#ff9b6d',2*u);
  }
  return;
 }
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
// Tiny ground contacts are painted in world space. When combat stops the
// trail also stops; a camera turn never drags footprints with the player.
function footFX(c,P,s,state,M,reduced){
 const p=s.player,t=s.clock,reset=state.s!==s||t<state.t||state.mission!==s.mission;
 if(reset){state.s=s;state.mission=s.mission;state.points.length=0;state.x=p.x;state.grounded=p.grounded;state.travel=0}
 const dx=p.x-state.x;
 if(!reduced&&!reset&&t>state.t){
  state.travel=p.grounded&&p.pose==='run'?state.travel+Math.min(.40,Math.abs(dx)):0;
  if((p.grounded&&!state.grounded)||state.travel>=.94||
    (p.grounded&&p.pose==='dash'&&state.pose!=='dash')){
   const land=!state.grounded,dash=p.pose==='dash',sign=Math.sign(dx)||((Math.sin(p.yaw)||1)>0?1:-1);
   state.points.push({x:p.x-(land?0:.22*sign),y:p.y,t,land,dash,sign});
   state.travel%=.94;
  }
 }
 state.x=p.x;state.grounded=p.grounded;state.t=t;state.pose=p.pose;
 while(state.points.length&&t-state.points[0].t>.31)state.points.shift();
 if(reduced)return;
 c.save();
 for(const o of state.points){
  const q=clamp((t-o.t)/.31),scale=o.land?1.45:o.dash?1.26:.84;
  const [X,Y]=P(o.x,o.y,0);
  if(X<-M||X>c.canvas.width+M)continue;
  c.globalAlpha=(1-q)*.58;
  const W=M*scale*(.12+.51*ease(q*1.25));
  ell(c,X,Y-M*.035,W,W*.17,o.dash?'#75c6da42':'#a6b8c73b');
  for(let j=0;j<(o.land?5:3);j++){
   const k=j%2===0?o.sign:-o.sign,x=X-k*W*(.38+.28*j),y=Y-M*(.07+Math.sin(q*pi)*(.09+j*.033));
   line(c,x,y,x-k*M*(.07+.07*(1-q)),y-M*.03,o.dash?'#b4f4ffd9':'#b9cbd7ae',Math.max(.8,M*.018));
  }
 }
 c.restore();
}
// Local effect clocks keep each stroke stable across hit-stop and pause.
// The luminous tip leads a tapered trail, rather than flashing a full disc.
function ease(t){t=clamp(t);return t*t*(3-2*t)}
function wisp(c,fn,begin,end,width,col){
 if(end<=begin)return;
 const edge=[],back=[];
 for(let i=0;i<=21;i++){
  const a=i/21,v=begin+(end-begin)*a;
  edge.push(fn(v,1));back.unshift(fn(v,1-Math.sin(a*pi)*width));
 }
 shape(c,edge.concat(back),col);
}
function flare(c,x,y,w,h,a,color){
 const co=Math.cos(a),si=Math.sin(a),p=(u,v)=>[x+co*u-si*v,y+si*u+co*v];
 shape(c,[p(-w,0),p(-.092*w,-.082*h),p(0,-h),p(.092*w,-.082*h),p(w,0),p(.092*w,.082*h),p(0,h),p(-.092*w,.082*h)],color);
}
function magic(c,X,Y,A,B,v,col,u){
 ell(c,X,Y,A,B,null,col+'92',1.7*u);
 for(let j=0;j<4;j++){
  const a=pi*.5*j+v*1.8,b=a+1.21;
  c.beginPath();c.ellipse(X,Y,A*.89,B*.89,0,a,b);c.strokeStyle=col;c.lineWidth=2.3*u;c.stroke();
  const x=X+A*Math.cos(a),y=Y+B*Math.sin(a);
  flare(c,x,y,5*u,8*u,a,'#fff6df');
 }
}
function motionFX(c,f,X,Y,M,u,v,col,reduce){
 const kind=f.kind,q=1-v,e=1-q*q,R=f.radius*M,dir=Math.sin(f.yaw||0)<0?-1:1;
 if(kind==='hop'||kind==='land'){
  const hop=kind==='hop',H=R*(hop?.44:.22)*Math.sin(v*pi);
  ell(c,X,Y,R*e,H*.48,null,'#ffe7c192',u*1.6);
  for(let k of [-1,1]){
   const at=(x,y)=>[X+x*k*R,Y-y*H];
   shape(c,[at(.12*e,0),at(.66*e,.31),at(.91*e,.77),at(.67*e,.28),at(1.18*e,.31),at(e,0)],'#fbbd7261');
   if(!reduce)for(let j=0;j<4;j++){
    const r=e*(.39+.25*j);
    line(c,...at(r,.36+j*.39),...at(r+.11*q,.44+j*.39),'#ffe0ad',u*1.5);
   }
  }
  return true;
 }
 if(kind==='swap'||kind==='ember'||kind==='gate'||kind==='spawn'){
  const gate=kind==='gate',spawn=kind==='spawn',ember=kind==='ember',swap=kind==='swap';
  const color=gate?'#61ffcf':ember?'#ffb648':spawn?'#f43c60':({gun:'#ffac42',sword:'#61eaff',chain:'#bb7cff',fist:'#ff7029'}[f.weapon]||col);
  const w=R*(.21+e*.74),h=gate?M*1.8:ember?w:.21*w,b=Y-(gate?h:ember?v*M:swap?e*M*1.6:.09*M);
  magic(c,X,b,w,h,v,color,u);
  if(gate||spawn){
   if(e>.04)for(let j=-3;j<=3;j++){
    const x=X+j*w*.21,height=(1-Math.abs(j)*.14)*(gate?M*4.4:M*2.53)*e;
    line(c,x,Y,x,Y-height,color+'72',u*1.5);glow(c,x,Y-height,9*u,color,.56);
   }
  }else if(!reduce){
   for(let j=0;j<7;j++){
    const a=1.7*v+j*tau/7;
    flare(c,X+Math.cos(a)*w,b+Math.sin(a)*w*.63,4*u,10*u,a,color);
   }
  }
  glow(c,X,b,31*u,color,.53);
  return true;
 }
 if(kind==='dash'){
  const p=(t,h)=>[X+t*R*dir,Y-h*M];
  for(let i=0;i<(reduce?3:8);i++){
   const height=.16+i*.177,tail=v*(.72+.11*Math.sin(i)),head=Math.min(1,v*2.3+.12);
   shape(c,[p(tail,height),p(head*.8,height+.06),p(head,height+.16),p(head*.71,height+.014)],i%2?'#3decff81':'#b07aff76');
  }
  if(!reduce)for(let k=0;k<3;k++){
   const [x,y]=p(.16+k*.33,.77);
   if(v*2.35>=k*.33)ell(c,x,y,(.19+.23*v)*M,(.44+.25*v)*M,null,'#89eaff66',u*1.35);
  }
  return true;
 }
 if(kind==='shot'||(kind==='charge'&&!f.hostile)){
  const charge=kind==='charge',power=f.stage===3,rr=R*(power?1.42:1);
  const b=(x,h)=>[X+dir*x*rr,Y+h*rr];
  const N=reduce?3:7;
  for(let i=0;i<N;i++){
   const a=i/(N-1)-.5,r=.67+Math.cos(i*5)*.27;
   shape(c,[b(.03,a*.19),b(r*(.46+e),a*e*.86),b(.19,a*.21+.03)],charge?'#91fbffd4':'#ffbe76ce');
  }
  const size=rr*(.11+.28*e);
  ell(c,X+dir*rr*e*.48,Y,size*.49,size,null,col,2*u);
  glow(c,X,Y,rr*.77,col,.79);flare(c,X,Y,rr*.7,rr*.33,.1,'#ffe5b6');
  return true;
 }
 if(kind==='impact'){
  const shatter=f.shattered||f.defeat,glint=f.blocked?'#70bfff':f.hostile?'#ff654b':shatter?'#eda7ff':'#ffd056';
  const R2=R*(shatter?1.28:1.04);
  if(shatter||f.blocked||f.power>=4)ell(c,X,Y,R2*e,R2*e,null,glint+'b2',2*u);
  const n=reduce?4:shatter?16:f.power>=4?13:9;
  for(let j=0;j<n;j++){
   const a=tau*j/n+f.id+.091*Math.cos(j),d=R2*(.18+e*(.72+.43*Math.cos(j*4.77)));
   const b=(t,k)=>[X+Math.cos(a)*d*t-k*Math.sin(a),Y+Math.sin(a)*d*t+k*Math.cos(a)+(shatter?v*v*.48*M:0)];
   shape(c,[b(.4+v*.32,0),b(.85,u*(shatter?3:1)),b(1.43,0),b(.78,-u*(shatter?3:1))],j%3?glint:'#ffefcf');
  }
  glow(c,X,Y,(.35+.84*e)*R2,glint,.66);
  flare(c,X,Y,R2*(1.13-.53*v),R2*(.79-.4*v),.41*(f.id%2?1:-1),'#ffedc0');
  return true;
 }
 return false;
}
const spellTint={sword:'#58dcff',gun:'#ffb653',chain:'#bb72ff',fist:'#598eff'};
// A sustained sigil is rendered behind the fighters. Individual pulse fronts
// pass in front of them, leaving the centre clear for hit reactions and tells.
function spellBack(c,P,s,M,reduce){
 c.save();c.globalCompositeOperation='lighter';
 for(const f of s.effects){
  if(f.kind!=='sigil'||(s.advanced&&f.advanced))continue;
  const k=f.weapon,col=spellTint[k],signature=f.motion==='signature',p=clamp(f.t/f.life);
  const fade=ease((f.t+.024)/.145)*(1-ease((p-.68)/.32)),a=reduce?0:f.t;
  const [x,y]=P(f.tx,f.ty,0),[X,Y]=P(f.x,f.y+.98,0),R=M*f.radius;
  const power=signature?1:.68,u=clamp(M/64,.44,1.4);
  c.globalAlpha=fade*power*(reduce?.47:.72);
  glow(c,X,Y,1.79*M,col,.47);glow(c,x,y,M*1.9,col,.42);
  if(signature){
   const radius=(.63+ease(f.t/.22)*.49)*M;
   magic(c,X,Y,radius,radius,a*.87,col,u);
   for(let j=0;j<8;j++){
    const b=j*pi/4+a*1.41,L=(j%2?1.27:1.53)*radius;
    const p=(r,z=0)=>[X+r*Math.sin(b+z),Y+r*Math.cos(b+z)];
    shape(c,[p(.91*radius),p(1.09*radius,-.081),p(L),p(1.09*radius,.081)],col+'52',col+'c7',u);
   }
  }
  const floor=y+.96*M;
  if(k==='sword'){
   if(signature){
    for(let j=-2;j<=2;j++){
     const dx=j*.61*M,dy=M*(2.58-.13*Math.abs(j)+.11*Math.cos(a*3+j)),q=clamp((f.t-.19*(j+2))/.28);
     // Five spectral blades are released in order above the marked foe.
     c.save();c.translate(x+dx,y-dy+q*1.93*M);c.rotate(.21*j);c.scale(M,M);
     c.globalAlpha*=1-ease(q);
     shape(c,[[-.061,-.53],[.061,-.53],[.055,.29],[0,.76],[-.055,.29]],'#a4eeffb2','#dbfdff',.019);
     line(c,-.19,-.5,.19,-.5,col,.05);line(c,0,-.7,0,-.46,col,.045);c.restore();
    }
   }
   magic(c,x,floor,R*.91,M*.36,a*.81,col,u);
   if(!signature)ell(c,X,Y,1.11*M,1.17*M,col+'17',col+'b4',1.7*u);
  }else if(k==='gun'){
   if(signature){
    c.save();c.translate(x,y);c.scale(.58,1);magic(c,0,0,M*1.46,M*1.46,-a*1.86,col,u);
    const stars=[];
    for(let j=0;j<7;j++){
     const b=tau*((3*j)%7)/7+a*1.76,A=Math.sin(b)*M*1.26,B=Math.cos(b)*M*1.26;
     stars.push([A,B]);flare(c,A,B,M*.19,M*.22,b,'#ffde98');
    }
    shape(c,stars,null,col+'99',1.35*u);c.restore();
   }else for(let j=0;j<2;j++){
    const A=X+(Math.sin(f.yaw)>0?1:-1)*(1+2*j)*M;
    magic(c,A,floor,M*.63,M*.17,a*1.5,col,u);
    flare(c,A,floor-.27*M,.14*M,.51*M,0,'#ffb337');
   }
  }else if(k==='chain'){
   magic(c,x,floor,R,M*.39,-a*.7,col,u);
   for(let j=0;j<3;j++){
    c.save();c.translate(x,y);c.rotate(j*pi/3-a*.87);
    ell(c,0,0,1.28*M,.51*M,null,col+'ac',1.36*u);
    const b=j*2.1+3.91*a;glow(c,1.28*M*Math.cos(b),.51*M*Math.sin(b),.24*M,col,.89);c.restore();
   }
   if(signature)for(const j of [-1,1]){
    const rx=x+j*R*.71;
    line(c,rx,floor,rx-j*.38*M,floor-M*2.34,col+'74',1.72*u);
    flare(c,rx-j*.38*M,floor-M*2.34,.19*M,.38*M,-.25*j,'#f6bbff');
   }
  }else{
   magic(c,x,floor,R*.87,M*.27,a,col,u);
   for(const j of [-1,1])for(let i=0;i<3;i++){
    const bx=x+j*(.5+.38*i)*M;
    line(c,bx,floor,bx-j*.32*M,floor-M*(.38+.19*i),col+'a9',1.46*u);
   }
  }
 }
 c.restore();
}
function spellFront(c,P,f,M,u,reduce){
 const sig=f.motion==='signature',k=f.weapon,b=f.beat;
 if(!(sig||f.motion==='reverse')||!b)return false;
 const [x,y]=P(f.x,f.y+1,0),col=spellTint[k],v=clamp(f.t/f.life),q=1-ease((v-.25)/.75),s=ease(v/.78),R=M*f.radius;
 c.save();c.globalAlpha=q*(reduce?.48:.89);
 if(k==='sword'){
  const flip=b%2?-1:1;
  if(sig){
   const a=flip*(.24+.157*b),h=M*(.46+.25*s);
   c.translate(x,y);c.rotate(a);
   const X=R*(.12+1.31*s),Y=X*.09*(1-v);
   shape(c,[[-X,0],[-X*.64,-Y*.47],[0,-Y],[X,0],[X*.53,Y*.32],[-X*.21,Y]],col+'79');
   shape(c,[[-X,0],[-X*.24,-Y*.29],[X,0],[0,Y*.22]],'#b4faff');
   glow(c,X*.77,0,h*.62,col,.46);
   if(!reduce)for(let i=-2;i<=2;i+=4)line(c,-X*.51,i*u*4,X*.82,i*u*4,col+'c0',1.3*u);
  }else{
   const at=(p,r)=>{const a=(p*.99+v*.42)*tau*(b===1?1:-1);return [x+R*r*Math.cos(a),y+r*M*(.69*Math.sin(a)+.17*Math.cos(a))]};
   wisp(c,at,.13*s,clamp(.48+v),.26,col+'78');wisp(c,at,.19*s,clamp(.48+v),.076,'#b6f8ff');
   if(!reduce)wisp(c,(p,r)=>at(p,r*1.05),.12,.84,.026,'#b6ecfe');
  }
 }else if(k==='chain'){
  const [X,Y]=P(f.tx,f.ty,0),tilt=b%2===1?1:-1;
  const N=clamp(Math.floor(Math.abs(X-x)/(12*u)),9,32);
  const arc=t=>[x+t*(X-x),y+t*(Y-y)-Math.sin(pi*t)*M*(.42+.44*Math.cos(v*pi))*tilt];
  for(let j=0;j<N;j++){
   const [a,d]=arc(j/N),[A,D]=arc((j+1)/N);
   c.save();c.translate((a+A)/2,(d+D)/2);c.rotate(Math.atan2(D-d,A-a));
   const r=Math.hypot(A-a,D-d)*.68;
   ell(c,0,0,r,j%2?3.66*u:1.46*u,col+'41',j%2?'#bc75ff':'#ffe0ff',1.55*u);c.restore();
  }
  const V=arc(sig?1-s:s);
  glow(c,...V,32*u,col);flare(c,...V,20*u,12*u,.66,'#f1ccff');
 }else if(k==='fist'&&sig){
  // A branching bolt connects sky to ground exactly once per pulse.
  const H=M*(4.57+Math.sin(b)*.63),width=clamp(1.41-v,.32,1);
  const path=[];
  for(let j=0;j<12;j++){
   const k=j/11;path.push([x+(1-k)*M*(.68*Math.sin(j*17+b*5)+.28),y+M-H*(1-k)]);
  }
  for(let i=1;i<12;i++){
   const A=path[i-1],B=path[i];
   if(!reduce)line(c,...A,...B,'#447dff5d',13*u*width);
   line(c,...A,...B,'#62b4ffac',5*u*width);line(c,...A,...B,'#e3faff',2.22*u*width);
   if(!reduce&&i%3===0)line(c,...A,A[0]+M*(i%2?1:-1)*.43,A[1]+M*.67,'#8fbbffb4',1.55*u);
  }
  const r=R*(.22+.77*s);ell(c,x,y+M,r,.22*r,col+'20','#a4eaff',2.2*u);glow(c,x,y+.9*M,M*1.46,col,.49);
 }else if(k==='gun'&&sig){
  const [A,B]=P(f.x,f.y,0);
  ell(c,A,B,M*(.1+.23*s),M*(.28+.52*s),col+'1d','#ffd097',2.1*u);
  flare(c,A,B,M*.49,M*.27,.22*b,'#ffdc97');
 }else if(k==='fist'||k==='gun'){
  const D=k==='fist'?1.15:.84;
  const X=x,Y=y+.86*M;
  for(let j=-3;j<=3;j++){
   const H=M*(1.26+(3-Math.abs(j))*.39)*(.26+ease(v*2)*.74);
   const dx=R*j*.21;
   shape(c,[[X+dx*.43,Y],[X+dx*1.3,Y-H*D],[X+dx*.85+.14*M,Y-H*.22],[X+dx*.74,Y]],'#ff724d7a');
   line(c,X+dx*.43,Y,X+dx*1.3,Y-H*D,'#ffcd83',1.46*u);
  }
  ell(c,X,Y,R*s,R*s*.24,null,'#ffb344',2*u);glow(c,X,Y,M*1.5,'#ff7e31',.62);
 }
 c.restore();return true;
}

// The ribbon samples the actual animated blade in world space. The preceding
// points remain fixed in the room while the camera scrolls under the hunter.
function traceBlade(history,n,s,reduce){
 const a=s.player.advancedMove,t=s.clock;
 if(history.s!==s||history.t>t||!s.advanced||reduce){history.points.length=0;history.s=s}
 history.t=t;
 const pts=history.points;
 while(pts.length&&(t-pts[0].t>.146||pts.length>=16))pts.shift();
 if(!a||animeMana(a.id,a.weapon)||a.weapon!=='sword'||a.phase==='recovery'||!n.Sword?.visible||reduce)return;
 const prev=pts[pts.length-1];
 if(prev&&t-prev.t<.005)return;
 n.Sword.updateWorldMatrix(true,false);
 const start=new T.Vector3().setFromMatrixPosition(n.Sword.matrixWorld);
 const tip=swordAxis.clone().multiplyScalar(1.36).applyMatrix4(n.Sword.matrixWorld);
 pts.push({t,start,tip,seq:a.seq,key:a.kind});
}
function drawBlade(c,P,history,reduce){
 if(reduce||history.points.length<2)return;
 const pts=history.points;
 c.save();c.globalCompositeOperation='lighter';
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i];if(a.seq!==b.seq)continue;
  const [rgb,shine]=schools[b.key]||schools.attack;
  const power=1-clamp((history.t-b.t)/.146);
  const point=(v,u)=>P(v.tip.x*u+v.start.x*(1-u),v.tip.y*u+v.start.y*(1-u),0);
  const A=point(a,1),B=point(b,1);
  c.globalAlpha=.63*power;
  shape(c,[point(a,.31),A,B,point(b,.31)],rgb+'57');
  shape(c,[point(a,.76),A,B,point(b,.76)],rgb+'8f');
  line(c,...A,...B,shine,1.5*power);
 }
 c.restore();
}
function advancedBack(c,P,s,M,reduce){
 const p=s.player,a=p.advancedMove,U=clamp(M/60,.49,1.33);
 const [X,Y]=P(p.x,p.y+.97,0),dir=Math.sin(p.yaw)<0?-1:1;
 c.save();c.globalCompositeOperation='lighter';
 if(a&&!animeMana(a.id,a.weapon)){
  const [col,light]=schools[a.kind]||schools.attack;
  const v=clamp(a.age/a.duration),strike=ease(v/.38),power=1-ease((v-.54)/.46);
  const air=a.air,up=a.dir==='up'||a.id==='launcher',down=a.dir==='down'||a.id==='sweep';
  const b=up?-1:down?.59:0,hand=dir*(.27+.48*strike);
  const x=X+hand*M,y=Y+M*(.35*Math.sin(b)-.09);
  c.globalAlpha=power*(reduce?.44:.85);
  if(a.phase==='startup'){
   const charge=.85-.42*strike;
   for(let i=0;i<(reduce?3:7);i++){
    const theta=tau*i/7+v*2.72;
    const d=(r,T=0)=>[x+Math.cos(theta+T)*r*M,y+Math.sin(theta+T)*r*M];
    shape(c,[d(.07),d(.17,.15),d(charge,.36),d(.22,-.12)],col+'ac');
   }
   glow(c,x,y,M*.97,col,.69);
   flare(c,x,y,.38*M,.2*M,-b,light);
  }
  if(a.kind!=='attack'||a.stage>=3){
   const r=(.64+1.23*strike)*M*(air?.85:1);
   ell(c,X,Y+M*.92,r,M*.12,null,col+'a8',1.94*U);
   glow(c,X,Y,M*1.7,col,.21);
   if(!reduce)for(let i=0;i<6;i++){
    const yy=Y+M*(-.71+.29*i),length=M*(.68+strike*(1.29+.46*Math.sin(11*i)));
    shape(c,[[X-dir*length,yy+.24*M],[X-dir*M*.22,yy-.041*M],[X+dir*M*.17,yy],[X-dir*M*.52,yy+.066*M]],i%2?col+'86':light+'47');
   }
  }
 }
 for(const f of s.effects){
  const v=clamp(f.t/f.life),q=1-ease((v-.36)/.64);
  if(f.kind==='hop'&&f.jumps>=2){
   const [x,y]=P(f.x,f.y+.08,0),scale=M*(.48+.74*ease(v/.69));
   c.globalAlpha=q*(reduce?.43:.83);
   for(const k of [-1,1]){
    for(let j=0;j<(reduce?2:5);j++){
     const wing=(a,b)=>[x+k*(a-.09*j)*scale,y-(b-.19*j+v*.11)*scale];
     shape(c,[wing(.18,.11),wing(.96,.61),wing(1.52,.71+v*.61-j*.029),wing(1.16,.34+v*.45),wing(.69,.19)],j%2?'#4385ffa1':'#65f9ffbb');
     line(c,...wing(.37,.16),...wing(1.16,.41+v*.56),'#dcffff9a',1.55*U);
    }
   }
   magic(c,x,y,scale,.22*scale,v,'#5cf0ff',U);
  }
  if(f.kind!=='sigil'||!f.advanced||animeMana(f.advanced,f.weapon))continue;
  const key=school(f.advanced),[col,bright]=schools[key],R=f.radius*M;
  const [x,y]=P(f.tx,f.ty,0),rise=ease((v+.08)/.29),spin=reduce?0:v*tau;
  c.globalAlpha=q*rise*(reduce?.32:.71);
  if(key==='fusion'){
   // A broken solar crown telegraphs the ultimate, with open space inside.
   const radius=Math.min(R*.91,2.37*M)*(.73+.27*rise);
   if(f.weapon==='chain'){
    const n=reduce?6:10,flat=f.advanced.endsWith('Down')?.30:.60;
    for(let j=0;j<n;j++){
     const theta=tau*j/n-spin*.34,bx=x+Math.cos(theta)*radius,by=y+Math.sin(theta)*radius*flat;
     c.save();c.translate(bx,by);c.rotate(theta+pi*.5);
     ell(c,0,0,radius*.21,radius*.085,null,'#b98bffba',1.9*U);
     ell(c,0,0,radius*.15,radius*.048,null,'#ead8ff92',U);c.restore();
    }
    glow(c,x,y,radius*1.27,'#8058f1',.18);
    continue;
   }
   if(f.weapon==='fist'){
    const base=P(f.x,f.y+.04,0),low=f.advanced.endsWith('Down'),n=reduce?5:9;
    for(let j=0;j<n;j++){
     const p=(j/(n-1)*2-1),a=radius*p,b=radius*(low?.43:.68)*(1-Math.abs(p)*.47);
     shape(c,[[base[0]+a-.11*radius,base[1]],[base[0]+a+.13*radius,base[1]-.10*b],
      [base[0]+a+Math.sign(p)*.21*b,base[1]-b],[base[0]+a+.016*radius,base[1]-.36*b]],'#d95832ae');
     line(c,base[0]+a,base[1]-.08*b,base[0]+a+Math.sign(p)*.21*b,base[1]-b,'#ffd29db5',U);
    }
    ell(c,...base,radius,radius*.15,null,'#ff936b9e',1.6*U);
    continue;
   }
   for(let j=0;j<12;j++){
    const angle=j*pi/6+spin*.29;
    const F=(offset,r)=>[x+Math.cos(angle+offset)*radius*r,y+Math.sin(angle+offset)*radius*r*.79];
    shape(c,[F(0,.89),F(.077,1.08),F(.125,j%2?1.33:1.64),F(-.052,1.11)],col+'53',bright+'b3',U);
    if(j%2===0&&!reduce)flare(c,...F(.125,1.64),7*U,12*U,angle,'#ffe497');
   }
   ell(c,x,y,radius,radius*.79,null,'#ffc4859c',1.73*U);
   glow(c,x,y,radius*1.5,'#ff2955',.22);
  }else if(key==='basic'){
   const up=f.advanced==='basicUp',low=f.advanced==='basicDown';
   const B=Math.sin(f.yaw)>=0?1:-1;
   for(let i=-1;i<=1;i++){
    const offset=M*i*.16,vect=(d,t)=>[x+B*d*M,y+offset+t*M+(low?.49:up?-.62:0)*d*M];
    shape(c,[vect(-1.49*rise,.16),vect(.2,-.12),vect(1.57*rise,-.27),vect(.62,.011)],i===0?'#ffc879b4':'#ff602741');
   }
  }
 }
 c.restore();
}
function threatField(c,P,s,M,reduce){
 c.save();
 for(const e of s.enemies){
  if(e.hp<=0||e.pose!=='wind')continue;
  const h=e.kind==='moth'?.65:e.kind==='boss'?1.83:1.28;
  const [x,y]=P(e.x,e.y+h,0),[tx,ty]=P(s.player.x,s.player.y+.96,0);
  if(x<-M||x>c.canvas.width+M)continue;
  const k=Math.sin(e.yaw)>=0?1:-1,phase=clamp(1-e.timer/(e.wind||1));
  const charge=ease(phase),r=M*(.32+.39*(1-charge));
  c.globalAlpha=.39+.45*phase;
  if(e.attack==='shot'||e.attack==='fan'){
   const start=x+k*.35*M;
   for(let j=0;j<13;j++){
    const q=j/13,t=q+.031;
    line(c,start+(tx-start)*q,y+(ty-y)*q,start+(tx-start)*t,y+(ty-y)*t,'#ff8166',1.37);
   }
   const L=M*.16;
   for(const j of [-1,1]){
    line(c,tx+j*L,ty-L*.65,tx+j*L,ty+L*.65,'#ffab7d',1.45);
    line(c,tx-L*.65,ty+j*L,tx+L*.65,ty+j*L,'#ffab7d',1.45);
   }
  }
  glow(c,x,y,r*1.6,'#ff341d',.61);
  const spin=reduce?0:phase*.91;
  for(let j=0;j<4;j++){
   const a=j*pi*.5+spin;
   const d=(l,v=0)=>[x+Math.sin(a+v)*r*l,y+Math.cos(a+v)*r*l];
   shape(c,[d(.74),d(1.15,-.26),d(.99),d(1.15,.26)],'#ffb760');
  }
 }
 c.restore();
}
function threatHUD(c,P,s,M,u){
 const width=c.canvas.width,height=c.canvas.height,marks=[],edges=[null,null],p=s.player;
 const threats=s.enemies.filter(e=>e.hp>0).sort((a,b)=>
   ((b.pose==='wind')*4+(b.kind==='boss')*3+(b.hp<b.maxHp))-
   ((a.pose==='wind')*4+(a.kind==='boss')*3+(a.hp<a.maxHp))||Math.abs(a.x-p.x)-Math.abs(b.x-p.x));
 for(const e of threats){
  const boss=e.kind==='boss',brute=e.kind==='brute',moth=e.kind==='moth',wind=e.pose==='wind';
  const a=clamp(1-e.timer/(e.wind||1));
  const [x,y]=P(e.x,e.y+(boss?3.79:brute?2.98:moth?1.66:2.32),0);
  if(x<14||x>width-14){
   const ix=x<14?0:1;
   if(wind&&Math.abs(e.x-p.x)<14&&(!edges[ix]||a>edges[ix].a))edges[ix]={a,y};
   continue;
  }
  if(y<-M||y>height+M)continue;
  const W=Math.max(16,(boss?94:brute?53:36)*u),H=Math.max(2.5,4.2*u);
  let yy=y;
  const conflicts=()=>marks.some(b=>Math.abs(yy-b.y)<(wind||b.wind?H*5.4:H*2.6)&&Math.abs(x-b.x)<(W+b.w)*.58);
  if(conflicts()){
   if(!wind&&!boss)continue;
   for(let i=0;i<3&&conflicts();i++)yy-=H*5.7;
  }
  const mark=(d,t)=>[x+d*W,yy+t*H];
  const val=clamp(e.hp/e.maxHp);
  if(!wind&&!boss&&e.hp===e.maxHp&&Math.abs(e.x-p.x)>4.1){
   ell(c,x,yy,u*2.15,u*1.75,'#130d1bed','#f3a99bad',Math.max(.7,.88*u));
   continue;
  }
  marks.push({x,y:yy,w:W,wind});
  if(e.broken>0)glow(c,x,yy,W*.49,'#77cdff',.59);
  shape(c,[mark(-.61,.55),mark(-.48,-.48),mark(.48,-.48),mark(.61,.55),mark(.47,1.45),mark(-.47,1.45)],'#0c0b15ec',wind?'#ffc771':'#b37b5fa1',.83*u);
  const fill=wind?'#ffba40':e.broken>0?'#70bbe2':boss?'#ee3048':'#ff4864';
  shape(c,[mark(-.51,.88),mark(-.47,.01),mark(-.47+.98*val,.01),mark(-.51+.98*val,.88)],fill);
  if(boss||brute)for(let k=1;k<5;k++)line(c,...mark(-.47+k/5,0),...mark(-.51+k/5,1),'#4d1028b0',u);
  if(wind){
   const head=yy-18*u,r=Math.max(5.5,9.9*u);
   glow(c,x,head,r*2.17,'#ff4714',.71);
   shape(c,[[x,head-r],[x+r,head],[x,head+r],[x-r,head]],'#55101c','#ffb43d',u);
   line(c,x,head-r*.59,x,head+r*.14,'#fff4c2',u*2.8);
   ell(c,x,head+r*.48,u*1.59,u*1.59,'#fff4c2');
   c.beginPath();c.arc(x,head,r*1.39,-pi*.5,tau*a-pi*.5);c.strokeStyle='#ffe7a2';c.lineWidth=u*1.75;c.stroke();
  }
 }
 for(let i=0;i<2;i++)if(edges[i]){
  const {a,y}=edges[i],k=i===0?-1:1,r=Math.max(6.5,10*u);
  const X=i===0?2.5*r:width-2.5*r,Y=clamp(y,height*.25,height*.74);
  shape(c,[[X,Y-r],[X+r,Y],[X,Y+r],[X-r,Y]],'#4c1522ed','#ffbc75',Math.max(1.2,u*1.5));
  line(c,X-k*r*.23,Y-r*.35,X+k*r*.23,Y,'#fff4cc',Math.max(1.25,2*u));
  line(c,X+k*r*.23,Y,X-k*r*.23,Y+r*.35,'#fff4cc',Math.max(1.25,2*u));
  c.beginPath();c.arc(X,Y,r*1.23,-pi*.5,-pi*.5+tau*a);
  c.lineWidth=Math.max(1,1.5*u);c.strokeStyle='#ffda95';c.stroke();
 }
}
// Read the reason carried by the hit event. A blocked hit shouldn't look
// like damage; a finisher gets a momentary bright cut and longer shed sparks.
function contactFX(c,P,s,f,X,Y,M,u,v,reduced){
 const strong=!!(f.defeat||f.finisher||f.power>=4),blocked=!!f.blocked;
 const hot=blocked?'#89c9ed':f.hostile?'#ff5369':f.shattered?'#f4cc75':strong?'#ffb96e':'#8ee8ff';
 const white=blocked?'#d6f4ff':f.hostile?'#ffb7b6':'#fff4cf';
 const R=Math.max(5,M*(blocked?.29:strong?.58:.35)),dir=Math.sin(s.player.yaw)<0?-1:1;
 if(X<-R*4||X>c.canvas.width+R*4||Y<-R*4||Y>c.canvas.height+R*4)return;
 c.save();c.globalAlpha=(1-ease((v-.10)/.9))*(reduced?.7:.98);
 if(blocked){
  const W=R*(.65+v*.9);
  shape(c,[[X-W*.65,Y-W],[X+W*.65,Y-W],[X+W*.5,Y+W*.38],[X,Y+W],[X-W*.5,Y+W*.38]],'#75b6ff24',hot,Math.max(1.1,u*2.1));
 }else{
  const W=R*(.87+.52*ease(v*1.62)),slope=f.id%2?.72:-.61;
  shape(c,[[X-W,Y-W*slope],[X-W*.09,Y-W*.30],[X+W,Y+W*slope],
    [X+W*.13,Y+W*.27],[X-W*.62,Y+W*.31]],hot+'9f');
  if(v<.42)line(c,X-W*.64,Y-W*slope*.62,X+W*.63,Y+W*slope*.63,white,Math.max(1.15,u*(strong?3:2)));
  if(strong)ell(c,X,Y,W*(.83+v*1.38),W*(.55+v*.87),null,hot+'b5',Math.max(.82,1.55*u));
 }
 if(!reduced){
  const reach=R*(.71+2.37*Math.sqrt(v)),n=strong?9:blocked?3:5;
  glow(c,X,Y,R*(1.2+.4*v),hot,strong?.47:.32);
  for(let i=0;i<n;i++){
   const phi=i*2.399+i%2*1.08+f.id*.73,dx=Math.cos(phi)*reach*(.54+.43*(i%3)/3)+dir*R*v*.8;
   const dy=Math.sin(phi)*reach*.72+R*v*v*.38;
   line(c,X+dx*.57,Y+dy*.57,X+dx,Y+dy,i%2===0?white:hot,Math.max(.75,u*(1.15-.39*v)));
  }
 }
 c.restore();
}
function advancedHits(c,f,P,M,u,v,reduce){
 if(f.hostile||!f.advanced||!['launch','slash','slam','shot','chain','burst','charge','pull','fist'].includes(f.kind))return false;
 const id=f.advanced,key=school(id),[col,shine]=schools[key],k=Math.sin(f.yaw)<0?-1:1;
 const up=id.endsWith('Up')||id==='launcher',low=id.endsWith('Down')||id==='sweep',air=id.startsWith('air');
 const [X,Y]=P(f.x,f.y,0),M2=M*(f.radius||1);
 const q=1-ease((v-.25)/.75),s=ease((v+.13)/.69);
 c.save();c.globalAlpha=q*(reduce?.41:.81);
 if(key==='fusion'&&!reduce){
  const R=Math.min(M2,3.3*M),rx=X+k*R*.49,ry=Y-M;
  if(f.weapon==='fist'){
   const length=M*(.47+3*s);
   const twist=(t,d)=>[rx+M*.38*Math.sin(t*5.5)*d,ry+M-t*length];
   for(let j=1;j<=9;j++){
    const A=twist((j-1)/9,j%2?1:-1),B=twist(j/9,j%2?-1:1);
    line(c,...A,...B,'#ff6a265c',u*7.4);line(c,...A,...B,'#ffefad',u*1.74);
   }
  }else if(f.weapon==='gun'){
   for(let j=0;j<3;j++){
    const x=rx+(j-1)*.78*M,y=ry-(1.15+.92*Math.sin(j*1.29))*M;
    line(c,x,y,x+k*.76*M*s,y+M*(1.04+1.2*s),'#ff5a5295',u*2.2);
    flare(c,x,y,10*u,17*u,.36,'#ffe593');
   }
  }else if(f.weapon==='chain'){
   for(const j of [-1,1]){
    const dx=(.42+1.16*s)*M*j;
    for(let i=0;i<9;i++)ell(c,rx+dx*i/9,ry-M*(.68-.11*i),.11*M,.058*M,null,'#eeb7ff',u*1.61);
   }
  }else{
   const delta=low?.09:up?1.19:.48,beat=f.beat%2?1:-1;
   const ray=(d,b=0)=>[rx+k*Math.cos(delta)*d*R,ry+beat*Math.sin(delta)*d*R+b*M];
   shape(c,[ray(-.79*s),ray(0,-.076),ray(.88*s),ray(0,.076)],'#ffaba689');line(c,...ray(-.79*s),...ray(.88*s),'#fff2a3c0',1.21*u);
  }
 }
 if(f.kind==='slash'||f.kind==='launch'){
  const fin=id==='ground4'||id==='air3',horizontal=id==='ground3'||low;
  const arc=(b,d)=>{
   const a=(b-.5)*(fin?3.73:2.81)*(id==='ground2'||id==='air2'?-1:1);
   const wide=horizontal?1.07:.99;
   return [X+k*M2*wide*d*Math.cos(a),Y-M*((up?1.45:low?.45:1.04)+Math.sin(a)*(up?1.55:horizontal?.39:air?.87:.95)*d+.19*Math.cos(a)*(fin?-1:1))];
  };
  const end=.55+.45*s,tail=ease((v-.45)/.55)*.91;
  wisp(c,arc,tail,end,.35,col+'65');
  wisp(c,arc,tail,end,.134,shine+'dd');
  wisp(c,arc,tail,end,.043,'#ffffff');
  if(!reduce){
   wisp(c,(b,d)=>arc(b,d*1.074),tail+.058,end-.036,.023,col+'cc');
   if(fin||air)wisp(c,(b,d)=>arc(1-b,d*.83),tail+.25,end,.09,air?'#a686ffbd':'#ffa554ba');
  }
  glow(c,...arc(end,1),M*.69,col,.69);flare(c,...arc(end,1),M*.31,M*.165,end*2,'#ffffff');
  if(fin){
   const width=M2*(.46+s*.71);
   line(c,X-k*width*.12,Y-.72*M,X+k*width,Y-M*1.38,'#ff8d37aa',u*4);
   flare(c,X+k*width*.7,Y-M*1.22,M*.53,M*.27,-.19*k,'#ffcc7c');
  }
  c.restore();return true;
 }
 if(key!=='attack'){
  const A=X+k*Math.min(M2*.77,M*1.2),B=Y-(f.kind==='charge'||f.kind==='shot'?0:M);
  for(let i=-1;i<=1;i+=2){
   const ray=(r,d)=>[A+r*k*M,B+(up?-.79:low?.48:-.11)*r*M+d*M];
   shape(c,[ray(-.86,.11*i),ray(.42,.23*i),ray(.44+1.19*s,.49*i),ray(.43,.15*i)],col+'9c');
  }
 }
 c.restore();return false;
}

function effects(c,P,s,u,reduced,volumes){
 const M=P(1,0,0)[0]-P(0,0,0)[0];
 if(!s.advanced)for(const a of s.enemies){
  if(!a.hp)continue;
  const [x,y]=P(a.x,a.y+(a.kind==='boss'?3.75:a.kind==='brute'?2.95:a.kind==='moth'?1.62:2.30),a.z),w=(a.kind==='boss'?98:49)*u;
  c.fillStyle='#080718';c.fillRect(x-w*.5-2,y-2,w+4,4*u+4);
  c.fillStyle=a.pose==='wind'?'#ffb15a':'#ff5273';c.fillRect(x-w*.5,y,w*clamp(a.hp/a.maxHp),4*u);
  if(a.pose==='wind'){
   glow(c,x,y-14*u,24*u,'#ff3c2a',.8);c.font='900 '+Math.round(21*u)+'px sans-serif';c.textAlign='center';c.fillStyle='#fff4cd';c.fillText('!',x,y-7*u);
  }
 }
 c.save();c.globalCompositeOperation='lighter';
 for(const a of s.projectiles){
  if(s.side&&s.advanced&&!a.hostile&&animeMana(a.advanced,a.weapon))continue;
  if(volumes?.has(a.id))continue;
  if(s.side&&s.advanced&&!a.hostile&&drawArtProjectile(c,P,a,M,reduced))continue;
  const col=a.hostile?'#ff2748':s.advanced&&a.advanced?schools[school(a.advanced)][0]:a.motion==='signature'?'#ffa034':a.kind==='charged'?'#4defff':'#ffbb51';
  const [x,y]=P(a.x,a.y,a.z),q=P(a.x-a.vx*.077,a.y-a.vy*.077,a.z-a.vz*.077),r=(a.hostile?11:a.kind==='charged'?16:5)*u;
  if(!reduced){
   const k=Math.sign(a.vx)||1;
   for(const f of [-1,1])shape(c,[[x,y],[q[0]-k*r*f*f,q[1]+f*r*.26],[x-k*r*1.92,y+f*r]],col+'76');
   if(a.kind==='charged')for(let j=0;j<3;j++)ell(c,x-k*(j+1)*r*1.22,y,.37*r,(1.41-.27*j)*r,null,'#83ffffa6',1.48*u);
  }
  line(c,...q,x,y,col+'70',1.7*r);line(c,...q,x,y,'#fff8df',.5*r);
  glow(c,x,y,r*3,col,.93);ell(c,x,y,r*.72,r*.72,'#fffad4',col,2*u);
 }
 const p=s.player,m=s.side?p.motion:null;
 if(m&&(m.id==='quarter'||m.id==='rush')&&s.clock-m.time>=0&&s.clock-m.time<.39){
  const t=(s.clock-m.time)/.39,fade=1-ease(t),charge=ease(t*1.8);
  const col=({sword:'#5cf4ff',gun:'#ffd272',chain:'#c18aff',fist:'#ff9160'})[m.weapon]||'#fff0d2';
  const [x,y]=P(p.x,p.y+.12,p.z),h=Math.max(8,Math.abs(M)),d=m.facing<0?-1:1;
  c.save();c.globalAlpha=fade*(reduced?.55:.82);
  if(m.id==='quarter'){
   magic(c,x,y-.16*h,h*(.36+charge*1.17),h*(.1+charge*.26),t,col,u);
   if(!reduced)for(let i=-2;i<=2;i++){
    const dx=i*h*(.16+.22*charge);
    line(c,x+dx,y,x+dx*1.22,y-h*(.19+.58*charge)*(1-.16*Math.abs(i)),col+'a0',u*1.35);
   }
  }else{
   for(let i=0;i<(reduced?2:6);i++){
    const y2=y-h*(.28+.23*i),extent=h*(1.22+charge*1.38)*(.91+.12*Math.sin(i*2.1));
    shape(c,[[x-d*extent,y2],[x+d*.35*h,y2-.26*h],[x-d*.56*h,y2+.044*h]],col+(i%2?'69':'af'));
   }
  }
  c.restore();
 }
 if(p.charging&&!reduced){
  const [x,y]=P(p.x+.88*Math.sin(p.yaw),p.y+1.29,p.z+.88*Math.cos(p.yaw));
  magic(c,x,y,(.29+.43*p.charge)*M,(.29+.43*p.charge)*M,s.clock*2,'#5edcff',u);
  for(let i=0;i<8;i++){
   const a=tau*i/8+s.clock*2,r=M*(1-((s.clock*2+i*.31)%1));
   line(c,x+r*Math.cos(a),y+r*Math.sin(a),x+r*.79*Math.cos(a),y+r*.79*Math.sin(a),'#7beaffbd',u*2);
  }
 }
 if(p.charging){const [x,y]=P(p.x+.82*Math.sin(p.yaw),p.y+1.31,p.z+.82*Math.cos(p.yaw));glow(c,x,y,u*(22+41*p.charge),'#3be9ff');ell(c,x,y,(14+7*Math.sin(s.clock*21))*u,16*u,null,'#71eaff',2*u)}
 for(const f of s.effects){
  if(s.side&&s.advanced&&!f.hostile&&animeMana(f.advanced,f.weapon)&&f.kind!=='denied'&&f.kind!=='impact')continue;
  const {x,y,z,kind,radius:r,yaw:a}=f,[X,Y]=P(x,y,z),v=clamp(f.t/f.life),q=1-v;
  const color=f.hostile?'#ff394b':s.advanced&&f.advanced?schools[school(f.advanced)][0]:kind==='shot'||f.weapon==='gun'?'#ffb536':f.stage===3?'#b273ff':'#38dcff';
  c.globalAlpha=(1-ease((v-.14)/.86))*(kind==='impact'?.78:.89)*(reduced?.65:1);
  if(s.advanced&&kind==='denied'){
   const [x,y]=P(f.x,f.y+1.08,0);ell(c,x,y,M*.36,M*.36,null,f.reason==='mana'?'#69baff':'#f2b671',2*u);
   line(c,x-M*.25,y+M*.25,x+M*.25,y-M*.25,'#ffdfce',2*u);continue;
  }
  if(s.advanced&&advancedHits(c,f,P,M,u,v,reduced))continue;
  if(kind==='sigil'||(s.side&&spellFront(c,P,f,M,u,reduced)))continue;
  if(s.side&&motionFX(c,f,X,Y,M,u,v,color,reduced))continue;
  if(kind==='chain'||kind==='pull'){
   const [xx,yy]=P(f.tx,f.ty,f.tz),[ax,ay]=P(p.x+Math.sin(a)*.44,p.y+1.09,p.z+Math.cos(a)*.44),pull=kind==='pull';
   const reach=ease((v+.17)/.252)*ease((1-v)/(pull?.63:.28));
   const bx=ax+(xx-ax)*reach,by=ay+(yy-ay)*reach;
   const N=Math.max(4,Math.min(36,Math.ceil(Math.hypot(bx-ax,by-ay)/(14*u))));
   const curve=b=>[ax+(bx-ax)*b,ay+(by-ay)*b+Math.sin(pi*b)*(pull?12:34)*u*Math.cos(pi*v)*(f.stage===2?-1:1)];
   c.globalAlpha=clamp(q*2.7);
   for(let i=0;i<N;i++){
    const A=curve(i/N),B=curve((i+1)/N);
    line(c,...A,...B,'#9752ff7a',9*u);
    c.save();c.translate((A[0]+B[0])*.5,(A[1]+B[1])*.5);c.rotate(Math.atan2(B[1]-A[1],B[0]-A[0]));
    ell(c,0,0,Math.hypot(B[0]-A[0],B[1]-A[1])*.58,u*(i%2?1.6:3.6),null,i%2?'#c58bff':'#ffebff',1.7*u);c.restore();
   }
   if(!reduced){
    for(const k of [-1,1]){
     wisp(c,(b,d)=>{const [X,Y]=curve(b);return [X,Y+k*u*(Math.sin(b*pi)*(12+8*Math.sin(b*8-v*6))+40*(d-1))]},0,1,.079,'#bc78ff91');
    }
    if(pull||f.stage===3)magic(c,bx,by,(.48+.4*v)*M,(.49+.38*v)*M,v,'#cf7fff',u);
   }
   glow(c,bx,by,47*u,'#a951ff',.88);
   c.save();c.translate(bx,by);c.rotate(v*7*(pull?-1:1));c.scale(u,u);
   c.beginPath();c.arc(0,0,28,-1.4,1.4);c.quadraticCurveTo(28,0,4,-27);c.fillStyle='#e5b5ff';c.fill();
   shape(c,[[0,-13],[7,0],[0,13],[-7,0]],'#ffcaff');c.restore();
  }else if(kind==='fist'||kind==='burst'||(s.side&&kind==='slam')){
   const radial=kind!=='fist',gold=kind==='slam'?color:'#ff7628',M=P(1,0,0)[0]-P(0,0,0)[0];
   const [bx,by]=radial?P(x,y+(kind==='slam'?.12:.91),z):P(f.tx,f.ty,f.tz);
   const width=(radial?r:Math.min(r*.45,.77))*M*(.34+.66*(1-(1-v)**2.35)),height=radial?width*(kind==='slam'?.31:.49):width;
   ell(c,bx,by,width,height,gold+'18',gold,4*u);ell(c,bx,by,width*.935,height*.94,null,'#ffe297',1.6*u);
   if(radial&&!reduced){
    magic(c,bx,by,width*.73,height*.74,v,gold,u);
    for(let k of [-1,1])for(let j=0;j<5;j++){
     const t=.19+j*.157,kx=bx+k*width*t,H=M*(.93+.41*Math.sin(j*3))*(1-Math.abs(2*v-1));
     shape(c,[[kx,by],[kx+k*H*.66,by-H],[kx+k*H*.23,by-H*.13]],gold+'73');
    }
   }
   glow(c,bx,by,64*u,gold,.61);
   for(let j=0;j<11;j++){
    const b=j*tau/11+.35*v,ray=(d,a)=>[bx+Math.cos(a)*width*d,by+Math.sin(a)*height*d];
    shape(c,[ray(.34,b),ray(.81,b-.095),ray(1.11+(j%3)*.093,b),ray(.81,b+.06)],j%2?'#ffd773':'#fb793d');
   }
   if(!radial){const A=P(x,y+1.15,z);
    for(const k of [-1,1]){
     const Y=A[1]+k*(f.stage===3?.45:.27)*M;
     shape(c,[[A[0],Y],[bx,by],[A[0]+.39*(bx-A[0]),Y-.19*k*M]],'#ff8f4179');
    }
line(c,...A,bx,by,'#ff613777',19*u);line(c,...A,bx,by,'#ffd297',3*u)}
  }else if((kind==='slash'||kind==='launch')&&s.side){
   const k=Math.sin(a)>=0?1:-1,launch=kind==='launch',fin=f.stage===3,rev=f.stage===2;
   const sweep=ease((v+.11)/.64),runout=ease((v-.36)/.7),width=launch?2.85:fin?3.62:2.86;
   const arc=(b,layer)=>{
    const angle=((rev?1-b:b)-.5)*width+(v-.51)*.26;
    return [X+k*r*M*layer*Math.cos(angle)*(.91+.15*v),Y-M*((launch?1.47:1.03)+Math.sin(angle)*(launch?1.49:fin?1.02:.89)*layer+(rev?-.27:.19)*Math.cos(angle))];
   };
   const tip=clamp(.63+.37*sweep),tail=runout*.97;
   c.globalAlpha=(.72+.28*sweep)*(1-ease((v-.41)/.59))*(reduced?.64:.91);
   for(const [depth,fill] of [[.45,color+'37'],[.24,color+'75'],[.105,color+'ba'],[.043,'#eaffff']])
    wisp(c,arc,tail,tip,depth,fill);
   if(!reduced){
    for(const [scale,offset,tone] of [[1.063,.06,color+'d4'],[.73,.015,'#c3edff76'],[.88,.14,color+'96']])
     wisp(c,(b,d)=>arc(b,scale*d),tail+.046,tip-offset,.024,tone);
    if(fin)wisp(c,(b,d)=>arc(1-b,.91*d),tail+.15,tip-.04,.097,'#ffa5ff87');
    for(let j=0;j<10;j++){
     const a=(j+.51)/11;
     if(a<tail||a>tip)continue;
     const R=1.06+.13*Math.cos(j*3.52+v*.54);
     line(c,...arc(a,R),...arc(a+.016,R+.048),'#d2ffffcf',1.23*u);
    }
   }
   glow(c,...arc(tip,1),M*.59,color,.69);
   flare(c,...arc(tip,1),u*19,u*8,tip*3,'#f4ffff');
  }else if(kind==='slash'||kind==='launch'){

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
  }else if(kind==='impact'&&s.side){
   contactFX(c,P,s,f,X,Y,M,u,v,reduced);
  }else if(kind!=='warning'){
   if(kind==='impact'){
    const W=(f.power>=4?73:42)*u,D=W*(.54+v);
    c.save();c.translate(X,Y);c.rotate(f.id%2?.63:-.51);
    shape(c,[[-D,0],[-W*.094,-W*.044],[0,-D*.58],[W*.063,-W*.044],[D,0],[W*.065,W*.048],[0,D*.58],[-W*.094,W*.044]],'#fff1af');
    c.restore();
   }
   glow(c,X,Y,(v+.45)*42*u*r,color,.64);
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
 const c=canvas.getContext('2d',{alpha:false}),scene=new T.Scene(),perspective=new T.PerspectiveCamera(40,1,.1,90),ortho=new T.OrthographicCamera(-8,8,4,-4,.1,90);
 const fx3D=volumePass(scene);
 let camera=perspective,layers=null,skyIndex=-1,track={x:0,y:0,lead:0,state:null,time:-1},view=null;
 let poseTime=-1,poseState=null,skin=null,skinFrame=-1,skinState=null,classicMotion=false;
 const gait=createLocomotion(),bodyMotion=createBodyMotion(),budget=renderBudget();
 const plantedNames=new Set(['Body','LegL','LegR','ShinL','ShinR']);
 const hips=new T.Vector3(), emission=new T.Vector3(), emission2=new T.Vector3();
 const blend=[],materials=new Set(),history={points:[],s:null,t:-1},foot={points:[],s:null,t:-1};
 let surface=layer(2,2),renderer,hardware=false,hero,n={},bg,w=0,h=0,last=-1,clock=0;
 const reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const vista=new Image();vista.src=new URL('./assets/vesper.webp',import.meta.url).href;
 let art=null;
 const pool=[],pre=new Image();pre.src=new URL('./assets/hunter.png?v=side-1',import.meta.url).href;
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
 new GLTFLoader().load(new URL('./assets/hunter.glb?v=side-1',import.meta.url).href,g=>{
  const rig={};g.scene.traverse(o=>{rig[o.name]=o;if(o.isMesh){if(o.material.emissive)materials.add(o.material);o.material.vertexColors=!!o.geometry.attributes.color;o.material.needsUpdate=true}});
  if(!rig.Body||!rig.Pistol||!rig.Sword)return;
  n=rig;n.base=n.Body.position.y;
  try{skin=bindHeroSkin(g.scene,n)}catch{skin=null}
  for(const key of ['Body','Head','ArmL','ArmR','ForearmL','ForearmR','TailL','TailR','LegL','LegR','ShinL','ShinR','Sword','Pistol','Crescent']){
   if(n[key])blend.push({part:n[key],quaternion:n[key].quaternion.clone(),leg:plantedNames.has(key)});
  }
  hero=g.scene;scene.add(hero);
 },undefined,()=>{});
 function resize(){
  const W=canvas.clientWidth||innerWidth,H=canvas.clientHeight||innerHeight;
  const scale=Math.min(devicePixelRatio||1,hardware?1.55:1.35,(hardware?1920:1376)/Math.max(W,H))*budgetScale(hardware||opts.baselineMotion?0:budget.tier);
  const W2=Math.max(1,Math.round(W*scale)),H2=Math.max(1,Math.round(H*scale));
  if(w===W2&&h===H2)return;
  canvas.width=w=W2;canvas.height=h=H2;renderer.setSize(w,h,false);bg=null;layers=null;
 }
 function P(x,y,z){point.set(x,y,z).project(camera);return [(1+point.x)*w*.5,(1-point.y)*h*.5]}
 function render(s,dt=0,mode='fight'){
  const startDraw=globalThis.performance?.now?.()??0;
  resize();clock+=reduced?0:Math.min(dt||0,.08);
  const title=mode==='title',p=s.player,m=clamp(s.mission|0,0,7),aspect=w/h,u=Math.max(.54,w/1300),portrait=aspect<.96;
  const side=!title&&s.side,lite=!hardware&&(s.enemies.length>3||(!opts.baselineMotion&&budget.tier>0));
  const showFX=opts.showFX!==false;
  const classic=!!opts.classicMotion,polish=side&&s.advanced&&!classic,newClips=polish&&!opts.baselineMotion;
  if(classic!==classicMotion){poseTime=-1;skinFrame=-1;classicMotion=classic}
  const subjects=opts.solo?[]:s.enemies;
  const stageArt=opts.inspection?{...s,enemies:subjects,effects:showFX?s.effects:[]}:s;
  camera=side?ortho:perspective;
  let unit=0;
  if(side){
   const framed=frameSideCamera(track,s,aspect,reduced);
   const span=opts.inspection?Math.max(4.8,5.5/aspect):framed.span,half=span*aspect/2;
   if(opts.inspection){
    track.x=Number.isFinite(opts.inspectX)?opts.inspectX:p.x+(Math.sin(p.yaw)<0?-.37:.37);
    track.y=Math.max(1.48,p.y+.91);
   }
   view={left:track.x-half,right:track.x+half,span,height:h};
   unit=h/span;
   Object.assign(camera,{left:-half,right:half,top:span*.5,bottom:-span*.5});
   camera.position.set(track.x,track.y,18);camera.rotation.set(0,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
   if(!art)art=cemeteryArt();
   if((!layers||skyIndex!==m)&&(!vista.naturalWidth||m!==0)){layers=paintLane(w,h,m);skyIndex=m}
   c.fillStyle=forgeInk[m];c.fillRect(0,0,w,h);
  }else{view=null;track.state=null}
  const pitch=title?.07:aspect<1.32?.63:.5,D=title?6:25,cy=title?.96:.84;
  const v=title?Math.max(2.54,3.55/aspect):Math.max(11.35,21.7/aspect);
  const sx=title?0:p.x*.15,sz=title?0:p.z*.16;
  if(!side){
  camera.aspect=aspect;camera.fov=360/pi*Math.atan(v*.5/D);
  camera.position.set(sx,cy+D*Math.sin(pitch),sz+D*Math.cos(pitch));camera.lookAt(sx,cy,sz);
  camera.updateProjectionMatrix();
  if(title){camera.projectionMatrix.elements[8]=-.46;camera.projectionMatrix.elements[9]=portrait?-.20:.07}
  camera.updateMatrixWorld();
  if(!bg||last!==m){bg=backdrop(w,h,m);last=m}
  if(title&&vista.naturalWidth){
   const W=Math.max(w,1.78*h),H=W*.5625;
   c.drawImage(vista,(w-W)*.68,0,W,H);c.fillStyle='#090c1b40';c.fillRect(0,0,w,h);
  }else c.drawImage(bg,0,0);
  }
  let shake=0,castHand=null,worldHand=null;
  c.save();
  if(title){
   const [x,y]=P(0,.96,0),r=h/v;
   const bg=grad(c,y-r*.45,y+r*1.46,['#0b132000','#0d172a82','#090d18e9']);c.fillStyle=bg;c.fillRect(0,y-.45*r,w,h);
   glow(c,x,y,r*1.49,'#ef9447',.25);
   for(const rr of [.73,.76,.96,1.04])ell(c,x,y,r*rr,r*rr,null,tint[m]+'5d',u);
   for(let j=0;j<72;j++){
    const b=j*tau/72+clock*.024,d=j%6===0?.91:.985;
    line(c,x+Math.cos(b)*r*d,y+Math.sin(b)*r*d,x+Math.cos(b)*r*1.022,y+Math.sin(b)*r*1.022,tint[m]+'94',u);
   }
   ell(c,...P(0,0,0),r*.72,r*.075,'#080615ba');
  }else{
   if(showFX)for(const f of s.effects)if(f.kind==='impact'||f.kind==='slam'){
    const power=f.blocked?.32:f.defeat||f.finisher||f.kind==='slam'||f.power>=4?2.35:f.hostile?1.7:.78;
    shake=Math.max(shake,power*(1-clamp(f.t/.11))**2);
   }
   if(showFX&&!reduced&&side&&s.advanced)for(const f of s.effects){
    if(f.hostile||!animeMana(f.advanced,f.weapon)||!f.beat)continue;
    const power=f.beat===1?3.6:2.35;
    shake=Math.max(shake,power*(1-clamp(f.t/.107))**2);
   }
   if(!reduced)c.translate(shake*u*Math.sin(70*clock),shake*u*.48*Math.cos(91*clock));
   if(side)lane(c,P,stageArt,layers,w,h,m,track.x,track.y,unit,art,vista,reduced||!!(opts.inspection&&!showFX),lite);
   else arena(c,P,w,h,m,s.clock);
   if(showFX&&side&&s.advanced){
    advancedBack(c,P,s,unit,reduced);
    threatField(c,P,s,unit,reduced);
   }
   if(showFX&&side)spellBack(c,P,s,unit,reduced);
   ground(c,P,stageArt,u);
   if(showFX&&side)footFX(c,P,s,foot,unit,reduced);
  }
  pool.forEach(o=>o.visible=false);
  if(!title)for(const e of subjects){
   if(side&&Math.abs(e.x-track.x)>ortho.right+2.4)continue;
   let o=pool.find(a=>!a.visible&&a.userData.entity===e);
   // Don't steal the persistent pose carrier of a previously rendered foe.
   if(!o)o=pool.find(a=>!a.visible&&a.userData.kind===e.kind&&
     (!a.userData.entity||!s.enemies.includes(a.userData.entity)));
   if(!o){o=foe(e.kind);scene.add(o);pool.push(o)}
   o.visible=true;o.userData.entity=e;moveFoe(o,e,s);
   if(e.hp<=0)o.scale.multiplyScalar(clamp(1-e.poseT/.32));
   if(e.flash>0)o.rotation.z=.15*Math.sin(e.poseT*43);else o.rotation.z=0;
  }
  if(hero){
   // Nearby hearths and magic tint both CPU and hardware passes identically.
   const spell=showFX&&side&&s.effects.find(f=>f.kind==='sigil');
   const heat=side?Math.exp(-1.65*(Math.abs(((p.x+5.9)/7.7)-Math.round((p.x+5.9)/7.7))*7.7)**2)*Math.exp(-p.y):0;
   const animated=side&&s.advanced&&animeMana(p.advancedMove?.id,p.advancedMove?.weapon);
   const hue=animated&&showFX?animeLight[p.advancedMove.id]:spell?(s.advanced&&spell.advanced?schools[school(spell.advanced)][0]:spellTint[spell.weapon]):'#ff7e31';
   const aura=animated?clamp(p.advancedMove.age/Math.max(.07,p.advancedMove.startup)):0;
   const glowPower=animated&&showFX?(reduced?.16:.28)*aura*(p.advancedMove.phase==='recovery'?.56:1):spell?.16*Math.sin(pi*clamp(spell.t/spell.life)):heat*.132;
   for(const mat of materials){mat.emissive.set(hue);mat.emissiveIntensity=glowPower}
   const viewYaw=polish?bodyFacing(bodyMotion,s,reduced):null;
   const clipHand=poseHero(hero,n,p,title?clock:s.clock,title,side,s.advanced,reduced,viewYaw,newClips);
   const natural=side&&s.advanced&&!classic;
   const planted=natural&&applyLocomotion(gait,hero,n,s,reduced,polish?bodyMotion.turnWeight:null);
   if(animated&&!clipHand)applyAnimeCastPose(n,p,reduced,polish);
   // Short exponential pose crossfades are independent of render cadence.
   const delta=poseState===s&&poseTime>=0&&s.clock>=poseTime&&side?s.clock-poseTime:Infinity;
   if(newClips){n.Body.position.lerp(hips,Math.exp(-delta*(clipHand?48:31)));hips.copy(n.Body.position)}
   for(const bone of blend){
    const rate=polish?bone.part.name.startsWith('Tail')?13:bone.part.name==='Head'?25:p.lock>0?50:23:p.lock>0?62:36;
    const k=Math.exp(-delta*rate);
    if(k>0&&(!bone.leg||!planted||p.advancedMove))bone.part.quaternion.slerp(bone.quaternion,k);
    bone.quaternion.copy(bone.part.quaternion);
   }
   if(natural&&skin&&(skinState!==s||skinFrame!==s.clock)){
    skin.update(reduced);skinFrame=s.clock;skinState=s;
   }else if(!natural&&skinState){skin?.restore?.();skinState=null;skinFrame=-1}
   if(showFX&&(animated||clipHand?.hand)){
    worldHand=clipHand?.hand?.getWorldPosition(emission)||animeCastHand(n,p);
    if(worldHand&&clipHand?.second)worldHand.lerp(clipHand.second.getWorldPosition(emission2),.5);
    if(animated&&worldHand)castHand=P(worldHand.x,worldHand.y,worldHand.z);
   }
   if(showFX&&side&&s.advanced){
    traceBlade(history,n,s,reduced);
    drawBlade(c,P,history,reduced);
   }else history.points.length=0;
   poseTime=side?s.clock:-1;poseState=s;
  }
  const volume=showFX&&side&&s.advanced&&opts.volumeFX!==false;
  const volumes=fx3D.update(s,{enabled:volume,reduced,low:!hardware&&(lite||budget.tier>0),focusX:track.x,half:ortho.right,hand:worldHand});
  if(showFX&&side&&s.advanced){
   drawAnimeCast(c,P,s,unit,{hand:castHand,reduce:reduced,layer:'back',polish,volumes,volume});
   if(polish)drawWeaponCrescendos(c,P,s,unit,reduced,'back');
  }
  try{
   renderer.render(scene,camera);
   if(side){
    const base=P(0,0,0)[1];
    c.save();c.translate(0,2*base);c.scale(1,-1);
    const bands=lite?2:4;
    for(let j=0;j<bands;j++){
     const dh=unit*(lite?.57:.36),y=base-(j+1)*dh;
     c.globalAlpha=.19-j*(lite?.064:.039);
     c.drawImage(surface,0,y,w,dh,reduced?0:Math.sin(clock*4.8+j*1.22)*1.36,y,w,dh+.22);
    }
    c.restore();
   }
   c.drawImage(surface,0,0,w,h);
  }
  catch(err){if(!hardware)throw err;fallback();resize();renderer.render(scene,camera);c.drawImage(surface,0,0,w,h)}
  if(!hero&&pre.naturalWidth){
   const [x,y]=title?P(0,0,0):P(p.x,p.y,p.z),H=title?h/v*2.23:(y-P(p.x,p.y+1.94,p.z)[1])*1.12,W=H*pre.naturalWidth/pre.naturalHeight;
   c.drawImage(pre,x-W*.555,y-H*.92,W,H);
  }
  if(showFX&&side&&!reduced)drizzle(c,w,h,track.x,unit,clock,P(0,0,0)[1],m,lite);
  if(showFX&&!title)effects(c,P,s,side?clamp(unit/55,.54,1.35):u,reduced,volumes);
  if(showFX&&side&&s.advanced){
   drawAnimeCast(c,P,s,unit,{hand:castHand,reduce:reduced,layer:'front',polish,volumes,volume});
   if(polish)drawWeaponCrescendos(c,P,s,unit,reduced,'front');
   threatHUD(c,P,s,unit,clamp(unit/56,.56,1.35));
  }
  c.restore();
  c.save();c.globalCompositeOperation='lighter';
  for(let j=0;j<(!showFX||reduced?0:side&&m!=5&&m!=7?16:53);j++){
   const x=(w*(j*.618033989%1)+Math.sin(clock*.69+j*7)*u*21+w)%w;
   const y=h*(1-((j*.7947+clock*(.038+.005*(j%9)))%1));
   c.globalAlpha=.44+.28*Math.sin(clock*1.64+j*1.34);
   line(c,x,y,x+u*(j%3),y-u*(2+j%4),tint[m],u*(.7+.36*(j%4)));
  }
  c.restore();
  if(polish&&dt>0)adaptBudget(budget,(globalThis.performance?.now?.()??startDraw)-startDraw,{hardware});
 }
 return {render,resize,get quality(){return budget.tier},get info(){return hardware?'webgl':'cpu'},get heroReady(){return !!hero},get skinStats(){return skin?.stats??null},get view(){return view&&{...view}}};
}
window.ArenaScene={create};

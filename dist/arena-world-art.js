/* Painted foreground and mid-ground for the side-scrolling viaduct.
   All coordinates are presentation only; platform tops remain exact.
   Cache the soft atmosphere stamp, cull anchors, use seed-based silhouettes. */
const TAU=Math.PI*2;
const tones=[
 // mist, stone, reflection, highlight, accent, landmark
 ['#7a9baa','#273c48','#6499a9','#bddecd','#f9bb75','arch'],
 ['#c28e70','#40303c','#ab705a','#ecc199','#fbb377','vent'],
 ['#54aeb7','#20374d','#4e96aa','#b4ecdc','#68dbe7','quartz'],
 ['#a77589','#382a40','#a26983','#eec0c5','#df8fab','gantry'],
 ['#8589c7','#283452','#7374af','#d9d6f6','#b0a9fa','spire'],
 ['#bd5c44','#402a30','#a8614a','#edc299','#ff9762','basalt'],
 ['#af9376','#36303b','#a2816c','#e9d5ad','#efb972','standard'],
 ['#bd566e','#40273a','#ae5975','#edb0bc','#fa798c','heart']
];
const clamps=(x,a,b)=>Math.min(b,Math.max(a,x));
function hash(n){n=Math.imul(n^0x9e3779b9,0x21f0aaad);return ((n^n>>>16)>>>0)/4294967296}
const caches=new Map();
function fogBrush(index){
 if(caches.has(index))return caches.get(index);
 const a=typeof OffscreenCanvas==='function'?new OffscreenCanvas(176,68):document.createElement('canvas');
 a.width=176;a.height=68;
 const g=a.getContext('2d');if(!g)return null;
 const [mist,,,light]=tones[index];
 for(let j=0;j<17;j++){
  const x=31+hash(j*93+index*42)*113,y=24+hash(j*11+index*283)*21;
  const radius=16+hash(j*71)*15;
  const brush=g.createRadialGradient(x,y,0,x,y,radius);
  brush.addColorStop(0,(j%4===0?light:mist)+(j%3?'35':'48'));brush.addColorStop(1,mist+'00');
  g.fillStyle=brush;g.fillRect(x-radius,y-radius,radius*2,radius*2);
 }
 caches.set(index,a);
 return a;
}
function grad(c,x,y,x2,y2,stops){
 const g=c.createLinearGradient(x,y,x2,y2);for(const [v,col] of stops)g.addColorStop(v,col);return g;
}
function poly(c,pts,fill,stroke,lineWidth){
 c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);c.closePath();
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=lineWidth;c.stroke()}
}
function line(c,x1,y1,x2,y2,color,thick=1){
 c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=thick;c.stroke();
}
function cable(c,x1,y1,x2,y2,drop,col,thick){
 c.beginPath();c.moveTo(x1,y1);c.quadraticCurveTo((x1+x2)*.5,(y1+y2)*.5+drop,x2,y2);c.strokeStyle=col;c.lineWidth=thick;c.stroke();
}
function ellipse(c,x,y,rx,ry,col){
 if(rx<=0||ry<=0)return;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=col;c.fill();
}
export function washWorld(c,{w,h,base,index,x,unit,t,reduced,lite}){
 const [mist,stone,,light,accent]=tones[index],U=unit;
 c.save();
 c.fillStyle=grad(c,0,0,0,h,[[0,'#0a152b39'],[.28,'#111e3000'],[.55,mist+'18'],[.75,mist+'2a'],[1,'#090c1600']]);
 c.fillRect(0,0,w,h);
 if(index!==0){
  const xx=w*(index%2?.69:.32)-x*U*.035, yy=base-U*(5.8+index%3*.42);
  const a=c.createRadialGradient(xx,yy,0,xx,yy,Math.max(w*.56,U*10));
  a.addColorStop(0,accent+'19');a.addColorStop(.45,mist+'12');a.addColorStop(1,stone+'00');
  c.fillStyle=a;c.fillRect(0,0,w,base);
 }
 const sprite=fogBrush(index);
 if(sprite){
  for(let z=0;z<(lite?2:3);z++){
   const span=U*(z===0?19.5:z===1?14.1:23.3);
   const pos=-x*U*(.16+.065*z)+(reduced?0:t*U*(z%2?-.13:.15))+z*span*.31;
   const start=((pos%span)+span)%span-span;
   c.globalAlpha=z===0?.26:z===1?.30:.15;
   for(let px=start;px<w;px+=span){
    const scale=z===0?4.9:z===1?2.72:2.0,y=base-U*(z===0?6.9:z===1?2.25:.98);
    c.drawImage(sprite,px,y,span*1.12,U*scale);
   }
  }
 }
 c.restore();
}
function ruin(c,U,H,V,n,kind,mist,stone,shine,accent,detail){
 const q=(x,y)=>[x*V,-y*H];
 const rim=mist+'60',body=grad(c,-V,0,V,-H,[[0,stone+'ed'],[.71,'#182532ec'],[1,mist+'6b']]);
 const weight=Math.max(.83,U*.025);
 const rock=(base,height,width,lean=0)=>{
  poly(c,[q(base-width,0),q(base-width*.9,height*.57),q(base+lean-width*.39,height*.89),
   q(base+lean+width*.17,height),q(base+lean+width*.57,height*.73),q(base+width,0)],body,rim,weight);
 };
 if(kind==='arch'){
  // A chipped Gothic arcade with a hollow arch; distinct voids break the tile rhythm.
  c.beginPath();c.moveTo(...q(-1.11,0));c.lineTo(...q(-.97,.58));
  c.bezierCurveTo(...q(-.95,.76),...q(-.75,.84),...q(-.22,.98));
  c.lineTo(...q(.11,.91));c.lineTo(...q(.40,1.02));
  c.bezierCurveTo(...q(.75,.88),...q(1.0,.69),...q(1.03,.51));c.lineTo(...q(1.16,0));
  c.lineTo(...q(.66,0));c.lineTo(...q(.60,.49));
  c.quadraticCurveTo(...q(.54,.64),...q(-.03,.81));
  c.quadraticCurveTo(...q(-.53,.67),...q(-.56,.47));c.lineTo(...q(-.63,0));c.closePath();
  c.fillStyle=body;c.fill();c.lineWidth=weight;c.strokeStyle=rim;c.stroke();
  for(let j=0;j<4;j++){
   const vv=.2+j*.145;
   for(const k of [-1,1])line(c,...q(k*.64,vv),...q(k*.90,vv+.021*(j%2?1:-1)),mist+'44',weight);
  }
 }else if(kind==='quartz'||kind==='basalt'||kind==='heart'){
  for(let j=0;j<3+(detail?2:0);j++){
   const k=j===0?0:(hash(n*31+j*17)-.5)*1.58,v=j===0?.98:.41+hash(j+n*3)*.38,b=.23+hash(n*17+j*11)*.25;
   const wind=(hash(n*7+j*29)-.45)*.54;
   poly(c,[q(k-b,0),q(k-b*.83,v*.54),q(k+wind,v),q(k+b*.65,v*.48),q(k+b,0)],body,rim,weight);
   poly(c,[q(k+wind,v),q(k+.13*b,v*.53),q(k+b,0),q(k+b*.65,v*.48)],accent+'40');
   line(c,...q(k+wind,v*.94),...q(k+.13*b,v*.53),shine+'83',weight*.8);
  }
 }else if(kind==='gantry'||kind==='vent'||kind==='spire'){
  const A=kind==='vent'?.81:1;
  rock(-.59,.87*A,.24,-.08);rock(.59,.66*A,.24,.08);
  if(kind==='spire'){rock(-.06,.99,.35,.11);line(c,...q(.05,.98),...q(.05,1.10),rim,weight)}
  if(kind==='vent'){
   c.beginPath();c.moveTo(...q(-.58,.84));c.quadraticCurveTo(...q(.13,1.1),...q(.60,.65));
   c.lineWidth=V*.31;c.strokeStyle=stone;c.stroke();
   c.lineWidth=weight;c.strokeStyle=rim;c.stroke();
   ellipse(c,...q(-.58,.85),V*.16,H*.036,accent+'92');
  }else{
   cable(c,...q(-.59,.82*A),...q(.57,.65*A),H*.17,shine+'64',weight*1.9);
   for(let j=0;j<4;j++){
    const xx=-.47+j*.27,yy=.68-j*.034;
    line(c,...q(xx,yy),...q(xx+.022,yy-.09-.12*hash(n+j*29)),rim,weight);
   }
  }
 }else{
  rock(-.71,.53,.25,.17);rock(.68,.31,.39,-.11);
  const sgn=n%2?1:-1;
  line(c,...q(-.18,0),...q(-.20,.98),rim,weight*2);
  c.beginPath();c.moveTo(...q(-.19,.89));c.quadraticCurveTo(...q(.23,.94),...q(.68,.83));
  c.lineTo(...q(.51,.62));c.lineTo(...q(.19,.65+sgn*.06));c.lineTo(...q(-.19,.57));c.closePath();
  c.fillStyle=accent+'55';c.fill();c.strokeStyle=rim;c.lineWidth=weight;c.stroke();
 }
 if(detail)for(let j=0;j<6;j++){
  const a=(hash(n*569+j*43)-.5)*1.65;
  const b=hash(n*772+j*1533)*.66+.09;
  line(c,...q(a,b),...q(a+.039,b+.028),mist+'45',weight*.7);
 }
}
export function drawLandmarks(c,P,s,{w,base,index,x,unit,t,reduced,lite}){
 const [mist,stone,,shine,accent,district]=tones[index],U=unit,l=x-w*.5/U,r=x+w*.5/U,spacing=11.6;
 const a=Math.floor(l/spacing)-1,b=Math.ceil(r/spacing)+1,left=s.bounds?.left??-Infinity,right=s.bounds?.right??Infinity;
 c.save();c.lineCap='round';c.lineJoin='round';
 for(let i=a;i<=b;i++){
  const seed=i*1669+index*67;
  const px=i*spacing+1.99+hash(seed)*5.26;
  if(px<l-5||px>r+5||px<left+1.25||px>right-1.25)continue;
  const kind=index===0&&hash(seed+12)>.71?'standard':district;
  const [X,Y]=P(px,-.035,0),V=U*(1.12+hash(seed+3)*1.31),H=U*(2.05+hash(seed+31)*3.10);
  const lean=(hash(seed+27)-.5)*.092;
  c.save();c.translate(X,Y);c.rotate(lean);c.globalAlpha*=.87;
  ruin(c,U,H,V,seed,kind,mist,stone,shine,accent,!lite);
  c.restore();
  if(!lite&&kind==='vent'){
   const stamp=fogBrush(index),phase=reduced?.21:(t*.32+hash(seed))%1;
   if(stamp){c.globalAlpha=(1-phase)*.41;c.drawImage(stamp,X-V*1.41+U*.38*phase,Y-H*(.66+phase*.3)-U*1.28,V*2.14,U*2.35);c.globalAlpha=1}
  }
 }
 // Soft lichen / water sheen catches the stage palette without masking hit cues.
 const reflection=grad(c,0,base,0,base+U*1.63,[[0,mist+'00'],[.11,mist+'15'],[.78,stone+'58'],[1,stone+'00']]);
 c.fillStyle=reflection;c.fillRect(0,base,w,U*1.64);
 const count=lite?14:30;
 for(let i=0;i<count;i++){
  const period=w+U*2, speed=U*(.02+hash(i*157)*.034);
  const q=((hash(i*971+89)*period-x*U*.91)%period+period)%period-U*.8;
  const yy=base+U*(.10+hash(i*81+37)*1.2);
  const wobble=reduced?0:Math.cos(t*.7+i*9)*speed;
  const length=U*(.11+hash(i*741)*.59);
  line(c,q-wobble,yy,q+length+wobble,yy,shine+(i%8?'20':'48'),Math.max(.75,U*(i%8?.017:.026)));
 }
 c.restore();
}
export function paintPlatform(c,P,p,index,t,reduced,lite) {
 const [mist,stone,_,light,accent]=tones[index],U=Math.abs(P(1,0,0)[0]-P(0,0,0)[0]);
 const x0=p.x-p.width*.5,x1=p.x+p.width*.5,y=p.y,seed=Math.round(p.x*391+index*184);
 const [A,B]=P(x0,y,0),[Z]=P(x1,y,0),W=Z-A,K=Math.max(.87,U*.024);
 if(W<=.2||U<.1)return;
 c.save();c.lineCap='round';c.lineJoin='round';
 // Silhouette is load-bearing; ropes/supports fall away, and bevel hugs the true top y.
 if(y>2.25) {
  for(let j=0;j<2;j++){
   const side=j?1:-1, xx=side>0?x1-.32:x0+.32;
   const [hx,hy]=P(xx,y,0),[tx,ty]=P(xx+side*(.32+hash(seed+j)*.57),y+2.8,0);
   cable(c,hx,hy,tx,ty,U*.32,'#111521a0',U*.046);
   line(c,tx,ty,tx+side*U*.24,Math.max(-10,ty-U*8.3),'#151e286e',K);
   ellipse(c,tx,ty,U*.061,U*.081,accent+'78');
  }
 }else{
  for (const [j,d] of [[0,.18],[1,.81]]){
   const X=A+W*d,sign=j?1:-1, bottom=P(0,y*.16,0)[1], thick=U*(.064+.035*hash(seed+j));
   poly(c,[[X-thick,B+U*.15],[X+thick,B+U*.15],[X+sign*U*.54+thick,bottom],
    [X+sign*U*.54-thick,bottom]],'#172431bd',mist+'48',K);
  }
 }
 const edge=grad(c,A,B,A,B+U*.39,[[0,light+'cd'],[.16,stone],[.68,'#222433'],[1,'#111726']]);
 const teeth=Math.max(3,Math.floor(p.width*2)),pts=[[A,B],[Z,B],[Z-U*.037,B+U*.19]];
 for(let j=teeth;j>=0;j--)pts.push([A+W*j/teeth,B+U*(.24+hash(seed*21+j*157)*.095)]);
 pts.push([A+U*.028,B+U*.14]);
 poly(c,pts,edge,'#101523',K);
 line(c,A,B+K*.25,Z,B+K*.25,light+'dd',K*1.14);
 for(let j=0;j<teeth;j++){
  const k=(j+.29)/teeth,start=A+W*k;
  const len=Math.min(Z-start,U*(.1+.22*hash(seed+j*137)));
  const depth=U*(.084+.055*hash(seed+j*143));
  const ink=j%3===0?accent+'aa':light+'64';
  if(j%2===0||!lite)line(c,start,B+depth,start+len,B+depth-U*.014,ink,K*.93);
  if(j%2===1&&!lite)line(c,start+len,B+U*.18,start+len+U*.04,B+U*.26,'#0b101b9d',K);
 }
 const glaze=grad(c,A,B,Z,B,[[0,accent+'00'],[.18,accent+'a6'],[.34,accent+'2d'],[.67,accent+'00'],[.86,accent+'7b'],[1,accent+'12']]);
 c.fillStyle=glaze;c.fillRect(A,B+K*1.75,W,Math.max(1,U*.031));
 if(p.ember){
  const [x,py]=P(p.x,y+.45+(reduced?0:.062*Math.sin(t*3.7+p.x)),0);
  const r=U*.145,halo=c.createRadialGradient(x,py,0,x,py,r*3.3);
  halo.addColorStop(0,'#ffc46d87');halo.addColorStop(1,'#ffa84b00');
  ellipse(c,x,py,r*3.3,r*3.3,halo);
  poly(c,[[x,py-r*1.32],[x+r*.64,py],[x,py+r*1.18],[x-r*.64,py]],'#ee9e5b','#fff0c7',K);
  ellipse(c,x,py,r*.19,r*.38,'#fff6da');
 }
 c.restore();
}

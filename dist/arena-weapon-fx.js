// Additional silhouettes are attached to real timed cast/strike packets, not
// simulated hits. Preserve a clear space near feet and enemy warning diamonds.
const TAU=Math.PI*2;
const clip=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const out=t=>1-(1-clip(t))**3;
const colors={
 sword:['#50b3ff','#d6f5ff','#537bff'],
 gun:['#ffb74f','#fff0af','#e77e38'],
 chain:['#b68bff','#ffd9ff','#7944de'],
 fist:['#ff7250','#fff1b2','#e7426c']
};
function stroke(c,a,b,col,width){
 c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=Math.max(.65,width);c.strokeStyle=col;c.stroke();
}
function path(c,pts,col){
 c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
 c.closePath();c.fillStyle=col;c.fill();
}
function arc(c,x,y,r,flat,start,end,col,width){
 if(r<.1)return;
 c.beginPath();c.ellipse(x,y,r,Math.max(.1,r*flat),0,start,end);c.strokeStyle=col;c.lineWidth=Math.max(.65,width);c.stroke();
}
function shard(c,x,y,len,theta,col){
 const u=Math.cos(theta),v=Math.sin(theta),w=len*.15;
 path(c,[[x+u*len,y+v*len],[x-v*w,y+u*w],[x-u*len*.38,y-v*len*.38],[x+v*w,y-u*w]],col);
}
function floor(c,X,Y,M,v,style,kind,reduced,layer){
 const [col,bright]=style,r=M*(.72+out(v)*(kind==='signature'?3.7:2.2));
 if(layer==='back'){
  arc(c,X,Y,r,.21,0,TAU,col+'a0',M*.060);
  arc(c,X,Y,r*.74,.21,.15,TAU+.15,bright+'84',M*.025);
  const count=reduced?4:9;
  for(let j=0;j<count;j++){
   const a=j*TAU/count+(reduced?0:.58*v),x=X+Math.cos(a)*r,y=Y+Math.sin(a)*r*.21;
   shard(c,x,y,M*(.11+.095*(j%2)),a,col+'b4');
  }
 }
}
function motif(c,X,Y,M,v,f,kind,style,reduced){
 const [col,bright,mid]=style,dir=Math.sin(f.yaw||0)<0?-1:1;
 const T=out(v*1.45),peak=(1-v)**1.8;
 const large=kind!=='basic',base=large?1:.68;
 const tilt=f.advanced?.endsWith('Up')?-.43:(f.advanced?.endsWith('Down')?.35:0);
 const curve=(x,y)=>[X+x*dir*M,Y+(y+x*tilt)*M];
 if(f.weapon==='sword'){
  for(let i=0;i<(reduced?2:4);i++){
   const shift=i*.31+.25*T,k=1-i*.12,A=curve(.17+shift,.18+i*.23),B=curve((2.33+shift*.69)*base,-(.35+i*.40)*k);
   path(c,[A,curve(.48+shift,-.12+i*.14),B,curve(.78+shift,.35+i*.17)],mid+'70');
   stroke(c,[A[0]+dir*M*.41,A[1]-.08*M],B,i%2?col:bright,M*(.019+peak*.021));
  }
 }else if(f.weapon==='gun'){
  for(let i=0;i<(reduced?2:4);i++){
   const x=.35+i*.46+2.38*T,y=(i%2?.24:-.22)*Math.max(.45,i*.41);
   const [X2,Y2]=curve(x*base,y);
   shard(c,X2,Y2,M*(.23+.24*peak),dir<0?Math.PI:0,i%2?bright:col);
   stroke(c,curve((x-.59)*base,y),[X2,Y2],col+'82',M*.043);
  }
 }else if(f.weapon==='chain'){
  for(let i=0;i<(reduced?4:8);i++){
   const a=-.97+i*.33+T*.76,j=(1.28+T*.99)*base;
   const [x,y]=curve(j*Math.cos(a),j*.57*Math.sin(a));
   arc(c,x,y,M*(.13+peak*.086),.56,a,a+5.4,i%2?bright:col,M*.027);
  }
 }else{
  for(let i=0;i<(reduced?2:5);i++){
   const y=.23-i*.26,x=(.43+i*.18+1.37*T)*base;
   path(c,[curve(x-.34,y+.06),curve(x+.25,y-.15),curve(x+.82,y-.06),curve(x+.43,y+.18)],i%2?col+'a9':mid+'b4');
   stroke(c,curve(x,y-.075),curve(x+.57,y-.08),bright,M*(.018+peak*.032));
  }
 }
}
export function drawWeaponCrescendos(c,P,s,M,reduced=false,layer='front'){
 if(!s.advanced||!Number.isFinite(M)||M<=0)return;
 let count=0;
 // Newest first when several fields overlap; cap extra decorative layers.
 for(let i=s.effects.length-1;i>=0&&count<5;i--){
  const f=s.effects[i];if(f.hostile||!colors[f.weapon])continue;
  const kind=f.skill==='fusion'?'fusion':f.skill==='basic'?'basic':f.skill==='mana'&&f.weapon!=='sword'?'mana':f.motion==='signature'?'signature':'';
  if(!kind||!Number.isFinite(f.t)||!f.life)continue;
  const charge=f.kind==='sigil',v=clip(f.t/f.life);
  const released=!charge&&(f.beat||kind==='signature')&&['slash','launch','slam','burst','pull','chain','fist','shot','charge','charged'].includes(f.kind);
  if(!charge&&!released)continue;
  if(reduced&&!charge&&f.beat>1)continue;
  const direction=Math.sin(f.yaw||0)<0?-1:1;
  const [X,Y]=P(f.x+(released?.52*direction:0),f.y,0);
  if(X < -5*M||X > c.canvas.width+5*M)continue;
  count++;c.save();c.globalCompositeOperation='lighter';
  c.globalAlpha*=charge?(reduced?.30:.50)*(1-v)*out(.16+v):
    (reduced?.48:.73)*(1-v)**1.45;
  const style=colors[f.weapon];
  if(charge||layer==='back')floor(c,X,Y,M,v,style,kind,reduced,layer);
  if(released&&layer==='front')motif(c,X,Y-1.04*M,M,v,f,kind,style,reduced);
  c.restore();
 }
}

// Flying attack envelopes align with the packet velocity. Their saturated
// shapes identify which projectile is still travelling through a combo.
export function drawArtProjectile(c,P,b,M,reduced=false){
 const id=b.projectileStyle;
 if(!id||b.hostile||!colors[b.weapon]||id==='ember')return false;
 const center=P(b.x,b.y,b.z||0);
 const behind=P(b.x-(b.vx||0)*.045,b.y-(b.vy||0)*.045,b.z||0);
 const angle=Math.atan2(center[1]-behind[1],center[0]-behind[0]);
 const cs=Math.cos(angle),sn=Math.sin(angle);
 const spread=id==='pierce'||id==='rise'?1.42:id==='barrage'?.57:.91;
 const [col,bright,mid]=colors[b.weapon],S=M*spread*(reduced?.79:1);
 const F=(x,y)=>[center[0]+(x*cs-y*sn)*S,center[1]+(x*sn+y*cs)*S];
 c.save();c.globalCompositeOperation='lighter';
 if(id==='arc'||b.weapon==='chain'){
  const points=[];
  for(let i=0;i<=10;i++){
   const v=i/10*2-1;points.push(F(.32-.47*v*v,v*.69));
  }
  for(let i=10;i>=0;i--){
   const v=i/10*2-1;points.push(F(.03-.28*v*v,v*.69));
  }
  path(c,points,col+'b0');
  for(let j=1;j<10;j++)stroke(c,points[j-1],points[j],bright,S*.037);
  if(b.weapon==='chain'&&!reduced)for(let j=0;j<4;j++){
   const [x,y]=F(-.23-j*.21,-.24+Math.sin(j*2+(b.life||0)*14)*.16);
   arc(c,x,y,S*.13,.55,.32*j,.32*j+5.97,col+'99',S*.029);
  }
 }else if(b.weapon==='fist'){
  for(let i=0;i<(reduced?2:4);i++){
   const j=i-.5,r=.39-i*.04;
   path(c,[F(.51-j*.22,-r),F(.22-j*.28,-r*.9),F(.01-j*.26,0),
    F(.22-j*.28,r*.9),F(.51-j*.22,r),F(.28-j*.18,0)],i===0?bright:i%2?col+'a6':mid+'83');
  }
  stroke(c,F(-.66,0),F(.34,0),col+'ad',S*.071);
 }else{
  const length=id==='pierce'?1.68:id==='rain'?1.19:.91;
  path(c,[F(.53,0),F(-.12,-.19),F(-length,-.08),F(-length*.78,.08),F(-.14,.19)],mid+'c5');
  path(c,[F(.59,0),F(-.12,-.091),F(-length*.79,0),F(-.12,.091)],col);
  stroke(c,F(-length*.69,0),F(.38,0),bright,S*.048);
  if(!reduced)for(const side of [-1,1]){
   stroke(c,F(-length*.65,side*.16),F(-.13,side*.115),col+'a4',S*.022);
  }
 }
 c.restore();return true;
}

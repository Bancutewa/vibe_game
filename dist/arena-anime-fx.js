// Heliac's elemental spells. Pure rendering: the fixed-step combat core still
// owns release beats, projectile positions, damage and cancellation.
const TAU=Math.PI*2;
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const out=t=>1-(1-clamp(t))**3;
const styles={
  mana:{ink:'#123e7a',body:'#259cff',rim:'#83f1ff',hot:'#e6ffff',prep:.09},
  manaUp:{ink:'#a0252f',body:'#ff6038',rim:'#ffd389',hot:'#fff3cd',prep:.105},
  manaDown:{ink:'#302175',body:'#8b4bfa',rim:'#e3a1ff',hot:'#fff4ff',prep:.12}
};
export const isAnimeCast=id=>Object.hasOwn(styles,id);
const ellipse=(c,x,y,w,h)=>{c.beginPath();c.ellipse(x,y,Math.max(.01,w),Math.max(.01,h),0,0,TAU)};
function polygon(c,p,ink){
  c.beginPath();c.moveTo(p[0][0],p[0][1]);
  for(let i=1;i<p.length;i++)c.lineTo(p[i][0],p[i][1]);
  c.closePath();c.fillStyle=ink;c.fill();
}
function stroke(c,p,ink,w=1){
  c.beginPath();c.moveTo(p[0][0],p[0][1]);
  for(let i=1;i<p.length;i++)c.lineTo(p[i][0],p[i][1]);
  c.strokeStyle=ink;c.lineWidth=Math.max(.45,w);c.stroke();
}
function ring(c,x,y,rx,ry,ink,lw){
  ellipse(c,x,y,rx,ry);c.strokeStyle=ink;c.lineWidth=Math.max(.45,lw);c.stroke();
}
function aura(c,x,y,r,ink,alpha){
  if(r<.5||alpha<.008)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,ink+'e3');g.addColorStop(.34,ink+'74');g.addColorStop(1,ink+'00');
  c.save();c.globalAlpha*=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
function dot(c,x,y,r,ink){ellipse(c,x,y,r,r);c.fillStyle=ink;c.fill()}
function visible(c,x,y,r){return x>-r&&x<c.canvas.width+r&&y>-r&&y<c.canvas.height+r}
const arc=(c,x,y,R,offset,span,ink,width,squash=1)=>{
  c.beginPath();c.ellipse(x,y,Math.max(.01,R),Math.max(.01,R*squash),0,offset,offset+span);
  c.strokeStyle=ink;c.lineWidth=Math.max(.45,width);c.stroke();
};
const jitter=(seed,i)=>.5+.5*Math.sin(seed*4.157+i*11.879);
function shards(c,x,y,r,t,count,p,seed,dir=0){
  for(let i=0;i<count;i++){
    const theta=i*2.399+seed*.26+dir*.11,a=jitter(seed,i),beam=jitter(seed*.63,i+20);
    const distance=r*(.36+.66*a)*(.55+out(t)*.96);
    const X=x+Math.cos(theta)*distance+dir*r*t*.23,Y=y+Math.sin(theta)*distance*.7+r*t*t*.09;
    const tip=.06+beam*.1;
    polygon(c,[[X,Y],[X-r*tip*Math.cos(theta),Y-r*tip*Math.sin(theta)],
      [X-r*.031*Math.sin(theta),Y+r*.031*Math.cos(theta)]],i%3?p.rim:p.hot);
  }
}
function spellOrb(c,x,y,R,time,p,seed,reduce){
  const spin=reduce?0:time*TAU*2.35+seed*.14;
  dot(c,x,y,R,p.ink);
  aura(c,x,y,R*2.35,p.body,.74);
  dot(c,x,y,R*.78,p.body+'b5');
  for(let j=0;j<(reduce?2:5);j++){
    const phi=spin+(j+.21)*TAU/5;
    arc(c,x,y,R*(.51+.098*j),phi,2.2+j*.18,j%2===0?p.rim:p.hot,R*(j%2?.049:.075),.89+.02*j);
  }
  const spark=R*(reduce?.30:.23+.04*Math.sin(spin*2));
  aura(c,x,y,Math.max(.8,spark*2.1),p.hot,.62);
  dot(c,x,y,spark,p.hot);
  ring(c,x,y,R,R,p.rim+'b3',R*.05);
}
function charge(c,x,y,M,m,p,reduce,layer){
  if(!visible(c,x,y,M*3))return;
  const q=ease(m.age/(m.startup||p.prep)),r=M*(.14+q*(m.id==='manaDown'?.43:.35));
  const spin=reduce?0:m.age*18+m.seq;
  c.save();
  c.globalAlpha*=.62+.38*q;
  if(layer==='back'){
    aura(c,x,y,M*(.66+q*.9),p.body,reduce?.24:.42);
    ring(c,x,y,r*1.78,r*.75,p.rim+'82',M*.023);
    if(!reduce){
      for(let j=0;j<9;j++){
        const a=j*TAU/9+spin,R=M*(1.46-.69*q+jitter(m.seq,j)*.28);
        const Q=(v,h=0)=>[x+Math.cos(a+h)*R*v,y+Math.sin(a+h)*R*v*.8];
        polygon(c,[Q(1,.04),Q(.35),Q(.76,-.075)],j%3?p.body+'a9':p.hot+'e3');
      }
    }
  }else if(m.id==='manaDown')spellOrb(c,x,y,r,m.age,p,m.seq,reduce);
  else {
    ring(c,x,y,r*1.22,r*1.22,p.rim,M*.03);
    ring(c,x,y,r*.71,r*.71,p.hot,M*.016);
    aura(c,x,y,r*1.85,p.rim,.91);
    polygon(c,[[x,y-r],[x+r*.78,y],[x,y+r],[x-r*.78,y]],p.hot);
  }
  c.restore();
}
function bolt(c,P,b,M,p,reduce,layer,anchor=null,attenuate=1){
  const [x,y]=P(b.x,b.y,b.z||0);
  if(!visible(c,x,y,M*6))return;
  const [nextX,nextY]=P(b.x+b.vx*.03,b.y+b.vy*.03,(b.z||0)+(b.vz||0)*.03);
  const th=Math.atan2(nextY-y,nextX-x),cos=Math.cos(th),sin=Math.sin(th);
  const tailAllowance=Number.isFinite(b.life)?clamp((.79-b.life)/.10,.12,1):1;
  const t=Number.isFinite(b.life)?clamp(1-b.life/.77):0;
  const full=b.kind==='charged',r=M*(full?.58:.34);
  let L=M*(full?4.6:2.95)*tailAllowance;
  if(anchor){
    // A bolt can brighten from a close-range hit, but its tail never overlays
    // the head or rear shoulder of the hero from whose palm it came.
    const travel=(x-anchor[0])*cos;
    if(layer==='front'&&travel<M*.12)return;
    L=Math.min(L,Math.max(M*.10,travel*.83));
  }
  const edge=(f,offset)=>[x+cos*f-sin*offset,y+sin*f+cos*offset];
  const flow=(k,n,width,wind)=>{
    const verts=[];
    for(let j=0;j<=n;j++){
      const u=j/n,w=mix(r*.84,r*.024,u)*width;
      verts.push(edge(-L*u,k*w+(reduce?0:Math.sin(j*1.85-t*21+b.id*.71)*w*wind)));
    }
    return verts;
  };
  c.save();c.globalAlpha*=attenuate;
  if(layer==='back'){
    aura(c,x,y,r*4.35,p.body,reduce?.37:.62);
    polygon(c,[edge(r*.92,0),...flow(1,6,1.73,.22),...flow(-1,6,1.73,-.22).reverse()],p.ink+'98');
    if(!reduce)polygon(c,[edge(r*.91,0),edge(-L*.31,r*1.32),edge(-L*.89,r*.43),edge(-L*.63,r*.13),edge(-L*1.12,0)],p.body+'7b');
  } else {
    polygon(c,[edge(r*.92,0),...flow(1,9,1.08,.30),...flow(-1,9,1.08,-.30).reverse()],p.body+'ea');
    polygon(c,[edge(r*.68,0),...flow(1,7,.51,.22),...flow(-1,7,.51,-.22).reverse()],p.rim);
    polygon(c,[edge(r*.49,0),edge(-L*.20,r*.17),edge(-L*.85,0),edge(-L*.22,-r*.16)],p.hot);
    for(const k of [-1,1]){
      const W=full?1.23:.91;
      stroke(c,[edge(r*.14,k*r*.81),edge(-L*.27,k*r*1.34*W),edge(-L*.74,k*r*.60),
        edge(-L*1.12,k*r*.21)],p.rim+'a7',M*.034);
    }
    if(!reduce)for(let j=0;j<(full?10:5);j++){
      const f=jitter(b.id,j),k=j%2===0?-1:1,a=edge(-L*(f+.05),k*r*(1.07+.9*f)),d=edge(-L*(f+.15),k*r*(1.13+1.2*f));
      stroke(c,[a,d],j%3?p.rim+'c3':p.hot,M*(.024+f*.017));
    }
  }
  c.restore();
}
function launchFlare(c,x,y,M,v,dir,p,reduce,layer,seed){
  const q=1-ease(v);
  if(q<.006||!visible(c,x,y,M*2.4))return;
  const R=M*(.38+out(v)*.73);
  c.save();c.globalAlpha*=q;
  if(layer==='back'){
    aura(c,x,y,R*2.1,p.body,.45);
    ring(c,x-dir*M*.18,y,R*.41,R*.93,p.rim+'d5',M*.045);
  }else{
    polygon(c,[[x-dir*R*.49,y],[x-dir*R*.02,y-R*.56],[x+dir*R*.31,y-R*.17],
      [x+dir*R*1.18,y],[x+dir*R*.25,y+R*.16],[x-dir*R*.02,y+R*.47]],p.hot+'ce');
    if(!reduce)shards(c,x,y,R,v,7,p,seed,dir);
  }
  c.restore();
}
function pillar(c,P,f,M,v,dir,p,reduce,layer){
  const [x,y]=P(f.x+dir*1.22,f.y,0);
  if(!visible(c,x,y,M*6))return;
  const r=M*(.77+out(v)*.48),h=M*(.68+3.8*out(v/.34)),q=1-ease((v-.23)/.77);
  const wind=reduce?0:Math.sin(v*11+f.seq*.71),pnt=(a,b)=>[x+a*r,y-b*h];
  c.save();c.globalAlpha*=q;
  if(layer==='back'){
    aura(c,x,y-h*.44,M*2.67,p.body,reduce?.23:.49);
    ring(c,x,y,M*(.42+out(v)*2.15),M*.26,p.rim+'8b',M*.046);
    polygon(c,[pnt(-1.30,0),pnt(-.83,.36),pnt(-1.24,.71),pnt(-.37+wind*.14,1.10),
      pnt(.28,1.18),pnt(1.27,.63),pnt(.75,.27),pnt(1.35,0)],p.ink+'c9');
    polygon(c,[pnt(-.98,.01),pnt(-.54,.34),pnt(-.77,.64),pnt(-.27+wind*.12,.89),pnt(.09,1),
      pnt(.54,.80),pnt(.59,.39),pnt(.97,.02)],p.body+'a9');
  }else{
    // Keep the hand, enemy silhouette and danger marker legible through the core.
    c.globalAlpha*=.76;
    polygon(c,[pnt(-.52,.01),pnt(-.48,.24),pnt(-.30,.43),pnt(-.43,.63),pnt(-.12+wind*.17,1.01),
      pnt(.28,.69),pnt(.17,.43),pnt(.52,.21),pnt(.52,.01)],p.rim+'bd');
    polygon(c,[pnt(-.23,.01),pnt(-.17,.30),pnt(-.27,.43),pnt(-.06,.88),pnt(.15,.53),
      pnt(.08,.33),pnt(.27,.01)],p.hot+'e7');
    for(let j=0;j<(reduce?2:8);j++){
      const side=j%2?1:-1,a=jitter(f.id,j),T=.16+.82*jitter(f.id,j+40);
      const X=x+side*r*(.71+a*(.35+.78*v)),Y=y-h*T;
      stroke(c,[[X,Y],[X-side*r*.09,Y+h*(.046+a*.047)]],j%3?p.rim:p.hot,M*(.028+a*.039));
    }
  }
  c.restore();
}
function crest(c,P,f,M,v,p,reduce,layer){
  const [x,y]=P(f.x,f.y+.05,0);
  if(!visible(c,x,y,M*5))return;
  const radius=Math.min(4.65,Math.max(1,f.radius))*M;
  const R=radius*(.12+.9*out(v/.91));
  const q=1-ease((v-.19)/.81),phase=reduce?0:v*TAU*.48+f.seq*.33;
  c.save();c.globalAlpha*=q;
  if(layer==='back'){
    aura(c,x,y-M*.12,M*(.72+R/M*.48),p.body,reduce?.21:.43);
    ellipse(c,x,y,R,R*.23);c.fillStyle=p.ink+'b0';c.fill();
    ring(c,x,y,R,R*.23,p.body+'da',M*.084);
    ring(c,x,y,R*.79,R*.176,p.rim+'ab',M*.038);
    for(let i=0;i<4;i++)arc(c,x,y,R*.93,phase+i*TAU/4,TAU*.135,p.rim+'95',M*.036,.223);
  }else{
    for(const k of [-1,1]){
      const X=x+k*R*.86,Y=y-.17*R,W=R*.36,H=M*(.37+.95*(1-v));
      polygon(c,[[X-k*W,Y+H*.35],[X,Y],[X+k*W*.72,Y-H*.61],
        [X+k*W*.96,Y-H],[X+k*W*.86,Y+H*.13],[X+k*W*.50,Y+H*.42]],p.body+'77');
      stroke(c,[[X-k*W,Y+H*.33],[X,Y],[X+k*W*.63,Y-H*.55]],p.rim+'a8',M*.055);
    }
    if(!reduce)shards(c,x,y-M*.24,R*.89,v,13,p,f.id);
  }
  c.restore();
}
function contact(c,x,y,M,q,p,reduce,seed,layer){
  const R=M*(.25+.81*out(q));
  if(!visible(c,x,y,R*2.6))return;
  c.save();c.globalAlpha*=1-ease(q);
  if(layer==='back')aura(c,x,y,R*2.05,p.body,.37);
  else {
    ring(c,x,y,R,R*.87,p.rim+'aa',M*.027);
    if(!reduce)shards(c,x,y,R*.97,q,8,p,seed);
  }
  c.restore();
}
/** Pass once behind and once above the hero. hand is the already-projected
 *  palm position; all simulated damage and movement remain untouched. */
export function drawAnimeCast(c,P,s,M,{hand=null,reduce=false,layer='front',polish=true,volumes=null,volume=false}={}){
  if(!s?.player||!Number.isFinite(M)||M<=0)return;
  const p=s.player,m=p.advancedMove,style=m?.weapon==='sword'&&isAnimeCast(m.id)?styles[m.id]:null;
  if(style&&m.phase==='startup'){
    const sign=m.facing<0?-1:1;
    const [x,y]=hand?.every(Number.isFinite)?hand:P(p.x+sign*.47,p.y+1.11,p.z||0);
    if(!volume||layer==='back')charge(c,x+(m.id==='manaDown'?sign*M*.11:0),y,M,m,style,reduce,layer);
  }
  for(const f of s.effects||[]){
    if(f.hostile||(f.weapon&&f.weapon!=='sword'))continue;
    if(f.kind==='impact'&&isAnimeCast(f.spell)){
      const [x,y]=P(f.x,f.y,f.z||0);
      contact(c,x,y,M,clamp(f.t/f.life),styles[f.spell],reduce,f.id,layer);
      continue;
    }
    if(!isAnimeCast(f.advanced)||!f.beat)continue;
    const v=clamp(f.t/f.life),style=styles[f.advanced],dir=Math.sin(f.yaw||0)<0?-1:1;
    if(f.advanced==='mana'&&(f.kind==='shot'||f.kind==='charge')){
      const attached=m?.seq===f.seq&&m.phase==='active'&&f.t<.072;
      const [x,y]=attached&&hand?.every(Number.isFinite)?hand:P(f.x+dir*.51,f.y,f.z||0);
      launchFlare(c,x+(polish?dir*M*.18:0),y,M*(polish?.78:1),v,dir,style,reduce,layer,f.id);
    } else if(f.advanced==='manaUp'&&f.kind==='launch'){
      if(!volume||layer==='back'){
        c.save();if(volume)c.globalAlpha*=.58;pillar(c,P,f,M,v,dir,style,reduce,layer);c.restore();
      }
    }else if(f.advanced==='manaDown'&&f.kind==='burst'){
      if(!volume||layer==='back'){
        c.save();if(volume)c.globalAlpha*=.64;crest(c,P,f,M,v,style,reduce,layer);c.restore();
      }
    }
  }
  for(const b of s.projectiles||[]){
    if(b.hostile||(b.weapon&&b.weapon!=='sword')||b.advanced!=='mana')continue;
    const from=polish&&Number.isFinite(b.castOriginX)?P(b.castOriginX+Math.sign(b.vx)*.5,b.y,b.z||0):null;
    const anchor=polish&&m?.seq===b.seq&&hand?.every(Number.isFinite)?hand:from;
    const swapped=polish&&m&&m.seq>b.seq&&Math.abs(b.x-p.x)<4.3;
    const solid=volumes?.has(b.id);
    if(!solid||layer==='back')bolt(c,P,b,M,styles.mana,reduce,layer,anchor,(swapped?.46:1)*(solid?.59:1));
  }
}

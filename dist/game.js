'use strict';
const $=id=>document.getElementById(id),cv=$('g'),c=cv.getContext('2d'),down=new Set, taps=new Set;
const ui=$('alerts').getContext('2d');c.scale(2,2);ui.scale(2,2);
const W=480,H=270,F=226,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),over=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const rooms=window.Campaign;
const P={},MAX_HP=6,MAX_FOCUS=100;
const TYPES={guard:[15,22,4],moth:[15,16,3],sniper:[16,24,4],shield:[19,24,6],brute:[29,34,13],boss:[34,42,26]};
const CAST={f:{kind:'ember',cost:16,next:.27},q:{kind:'fan',cost:27,next:.47},e:{kind:'nova',cost:35,next:.58},r:{kind:'meteor',cost:0,next:1.1}};
let state='title',special=[],bolts=[],hazards=[],impacts=[],room=0,clock=0,runTime=0,roomT=0,kills=0,fx=[],shots=[],enemies=[],shake=0,muted=false,ac=null,best=0,platforms=[],uid=0,checkpoint=0,continued=false,clearTime=-1,nextFocus=100,toast='',toastTime=0,noticeCounter=0;
try{best=+localStorage.getItem('hamthan-v3-best')||0}catch{}if(best)$('best').textContent='Kỷ lục: '+best.toFixed(1)+' giây';
function sound(f,end,d=.11,vol=.045){if(muted||!ac||ac.state!=='running')return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(t+d);}
function unlock(){try{ac ||=new (window.AudioContext||window.webkitAudioContext)();ac.resume().catch(()=>{});}catch{}}
$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'Bật tiếng':'Tắt tiếng';$('mute').setAttribute('aria-pressed',String(muted));if(!muted)unlock()};
function press(k){if(!down.has(k))taps.add(k);down.add(k)}
const keys={arrowleft:'a',arrowright:'d',arrowup:'k',' ':'k',z:'j',x:'l',shift:'l',arrowdown:'s'};
addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target?.classList?.contains?.('archiveBack'))return;const k=keys[e.key.toLowerCase()]||e.key.toLowerCase();if(['a','d','k','j','l','s','p','f','q','e','r','enter','escape'].includes(k)){e.preventDefault();if(!e.repeat){if(state==='studio'){if(k==='escape')leaveStudio();return}if(k==='p'||k==='escape'){if(state==='play')pause();else if(state==='pause')resume();return}if(k==='enter'&&state!=='play'){$('go').click();return}press(k)}}});
addEventListener('keyup',e=>down.delete(keys[e.key.toLowerCase()]||e.key.toLowerCase()));
addEventListener('blur',()=>{down.clear();taps.clear();if(state==='play')pause()});
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>down.delete(k)});
$('go').onclick=()=>state==='pause'?resume():state==='dead'?retry():start();
$('pause').onclick=pause;
$('newRun').onclick=start;
$('pick').onclick=()=>{const map=$('mapSelect');map.hidden=!map.hidden;$('pick').setAttribute('aria-expanded',String(!map.hidden));if(!map.hidden)map.scrollIntoView?.({block:'nearest',behavior:'smooth'})};
rooms.forEach((r,i)=>{
 const b=document.createElement('button');b.type='button';b.dataset.stage=String(i);
 b.textContent=String(i+1).padStart(2,'0')+' · '+r.name;
 b.onclick=()=>{kills=0;runTime=0;checkpoint=i;continued=true;nextFocus=100;enter(i,MAX_HP,100);resume()};
 $('mapButtons').append(b)
});
document.querySelectorAll('[data-cast]').forEach(b=>{b.onclick=()=>{if(state==='play')taps.add(b.dataset.cast)}});
$('moveguide').addEventListener('keydown',e=>{if(e.target.id==='scrub')e.stopPropagation()});
function view(){const play=state==='play';$('pick').hidden=state!=='title';if(state!=='title'){$('mapSelect').hidden=true;$('pick').setAttribute('aria-expanded','false')} $('stage').dataset.mode=state;$('hud').hidden=!play;$('loadout').hidden=!play;$('menu').hidden=play||state==='studio';$('model-caption').hidden=state!=='title';$('newRun').hidden=!(state==='dead'&&checkpoint>0)}
const sequences={
 slash:{duration:.35,frames:[[0,'Vào thế'],[.035,'Mở vệt'],[.082,'Quét'],[.148,'Thu lưỡi']],hint:'J · Chém ngang. Bấm từng nhịp để nối đòn.'},
 cross:{duration:.35,frames:[[0,'Đổi tay'],[.038,'Hất lên'],[.090,'Quét'],[.158,'Thu lưỡi']],hint:'Bấm J lần nữa, sau khi đòn trước kết thúc.'},
 heavy:{duration:.38,frames:[[0,'Nâng lưỡi'],[.052,'Bổ chéo'],[.110,'Quét rộng'],[.170,'Thu thế']],hint:'Đòn thứ ba trong combo gây 2 sát thương.'},
 dash:{duration:.39,frames:[[0,'Hạ trọng tâm'],[.049,'Lướt'],[.119,'Bóng 3D'],[.179,'Dừng']],hint:'Shift hoặc L · Lướt xuyên đòn trong một nhịp ngắn.'},
 land:{duration:.64,frames:[[0,'Co gối'],[.11,'Lao xuống'],[.26,'Chạm đất'],[.335,'Vòng lửa'],[.46,'Đứng dậy']],hint:'Trên không, giữ ↓ rồi bấm J. Trên màn hình cảm ứng, bấm Bổ. Vòng lửa chỉ xuất hiện khi chạm sàn.'},
 ember:{duration:.62,frames:[[0,'Tụ lửa'],[.08,'Phóng chưởng'],[.18,'Đuôi lửa'],[.38,'Hạ tay']],hint:'F · Hỏa Chưởng: bắn thẳng, 2 sát thương. Có thể bắn giữa không trung.'},
 fan:{duration:.66,frames:[[0,'Tích sét'],[.08,'Tách ba'],[.2,'Quạt tia'],[.43,'Tàn điện']],hint:'Q · Tam Lôi: xòe ba tia. Tia trên dùng để đánh địch bay.'},
 nova:{duration:.76,frames:[[0,'Gồng kiếm'],[.15,'Xung lực'],[.3,'Lan vòng'],[.53,'Phục thế']],hint:'E · Phá Giáp: sóng tròn quanh người, phá khiên và đẩy lùi.'},
 meteor:{duration:1,frames:[[0,'Triệu lửa'],[.22,'Lò bùng'],[.46,'Dư chấn'],[.79,'Tàn tro']],hint:'R · Thiên Lô: tuyệt kỹ diện rộng. Đánh trúng để nạp thanh vàng.'}
};
const hotbar=Array.from(document.querySelectorAll('[data-cast]'));
let beforeStudio='title',move='slash',studioT=0,autoFrames=true;
function refreshFrames(){const q=sequences[move];$('scrub').value=Math.floor(studioT/q.duration*1000);$('time').textContent=Math.round(studioT*1000)+' ms';$('playframes').textContent=autoFrames?'Dừng':'Phát';$('playframes').setAttribute('aria-pressed',String(autoFrames));}
function setMove(m){move=m;studioT=0;document.querySelectorAll('[data-move]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.move===m)));$('frames').replaceChildren();const q=sequences[m];$('moveHint').textContent=q.hint;for(const [t,l] of q.frames){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{studioT=t;autoFrames=false;refreshFrames()};$('frames').append(b)}refreshFrames()}
function enterStudio(){if(state==='studio'){leaveStudio();return}beforeStudio=state==='play'?'pause':state;if(state==='play')pause();state='studio';view();$('moveguide').hidden=false;$('foot').hidden=true;down.clear();taps.clear();setMove(move)}
function leaveStudio(){if(state!=='studio')return;state=beforeStudio;view();$('moveguide').hidden=true;$('foot').hidden=false;$('studio').focus()}
$('studio').onclick=enterStudio;$('exitStudio').onclick=leaveStudio;
$('scrub').oninput=()=>{studioT=+$('scrub').value/1000*sequences[move].duration;autoFrames=false;refreshFrames()};
$('playframes').onclick=()=>{autoFrames=!autoFrames;refreshFrames()};
document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>setMove(b.dataset.move));
document.querySelector('[data-key=s]').onpointerdown=e=>{e.preventDefault();taps.add('plunge')};
function emit(kind,x=P.x+6.5,y=P.y+P.h){special.push({kind,x,y,face:P.face,t:0})}
function hitEnemy(e,damage,dx,kind='blade'){
 if(e.hp<=0)return;
 if(e.type==='shield'&&e.stun<=0&&e.mode==='seek'&&e.dir===-dx&&kind!=='nova'&&kind!=='meteor'){
  impacts.push({x:e.x+e.w*.5,y:e.y+10,t:0,color:'#8eaefc',mode:'ward'});sound(580,345,.055);return;
 }
 if(kind==='nova'||kind==='meteor'){e.stun=kind==='meteor'?.85:1.15;e.mode='seek'}
 e.hp-=damage;e.flash=.12;
 if(e.type!=='boss'&&e.type!=='brute'&&!e.perch)e.x=clamp(e.x+dx*(kind==='nova'?17:6),8,447);
 P.focus=clamp(P.focus+(kind==='blade'?9:0),0,MAX_FOCUS);
 if(kind!=='meteor')P.fury=clamp(P.fury+(kind==='blade'?11:7)+(e.hp<=0?11:0),0,100);
 const col=kind==='fan'?'#c9a1ff':kind==='nova'?'#9afae6':'#ffbd79';
 impacts.push({x:e.x+e.w/2,y:e.y+e.h*.43,t:0,color:col,mode:'hit'});
 burst(e.x+e.w/2,e.y+e.h/2,kind==='blade'?7:5,col);shake=Math.max(shake,kind==='blade'?2:1.3);sound(155,63,.065,.025);
 if(e.hp<=0){kills++;burst(e.x+e.w/2,e.y+e.h*.55,15,'#ffd183');if(e.type==='boss')sound(360,85,.37)}
}
function menu(mode,title,desc,cta){state=mode;view();$('title').textContent=title;$('desc').textContent=desc;$('go').textContent=cta}
function pause(){menu('pause','TẠM DỪNG','Đã tới '+rooms[room].name+'.','Tiếp tục')}
function resume(){unlock();down.clear();taps.clear();state='play';view();}
function start(){room=0;kills=0;runTime=0;checkpoint=0;continued=false;nextFocus=100;enter(0,MAX_HP,0);resume()}
function retry(){if(!checkpoint){start();return}continued=true;nextFocus=100;enter(checkpoint,MAX_HP,25);resume()}
function enter(i,hp,fury=0){
 room=i;roomT=0;clearTime=-1;fx=[];impacts=[];special=[];shots=[];bolts=[];shake=0;
 Object.assign(P,{x:29,y:F-22,w:13,h:22,vx:0,vy:0,hp,ground:true,face:1,dash:0,dc:0,inv:0,attack:0,cd:0,combo:0,comboKeep:0,pose:null,poseT:0,plunge:false,hit:new Set,focus:nextFocus,fury,spellCd:0,pending:null});
 hazards=(rooms[i].hazards||[]).map(h=>({...h}));platforms=rooms[i].ledges.map(([x,y,w])=>({x,y,w,h:5}));platforms.push({x:0,y:F,w:W,h:44});
 enemies=rooms[i].foes.map(([x,type,y])=>{const [w,h,max]=TYPES[type],base=y??(type==='moth'?124:F-h);return{id:++uid,type,x,y:base,w,h,hp:max,max,dir:-1,t:0.8+(x%29)/39,mode:'seek',flash:0,base,perch:y!=null&&type!=='moth',hit:false,stun:0,cycle:0}});
 if(i===3||i===6){checkpoint=Math.max(i,checkpoint);tell('ĐIỂM HỒI SINH ĐÃ MỞ')}
 else tell(rooms[i].subtitle||'HẠ ĐỊCH ĐỂ MỞ CỔNG');
 hud();
}
function hud(){
 $('status').textContent=String(room+1).padStart(2,'0')+' / '+String(rooms.length).padStart(2,'0')+'  ·  '+rooms[room].name;
 $('hp').setAttribute('aria-label',P.hp+' trên '+MAX_HP+' máu');
 $('hp').innerHTML=Array.from({length:MAX_HP},(_,i)=>'<i class="'+(i<P.hp?'ok':'')+'"></i>').join('');
}
function tell(t){toast=t;toastTime=1.8;noticeCounter++;$('toast').textContent=t}
function cast(k){
 const spec=CAST[k];
 if(!spec||P.spellCd>0||P.dash>0||P.plunge||P.pending)return;
 if(k==='r'&&P.fury<100){tell('Tuyệt kỹ: '+Math.floor(P.fury)+'%');return}
 if(P.focus<spec.cost){tell('Thiếu nội lực · Chém để hồi nhanh');return}
 P.focus-=spec.cost;if(k==='r')P.fury=0;
 P.spellCd=spec.next;P.cd=Math.max(P.cd,.15);P.attack=0;
 P.pose=spec.kind;P.poseT=0;
 const delay=k==='e'?.125:k==='r'?.21:.07;
 P.pending={k,left:delay};sound(k==='r'?140:k==='q'?550:286,k==='r'?72:640,delay,.045);
}
function release(k){
 const {kind}=CAST[k],x=P.x+P.w/2,y=P.y+P.h*.46,dir=P.face;
 emit(kind);
 if(k==='f'||k==='q'){
  const fan=k==='q',angles=fan?[-.48,-.07,.20]:[0],speed=fan?230:270;
  for(const a of angles)bolts.push({x:x+dir*12,y,vx:dir*Math.cos(a)*speed,vy:Math.sin(a)*speed,t:fan?1.05:1.4,kind,damage:fan?1:2,r:fan?3.4:4.9,hit:new Set,pierce:fan?2:1});
  sound(fan?710:420,fan?170:98,.16,.052);
 }else{
  const large=k==='r',radius=large?126:57;
  for(const e of enemies)if(e.hp>0&&Math.hypot(e.x+e.w/2-x,(e.y+e.h/2-y)*(large?.75:1.12))<=radius)hitEnemy(e,large?7:3,Math.sign(e.x+e.w/2-x)||dir,kind);
  shots=shots.filter(s=>Math.hypot(s.x-x,s.y-y)>radius);
  if(large){P.inv=Math.max(P.inv,.58);shake=7;burst(x,y,35,'#ffc78a')}else{shake=3;burst(x,y,20,'#8affee')}
  sound(large?114:264,large?46:72,large?.5:.25,large?.10:.065);
 }
}
function hazardShape(h){
 const period=h.period||2.8,t=((roomT+(h.offset||0))%period)/period,y=h.y??F;
 if(h.kind==='saw'){const cx=h.x+h.w*.5+Math.sin(t*Math.PI*2)*(h.travel||0);return {x:cx-h.w*.5,y:y-h.w*.5,w:h.w,h:h.w,phase:'on'}}
 if(h.kind==='lava')return{x:h.x,y:y-7,w:h.w,h:7,phase:'on'};
 const isCoil=h.kind==='coil',height=h.height||(isCoil?47:31),phase=t<.52?'off':t<.74?'warn':'on';
 return{x:h.x,y:y-height,w:h.w,h:height,phase};
}
function burst(x,y,n,col){for(let i=0;i<n;i++)fx.push({x,y,vx:(Math.random()-.5)*125,vy:-Math.random()*110,t:.17+Math.random()*.3,col})}
function hurt(x){if(P.inv>0||P.dash>0||state!=='play')return;P.hp--;P.pending=null;P.inv=.85;P.plunge=false;P.pose=null;P.vx=P.x<x?-160:160;P.vy=-105;shake=5;burst(P.x+6,P.y+10,11,'#f85b68');sound(120,58,.19);hud();if(P.hp<=0)menu('dead','TÀN LỬA','Bạn dừng ở '+rooms[room].name+'. Lần sau hãy lướt khi địch lóe đỏ.',checkpoint?'Tiếp tục từ mốc':'Thử lại')}
function tick(dt){if(state!=='play')return;runTime+=dt;clock+=dt;roomT+=dt;toastTime=Math.max(0,toastTime-dt);P.focus=Math.min(MAX_FOCUS,P.focus+14*dt);shake=Math.max(0,shake-30*dt);
 for(const k of ['dash','dc','inv','attack','cd','comboKeep','spellCd'])P[k]=Math.max(0,P[k]-dt);
 P.poseT+=dt;if(P.pose!=='fall'&&P.poseT>(P.pose==='land' ? .31 : P.pose==='meteor' ? .72 : ['ember','fan','nova'].includes(P.pose) ? .46 : .245))P.pose=null;
 for(const f of special)f.t+=dt;special=special.filter(f=>f.t<.94);
 for(const f of impacts)f.t+=dt;impacts=impacts.filter(f=>f.t<.23);
 if(P.pending){P.pending.left-=dt;if(P.pending.left<=0){const k=P.pending.k;P.pending=null;release(k)}}
 const mv=Number(down.has('d'))-Number(down.has('a'));if(mv&&P.dash===0&&!P.plunge)P.face=mv;
 if(taps.has('k')&&P.ground){P.vy=-282;P.ground=false;sound(190,380,.08)}
 if(taps.has('l')&&!P.dc&&!P.plunge){P.dash=.16;P.dc=.53;P.inv=Math.max(P.inv,.19);P.vy=0;P.attack=0;P.pending=null;P.pose='dash';P.poseT=0;emit('dash');sound(420,120,.13)}
 for(const k of ['r','e','q','f'])if(taps.has(k)){cast(k);break}
 const attack=taps.has('j'),wantPlunge=taps.has('plunge')||(attack&&down.has('s'));
 if(wantPlunge&&!P.ground&&!P.dash&&!P.plunge&&!P.cd){P.plunge=true;P.vy=402;P.attack=0;P.pose='fall';P.poseT=0;sound(490,160,.17)}
 else if(attack&&!wantPlunge&&!P.cd&&!P.dash&&!P.plunge){
  P.attack=.18;P.cd=.25;P.combo=P.comboKeep?(P.combo+1)%3:1;P.comboKeep=.95;
  P.hit.clear();P.pose=P.combo===0?'heavy':P.combo===2?'cross':'slash';P.poseT=0;emit(P.pose);sound(P.combo?335:535,110,.13)
 }
 taps.clear();if(P.dash>0){P.vx=P.face*286;P.vy=0;if(Math.random()<.62)burst(P.x+6,P.y+14,1,'#7ce3cf')}
 else if(P.plunge){P.vx*=.86;P.vy=402}
 else{P.vx+=(mv*116-P.vx)*Math.min(1,dt*17);P.vy=Math.min(320,P.vy+570*dt)}
 const feet=P.y+P.h;P.x=clamp(P.x+P.vx*dt,5,W-19);P.y+=P.vy*dt;P.ground=false;
 for(const q of platforms){if(P.vy>=0&&feet<=q.y+1&&P.y+P.h>=q.y&&P.x+P.w>q.x&&P.x<q.x+q.w){P.y=q.y-P.h;P.vy=0;P.ground=true;break}}
 if(P.plunge&&P.ground){
  P.plunge=false;P.pose='land';P.poseT=0;P.cd=.27;emit('land');burst(P.x+6,P.y+P.h,18,'#ff9c54');shake=5;sound(107,54,.23,.073);
  const area={x:P.x-20,y:P.y-5,w:53,h:P.h+9};
  for(const e of enemies)if(e.hp>0&&over(area,e))hitEnemy(e,2,Math.sign(e.x-P.x)||P.face,'plunge')
 }
 if(P.attack>0){const hit={x:P.face>0?P.x+5:P.x-30,y:P.y-9,w:38,h:39};for(const e of enemies){if(e.hp>0&&over(hit,e)&&!P.hit.has(e.id)){P.hit.add(e.id);hitEnemy(e,P.combo===0?2:1,P.face)}}}
 for(const z of bolts){
  z.x+=z.vx*dt;z.y+=z.vy*dt;z.t-=dt;
  if(z.x<0||z.x>W||z.y>F+2||z.y<-12)z.t=0;
  if(z.t>0)for(const e of enemies)if(e.hp>0&&!z.hit.has(e.id)&&over({x:z.x-z.r,y:z.y-z.r,w:z.r*2,h:z.r*2},e)){
   z.hit.add(e.id);hitEnemy(e,z.damage,Math.sign(z.vx),z.kind);if(--z.pierce<=0){z.t=0;break}
  }
 }
 bolts=bolts.filter(z=>z.t>0);
 for(const hz of hazards){const z=hazardShape(hz);if(z.phase==='on'&&over(z,P))hurt(z.x+z.w/2)}
 for(const e of enemies){
  if(e.hp<=0)continue;e.flash=Math.max(0,e.flash-dt);
  if(e.stun>0){e.stun-=dt;continue}
  e.t-=dt;
  const dx=P.x+P.w*.5-e.x-e.w/2,dy=P.y+P.h*.43-e.y-e.h*.42,dir=dx<0?-1:1;
  const boss=e.type==='boss',big=boss||e.type==='brute',fly=e.type==='moth',fire=fly||e.type==='sniper',phase=boss&&e.hp<e.max*.49;
  if(fly){e.y=e.base+Math.sin(clock*2.45+e.id)*14;if(Math.abs(dx)>40)e.x+=dir*21*dt}
  if(e.mode==='seek'){
   e.dir=dir;
   if(fire){
    if(e.t<=0){e.mode='wind';e.t=fly?.32:.45;e.pattern='shot'}
   }else if(e.t<=0&&(Math.abs(dx)<(big?83:33)&&Math.abs(dy)<42||boss&&e.cycle%3===1)){
    e.mode='wind';e.t=boss?(phase?.48:.59):big?.57:.35;e.hit=false;
    e.pattern=boss&&e.cycle%3===1?'volley':big&&e.cycle%2===1?'slam':'rush';e.cycle++;
   }else if(Math.abs(dx)>17&&!e.perch)e.x+=dir*(phase?55:big?36:e.type==='shield'?29:51)*dt;
  }else if(e.mode==='wind'&&e.t<=0){
   if(e.pattern==='shot'||e.pattern==='volley'){
    const shot=e.pattern==='shot',spread=shot?(fly?[0]:[-.12,.12]):phase?[-.39,-.17,0,.17,.39]:[-.23,0,.23];
    const angle=Math.atan2(dy,dx),speed=shot?(fly?104:155):169;
    for(const v of spread)shots.push({x:e.x+e.w/2,y:e.y+e.h*.39,vx:Math.cos(angle+v)*speed,vy:Math.sin(angle+v)*speed,t:2.7,hue:shot?'#f697c2':'#ff8a65'});
    e.mode='seek';e.t=shot?(fly?2.00:2.45):1.14;
   }else{e.mode='strike';e.t=e.pattern==='slam'?.14:big?.29:.14}
  }else if(e.mode==='strike'){
   if(e.pattern==='rush'&&!e.perch)e.x+=e.dir*(phase?204:big?154:69)*dt;
   const wave=e.pattern==='slam';
   const area={x:wave?e.x-25:e.dir>0?e.x+e.w-5:e.x-(big?27:16),y:wave?e.y+e.h-14:e.y,w:wave?e.w+50:big?33:22,h:wave?17:e.h};
   if(!e.hit&&over(area,P)){hurt(e.x);e.hit=true}
   if(e.t<=0){e.mode='seek';e.t=phase?.57:big?.79:.59}
  }
  e.x=clamp(e.x,8,W-e.w-11);if(fly&&over(e,P))hurt(e.x)
 }
 for(const z of shots){
  z.x+=z.vx*dt;z.y+=z.vy*dt;z.t-=dt;
  if(over({x:z.x-3,y:z.y-3,w:6,h:6},P)){hurt(z.x);z.t=0}
 }
 shots=shots.filter(z=>z.t>0&&z.y<F&&z.x>0&&z.x<W);
 for(const f of fx){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=240*dt;f.t-=dt}fx=fx.filter(f=>f.t>0);
 if(state==='play'&&enemies.every(e=>e.hp<=0)){
  if(clearTime<0){clearTime=roomT;tell('CỔNG ĐÃ MỞ');sound(280,740,.22,.052)}
  if(P.x>=445&&P.y+P.h>=F-22){
   if(room<rooms.length-1){nextFocus=Math.max(78,P.focus);enter(room+1,Math.min(MAX_HP,P.hp+2),P.fury);sound(290,715,.27)}
   else{
    if(!continued&&(!best||runTime<best)){best=runTime;try{localStorage.setItem('hamthan-v3-best',String(best))}catch{}$('best').textContent='Kỷ lục: '+best.toFixed(1)+' giây'}
    menu('win','THOÁT HẦM','Qua '+rooms.length+' màn · Hạ '+kills+' địch · '+runTime.toFixed(1)+' giây'+(continued?' · Không tính kỷ lục':''),'Chơi lại');sound(330,850,.4);
   }
  }
 }
}
function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h)}
function label(str,x,y,color='#ffe8bd',size=8){c.fillStyle=color;c.font='bold '+size+'px monospace';c.fillText(str,x,y)}
function ellipse(ctx,x,y,rx,ry,color){
 ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();
}
function polygon(ctx,pts,color,stroke){
 ctx.beginPath();ctx.moveTo(...pts[0]);for(const z of pts.slice(1))ctx.lineTo(...z);ctx.closePath();ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.58;ctx.stroke()}
}
function ray(ctx,x,y,tx,ty,color,w){
 ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke()
}
function hazardPaint(h){
 const z=hazardShape(h),{x,y,w,phase}=z,bottom=y+z.h;
 if(h.kind==='saw'){
  const cx=x+w/2,cy=y+w/2;ellipse(c,cx,cy,w*.64,w*.64,'#ff98581e');
  c.save();c.translate(cx,cy);c.rotate(clock*10);
  const teeth=Array.from({length:24},(_,i)=>{const t=i*Math.PI/12,r=w*(i%3===0?.50:i%3===1?.41:.35);return [Math.cos(t)*r,Math.sin(t)*r]});
  polygon(c,teeth,'#975967','#ffc99d');ellipse(c,0,0,w*.22,w*.22,'#2a1b2c');ellipse(c,0,0,w*.075,w*.075,'#fff4d4');c.restore();return;
 }
 if(h.kind==='lava'){
  rect(x,y,w,z.h,'#ee462d');rect(x,y,w,1,'#ffce75');
  for(let j=0;j<Math.round(w/7)+1;j++){const xx=x+j*7+(clock*16+j*3)%5;ellipse(c,xx,y+1,2,1.2+Math.sin(clock*9+j), '#ffad60')}
  return;
 }
 const blue=h.kind==='coil',col=blue?'#8ad8ff':'#ff915a';
 rect(x,bottom-2,w,2,phase==='off'?'#846268':col);
 if(phase==='off')return;
 if(phase==='warn'){
  c.save();c.globalAlpha=.25+.24*Math.sin(clock*38);rect(x,y,w,z.h,blue?'#668ef65f':'#ef8b5d65');c.restore();
  ray(c,x,y,x,bottom,col,.55);ray(c,x+w,y,x+w,bottom,col,.55);return;
 }
 const g=c.createLinearGradient(x,y,x,bottom);g.addColorStop(0,col+'22');g.addColorStop(.55,col+'66');g.addColorStop(1,blue?'#bdf9ffcf':'#ffd078ee');
 c.fillStyle=g;c.fillRect(x,y,w,z.h);
 for(let j=0;j<6;j++){const xx=x+w*(j+.5)/6,yy=bottom-z.h*((clock*4+j*.37)%1);ray(c,xx,yy,xx+Math.sin(j+clock*14)*2,Math.min(bottom,yy+6),j%2?col:'#fff2d6',.9)}
}
function spellShot(z){
 const {x,y,vx,vy,r,kind}=z,fan=kind==='fan',col=fan?'#c69bff':'#ff783d';
 c.save();c.translate(x,y);c.rotate(Math.atan2(vy,vx));c.globalCompositeOperation='lighter';
 const g=c.createLinearGradient(-26,0,4,0);g.addColorStop(0,col+'00');g.addColorStop(.63,col+'88');g.addColorStop(1,fan?'#b7b8fc':'#ffd484');
 polygon(c,[[-26,0],[-7,-r*.78],[2,-r*.68],[r,0],[2,r*.68],[-8,r*.67]],g);
 ellipse(c,0,0,r*1.9,r*1.4,col+'36');ellipse(c,0,0,r*1.1,r*.66,col+'b9');
 ellipse(c,.3,0,r*.73,r*.31,fan?'#ede6ff':'#fff4cc');
 for(let j=0;j<3;j++){const side=j&1?1:-1,px=-((clock*77+j*8)%22);ray(c,px,side*(j+1)*r*.39,px-6,side*(j+1)*r*.58,col+'a0',.63)}
 c.restore();
}
function enemyPaint(e,offset){
 const {x,y,w,h}=e,wing=e.type==='moth',boss=e.type==='boss',big=boss||e.type==='brute',ward=e.type==='shield',sniper=e.type==='sniper';
 const main={guard:'#716582',moth:'#9f45a7',sniper:'#5e91ad',shield:'#516bab',brute:'#a56647',boss:'#823751'}[e.type];
 const eyes=e.stun>0?'#82f4eb':e.mode==='wind'?'#fff5cc':ward?'#acc7ff':boss?'#ffb17c':'#ffc991';
 c.save();
 c.translate(x+w/2,y+h);
 if(wing){
  const lift=Math.sin(clock*20+e.id)*.22;
  for(const v of [-1,1])polygon(c,[[0,-h*.55],[v*(w*.9),-h*(1+lift)],[v*(w*.69),-h*(.43+lift)],[v*w*.4,-h*.13]],e.flash?'#f6d7fe':main,'#e299ff');
  polygon(c,[[0,-h],[w*.30,-h*.67],[w*.20,-h*.28],[0,-h*.10],[-w*.20,-h*.28],[-w*.30,-h*.66]],'#39213f');
  ellipse(c,w*.08*e.dir,-h*.62,1.8,2,eyes);
 }else{
  ellipse(c,0,0,w*.72,2.1,'#100c17b0');
  c.scale(e.dir,1);
  const gait=e.mode==='seek'&&!e.perch?Math.sin(clock*(big?9:15)+e.id)*w*.11:0;
  polygon(c,[[-w*.32,-h*.42],[-w*.06,-h*.41],[-w*.07+gait,-h*.07],[w*.02+gait,0],[-w*.37+gait,0]],'#221827','#796472');
  polygon(c,[[.04*w,-h*.43],[.30*w,-h*.39],[.33*w-gait,-h*.06],[.43*w-gait,0],[.04*w-gait,0]],'#362731','#7a5a66');
  const shade=c.createLinearGradient(-w*.7,-h,w*.5,-h*.3);shade.addColorStop(0,e.flash?'#ffe5dd':main);shade.addColorStop(.48,e.flash?'#f6bfb9':main);shade.addColorStop(1,'#211825');
  polygon(c,[[-w*.53,-h*.76],[-w*.42,-h*.85],[w*.39,-h*.84],[w*.57,-h*.70],[w*.32,-h*.33],[-w*.40,-h*.40]],shade,'#c78d7f');
  polygon(c,[[-w*.37,-h*.69],[w*.30,-h*.69],[w*.15,-h*.43],[-w*.22,-h*.43]],'#342232');
  ray(c,-w*.29,-h*.57,w*.26,-h*.57,main,1.05);
  polygon(c,[[-w*.24,-h*.99],[w*.19,-h],[w*.38,-h*.89],[w*.32,-h*.77],[-w*.28,-h*.77],[-w*.34,-h*.86]],e.flash?'#eee2e7':'#443447','#af817d');
  ray(c,w*.02,-h*.87,w*.27,-h*.866,eyes,1.25);
  if(boss||e.type==='brute'){
   for(const z of [-1,1])polygon(c,[[z*w*.16,-h*.89],[z*w*.41,-h*1.18],[z*w*.47,-h*.81]],boss?'#bb5660':'#b37855','#d7896e');
   ellipse(c,0,-h*.57,boss?3.25:2.4,boss?3.1:2,eyes);
  }
  if(ward){
   const dx=e.stun>0?.31:.53;
   polygon(c,[[w*dx,-h*.76],[w*(dx+.34),-h*.70],[w*(dx+.29),-h*.21],[w*(dx+.12),-h*.12],[w*(dx-.06),-h*.29]],e.stun>0?'#463c5a':main,e.stun>0?'#7df2e0':'#b0c9ff');
   ray(c,w*(dx+.11),-h*.61,w*(dx+.13),-h*.29,'#d4ccfa',.7);
  }else{
   const swing=e.mode==='strike'?w*.64:e.mode==='wind'?w*.14:w*.34;
   polygon(c,[[w*.33,-h*.63],[w*.45,-h*.46],[swing+w*.25,-h*.46],[swing+w*.34,-h*.51],[swing+w*.26,-h*.57]],sniper?'#579dc0':'#9a6c6e','#e0a88b');
  }
 }
 if(e.hp<e.max&&!big){rect(-w*.41,-h-4,w*.82,1.65,'#4f2f42');rect(-w*.41,-h-4,w*.82*e.hp/e.max,1.65,'#ffc1a3')}
 c.restore();
 if(e.mode==='wind'){
  const cx=x+w/2+offset,cy=y-(big?10:8);ui.fillStyle='#291822';ui.beginPath();ui.arc(cx,cy,4.6,0,Math.PI*2);ui.fill();ui.strokeStyle='#ff986f';ui.lineWidth=.65;ui.stroke();ui.fillStyle='#ffe1b4';ui.font='bold 7px system-ui';ui.fillText('!',cx-1.2,cy+2.4);
  if(e.pattern==='slam'){ui.save();ui.globalAlpha=.5+Math.sin(clock*23)*.24;ray(ui,x-25,y+h-1,x+w+25,y+h-1,'#ff926d',1.45);ui.restore()}
 }
}

let camera=.0,lens=1,lastCameraRoom=-1;
function draw(){
 const rr=rooms[room],open=enemies.every(e=>e.hp<=0),offset=shake?Math.sin(clock*91)*shake:0;
 c.clearRect(0,0,W,H);ui.clearRect(0,0,W,H);c.save();c.translate(offset,0);window.Foundry.scene(c,room,rr,clock,open);
 const model=window.Forge;
 const inRoom=state!=='title'&&state!=='studio',to=inRoom?clamp((P.x-40)/390,0,1):.5;
 if(lastCameraRoom!==room){camera=to;lastCameraRoom=room}else camera+=(to-camera)*.13;
 const z=inRoom?(cv.clientWidth<600?1.39:1.24):1;lens+=(z-lens)*.14;
 const stage=$('stage');stage.style.setProperty('--zoom',String(lens));stage.style.setProperty('--cam',(camera*100).toFixed(1)+'%');
 if(state==='title'||state==='studio'){
  if(model){if(state==='studio')model.display(move==='land'&&studioT<.26?'fall':move,move==='land'?(studioT<.26?studioT:studioT-.26):studioT);else model.display('show',displayT)}
  else{document.documentElement.classList.add('no3d');if(state==='studio'){label('WebGL không khả dụng trên trình duyệt này.',136,115,'#ffddc6',9)}}
  c.restore();return
 }
 $('dashbar').style.width=100*(1-P.dc/.53)+'%';
 $('focusbar').style.width=P.focus+'%';$('furybar').style.width=P.fury+'%';
 $('focusValue').textContent=Math.floor(P.focus);$('furyValue').textContent=Math.floor(P.fury)+'%';
 $('toast').hidden=toastTime===0;
 for(const b of hotbar){const k=b.dataset.cast;const enough=k==='r'?P.fury>=100:P.focus>=CAST[k].cost;b.classList.toggle('ready',enough);b.classList.toggle('armed',k==='r'&&enough)}

 $('hint').textContent=open?'Cổng mở · Đi sang phải':rr.hint;
 for(const h of hazards)hazardPaint(h);
 for(const e of enemies)if(e.hp>0)enemyPaint(e,offset);
 for(const z of shots){ellipse(c,z.x,z.y,5.5,5.5,z.hue+'3f');ellipse(c,z.x,z.y,2.6,2.6,z.hue);ray(c,z.x,z.y,z.x-z.vx*.047,z.y-z.vy*.047,z.hue+'78',1.2)}
 for(const z of bolts)spellShot(z);
 for(const i of impacts){c.save();c.globalAlpha=Math.max(0,1-i.t/.23);c.strokeStyle=i.color;c.lineWidth=.8;c.beginPath();c.arc(i.x,i.y,3+i.t*34,0,Math.PI*2);c.stroke();if(i.mode==='hit'){ray(c,i.x-6,i.y+2,i.x+7,i.y-4,'#fff1d8',.85);ray(c,i.x-2,i.y-4,i.x+2,i.y+5,i.color,1.2)}c.restore()}
 const boss=enemies.find(e=>e.hp>0&&(e.type==='boss'||e.type==='brute'));
 $('chief').hidden=!boss;
 if(boss){
  const bossLabel=boss.type==='boss'?(boss.hp<boss.max*.49?'CAI LÒ · CUỒNG NỘ':'CAI LÒ'):room===3?'KẺ CANH XÍCH':'VỆ SĨ XỈ THÉP';
  $('chiefName').textContent=bossLabel;$('chiefBar').style.width=100*boss.hp/boss.max+'%';
 }
 const visible=P.hp>0&&(P.inv<=0||Math.floor(clock*22)%2===0||P.dash);if(model)model.game(P,special,clock,offset,visible);
 if(!model&&visible){const x=P.x,y=P.y,flap=Math.sin(clock*15)*(Math.abs(P.vx)>8?3:0);rect(x-(P.face>0?6:-10),y+9,8,4,'#dd6451');rect(x+2,y+7,10,12,'#80afa1');rect(x+3,y+2,8,7,'#ebe1a7');rect(x+5,y-2,5,5,'#ffbc61');rect(x+(P.face>0?8:3),y+4,2,2,'#2d253c');rect(x+2+flap,y+18,4,4,'#6f7087');rect(x+8-flap,y+18,4,4,'#6f7087')}
 if(!model&&P.attack>0){const x=P.x+6+P.face*13,y=P.y+8;c.strokeStyle=P.combo?'#fff0b6':'#ffab65';c.lineWidth=3;c.beginPath();c.ellipse(x,y,17,15,0,P.face>0?-1.02:2.12,P.face>0?1.17:4.31);c.stroke()}
 for(const f of fx){c.globalAlpha=Math.min(1,f.t*6);ray(c,f.x,f.y,f.x-f.vx*.025,f.y-f.vy*.018,f.col,.86)}c.globalAlpha=1;c.restore();
 if(!model)for(const f of special)if(f.kind==='land'&&f.t<.32){c.save();c.globalAlpha=1-f.t/.32;c.strokeStyle='#ffa74d';c.lineWidth=1.5;c.beginPath();c.ellipse(f.x,f.y,4+f.t*95,2+f.t*25,0,0,6.284);c.stroke();c.restore()}
}
enter(0,MAX_HP);view();
let last=0,acc=0,displayT=0;
function loop(now){
 const d=last?Math.min(.05,(now-last)/1000):0;last=now;acc+=d;displayT+=d;
 if(state==='studio'&&autoFrames){studioT=(studioT+d*.42)%sequences[move].duration;refreshFrames()}
 while(acc>=1/120){tick(1/120);acc-=1/120}draw();requestAnimationFrame(loop)
}
requestAnimationFrame(loop);

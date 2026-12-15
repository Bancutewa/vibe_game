import {create as createScene} from './arena-scene.js';

const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(el=>[el.id,el]));
const {create,missions} = window.ArenaCore;
const sound = window.ArenaAudio;
const scene = createScene(ui.arena);
const two = n => String(n).padStart(2,'0');
const clip = x => Math.max(0,Math.min(1,x));
const setText = (el,text) => { if(el.textContent!==text) el.textContent=text; };
const display = (el,visible) => { if(el.hidden===visible) el.hidden=!visible; };
const fill = (el,fraction) => { el.style.transform='scaleX('+clip(fraction).toFixed(3)+')'; };
const icon = (el,symbol) => el.querySelector('use').setAttribute('href','#'+symbol);
const touchAttack = document.querySelector('[data-action="attack"]');
const touchSpecial = document.querySelector('[data-action="special"]');
const coarse = matchMedia('(pointer:coarse),(max-width:740px)');
const actionKeys = {
  KeyW:'forward',KeyA:'left',KeyS:'back',KeyD:'right',
  ArrowUp:'forward',ArrowLeft:'left',ArrowDown:'back',ArrowRight:'right',
  Space:'jump',ShiftLeft:'dash',ShiftRight:'dash',KeyJ:'attack',KeyF:'special',KeyQ:'swap'
};
const input = {down:{},pressed:{},released:{}};
const held = new Map();
let mode='title',backdrop='title',index=0,s=create(0),acc=0,lastEffect=0,lastHP=0,peak=0;
let audioReady=false,muted=false,volume=62,modeBeforeGuide='title',stickId=null;
const SAVE='hamthan.heliac.classic.v1';
let saved={};
try{saved=JSON.parse(localStorage.getItem(SAVE))||{}}catch{}
if(missions[saved.index] && Number.isInteger(saved.index)) index=saved.index;
if(Number.isFinite(saved.volume)) volume=Math.round(clip(saved.volume/100)*100);
muted=saved.muted===true;
const completed=new Set(Array.isArray(saved.completed)?saved.completed:[]);
function save(){
  try{ localStorage.setItem(SAVE,JSON.stringify({index,volume,muted,completed:[...completed]})); }catch{}
}

function soundtrack(){
  if(backdrop==='title'||mode==='pause'||mode==='guide'||mode==='dead')return 'menu';
  if(mode==='clear')return 'clear';
  return s.enemies.some(e=>e.kind==='boss')?'boss':'fight';
}
function refreshVolume(){
  const off=muted||volume===0||!audioReady;
  sound?.setVolume(volume/100);
  sound?.setMuted(muted);
  const label=off?'Bật nhạc':'Tắt tiếng';
  ui.mute.title=label;
  ui.mute.setAttribute('aria-label',label);
  ui.mute.setAttribute('aria-pressed',String(!off));
  icon(ui.mute,off?'quiet':'sound');
  ui.volume.value=muted?0:volume;
  ui.percent.value=ui.volume.value+'%';
}
function startAudio(){
  audioReady=!!sound && sound.start(soundtrack())!==false;
  refreshVolume();
}
ui.mute.onclick=()=>{
  muted=audioReady&&!muted&&volume>0;
  if(!volume)volume=62;
  startAudio();save();
  if(mode==='fight')ui.arena.focus({preventScroll:true});
};
ui.volume.oninput=()=>{
  volume=Number(ui.volume.value);muted=false;
  if(!audioReady)startAudio();else refreshVolume();
  save();
};
refreshVolume();

// A held action may have several owners (either Shift, a pointer, a keyboard key).
// Edge flags survive even when press and release happen between physics ticks.
function hold(source,action){
  if(held.has(source))return;
  held.set(source,action);
  if(!input.down[action])input.pressed[action]=true;
  input.down[action]=true;
}
function release(source){
  const action=held.get(source);
  if(!action)return;
  held.delete(source);
  if([...held.values()].includes(action))return;
  input.down[action]=false;
  input.released[action]=true;
}
function resetInputs(){
  held.clear(); input.down={}; input.pressed={}; input.released={}; acc=0;
  stickId=null;ui.stick.firstElementChild.style.transform='';
  ui.touch.querySelectorAll('.on').forEach(el=>el.classList.remove('on'));
}
function steer(e){
  if(stickId!==e.pointerId)return;
  const rect=ui.stick.getBoundingClientRect(),r=rect.width/2;
  const x=(e.clientX-rect.left-r)/r,z=(e.clientY-rect.top-r)/r;
  const norm=Math.max(1,Math.hypot(x,z));
  ui.stick.firstElementChild.style.transform='translate('+x/norm*64+'%,'+z/norm*64+'%)';
  for(const [action,v] of Object.entries({left:-x,right:x,forward:-z,back:z})){
    const key='stick-'+action;
    if(v/norm>.24)hold(key,action);else release(key);
  }
}
ui.stick.onpointerdown=e=>{
  if(mode!=='fight'||stickId!==null)return;
  e.preventDefault();stickId=e.pointerId;ui.stick.setPointerCapture(e.pointerId);steer(e);
};
ui.stick.onpointermove=steer;
ui.stick.onpointerup=ui.stick.onpointercancel=ui.stick.onlostpointercapture=e=>{
  if(stickId!==e.pointerId)return;
  stickId=null;ui.stick.firstElementChild.style.transform='';
  for(const d of ['left','right','forward','back'])release('stick-'+d);
};
for(const button of ui.touch.querySelectorAll('button')){
  button.onpointerdown=e=>{
    if(mode!=='fight'||e.button!==0)return;
    e.preventDefault();button.setPointerCapture(e.pointerId);
    hold(e.pointerId,button.dataset.action);button.classList.add('on');
  };
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
    release(e.pointerId);button.classList.toggle('on',!!input.down[button.dataset.action]);
  };
  button.onclick=e=>{
    if(mode==='fight'&&e.detail===0){hold('assist',button.dataset.action);release('assist')}
  };
}
ui.touch.oncontextmenu=e=>e.preventDefault();
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
  const interactive=e.target.closest?.('button,a,input');
  if(e.code==='Escape'){
    e.preventDefault(); if(e.repeat)return;
    if(mode==='fight')pause();
    else if(mode==='pause')resume();
    else if(mode==='guide')closeGuide();
    else if(mode==='map'||mode==='clear'||mode==='dead')title();
    return;
  }
  if(mode==='title'&&e.code==='Enter'&&!interactive&&!e.repeat){
    e.preventDefault();start(index);return;
  }
  if(mode!=='fight'||(interactive&&(e.code==='Space'||e.code==='Enter')))return;
  if(actionKeys[e.code]){
    e.preventDefault();
    if(!e.repeat)hold(e.code,actionKeys[e.code]);
  }
});
window.addEventListener('keyup',e=>release(e.code));
function interrupt(){
  if(mode==='fight')pause();else resetInputs();
}
window.addEventListener('blur',interrupt);
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});

function switchView(next){
  resetInputs();
  mode=next;
  if(next==='title'||next==='fight')backdrop=next;
  ui.stage.dataset.mode=next;
  ui.stage.dataset.scene=backdrop;
  const modal=mode!=='title'&&mode!=='fight';
  display(ui.shade,modal);
  display(ui.hud,backdrop==='fight');
  display(ui.menu,backdrop==='title');
  display(ui.help,mode==='title');
  display(ui.pause,mode==='fight');
  display(ui.fallback,scene.info==='cpu'&&mode==='title');
  ui.menu.inert=ui.hud.inert=ui.mute.parentElement.inert=modal;
  if(!modal)ui.arena.focus({preventScroll:true});
  sound?.setMode(soundtrack());
}
function title(){
  s=create(index);switchView('title');
  setText(ui.number,'Màn '+two(index+1)+' / '+two(missions.length));
  setText(ui.chapterName,missions[index].name);
  setText(ui.go.firstElementChild,completed.size&&index>0?'Tiếp tục':'Chơi ngay');
  ui.go.disabled=false;
}
function start(i,practice=false){
  if(!practice){index=i;save()}
  s=create(practice?0:i,{training:practice});
  lastEffect=0;lastHP=s.player.hp;peak=0;
  ui.hud.dataset.weapon='';
  display(ui.lesson,practice);
  switchView('fight');startAudio();hud();
}
function resume(){switchView('fight');startAudio()}
function retry(){start(s.mission,s.training)}
function button(label,fn,primary=false){
  const el=document.createElement('button');el.textContent=label;el.onclick=fn;
  if(primary)el.className='primary';
  return el;
}
function panel(view,kicker,heading,message,actions){
  switchView(view);
  ui.panel.dataset.view=view;ui.panel.scrollTop=0;
  setText(ui.eyebrow,kicker);setText(ui.heading,heading);setText(ui.message,message);
  display(ui.mapButtons,view==='map');
  display(ui.guide,view==='guide');
  display(ui.audioSettings,view==='pause'||view==='guide');
  ui.actions.replaceChildren(...actions.map(([label,fn],i)=>button(label,fn,i===0&&view!=='map')));
  const focus=view==='map'?ui.mapButtons.children[index]:ui.actions.firstElementChild;
  focus.focus({preventScroll:true});
}
function pause(){
  panel('pause',s.training?'Luyện combo':'Màn '+two(s.mission+1)+' · '+missions[s.mission].name,
    'Tạm dừng',s.training?'Bia tập sẽ tự hồi sinh. Thử nối đòn mà không chạm đất.':missions[s.mission].hint,
    [['Tiếp tục',resume],['Chơi lại',retry],['Cách chơi',guide],['Về menu',title]]);
}
function guide(){
  modeBeforeGuide=mode;
  panel('guide','Heliac · Chiêu thức','Cách chơi',
    'Đổi vũ khí giữa chuỗi đòn để tăng hạng từ D lên SSS. Lặp một chiêu quá nhiều sẽ mất điểm.',
    modeBeforeGuide==='pause'?[['Quay lại',pause]]:[['Luyện combo',()=>start(0,true)],['Về menu',title]]);
  startAudio();
}
function closeGuide(){if(modeBeforeGuide==='pause')pause();else title()}
function map(){
  ui.mapButtons.replaceChildren();
  missions.forEach((m,i)=>{
    const el=button('',()=>start(i));
    el.dataset.index=i;
    if(i===index)el.setAttribute('aria-current','true');
    for(const [tag,text] of [['b',two(i+1)],['span',m.name+(completed.has(i)?' ✓':'')],['small',m.subtitle]]){
      const part=document.createElement(tag);part.textContent=text;el.append(part);
    }
    ui.mapButtons.append(el);
  });
  panel('map','Hầm Than · '+completed.size+' / '+missions.length+' đã qua','Chọn màn','',[['Quay lại',title]]);
  startAudio();
}
function finish(){
  const i=s.mission,m=missions[i],last=i===missions.length-1;
  const result='Hạng cao nhất '+s.bestRank+' · Chuỗi '+peak+' đòn · '+s.kills+' mục tiêu';
  if(s.phase==='clear'){
    completed.add(i);index=last?0:i+1;save();
    panel('clear',m.name+' · '+two(i+1)+' / '+two(missions.length),
      last?'Tim Lò đã tắt':'Qua màn',result+(last?'':' · Cổng kế: '+missions[i+1].name),
      [last?['Chọn màn',map]:['Sang màn '+two(i+2),()=>start(i+1)],['Chơi lại',retry],['Về menu',title]]);
    sound?.event('clear');
  }else{
    panel('dead','Màn '+two(i+1)+' · '+m.name,'Tàn lửa',result+'. '+m.hint,
      [['Thử lại',retry],['Luyện combo',()=>start(0,true)],['Về menu',title]]);
    sound?.event('hurt');
  }
}
ui.go.onclick=()=>start(index);
ui.train.onclick=()=>start(0,true);
ui.pick.onclick=map;ui.help.onclick=guide;ui.pause.onclick=pause;

function lesson(){
  const pattern=coarse.matches?'Hất → Nhảy → Đổi → Bắn ×3 → Đổi → Bổ':'F hất → Space → Q → J ×3 → Q → F bổ';
  display(ui.keyboardHelp,!coarse.matches);display(ui.touchHelp,coarse.matches);
  setText(ui.sequence,pattern);
  setText(ui.comboTip,'Combo trên không: '+pattern+'.');
}
coarse.addEventListener?.('change',lesson);lesson();
const ranks={D:'#fffcf1',C:'#97ffee',B:'#85deff',A:'#cfa3ff',S:'#ffcb62',SS:'#ff9757',SSS:'#ff5350'};
function hud(){
  const p=s.player,gun=p.weapon==='gun',air=p.y>.04;
  const boss=s.enemies.find(e=>e.kind==='boss'&&e.hp>0);
  display(ui.boss,!!boss);
  if(boss){setText(ui.bossName,'Cai Lò');fill(ui.bossBar,boss.hp/boss.maxHp)}
  setText(ui.mission,s.training?'Luyện combo':two(s.mission+1)+' · '+missions[s.mission].name);
  setText(ui.wave,s.training?'Bia đã hạ: '+s.kills:'Đợt '+s.wave+' / '+s.waves);
  setText(ui.hp,p.hp+' / '+p.maxHp);
  fill(ui.hpBar,p.hp/p.maxHp);fill(ui.dashBar,1-p.dashCd/.52);
  ui.hurt.style.opacity=clip(p.stun/.26).toFixed(2);
  if(ui.hud.dataset.weapon!==p.weapon){
    ui.hud.dataset.weapon=p.weapon;
    setText(ui.weapon,gun?'Súng Vesper':'Kiếm Helios');
    setText(ui.nextWeapon,gun?'Kiếm':'Súng');
    icon(ui.icon,gun?'gun':'blade');icon(ui.loadout.querySelector('.next'),gun?'blade':'gun');
    icon(touchAttack,gun?'gun':'blade');setText(touchAttack.lastElementChild,gun?'Bắn':'Chém');
    setText(ui.quick,gun?'Bắn':'Chém');
  }
  const label=gun?'Tụ lực':air?'Bổ':'Hất';
  setText(ui.skill,gun?'Giữ tụ lực':air?'Bổ xuống':'Hất tung');
  setText(touchSpecial,p.charging?'Thả':label);
  const cd=!gun&&air?0:p.specialCd;
  fill(ui.chargeBar,p.charging?p.charge:1-cd/(gun?.46:.84));
  setText(ui.power,p.charging?'Tụ lực '+Math.round(100*p.charge)+'%':cd>0?'Hồi '+cd.toFixed(1)+' s':label+' · '+p.chain[p.weapon]+'/3');
  setText(ui.rank,p.rank);ui.style.style.setProperty('--rank',ranks[p.rank]);
  fill(ui.styleBar,p.style/100);
  setText(ui.hits,p.combo?p.combo+' đòn':'');
  setText(ui.notice,s.training||boss?'':s.notice);
  peak=Math.max(peak,p.combo);
}
function drain(){
  for(const fx of s.effects){
    if(fx.id<=lastEffect)continue;
    lastEffect=fx.id;sound?.event(fx.kind);
  }
  if(s.player.hp<lastHP)sound?.event('hurt');
  lastHP=s.player.hp;
}
const tick=1/120;
let prev=performance.now();
function frame(now){
  const dt=Math.max(0,Math.min(.10,(now-prev)/1000));prev=now;
  if(mode==='fight'){
    acc+=dt;
    while(acc>=tick&&s.phase==='fight'){
      s.step(tick,input);acc-=tick;
      input.pressed={};input.released={};
      drain();
    }
    hud();
    if(s.phase!=='fight')finish();else sound?.setMode(soundtrack());
  }
  scene.render(s,mode==='fight'||backdrop==='title'?dt:0,backdrop);
  if(mode==='title')display(ui.fallback,scene.info==='cpu');
  if(!ui.cover.hidden)ui.cover.hidden=true;
  requestAnimationFrame(frame);
}
title();requestAnimationFrame(frame);

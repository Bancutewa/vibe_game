import {create as createScene} from './arena-scene.js?v=depth-1';

const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(el=>[el.id,el]));
const {create,missions,motionNames} = window.ArenaCore;
const advanced = typeof location!=='undefined' && !/(?:[?&])controls=classic(?:&|$)/.test(location.search);
const signatureButton = advanced ? 'P' : 'K';
const makeState=(i,training=false,expedition=advanced)=>create(i,{training,side:true,advanced,expedition});
ui.stage.dataset.advanced=advanced?'yes':'no';
const sound = window.ArenaAudio;
const scene = createScene(ui.arena);
const two = n => String(n).padStart(2,'0');
const clip = x => Math.max(0,Math.min(1,x));
const rounded = (x,step) => Math.round(x*step)/step;
const setText = (el,text) => { if(el.textContent!==text) el.textContent=text; };
const display = (el,visible) => { if(el.hidden===visible) el.hidden=!visible; };
const fill = (el,fraction) => {
  const value='scaleX('+rounded(clip(fraction),1000)+')';
  if(el.style.transform!==value)el.style.transform=value;
};
const icon = (el,symbol) => el.querySelector('use').setAttribute('href','#'+symbol);
const touchAttack = document.querySelector('[data-action="attack"]');
const touchSpecial = document.querySelector('[data-action="special"]');
const coarse = matchMedia('(pointer:coarse),(max-width:740px)');
const actionKeys = {
  KeyA:'left',KeyS:'back',KeyD:'right',
  ArrowLeft:'left',ArrowDown:'back',ArrowRight:'right',
  Space:'jump',ShiftLeft:'dash',ShiftRight:'dash',KeyJ:'attack',KeyK:'signature',KeyF:'special',KeyQ:'swap',KeyT:'cycle',
  Digit1:'sword',Digit2:'gun',Digit3:'chain',Digit4:'fist',
  Numpad1:'sword',Numpad2:'gun',Numpad3:'chain',Numpad4:'fist'
};
if(advanced)Object.assign(actionKeys,{
  KeyW:'up',ArrowUp:'up',KeyK:'jump',KeyL:'dash',KeyU:'basic',KeyI:'mana',KeyO:'fusion',KeyP:'signature'
});
const weapons={
  sword:{name:'Kiếm Helios',short:'Kiếm',icon:'blade',attack:'Chém',special:'Hất',skill:'Hất tung',cooldown:.84},
  gun:{name:'Súng Vesper',short:'Súng',icon:'gun',attack:'Bắn',special:'Tụ lực',skill:'Giữ tụ lực',cooldown:.46},
  chain:{name:'Lưỡi Xích',short:'Xích',icon:'chain',attack:'Quật',special:'Kéo',skill:'Kéo địch',cooldown:1.2},
  fist:{name:'Găng Xung Kích',short:'Găng',icon:'fist',attack:'Đấm',special:'Phá',skill:'Phá khiên',cooldown:1.45}
};
const motionIds=['quarter','rush','reverse','signature'];
const commandSkills=motionNames;
const input = {down:{},pressed:{},released:{}};
const held = new Map();
let mode='title',backdrop='title',index=0,s=makeState(0),acc=0,lastEffect=0,lastHP=0,peak=0;
let huntRun=null;
let groundComplete=false,bonusComplete=false,motionSeq=-1,advancedSeq=-1;
let audioReady=false,muted=false,volume=62,musicVolume=100,effectVolume=100,modeBeforeGuide='title',stickId=null;
const SAVE='hamthan.heliac.v1';
let saved={};
try{saved=JSON.parse(localStorage.getItem(SAVE))||{}}catch{}
if(missions[saved.index] && Number.isInteger(saved.index)) index=saved.index;
if(Number.isFinite(saved.volume)) volume=Math.round(clip(saved.volume/100)*100);
if(Number.isFinite(saved.musicVolume)) musicVolume=Math.round(clip(saved.musicVolume/100)*100);
if(Number.isFinite(saved.effectVolume)) effectVolume=Math.round(clip(saved.effectVolume/100)*100);
muted=saved.muted===true;
const completed=new Set(Array.isArray(saved.completed)?saved.completed:[]);
function save(){
  try{ localStorage.setItem(SAVE,JSON.stringify({index,volume,musicVolume,effectVolume,muted,completed:[...completed]})); }catch{}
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
  sound?.setMusicVolume?.(musicVolume/100);
  sound?.setEffectsVolume?.(effectVolume/100);
  const label=off?'Bật âm thanh':'Tắt âm thanh';
  ui.mute.title=label;
  ui.mute.setAttribute('aria-label',label);
  ui.mute.setAttribute('aria-pressed',String(!off));
  icon(ui.mute,off?'quiet':'sound');
  ui.volume.value=volume;
  ui.percent.value=ui.volume.value+'%';
  ui.musicVolume.value=musicVolume;
  ui.effectVolume.value=effectVolume;
  ui.musicPercent.value=musicVolume+'%';
  ui.effectPercent.value=effectVolume+'%';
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
ui.musicVolume.oninput=()=>{musicVolume=Number(ui.musicVolume.value);refreshVolume();save()};
ui.effectVolume.oninput=()=>{effectVolume=Number(ui.effectVolume.value);refreshVolume();save()};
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
  for(const [action,v] of Object.entries(advanced?{left:-x,right:x,back:z,up:-z}:{left:-x,right:x,back:z})){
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
  for(const d of ['left','right','back','up'])release('stick-'+d);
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
  if(e.code==='Tab'&&!ui.shade.hidden){
    const stops=[...ui.panel.querySelectorAll('button:not(:disabled),input')].filter(el=>el.getClientRects().length);
    const first=stops[0],last=stops.at(-1);
    if(first && (e.shiftKey&&(e.target===first||e.target===ui.panelBody) || !e.shiftKey&&e.target===last)){
      e.preventDefault();(e.shiftKey?last:first).focus();
    }
    return;
  }
  if(e.code==='Escape'){
    e.preventDefault(); if(e.repeat)return;
    if(mode==='fight')pause();
    else if(mode==='pause')resume();
    else if(mode==='guide')closeGuide();
    else if(mode==='boon')return;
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
  huntRun=null;
  s=makeState(index);switchView('title');
  setText(ui.number,'Màn '+two(index+1)+' / '+two(missions.length));
  setText(ui.chapterName,missions[index].name);
  ui.chapterTrack.replaceChildren(...missions.map((_,i)=>{
    const mark=document.createElement('i');
    mark.dataset.state=i===index?'current':completed.has(i)?'done':'open';
    return mark;
  }));
  setText(ui.go.firstElementChild,completed.size&&index>0?'Tiếp tục':'Chơi ngay');
  ui.go.disabled=false;
}
function start(i,practice=false,hunting=false){
  if(!hunting)huntRun=null;
  if(!practice&&!huntRun){index=i;save()}
  s=makeState(practice?0:i,practice,!huntRun&&advanced);
  if(huntRun)huntRun.enter(s.player);
  groundComplete=bonusComplete=false;motionSeq=advancedSeq=-1;display(ui.motionToast,false);display(ui.advancedToast,false);
  lastEffect=0;lastHP=s.player.hp;peak=0;
  ui.hud.dataset.weapon='';
  display(ui.lesson,practice);
  switchView('fight');startAudio();hud();
}
function resume(){switchView('fight');startAudio()}
function retry(){start(s.mission,s.training)}
function startHunt(){if(!advanced||!window.HuntRun)return;huntRun=window.HuntRun.create();start(huntRun.mission,false,true);}
function button(label,fn,primary=false){
  const el=document.createElement('button');el.textContent=label;el.onclick=()=>{sound?.event('ui');fn()};
  if(primary)el.className='primary';
  return el;
}
function panel(view,kicker,heading,message,actions){
  switchView(view);
  ui.panel.dataset.view=view;ui.panelBody.scrollTop=0;
  setText(ui.eyebrow,kicker);setText(ui.heading,heading);setText(ui.message,message);
  display(ui.mapButtons,view==='map');
  display(ui.boonButtons,view==='boon');
  display(ui.guide,view==='guide');
  display(ui.debrief,view==='clear'||view==='dead');
  display(ui.audioSettings,view==='pause'||view==='guide');
  ui.actions.replaceChildren(...actions.map(([label,fn],i)=>button(label,fn,i===0&&view!=='map')));
  const focus=view==='map'?ui.mapButtons.children[index]:view==='boon'?ui.boonButtons.firstElementChild:view==='guide'?ui.panelBody:ui.actions.firstElementChild;
  focus.focus({preventScroll:true});
}
const touchHints={
  0:'Giữ Chém để nối ba đòn. Chạm Súng rồi giữ Bắn.',
  2:'Chọn Súng, giữ Tụ lực rồi thả để bắn xuyên nhiều mục tiêu.',
  3:'Chọn Xích rồi nhấn Kéo để kéo lính nhẹ về gần.',
  4:'Chọn Găng rồi nhấn Phá để phá khiên và đánh bật địch.'
};
function hint(){
  if(s.gate!=null)return 'Đi sang phải tới cổng →';
  if(advanced&&coarse.matches&&s.mission===0)return 'Giữ Chém để nối 4 đòn. Xen U hoặc I mà không cần nhảy.';
  if(advanced&&!coarse.matches){
    const tips={
      0:'Giữ J để nối 4 đòn. Xen U rồi I khi đối thủ còn choáng.',
      2:'Thử W + J để hất địch, hoặc dùng W + I đánh mục tiêu cao.',
      3:'Đổi sang Lưỡi Xích bằng phím 3. O dùng xích kéo ở tầm xa.',
      4:'Đổi sang Găng bằng phím 4. Thử S + U để phá thế phòng thủ.'
    };
    if(tips[s.mission])return tips[s.mission];
  }
  return coarse.matches&&touchHints[s.mission]||missions[s.mission].hint;
}
function pause(){
  panel('pause',s.training?'Luyện combo':'Màn '+two(s.mission+1)+' · '+missions[s.mission].name,
    'Tạm dừng',s.training?(advanced?'Địch luyện tập sẽ trở lại. Thử J, J, U rồi I mà không cần nhảy.':'Bia tự hồi sinh. Giữ nút đánh để nối ba đòn trên mặt đất, rồi đổi vũ khí để đánh tiếp.'):hint(),
    [['Tiếp tục',resume],...(huntRun?[]:[['Chơi lại',retry]]),['Cách chơi',guide],[huntRun?'Rời lượt săn':'Về menu',title]]);
}
function guide(){
  modeBeforeGuide=mode;
  panel('guide','Heliac · Chiêu thức','Cách chơi',
    advanced?'Giữ W hoặc S khi ra đòn để mở các nhánh mới. Có thể nối combo ngay dưới đất.':coarse.matches?'Giữ nút đánh để nối 3 đòn. Kết hợp cần hướng với nút đánh hoặc K để ra chiêu.':'Giữ J để tự nối 3 đòn. Muốn ra chiêu riêng, thả J rồi nhập hướng và bấm J hoặc K.',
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
    const done=completed.has(i),current=i===index;
    el.dataset.done=done?'yes':'no';
    const number=document.createElement('b');
    number.textContent=two(i+1);
    number.setAttribute('aria-hidden','true');
    const info=document.createElement('div'),name=document.createElement('strong'),subtitle=document.createElement('small');
    name.textContent=m.name;subtitle.textContent=m.subtitle;
    info.append(name);info.append(subtitle);
    el.append(number);el.append(info);
    if(current||done){
      const state=document.createElement('span');
      state.className='chapterState';
      state.textContent=current?(done?'Hiện tại · Đã qua':'Hiện tại'):'Đã qua';
      el.append(state);
    }
    ui.mapButtons.append(el);
  });
  panel('map','Huyết Ấn · '+completed.size+' / '+missions.length+' đã qua','Chọn màn','',[['Quay lại',title]]);
  startAudio();
}
function finish(){
  const i=s.mission,m=missions[i],last=i===missions.length-1;
  setText(ui.bestRank,s.bestRank);setText(ui.bestCombo,String(peak));setText(ui.bestKills,String(s.kills));
  if(huntRun){finishHunt(m);return}
  if(s.phase==='clear'){
    completed.add(i);index=last?0:i+1;save();
    panel('clear',m.name+' · '+two(i+1)+' / '+two(missions.length),
      last?'Tim Lò đã tắt':'Qua màn',last?'':'Màn tiếp theo: '+missions[i+1].name,
      [last?['Chọn màn',map]:['Sang màn '+two(i+2),()=>start(i+1)],['Chơi lại',retry],['Về menu',title]]);
    sound?.event('clear');
  }else{
    panel('dead','Màn '+two(i+1)+' · '+m.name,'Tàn lửa',hint(),
      [['Thử lại',retry],['Luyện combo',()=>start(0,true)],['Về menu',title]]);
    sound?.event('loss');
  }
}
function finishHunt(m){
  const won=s.phase==='clear';
  huntRun.finish(won,s.player);
  const badge='Khế ước · Ải '+huntRun.round+' / '+huntRun.depth;
  if(huntRun.phase==='choose'){
    ui.boonButtons.replaceChildren(...huntRun.choices.map(choice=>{
      const el=button('',()=>{
        const mission=huntRun.choose(choice.id);
        if(mission!==null)start(mission,false,true);
      });
      const type=document.createElement('span'),name=document.createElement('b');
      const desc=document.createElement('small'),next=document.createElement('strong');
      type.className='kicker';type.textContent=choice.label;
      name.textContent=choice.name;desc.textContent=choice.desc;
      next.textContent='Ải tiếp: '+missions[choice.mission].name;
      for(const x of [type,name,desc,next])el.append(x);
      return el;
    }));
    panel('boon',badge,'Chọn một ấn','Đã vượt '+m.name+'. Hồi 2 máu khi sang ải, giữ các ấn đã chọn.',[['Kết thúc lượt săn',title]]);
  }else{
    panel(won?'clear':'dead',badge,won?'Huyết ấn đã khép':'Khế ước tan vỡ',
      won?'Đã vượt bốn ải trong một mạng.':'Lượt săn kết thúc tại '+m.name+'.',
      [['Lượt săn mới',startHunt],['Về menu',title]]);
  }
  sound?.event(won?'clear':'loss');
}
ui.hunt.onclick=startHunt;
display(ui.hunt,advanced&&!!window.HuntRun);
ui.go.onclick=()=>start(index);
ui.train.onclick=()=>start(0,true);
ui.pick.onclick=map;ui.help.onclick=guide;ui.pause.onclick=pause;

// These shortcuts move keyboard and screen-reader focus to the visible section, not the page behind the dialog.
for(const [from,to] of [['jumpWeapons','weaponsTitle'],['jumpAdvanced','advancedTitle'],['jumpMoves','motionGuideHeading'],['jumpAudio','audioTitle']]){
  ui[from].onclick=()=>{
    const target=ui[to];
    target.focus({preventScroll:true});target.scrollIntoView({block:'start'});
  };
}

function motionKeys(id,facing,attack='J'){
  const go=facing<0?'←':'→',away=facing<0?'→':'←';
  if(id==='rush')return go+' '+go+' + '+attack;
  if(id==='signature')return '↓ '+go+' + '+signatureButton;
  return '↓ '+(id==='reverse'?away:go)+' + '+attack;
}
function buildMotionGuide(){
  const rows=[];
  for(const [key,moves] of Object.entries(commandSkills)){
    const row=document.createElement('li'),name=document.createElement('b');
    name.textContent=weapons[key].name;
    row.append(name);
    for(const id of motionIds){
      const cell=document.createElement('div'),keys=document.createElement('kbd'),skill=document.createElement('span');
      keys.textContent=motionKeys(id,1,coarse.matches?weapons[key].attack:'J');
      skill.textContent=moves[id];
      cell.append(keys);cell.append(skill);row.append(cell);
    }
    rows.push(row);
  }
  ui.motionMoves.replaceChildren(...rows);
}
function motionHud(p){
  const face=p.motionFacing||(Math.sin(p.yaw)<0?-1:1),attack=coarse.matches?weapons[p.weapon].attack:'J';
  const maximum=p.maxMeter||100,meter=p.meter||0,ready=meter>=maximum;
  setText(ui.sigilValue,String(Math.floor(meter)));
  fill(ui.sigilBar,meter/maximum);
  const readiness=ready?'yes':'no';
  if(ui.reliquary.dataset.ready!==readiness)ui.reliquary.dataset.ready=ui.sigilTouch.dataset.ready=readiness;
  setText(ui.sigilKeys,motionKeys('signature',face));
  setText(ui.sigilName,commandSkills[p.weapon].signature);
  if(s.training){
    for(const id of motionIds){
      setText(ui[id+'Keys'],motionKeys(id,face,attack));
      setText(ui[id+'Skill'],commandSkills[p.weapon][id]);
    }
    setText(ui.motionFacing,'Đang nhìn '+(face<0?'←':'→')+' · '+signatureButton+' cần '+maximum+' ấn lực');
    const history=Array.isArray(p.motionHistory)?p.motionHistory:[];
    setText(ui.motionHistory,history.length?'Đã bấm: '+history.join(' '):'Lệnh vừa bấm sẽ hiện ở đây');
  }
  const m=p.motion;
  if(m&&m.seq!==motionSeq){
    motionSeq=m.seq;
    setText(ui.motionName,m.name??commandSkills[m.weapon]?.[m.id]??'Đã ra chiêu');
    setText(ui.motionInput,motionKeys(m.id,m.facing,coarse.matches?weapons[m.weapon].attack:'J'));
    ui.motionToast.dataset.weapon=m.weapon;
  }
  const hint=p.meterDenied>0||p.motionHint>0;
  if(hint){
    setText(ui.motionName,p.meterDenied>0?'Chưa đủ ấn lực':'Bấm hướng trước '+signatureButton);
    setText(ui.motionInput,p.meterDenied>0?Math.floor(meter)+' / '+maximum:motionKeys('signature',face));
    ui.motionToast.dataset.weapon='hint';
    motionSeq=-1;
  }
  display(ui.motionToast,hint||!!m&&s.clock-m.time<1.23);
}
function routeKeys(route,mobile=coarse.matches){
  if(!route)return '';
  return route.keys.map(key=>mobile?key.replace('W+','↑ + ').replace('S+','↓ + '):key.replace('+',' + ')).join(' → ');
}
function buildAdvancedGuide(){
  const core=window.ArenaCore;
  if(!advanced||!core.weaponArts)return;
  const directions=coarse.matches?['','↑ + ','↓ + ']:['','W + ','S + '];
  const variants=['','Up','Down'];
  const card=(heading,style)=>{
    const list=document.createElement('li'),title=document.createElement('b');
    title.textContent=heading;list.dataset.arts=style;list.append(title);return list;
  };
  const addNote=(list,message)=>{
    const note=document.createElement('p');note.textContent=message;list.append(note);
  };
  const controls=card('Bấm hướng cùng nút','notes');
  addNote(controls,'U miễn phí · I tốn ma lực · O có hồi chiêu riêng cho từng biến thể.');
  addNote(controls,'Dấu +: giữ hướng rồi bấm chiêu. Thả hướng trước khi bấm chiêu không có hướng.');
  const chain=card('Nối chiêu không cần nhảy','notes');
  addNote(chain,'Bấm chiêu kế khi đòn trước đang chạm hoặc đang hồi. Game giữ lệnh để tung ở nhịp nối, không cần chờ Heliac về thế đứng.');
  addNote(chain,'Dùng J hoặc U trúng mục tiêu để hồi ma lực và tiếp tục tung chưởng.');
  const cards=[controls,chain];
  for(const [id,arts] of Object.entries(core.weaponArts)){
    const list=card(weapons[id].name,id);
    for(const [kind,key] of [['basic','U'],['mana','I'],['fusion','O']]){
      for(const [d,suffix] of variants.entries()){
        const move=arts[kind+suffix],row=document.createElement('div'),kbd=document.createElement('kbd'),name=document.createElement('span');
        kbd.textContent=directions[d]+key;
        name.textContent=move.name+(move.cost?' · '+move.cost+' ML':'');
        row.append(kbd);row.append(name);list.append(row);
      }
    }
    const route=core.weaponRoutes[id];
    const combo=document.createElement('strong');
    combo.textContent=route.title+': '+routeKeys(route);
    list.append(combo);addNote(list,route.tip);cards.push(list);
  }
  ui.advancedMoves.replaceChildren(...cards);
}
function lesson(){
  buildMotionGuide();buildAdvancedGuide();
  if(advanced)setText(ui.animeTip,'Bộ U, I, O của mỗi vũ khí có chín chiêu riêng. Xem chuỗi mẫu trong Luyện combo hoặc tra theo vũ khí ở trên.');
  display(ui.legacyMovement,!advanced);
  display(ui.animeTip,advanced);
  display(ui.advancedGuide,advanced);display(ui.jumpAdvanced,advanced);
  display(ui.manaHUD,advanced);display(ui.manaHint,advanced);display(ui.fusionHint,advanced);
  display(ui.basicTouch,advanced);display(ui.manaTouch,advanced);display(ui.fusionTouch,advanced);display(ui.upTouch,advanced);
  display(touchSpecial,!advanced);
  setText(ui.jumpHint,advanced?'K':'Space');setText(ui.jumpLabel,advanced?'Nhảy đúp':'Nhảy');
  setText(ui.dashHint,advanced?'L':'Shift');setText(ui.basicHint,advanced?'U':'F');
  if(advanced){
    setText(ui.sigilTouch.lastElementChild,'P');
    ui.sigilTouch.setAttribute('aria-label','P · Tuyệt kỹ ấn lực');
  }
  setText(ui.controlLink,advanced?'Phím cũ':'Phím mới');
  ui.controlLink.setAttribute('href',advanced?'?controls=classic':'./');
  setText(ui.motionMeterNote,'Ấn lực tăng khi đánh trúng địch. Tuyệt kỹ '+signatureButton+' tiêu hao 100 điểm. Trong phòng luyện, ấn lực tự đầy lại.');
  setText(ui.motionHelp,coarse.matches?
    'Ví dụ khi nhìn phải. Nếu nhìn trái, đảo ← và →. Kéo cần lần lượt theo các mũi tên, chạm nút cùng hướng cuối. Khi lặp hướng, thả cần về giữa trước lần thứ hai.':
    'Ví dụ khi nhìn phải. Khi nhìn trái, đảo ← và →. Bấm nhanh từng hướng bằng S, A, D hoặc phím mũi tên. Dấu + nghĩa là giữ hướng cuối và bấm J hoặc K. Không cần bấm chéo.');
  if(advanced){
    setText(ui.motionHelp,'Nhập nhanh hướng theo chiều Heliac đang nhìn. Giữ hướng cuối rồi bấm '+(coarse.matches?'nút đánh':'J')+' hoặc '+signatureButton+'. Mỗi vũ khí vẫn có bốn chiêu phối hướng; tuyệt kỹ dùng ấn lực, không dùng ma lực.');
    setText(ui.comboTip,'Thử Hỏa Ấn: đánh trúng hai đòn, Q đổi sang Súng, chạm xuống rồi lùi + J. Có thể nhập trong lúc đòn trước đang hồi.');
  }
  display(ui.keyboardHelp,!coarse.matches&&!advanced);display(ui.touchHelp,coarse.matches&&!advanced);
  if(!advanced)setText(ui.comboTip,coarse.matches?'Thử Hỏa Ấn: chém trúng 2 nhát, thả tay, đổi Súng. Kéo cần xuống rồi lùi và chạm Bắn. Lùi là phía ngược hướng nhìn lúc bắt đầu.':'Combo mặt đất: giữ J đủ 3 nhát kiếm, Q đổi súng rồi giữ J. Thử Hỏa Ấn: chém trúng 2 nhát, thả J, bấm Q, nhấn rồi thả S, sau đó A + J khi nhìn phải hoặc D + J khi nhìn trái.');
}
function advancedHud(p){
  const n=Number.isFinite(p.mana)?p.mana:100,max=p.maxMana||100;
  const count=String(Math.floor(n));
  if(ui.manaValue.textContent!==count){setText(ui.manaValue,count);ui.manaValue.setAttribute('aria-label',count+' trên '+max)}
  fill(ui.manaBar,n/max);
  const meter=ui.manaHUD.dataset;
  const dry=p.manaDenied>0,arts=window.ArenaCore.weaponArts?.[p.weapon];
  const heldDir=input.down.up?'Up':input.down.back?'Down':'';
  const needed=arts?.['mana'+heldDir]?.cost??20;
  const blocked=p.artDenied?.until>s.clock?p.artDenied:null;
  const cooling=(p.abilityTimers?.[p.weapon+':fusion'+heldDir]||0)>0;
  meter.low=n<needed?'yes':'no';
  const readable=(kind,dir)=>(dir==='up'?'↑ + ':dir==='down'?'↓ + ':'')+({attack:'J',basic:'U',mana:'I',fusion:'O'}[kind]||'');
  const m=p.lastAdvancedMove||p.advancedMove;
  if(blocked||dry){
    setText(ui.moveInput,blocked?readable(blocked.kind,blocked.dir):'I');
    setText(ui.moveName,blocked?.reason==='cooldown'?'Chiêu đang hồi':'Chưa đủ ma lực');
    ui.advancedToast.dataset.linked='no';
    ui.advancedToast.dataset.kind='dry';
    advancedSeq=-1;
  }else if(m&&m.seq!==advancedSeq){
    advancedSeq=m.seq;
    setText(ui.moveInput,readable(m.kind,m.dir));
    setText(ui.moveName,m.name||'Đã ra đòn');
    ui.advancedToast.dataset.linked=m.linked?'yes':'no';
    ui.advancedToast.dataset.kind=m.kind;
  }
  const age=m?(s.clock-m.time):Infinity;
  display(ui.advancedToast,(!!blocked||dry||age>=0&&age<.9)&&ui.motionToast.hidden);
  const cue=heldDir==='Up'?(coarse.matches?'↑ + ':'W + '):heldDir==='Down'?(coarse.matches?'↓ + ':'S + '):'';
  setText(ui.basicHint,cue+'U');
  setText(ui.manaHint.firstElementChild,cue+'I');setText(ui.fusionHint.firstElementChild,cue+'O');
  setText(ui.skill,arts?.['basic'+heldDir]?.name||'Kỹ năng');
  ui.manaTouch.dataset.ready=n>=needed?'yes':'no';
  ui.fusionTouch.dataset.ready=cooling?'no':'yes';

}
function trainingTips(p){
  const w=weapons[p.weapon],mobile=coarse.matches;
  const attack=mobile?w.attack:'J';
  let goal='Combo mặt đất',prompt='Giữ '+attack+' để tự nối 3 đòn';
  if(groundComplete){
    goal='✓ 3 đòn · Thử nối thêm';
    if(p.weapon==='sword')prompt=mobile?'Chạm Súng → giữ Bắn':'Q đổi súng → giữ J bắn tiếp';
    if(p.weapon==='gun')prompt=mobile?'Giữ Bắn để nối đòn':'Giữ J để bắn tiếp';
    if(bonusComplete||p.weapon==='chain'||p.weapon==='fist'){
      goal=bonusComplete?'✓ Đã nối combo':'Đổi vũ khí';
      if(p.weapon==='sword'||p.weapon==='gun')prompt=mobile?'Chạm Xích → giữ Quật':'T đổi sang Xích → giữ J';
      if(p.weapon==='chain')prompt=mobile?'Kéo → giữ Quật → chạm Găng':'F kéo địch → giữ J → T đổi găng';
      if(p.weapon==='fist')prompt=mobile?'Giữ Đấm → Phá':'Giữ J đấm → F phá khiên';
    }
  }
  if(advanced){
    const route=window.ArenaCore.weaponRoutes[p.weapon];
    goal=route?.title||'Lò luyện Huyết Ấn';
    prompt=routeKeys(route,mobile).replace(/^J(?= →)/,attack);
  }
  setText(ui.lessonTitle,goal);
  setText(ui.sequence,prompt);
}
coarse.addEventListener?.('change',lesson);lesson();
const ranks={D:'#fffcf1',C:'#97ffee',B:'#85deff',A:'#cfa3ff',S:'#ffcb62',SS:'#ff9757',SSS:'#ff5350'};
function hud(){
  const p=s.player,w=weapons[p.weapon],slam=p.weapon==='sword'&&!p.grounded;
  const boss=s.enemies.find(e=>e.kind==='boss'&&e.hp>0);
  display(ui.boss,!!boss);
  if(boss){setText(ui.bossName,'Cai Lò');fill(ui.bossBar,boss.hp/boss.maxHp)}
  setText(ui.mission,s.training?'Luyện combo':two(s.mission+1)+' · '+missions[s.mission].name);
  const wave='Đợt '+s.wave+' / '+s.waves;
  setText(ui.wave,s.training?(advanced?'Địch đã hạ: ':'Bia đã hạ: ')+s.kills:(huntRun?'Ải '+huntRun.round+'/'+huntRun.depth+' · ':'')+wave);
  const expedition=s.expedition&&!s.training;
  display(ui.packInfo,expedition);
  if(expedition){
    const alive=s.enemies.reduce((count,e)=>count+(e.hp>0),0);
    setText(ui.packInfo,s.gate!=null&&!alive?'Cổng đã mở':!alive&&s.phase==='fight'?'Địch đang tới':
      (s.packs>1?'Cụm '+s.pack+'/'+s.packs+' · ':'')+(alive?alive+' địch còn lại':'Đã dọn địch'));
    const state=s.gate!=null&&!alive?'gate':alive?'fight':'ready';
    if(ui.packInfo.dataset.state!==state)ui.packInfo.dataset.state=state;
  }
  const bounds=s.bounds;
  display(ui.route,!s.training&&!!bounds);
  if(bounds&&!s.training){
    const routePos=x=>clip((x-bounds.left)/Math.max(.001,bounds.right-bounds.left));
    fill(ui.routeTravel,routePos(p.x));
    const view=expedition?scene.view:null;
    display(ui.routeView,!!view);
    if(view){
      const begin=routePos(view.left),end=routePos(view.right);
      const start=rounded(begin*100,10)+'%',width=rounded((end-begin)*100,10)+'%';
      if(ui.routeView.style.left!==start)ui.routeView.style.left=start;
      if(ui.routeView.style.width!==width)ui.routeView.style.width=width;
    }
    const position=rounded(100*routePos(p.x),10)+'%';
    if(ui.routePlayer.style.left!==position)ui.routePlayer.style.left=position;
    display(ui.routeGate,Number.isFinite(s.gate));
    if(Number.isFinite(s.gate)){
      const gatePos=rounded(100*routePos(s.gate),10)+'%';
      if(ui.routeGate.style.left!==gatePos)ui.routeGate.style.left=gatePos;
    }
  }
  setText(ui.hp,p.hp+' / '+p.maxHp);
  fill(ui.hpBar,p.hp/p.maxHp);fill(ui.dashBar,1-p.dashCd/.52);
  const hurt=String(rounded(clip(p.stun/.26),100));
  if(ui.hurt.style.opacity!==hurt)ui.hurt.style.opacity=hurt;
  if(ui.hud.dataset.weapon!==p.weapon){
    ui.hud.dataset.weapon=p.weapon;
    setText(ui.weapon,w.name);
    const swap=p.weapon==='sword'?weapons.gun:weapons.sword;
    const cycle=p.weapon==='chain'?weapons.fist:weapons.chain;
    for(const [key,touch,text,next] of [[ui.swapPair,ui.swapTouch,ui.nextWeapon,swap],[ui.cyclePair,ui.cycleTouch,ui.nextCycle,cycle]]){
      setText(text,next.short);icon(key,next.icon);
      setText(touch.lastElementChild,next.short);icon(touch,next.icon);
      touch.setAttribute('aria-label','Đổi sang '+next.name);
    }
    icon(ui.icon,w.icon);icon(touchAttack,w.icon);
    setText(touchAttack.lastElementChild,w.attack);setText(ui.quick,'Giữ '+w.attack.toLowerCase());
  }
  const label=slam?'Bổ':w.special;
  setText(ui.skill,slam?'Bổ xuống':w.skill);
  setText(touchSpecial,p.charging?'Thả':label);
  const cd=slam?0:p.specialCd;
  fill(ui.chargeBar,p.charging?p.charge:1-cd/w.cooldown);
  setText(ui.power,p.charging?'Tụ lực '+Math.round(100*p.charge)+'%':cd>0?'Hồi '+cd.toFixed(1)+' s':label+' · '+p.chain[p.weapon]+'/3');
  if(s.training)trainingTips(p);
  motionHud(p);
  if(advanced)advancedHud(p);
  if(ui.rank.textContent!==p.rank){setText(ui.rank,p.rank);ui.style.style.setProperty('--rank',ranks[p.rank]);}
  fill(ui.styleBar,p.style/100);
  setText(ui.hits,p.combo?p.combo+' đòn':'');
  const gate=s.gate!=null&&!s.enemies.some(e=>e.hp>0);
  const notice=s.notice===missions[s.mission].hint?hint():s.notice;
  setText(ui.notice,gate?hint():s.training||boss?'':notice);
  ui.notice.classList.toggle('gate',gate);
  peak=Math.max(peak,p.combo);
}
function drain(){
  if(s.training){
    const p=s.player;
    if(p.combo>=3&&p.grounded)groundComplete=true;
    if(groundComplete&&p.combo>=4&&p.lastFamily==='shot'&&p.swapTime>0)bonusComplete=true;
  }
  for(const fx of s.effects){
    if(fx.id<=lastEffect)continue;
    lastEffect=fx.id;
    sound?.event(fx.kind,{...fx,pan:Math.max(-.8,Math.min(.8,(fx.x-s.player.x)*.085))});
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
    if(s.phase!=='fight')finish();else {sound?.setMode(soundtrack());sound?.motion?.(s.player)}
  }
  scene.render(s,mode==='fight'||backdrop==='title'?dt:0,backdrop);
  if(mode==='title')display(ui.fallback,scene.info==='cpu');
  if(!ui.cover.hidden)ui.cover.hidden=true;
  requestAnimationFrame(frame);
}
title();requestAnimationFrame(frame);

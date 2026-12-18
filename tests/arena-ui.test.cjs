// Node integration smoke test. Executes the regular UI and real combat core with a
// deterministic frame clock. WebGL, the DOM and audio output are stand-ins.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'..','dist',name),'utf8');
const ids={},listeners={},frames=[],cues=[];
let now=0,focused,lastState,music=1,effects=1,walk=null;
class Element{
  constructor(tag,attrs=''){
    this.tag=tag;
    this.children=[];
    this.id=attrs.match(/\bid="([^"]+)"/)?.[1];
    this.hidden=/\bhidden\b/.test(attrs);
    this.dataset={action:attrs.match(/data-action="([^"]+)"/)?.[1]};
    this.style={setProperty(){}};
    this.classList={add(){},remove(){},toggle(){}};
    if(this.id){assert(!ids[this.id],'duplicate '+this.id);ids[this.id]=this}
  }
  get firstElementChild(){return this.children[0]}
  get lastElementChild(){return this.children.at(-1)}
  append(el){el.parentElement=this;this.children.push(el)}
  replaceChildren(...children){this.children=children}
  setAttribute(k,v){this[k]=v}
  focus(){focused=this}
  scrollIntoView(){this.scrolled=true}
  closest(){return this.tag==='button'?this:null}
  setPointerCapture(){}
  getBoundingClientRect(){return{left:0,top:0,width:100,height:100}}
  querySelector(selector){return this.querySelectorAll(selector)[0]}
  querySelectorAll(selector){
    return this.children.flatMap(el=>{
      const hit=el.tag===selector||selector==='[data-action="'+el.dataset.action+'"]';
      return hit?[el,...el.querySelectorAll(selector)]:el.querySelectorAll(selector);
    });
  }
}
// Read the limited tag/attribute subset used in the game entry point.
const body=new Element('root'),stack=[body];
for(const [,end,tag,attr] of read('index.html').matchAll(/<(\/?)(\w+)([^>]*)>/g)){
  if(end){assert.equal(stack.pop().tag,tag);continue}
  const node=new Element(tag,attr);stack.at(-1).append(node);
  if(!attr.endsWith('/')&&!['meta','link','br','img','input'].includes(tag))stack.push(node);
}
assert.equal(stack.length,1);
const addEventListener=(name,fn)=>{listeners[name]=fn};
const document={
  querySelectorAll:()=>Object.values(ids),
  querySelector:sel=>body.querySelector(sel),
  createElement:tag=>new Element(tag),addEventListener
};
const context={
  document,performance:{now:()=>0},matchMedia:()=>({matches:false}),
  requestAnimationFrame:fn=>frames.push(fn),
  window:{ArenaCore:require('../dist/arena-core.js'),addEventListener,
    ArenaAudio:{start:()=>true,setMode(){},setVolume(){},setMuted(){},setMusicVolume:a=>music=a,setEffectsVolume:a=>effects=a,motion:p=>walk=p.vx,event:kind=>cues.push(kind)}},
  createScene:()=>({render(s){lastState=s},info:'cpu',view:{left:-14,right:13}})
};
vm.runInNewContext(read('arena-main.js').replace(/^import .*?;\s*/,''),context);
function play(seconds){
  for(let i=0;i<Math.round(seconds*120);i++){now+=1000/120;frames.shift()(now)}
}
function key(code,down=true){listeners[down?'keydown':'keyup']({code,target:focused,preventDefault(){}})}
function tap(code,seconds=.05){key(code);key(code,false);play(seconds)}
function touch(action,down){
  document.querySelector('[data-action="'+action+'"]')[down?'onpointerdown':'onpointerup'](
    {button:0,pointerId:31,preventDefault(){}});
}
function touchTap(action){touch(action,true);touch(action,false);play(.1)}
function mode(v){assert.equal(ids.stage.dataset.mode,v)}

mode('title');
assert.equal(ids.chapterTrack.children.length,8);
assert.equal(ids.chapterTrack.children[0].dataset.state,'current');
tap('Enter');mode('fight');assert.equal(lastState.side,true);
tap('Escape');mode('pause');
ids.musicVolume.value=46;ids.musicVolume.oninput();assert.equal(music,.46);assert.equal(ids.musicPercent.value,'46%');
ids.effectVolume.value=72;ids.effectVolume.oninput();assert.equal(effects,.72);assert.equal(ids.effectPercent.value,'72%');
ids.actions.children[2].onclick();mode('guide');
assert.equal(focused,ids.panelBody);
ids.jumpMoves.onclick();
assert.equal(focused,ids.motionGuideHeading);
assert(ids.motionGuideHeading.scrolled);
ids.jumpAudio.onclick();
assert.equal(focused,ids.audioTitle);
tap('Escape');mode('pause');ids.actions.lastElementChild.onclick();mode('title');
ids.pick.onclick();mode('map');assert.equal(ids.mapButtons.children.length,8);
assert.equal(ids.mapButtons.children[0]['aria-current'],'true');
assert.equal(ids.mapButtons.children[0].children.at(-1).textContent,'Hiện tại');
assert.equal(ids.mapButtons.children[1].dataset.done,'no');
ids.mapButtons.children[7].onclick();play(.1);assert.match(ids.mission.textContent,/Tim Lò/);
play(100);mode('dead');
assert(!ids.debrief.hidden);
assert.match(ids.bestRank.textContent,/^D$/);
assert.equal(ids.bestCombo.textContent,'0');
ids.actions.children[1].onclick();mode('fight');play(.1);
assert.match(ids.sequence.textContent,/Giữ J/);
key('KeyJ');play(.64);assert.equal(ids.hits.textContent,'3 đòn');
assert.match(ids.sequence.textContent,/Q/);tap('KeyQ');play(.65);key('KeyJ',false);
assert.equal(ids.weapon.textContent,'Súng Vesper');
assert.equal(ids.hits.textContent,'6 đòn');assert.equal(ids.wave.textContent,'Bia đã hạ: 1');
assert.match(ids.sequence.textContent,/T đổi/);assert.equal(lastState.player.y,0);
tap('KeyT');assert.equal(ids.weapon.textContent,'Lưỡi Xích');
tap('KeyF');assert(cues.includes('pull'));
tap('KeyT');assert.equal(ids.weapon.textContent,'Găng Xung Kích');
tap('KeyF');assert(cues.includes('burst'));
for(const [i,weapon] of ['Kiếm Helios','Súng Vesper','Lưỡi Xích','Găng Xung Kích'].entries()){
  tap('Digit'+(i+1));assert.equal(ids.weapon.textContent,weapon);
}
touchTap('swap');assert.equal(ids.weapon.textContent,'Kiếm Helios');
touchTap('swap');assert.equal(ids.weapon.textContent,'Súng Vesper');
touch('special',true);play(1.1);assert.match(ids.power.textContent,/100%/);
touch('special',false);play(.1);assert.doesNotMatch(ids.power.textContent,/100%/);
touchTap('cycle');assert.equal(ids.weapon.textContent,'Lưỡi Xích');
touchTap('cycle');assert.equal(ids.weapon.textContent,'Găng Xung Kích');
const startX=lastState.player.x;
ids.stick.onpointerdown({pointerId:8,clientX:5,clientY:50,preventDefault(){}});
play(.55);assert(lastState.player.x<startX);assert(walk<0);
ids.stick.onpointerup({pointerId:8});assert.equal(lastState.player.z,0);
listeners.blur();mode('pause');ids.actions.lastElementChild.onclick();mode('title');
ids.pick.onclick();ids.mapButtons.children[0].onclick();
tap('KeyQ');key('KeyJ');play(7);
assert.match(ids.notice.textContent,/Đi sang phải tới cổng/);assert(!ids.routeGate.hidden);
key('KeyD');for(let i=0;i<120*10 && lastState.wave===1;i++)play(1/120);key('KeyD',false);assert.equal(lastState.wave,2);play(12);mode('clear');
ids.actions.firstElementChild.onclick();play(.1);assert.match(ids.mission.textContent,/Hầm Áp/);
tap('Escape');ids.actions.lastElementChild.onclick();mode('title');
ids.train.onclick();play(.10);
assert.match(ids.quarterSkill.textContent,/Nguyệt Trảm/);
tap('KeyS');key('KeyD');play(.056);tap('KeyJ');key('KeyD',false);play(.20);
assert.equal(lastState.player.motion?.id,'quarter');
assert.equal(ids.motionName.textContent,'Nguyệt Trảm');
assert.match(ids.motionHistory.textContent,/↓.*→.*J/);
assert(!ids.motionToast.hidden);
play(1.3);assert(ids.motionToast.hidden);
tap('Digit3');play(.20);
tap('ArrowRight');key('ArrowRight');play(.055);tap('KeyJ');key('ArrowRight',false);play(.22);
assert.equal(lastState.player.motion?.id,'rush');
assert.equal(ids.motionName.textContent,'Xích Đột');
assert.equal(lastState.player.y,0);

// The lesson uses real simulation outcomes, with keyboard and pointer gestures.
function newLesson(){
  tap('Escape');mode('pause');ids.actions.children[1].onclick();mode('fight');play(.1);
  assert.equal(ids.sigilValue.textContent,'100');
  assert.equal(ids.reliquary.dataset.ready,'yes');
}
newLesson();
key('KeyJ');play(.33);key('KeyJ',false);
assert.equal(ids.hits.textContent,'2 đòn');tap('KeyQ');
tap('KeyS');key('KeyA');play(.04);
assert.match(ids.reverseKeys.textContent,/↓ ←/,'lock reverse arrows to initial facing');
tap('KeyJ');key('KeyA',false);play(.70);
assert.equal(lastState.player.motion.id,'reverse');
assert.equal(ids.motionName.textContent,'Hỏa Ấn');
assert.match(ids.motionInput.textContent,/↓ ← .*J/);
assert.equal(ids.hits.textContent,'4 đòn');assert.equal(lastState.kills,1);
newLesson();
tap('KeyK');assert.equal(ids.motionName.textContent,'Bấm hướng trước K');
tap('KeyS');key('KeyD');tap('KeyK');key('KeyD',false);
assert.equal(lastState.player.motion.id,'signature');assert.equal(ids.motionName.textContent,'Thiên Kiếm');
assert.match(ids.motionHistory.textContent,/↓.*→.*K/);
assert.equal(ids.sigilValue.textContent,'0');assert.equal(ids.sigilTouch.dataset.ready,'no');
play(1.25);assert.equal(ids.sigilValue.textContent,'100');
newLesson();tap('Digit4');
ids.stick.onpointerdown({pointerId:8,clientX:50,clientY:97,preventDefault(){}});
play(.05);
ids.stick.onpointermove({pointerId:8,clientX:96,clientY:50});play(.04);
touchTap('signature');ids.stick.onpointerup({pointerId:8});
assert.equal(ids.motionName.textContent,'Lôi Mạch');
assert.equal(ids.sigilValue.textContent,'0');
assert.equal(ids.motionMoves.children.length,4);
assert(ids.motionMoves.children.every(row=>row.children.length===5));
for(const [i,k] of ['sword','gun','chain','fist'].entries()){
  for(const id of ['quarter','rush','reverse','signature']){
    newLesson();tap('Digit'+(i+1));assert.equal(ids[id+'Skill'].textContent,context.window.ArenaCore.motionNames[k][id]);
    const direction=id==='reverse'?'ArrowLeft':'ArrowRight';
    tap(id==='rush'?'ArrowRight':'ArrowDown');key(direction);play(.04);
    tap(id==='signature'?'KeyK':'KeyJ');key(direction,false);play(.08);
    assert.equal(lastState.player.motion.id,id);assert.equal(lastState.player.motion.weapon,k);
    assert.equal(ids.motionName.textContent,context.window.ArenaCore.motionNames[k][id]);
  }
}
tap('Escape');ids.actions.lastElementChild.onclick();ids.go.onclick();play(.10);
assert.equal(ids.sigilValue.textContent,'35');
tap('KeyS');key('KeyD');tap('KeyK');key('KeyD',false);
assert.equal(ids.motionName.textContent,'Chưa đủ ấn lực');assert.equal(ids.sigilValue.textContent,'35');
console.log('OK: mission flow, four weapons, audio sliders, grounded Hỏa Ấn KO, 16 named moves, touch K, ấn lực and denial feedback.');

// Boot the default live entry mode as well, using the same production UI code.
frames.length=0;
context.location={search:''};
context.window.HuntRun={create:()=>require('../dist/hunt-run.js').create(()=>.05)};
let checkpoint=null;
context.localStorage={getItem:()=>checkpoint,setItem:(_,s)=>{checkpoint=s}};
vm.runInNewContext(read('arena-main.js').replace(/^import .*?;\s*/,''),{...context});
mode('title');
assert(!ids.hunt.hidden);
assert.equal(ids.advancedMoves.children.length,6);
ids.train.onclick();play(.12);
assert.equal(lastState.advanced,true);
assert(ids.packInfo.hidden,'training should not show expedition packs');
tap('KeyK',.09);assert.equal(lastState.player.jumps,1);
tap('KeyK',.09);assert.equal(lastState.player.jumps,2);
const beforeMana=lastState.player.mana;
key('KeyW');tap('KeyI',.12);key('KeyW',false);
assert.equal(lastState.player.lastAdvancedMove.id,'manaUp');
assert(lastState.player.mana<beforeMana-20);
assert.equal(ids.moveName.textContent,'Cột thiên hỏa');
tap('Escape');ids.actions.lastElementChild.onclick();mode('title');
ids.hunt.onclick();play(.10);
assert.match(ids.wave.textContent,/Ải 1\/4/);
assert(ids.packInfo.hidden,'Hunt keeps its existing encounter mode');
assert(!lastState.expedition);
key('KeyJ');
let walking='';
for(let i=0;i<120*40 && ids.stage.dataset.mode==='fight';i++){
  const g=lastState,p=g.player,e=g.enemies.find(x=>x.hp>0);
  const direction=g.gate!=null?'KeyD':!e||Math.abs(e.x-p.x)<1.65?'':e.x>p.x?'KeyD':'KeyA';
  if(walking!==direction){if(walking)key(walking,false);if(direction)key(direction);walking=direction}
  play(1/120);
}
if(walking)key(walking,false);
key('KeyJ',false);
mode('boon');
assert.equal(ids.boonButtons.children.length,3);
assert.equal(ids.boonButtons.children[0].children[1].textContent,'Huyết Giáp');
ids.boonButtons.children[0].onclick();play(.15);
mode('fight');
assert.equal(lastState.player.maxHp,10);
assert.match(ids.wave.textContent,/Ải 2\/4/);
assert.equal(checkpoint,null,'hunt selection and progress must not overwrite campaign save');
console.log('OK: live default UI, K double jump, W+I mana, real first Hunt clear, boon selection and isolated save.');

tap('Escape');ids.actions.lastElementChild.onclick();mode('title');
ids.go.onclick();play(.25);mode('fight');
assert(lastState.expedition,'default campaign enables the wide campaign');
assert(!ids.packInfo.hidden);
assert.match(ids.packInfo.textContent,/địch còn lại/);
assert(!ids.route.hidden&&!ids.routeView.hidden);
assert.equal(ids.routeView.style.left,'4%');
assert.equal(ids.routeView.style.width,'36%');
assert.equal(ids.routePlayer.style.left.endsWith('%'),true);
console.log('OK: expedition HUD reports remaining enemies without changing Training or Hunt.');

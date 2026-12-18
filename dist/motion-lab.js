import {create as scene} from './arena-scene.js?v=depth-1';

const get=id=>document.getElementById(id),nodes=Object.fromEntries(['actor','phase','variant','progress','play','restart','step','slow','fx','volume','compare','help','recipe','loadout','scrub','time'].map(id=>[id,get(id)]));
const opts={inspection:true,inspectX:-.60,solo:true,showFX:false,baselineMotion:false};
const view=scene(nodes.actor,opts),step=1/120,end=2.8,frames=168;
const controls={U:'basic',I:'mana',O:'fusion'};
const examples={sword:['I','W+I','S+I'],gun:['S+U','W+I','O'],chain:['I','S+I','S+O'],fist:['U','I','S+I']};
let s, elapsed=0, bank=0, previous=performance.now(),dirty=true,kit='sword',index=0,lastQueued=0;
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
let rate=1,showed=false,frameCount=0,lastPhase='';
function reset(){
 s=window.ArenaCore.create(0,{training:true,side:true,advanced:true});
 s.player.x=-3.65;
 s.enemies[0].x=5.65;
 elapsed=bank=index=lastQueued=0;dirty=true;lastPhase='';
 nodes.recipe.textContent=examples[kit].join(' → ');
}
function stateDescription(){
 const m=s.player.advancedMove;
 if(m?.phase==='startup')return 'Lấy đà · '+m.name;
 if(m?.phase==='active')return 'Tung chiêu · '+m.name;
 if(m?.phase==='recovery')return 'Nối thế · '+m.name;
 if(elapsed<.12)return 'Vào thế';
 if(elapsed<.40)return 'Bước tới';
 if(!s.player.lastAdvancedMove)return 'Ghìm đà';
 return 'Về thế thủ';
}
function simulate(){
 const pressed={};
 if(!elapsed)pressed[kit]=true;
 const m=s.player.advancedMove, time=elapsed;
 const seq=examples[kit];
 if(index<seq.length&&(index===0?time>=.54:m&&m.seq!==lastQueued&&m.age>=Math.max(m.startup+.012,m.cancelAt-.104))){
  const key=seq[index++], button=key.at(-1);lastQueued=m?.seq||0;
  pressed[controls[button]]=true;
  if(key.startsWith('W'))pressed.up=true;
  if(key.startsWith('S'))pressed.back=true;
 }
 s.step(step,{pressed,down:{right:elapsed>=.12&&elapsed<.37}});
 elapsed+=step;
}
function frame(now){
 const dt=Math.max(0,Math.min(.08,(now-previous)/1000));previous=now;
 if(view.heroReady&&!showed){
  showed=true;dirty=true;
  for(const x of ['play','restart','step','slow','fx','compare','scrub'])nodes[x].disabled=false;
  nodes.help.textContent='Bật Hiệu ứng, sau đó bấm Khối 3D để so hiệu ứng cũ và mới ở cùng một khung.';
  nodes.play.textContent=paused?'Phát':'Tạm dừng';
 }
 if(!showed&&++frameCount>360)nodes.help.textContent='Chưa tải được mô hình. Thử tải lại trang.';
 if(showed&&!paused){
  bank+=dt*rate;
  while(bank>=step){
   simulate();bank-=step;if(elapsed>=end){reset();break}
  }
  dirty=true;
 }
 if(dirty){
  view.render(s,paused?0:dt,'fight');dirty=false;
  const phase=stateDescription();if(phase!==lastPhase){nodes.phase.textContent=phase;lastPhase=phase}
  nodes.scrub.value=Math.min(frames,Math.round(elapsed/(2*step)));
  nodes.time.value=elapsed.toFixed(2).replace('.',',')+' s';
  nodes.progress.style.transform='scaleX('+Math.min(1,elapsed/end)+')';
 }
 requestAnimationFrame(frame);
}
nodes.loadout.onclick=e=>{
 const button=e.target.closest('[data-kit]');if(!button||button.dataset.kit===kit)return;
 kit=button.dataset.kit;
 for(const b of nodes.loadout.querySelectorAll('[data-kit]'))b.setAttribute('aria-pressed',String(b===button));
 reset();
};
nodes.play.onclick=()=>{paused=!paused;nodes.play.textContent=paused?'Phát':'Tạm dừng'};
nodes.restart.onclick=()=>reset();
nodes.step.onclick=()=>{
 paused=true;nodes.play.textContent='Phát';
 if(elapsed+2*step>end)reset();
 simulate();simulate();dirty=true;
};
nodes.slow.onclick=()=>{rate=rate===1?.55:1;nodes.slow.setAttribute('aria-pressed',String(rate!==1))};
nodes.fx.onclick=()=>{opts.showFX=!opts.showFX;nodes.volume.disabled=!opts.showFX;nodes.fx.setAttribute('aria-pressed',String(opts.showFX));dirty=true};
nodes.volume.onclick=()=>{opts.volumeFX=opts.volumeFX===false;opts.showFX=true;nodes.fx.setAttribute('aria-pressed','true');nodes.volume.setAttribute('aria-pressed',String(opts.volumeFX));dirty=true};
function seek(at){
 reset();for(let i=0;i<at*2;i++)simulate();dirty=true;
}
nodes.scrub.oninput=()=>{paused=true;nodes.play.textContent='Phát';seek(Number(nodes.scrub.value));};
nodes.compare.onclick=()=>{
 opts.baselineMotion=!opts.baselineMotion;nodes.compare.setAttribute('aria-pressed',String(opts.baselineMotion));
 nodes.variant.textContent=opts.baselineMotion?'Bản cũ':'Bản mới';seek(Math.round(elapsed/(2*step)));
};
window.addEventListener('resize',()=>{dirty=true});
reset();requestAnimationFrame(frame);

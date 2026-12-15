/* HELIAC / original score. Buffer loop points are set in seconds so browsers that
   expose MP3 padding don't accumulate timing error. No network until start(). */
(function(){
 'use strict';
 const base=new URL('../assets/audio/',document.currentScript?.src||document.baseURI);
 const tracks={menu:['ember',38.4],fight:['overdrive',25.6],boss:['eclipse',24]};
 const Music=window.AudioContext||window.webkitAudioContext;
 const clamp=x=>Math.max(0,Math.min(1,x));
 let ctx=null,master=null,music=null,effects=null,volume=.70,muted=false,active=false,mode='silent',cueBuffer,cues,channel=null,seq=0,events=0;
 const buffers=new Map(),recent=new Map();
 const rates={slash:.056,shot:.054,spawn:.36,warning:.24,impact:.056,launch:.12,hurt:.24,swap:.085,dash:.09,slam:.15,charge:.16,clear:.50};
 const read=async path=>{
  const response=await fetch(new URL(path,base));if(!response.ok)throw Error('audio fetch: '+response.status);
  return response;
 };
 function getTrack(file){
  if(!buffers.has(file))buffers.set(file,read(file).then(r=>r.arrayBuffer()).then(data=>ctx.decodeAudioData(data)).catch(()=>{buffers.delete(file);return null}));
  return buffers.get(file);
 }
 function target(g,val,t=.022){if(!ctx||!g)return;g.gain.cancelScheduledValues(ctx.currentTime);g.gain.setTargetAtTime(val,ctx.currentTime,t)}
 function sync(){target(master,muted||document.hidden||!active?0:volume,.013)}
 function init(){
  if(ctx)return true;if(!Music)return false;
  try{
   ctx=new Music();master=ctx.createGain();master.gain.value=0;
   const limiter=ctx.createDynamicsCompressor();
   limiter.threshold.value=-8;limiter.ratio.value=5;limiter.knee.value=6;limiter.attack.value=.003;limiter.release.value=.16;
   master.connect(limiter);limiter.connect(ctx.destination);
   music=ctx.createGain();music.gain.value=.53;music.connect(master);
   effects=ctx.createGain();effects.gain.value=.67;effects.connect(master);
   getTrack('cues.wav').then(buf=>cueBuffer=buf);
   read('cues.json').then(r=>r.json()).then(c=>cues=c).catch(()=>{});
   return true;
  }catch(_){return false}
 }
 function stop(old,fade){
  if(!old||!ctx)return;
  target(old.gain,0,fade/4);
  try{old.src.stop(ctx.currentTime+fade+.04)}catch(_){}
 }
 async function change(next){
  const token=++seq;
  const item=tracks[next];
  if(!item){stop(channel,next==='silent'?.12:.53);channel=null;return}
  if(channel?.name===next)return;
  const data=await getTrack(item[0]+'.mp3');
  if(!data||token!==seq||next!==mode||!active)return;
  const src=ctx.createBufferSource(),gain=ctx.createGain();
  src.buffer=data;src.loop=true;src.loopStart=0;src.loopEnd=Math.min(data.duration,item[1]);
  src.connect(gain);gain.connect(music);gain.gain.value=0;
  src.onended=()=>{src.disconnect();gain.disconnect()};
  src.start();target(gain,next==='menu'?.68:1,.10);stop(channel,.38);channel={src,gain,name:next};
 }
 function setMode(next){
  if(!['silent','menu','fight','boss','clear'].includes(next))next='silent';
  if(mode===next)return;mode=next;
  if(active&&ctx)change(next).catch(()=>{});
 }
 function start(next){
  if(next!==undefined)setMode(next);
  if(!init())return false;
  if(!active){active=true;change(mode).catch(()=>{})}
  if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
  sync();return true;
 }
 function event(kind){
  if(!ctx||!active||muted||document.hidden||!cueBuffer||!cues?.[kind]||events>16||mode==='silent')return;
  const now=ctx.currentTime;
  if(now-(recent.get(kind)??-100)<(rates[kind]??.08))return;
  recent.set(kind,now);
  const [offset,duration]=cues[kind],src=ctx.createBufferSource(),g=ctx.createGain();
  src.buffer=cueBuffer;
  if(!['clear','warning','charge','swap'].includes(kind))src.playbackRate.value=.96+Math.random()*.09;
  g.gain.value=kind==='impact'?.55:kind==='clear'?1:kind==='spawn'?.65:.86;
  src.connect(g);g.connect(effects);
  src.onended=()=>{src.disconnect();g.disconnect();events=Math.max(0,events-1)};
  src.start(now,offset,duration);events++;
 }
 function setVolume(x){if(Number.isFinite(+x))volume=clamp(+x);sync()}
 function setMuted(flag){muted=Boolean(flag);sync()}
 document.addEventListener('visibilitychange',sync);
 window.ArenaAudio={start,setMode,event,setMuted,setVolume,getMuted:()=>muted,getVolume:()=>volume};
})();

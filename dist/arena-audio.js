/* HELIAC / original score. Buffer loop points are set in seconds so browsers that
   expose MP3 padding don't accumulate timing error. No network until start(). */
(function(){
 'use strict';
 const base=new URL('assets/audio/',document.currentScript?.src||document.baseURI);
 const tracks={menu:['ember',38.4],fight:['overdrive',25.6],boss:['eclipse',24]};
 const Music=window.AudioContext||window.webkitAudioContext;
 const clamp=x=>Math.max(0,Math.min(1,x));
 let ctx=null,master=null,music=null,effects=null,volume=.70,muted=false,active=false,mode='silent',cueBuffer,cues,channel=null,seq=0,events=0;
 let musicVolume=1,effectsVolume=1,loading=false,wind=null,rain=null,focus=null,charging=false,charged=false,foot=false,nextFoot=0;
 const pending=[];
 const buffers=new Map(),recent=new Map();
 const rates={contact:.056,denied:.24,cancel:.11,lift:.1,sweep:.1,slash:.056,shot:.054,spawn:.36,warning:.24,impact:.056,launch:.12,hurt:.24,swap:.085,dash:.09,slam:.15,charge:.16,clear:.50,chain:.075,pull:.19,fist:.075,burst:.18,blocked:.09,shattered:.16,defeat:.11,step:.14,land:.13,gate:.7,ember:.09,ui:.04,loss:.64};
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
   ctx=new Music({latencyHint:"interactive"});master=ctx.createGain();master.gain.value=0;
   const limiter=ctx.createDynamicsCompressor();
   limiter.threshold.value=-8;limiter.ratio.value=5;limiter.knee.value=6;limiter.attack.value=.003;limiter.release.value=.16;
   master.connect(limiter);
   // Transparent below -3 dBFS; soft ceiling at -0.9 dBFS on stacked transients.
   if(ctx.createWaveShaper){
    const ceiling=ctx.createWaveShaper();
    ceiling.curve=Float32Array.from({length:4097},(_,i)=>{
     const x=i/2048-1,a=Math.abs(x);
     return a<=.7?x:Math.sign(x)*(.7+.2*Math.tanh((a-.7)*5));
    });
    limiter.connect(ceiling);ceiling.connect(ctx.destination);
   }else limiter.connect(ctx.destination);
   music=ctx.createGain();music.gain.value=.53*musicVolume;music.connect(master);
   effects=ctx.createGain();effects.gain.value=.67*effectsVolume;effects.connect(master);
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
  if(next!=='boss'&&next!=='fight')resetMotion();
  if(next==='silent')pending.length=0;
  syncAir();
  if(active&&ctx)change(next).catch(()=>{});
 }
 function start(next){
  if(next!==undefined)setMode(next);
  if(!init())return false;
  loadEffects();
  if(!active){active=true;change(mode).catch(()=>{})}
  if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
  sync();return true;
 }
 // A loop in the sprite supplies gentle cavern air. Run independently of the score.
 function syncAir(){
  if(!active||!cueBuffer||!cues?.draft)return;
  function loop([a,d]){
   const src=ctx.createBufferSource(),g=ctx.createGain();
   src.buffer=cueBuffer;src.loop=true;src.loopStart=a;src.loopEnd=a+d;
   src.connect(g);g.connect(effects);g.gain.value=0;src.start(0,a);return g;
  }
  if(!wind)wind=loop(cues.draft);
  if(!rain&&cues.rain)rain=loop(cues.rain);
  target(rain,mode==="menu"?.22:mode==="fight"||mode==="boss"?.17:0,.15);
  target(wind,mode==='fight'||mode==='boss'?.23:mode==='menu'?.13:0,.08);
 }
 function loadEffects(){
  if(loading||cueBuffer)return;
  loading=true;
  const v='?v=seal-5';
  Promise.all([getTrack('cues.wav'+v),read('cues.json'+v).then(r=>r.json())]).then(([b,c])=>{
   if(!b)return;
   cueBuffer=b;cues=c;syncAir();
   const now=ctx.currentTime;
   for(const [type,meta,at] of pending.splice(0))if(now-at<.16)event(type,meta);
  }).catch(()=>{}).finally(()=>{loading=false});
 }
 const abilities={basic:'free',mana:'mana',fusion:'combo'};
 const layers={slash:'arc',shot:'rail',chain:'reap',fist:'quake'};
 const special={launch:'arc',pull:'reap',burst:'quake',slam:'quake',charge:'rail'};
 const levels={contact:.74,airHop:.93,denied:.66,cancel:.81,lift:.77,sweep:.78,impact:.62,clear:1,spawn:.64,step:.61,hop:.69,land:.73,gate:.9,charge:.57,warning:.69,ember:.68};
 const animeSchool={mana:'beam',manaUp:'pillar',manaDown:'vortex'};
 const fixed=new Set(['clear','loss','warning','charge','swap','gate','focus','ready','ui']);
 function voice(kind,vol,rate,pan,delay=0){
  // Reserve three voices for warning / hurt / end signals in dense fights.
  if(!cues[kind]||events>=(['warning','hurt','clear','loss'].includes(kind)?22:19))return;
  const [offset,duration]=cues[kind],src=ctx.createBufferSource(),g=ctx.createGain();
  src.buffer=cueBuffer;src.playbackRate.value=rate;g.gain.value=vol;
  src.connect(g);
  const stereo=pan&&ctx.createStereoPanner?ctx.createStereoPanner():null;
  if(stereo){stereo.pan.value=pan;g.connect(stereo);stereo.connect(effects)}
  else g.connect(effects);
  const ch={src,gain:g};
  src.onended=()=>{src.disconnect();g.disconnect();stereo?.disconnect();events=Math.max(0,events-1);if(ch===focus)focus=null};
  src.start(ctx.currentTime+delay,offset,duration);events++;
  return ch;
 }
 function event(kind,meta={}){
  if(!ctx||!active||muted||document.hidden||mode==='silent')return;
  const now=ctx.currentTime;
  if(!cueBuffer||!cues){
   if(pending.length>=8)pending.shift();
   pending.push([kind,meta,now]);return;
  }
  const family=!meta.hostile&&meta.skill==='mana'&&animeSchool[meta.advanced];
  if(family&&(kind==='sigil'||['charge','shot','launch','burst'].includes(kind))){
   const charging=kind==='sigil';
   const key='anime_'+(charging?'charge_':'release_')+family;
   if(cues[key]){
    if(now-(recent.get(key)??-100)<.040)return;
    recent.set(key,now);
    const beat=charging?0:Math.max(1,meta.beat||1);
    const pan=Number.isFinite(meta.pan)?Math.max(-1,Math.min(1,meta.pan))*.78:0;
    voice(key,charging?.56:beat===1?.88:beat===2?.53:.65,charging?1:1+.08*(beat-1),pan);
    return;
   }
  }
  if(kind==='impact'){
   if(meta.blocked)kind='blocked';
   else if(meta.shattered)kind='shattered';
   else if(meta.defeat)kind='defeat';
   else if(!meta.hostile&&meta.power>=4)kind='contact';
  }else if(!meta.hostile){
   if(kind==='hop'&&meta.jumps===2)kind='airHop';
   else if(kind==='dash'&&meta.cancel)kind='cancel';
   else if((layers[kind]||special[kind]||kind==='sweep')&&
      (meta.advanced==='launcher'||meta.advanced==='sweep')){
    kind=meta.advanced==='launcher'?'lift':'sweep';
   }
  }
  const cast=!meta.hostile&&(meta.motion==='reverse'||meta.motion==='signature');
  const sigil=cast&&kind==='sigil';
  if(sigil)kind=(abilities[meta.skill]||meta.motion)+'_'+meta.weapon;
  if(!cues[kind]||kind==='draft'||kind==='rain')return;
  const hostile=!!meta.hostile, key=hostile?'enemy:'+kind:kind;
  // Skill pulses can be as close as 85 ms apart. Debounce coincident target
  // copies without discarding every other pulse in a three-hit sequence.
  const gap=cast&&meta.beat>0&&(layers[kind]||special[kind])?.035:(rates[kind]??.08);
  if(now-(recent.get(key)??-100)<gap)return;
  recent.set(key,now);
  const pan=Number.isFinite(meta.pan)?Math.max(-1,Math.min(1,meta.pan))*.78:0;
  if(sigil){
   const gain=abilities[meta.skill]?(meta.skill==='fusion'?.82:.75):meta.motion==='signature'?.87:.81;
   // Transpose a fourth up or a fifth down for directional variants.
   const pitch=/Up$/.test(meta.advanced)?4/3:/Down$/.test(meta.advanced)?2/3:1;
   voice(kind,gain,pitch,pan);
   return;
  }
  const stage=meta.stage||0, fin=!hostile&&stage===3&&layers[kind];
  let rate=fixed.has(kind)?1:.96+Math.random()*.09;
  let level=levels[kind]??.86;
  if(hostile&&kind!=='warning'){rate*=.8;level*=.75}
  else if(layers[kind])rate*=stage===2?1.12:fin?.84:1;
  if(kind==='contact')rate*=meta.power>=6?.78:.92;
  if(kind==='denied')rate=meta.reason==='mana'?.84:1.35;
  if(kind==='lift'||kind==='sweep')rate*=({sword:1,gun:1.23,chain:.9,fist:.77})[meta.weapon]||1;
  if(kind==='swap')rate*=({sword:1,gun:1.26,chain:.82,fist:.66})[meta.weapon]||1;
  if(kind==='step'){rate*=foot?.91:1.09;foot=!foot}
  if(kind==='focus'){focus=voice(kind,.76,1,0);return}
  // Each follow-up uses one transient; don't stack finisher tails on each beat.
  if(cast&&(layers[kind]||special[kind]||kind==='dash')){
   const beat=Math.max(1,Math.min(6,meta.beat||1));
   const pitch=meta.motion==='signature'?.91+.049*(beat-1):1.12-.064*(beat-1);
   voice(kind==='charge'?'rail':kind,level*(beat===1?.76:.65),pitch,pan);
   return;
  }
  voice(kind,level,rate,pan);
  if(!hostile){
   const body=fin||special[kind];
   if(body)voice(body,fin?.78:.65,fin?.92:1,pan*.55,.019);
   if(kind==='charge')voice('shot',.83,.74,pan);
   if(kind==='defeat'&&meta.radius>1.4)voice('quake',.69,.70,pan,.04);
  }
 }
 function resetMotion(){
  if(focus){stop(focus,.055);focus=null}
  charging=false;charged=false;nextFoot=0;
 }
 // Drive walking and wind-up from simulation state instead of setInterval.
 function motion(p){
  if(!ctx||!active||muted||!cueBuffer||document.hidden||!(mode==='fight'||mode==='boss'))return;
  const now=ctx.currentTime;
  if(p.charging){
   if(!charging&&p.charge<.16)event('focus');
   charging=true;
   if(!charged&&p.charge>=.69){event('ready');charged=true}
  }else if(charging)resetMotion();
  if(p.grounded&&p.pose==='run'&&!p.dashLeft){
   const speed=Math.hypot(p.vx||0,p.vz||0);
   if(speed>1&&now>=nextFoot){event('step');nextFoot=now+Math.max(.17,1.22/speed)}
  }else nextFoot=now+.12;
 }
 function setMusicVolume(x){if(Number.isFinite(+x))musicVolume=clamp(+x);target(music,.53*musicVolume)}
 function setEffectsVolume(x){if(Number.isFinite(+x))effectsVolume=clamp(+x);target(effects,.67*effectsVolume)}
 function setVolume(x){if(Number.isFinite(+x))volume=clamp(+x);sync()}
 function setMuted(flag){muted=Boolean(flag);if(muted)resetMotion();sync()}
 document.addEventListener('visibilitychange',sync);
 window.ArenaAudio={start,setMode,event,motion,setMusicVolume,setEffectsVolume,setMuted,setVolume,getMuted:()=>muted,getVolume:()=>volume};
})();

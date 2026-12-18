// Real PCM samples and the production event dispatcher, with an in-memory
// scheduling stand-in. No Web Audio output device or live server needed.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist/assets/audio',name));
const cues=JSON.parse(read('cues.json')), wave=read('cues.wav'), sr=wave.readUInt32LE(24);
assert.equal(sr,32000);assert.equal(wave.readUInt16LE(22),1);
assert.deepEqual(cues.draft,[16.436,6]);
const starts=[],gains=[],rms={};let ctx;
for(const [name,[start,length]] of Object.entries(cues)){
 let sq=0,max=0,n=Math.round(length*sr);
 for(let i=0;i<n;i++){
  const sample=wave.readInt16LE(44+2*(i+Math.round(start*sr)))/32768;
  sq+=sample*sample;max=Math.max(max,Math.abs(sample));
 }
 assert(max<=.84 && sq/n>.0001,name+' level');
 rms[name]=Math.sqrt(sq/n);
}
class Bus{
 connect(){} disconnect(){} stop(){}
 start(when,offset,duration){
  if(offset===undefined)return;
  const found=Object.entries(cues).find(([,c])=>c[0]===offset);
  assert(found);starts.push([found[0],this.playbackRate.value]);
  if(duration)setImmediate(()=>this.onended?.());
 }
}
const param=()=>({cancelScheduledValues(){},setTargetAtTime(v){this.value=v}});
class Context{
 constructor(){ctx=this;this.currentTime=0}
 createGain(){const g=Object.assign(new Bus(),{gain:param()});gains.push(g.gain);return g}
 createWaveShaper(){return new Bus()}
 createStereoPanner(){return Object.assign(new Bus(),{pan:param()})}
 createDynamicsCompressor(){return Object.assign(new Bus(),{attack:{},release:{},threshold:{},ratio:{},knee:{}})}
 createBufferSource(){return Object.assign(new Bus(),{playbackRate:param()})}
 decodeAudioData(){return {duration:32}}
}
global.window={AudioContext:Context};
global.document={baseURI:'https://test.invalid/',addEventListener(){}};
global.fetch=async url=>new Response(read(path.basename(url.pathname)));
require('../dist/arena-audio.js');
const audio=window.ArenaAudio,wait=()=>new Promise(r=>setImmediate(r));
(async()=>{
 audio.start('fight');await wait();await wait();
 assert.deepEqual(starts.map(x=>x[0]),['draft','rain']);
 for(const [weapon,kind] of Object.entries({sword:'slash',gun:'shot',chain:'chain',fist:'fist'})){
  for(const motion of ['reverse','signature']){
   const meta={weapon,motion,stage:3,beat:0,pan:.6},start=starts.length;
   ctx.currentTime+=1;audio.event('sigil',meta);
   for(let beat=1;beat<=3;beat++){ctx.currentTime+=.1;audio.event(kind,{...meta,beat})}
   audio.event('warning',{hostile:true});
   assert.deepEqual(starts.slice(start).map(x=>x[0]),[motion+'_'+weapon,kind,kind,kind,'warning']);
   assert.equal(starts[start+1][1]>starts[start+3][1],motion==='reverse');
   await wait();
  }
  assert(rms['signature_'+weapon]**2*.705>rms['reverse_'+weapon]**2*.39,weapon+' signature energy');
 }
 // Production FX packet shape. Each skill has its own transient; a high-power
 // contact shouldn't mask a block, guard break, defeat or enemy telegraph.
 for(const weapon of ['sword','gun','chain','fist']){
  let prev=0;
  for(const [skill,tag] of [['basic','free'],['mana','mana'],['fusion','combo']]){
   ctx.currentTime+=.5;
   audio.event('sigil',{weapon,skill,motion:skill==='fusion'?'signature':'reverse',stage:3,beat:0});
   const name=tag+'_'+weapon;
   assert.equal(starts.at(-1)[0],name);
   for(const [suffix,pitch] of [['Up',4/3],['Down',2/3]]){
    ctx.currentTime+=.5;
    audio.event('sigil',{weapon,skill,advanced:skill+suffix,motion:skill==='fusion'?'signature':'reverse'});
    const spellCue=suffix==='Up'?'anime_charge_pillar':'anime_charge_vortex';
    assert.deepEqual(starts.at(-1),skill==='mana'?[spellCue,1]:[name,pitch]);
   }
   const energy=cues[name][1]*rms[name]**2;
   assert(energy>prev);prev=energy;
  }
  await wait();
 }
 const multi=starts.length;
 for(let beat=1;beat<=3;beat++){
  ctx.currentTime+=.085;
  for(let duplicate=0;duplicate<2;duplicate++)audio.event('charge',{motion:'reverse',skill:'mana',beat});
 }
 assert.deepEqual(starts.slice(multi).map(x=>x[0]),['rail','rail','rail']);
 await wait();
 for(const [advanced,family,kind] of [['mana','beam','shot'],['manaUp','pillar','launch'],['manaDown','vortex','burst']]){
  const start=starts.length;
  const meta={weapon:'sword',motion:'reverse',skill:'mana',advanced};
  ctx.currentTime+=.5;audio.event('sigil',{...meta,beat:0});
  ctx.currentTime+=.11;audio.event(kind,{...meta,beat:1});
  audio.event(kind,{...meta,beat:1}); // no duplicate pressure spike on one beat
  ctx.currentTime+=.10;audio.event(kind,{...meta,beat:2});
  assert.deepEqual(starts.slice(start).map(x=>x[0]),['anime_charge_'+family,'anime_release_'+family,'anime_release_'+family]);
  assert(starts.at(-1)[1]>starts.at(-2)[1]);
  await wait();
 }
 const ix=starts.length;
 for(const [kind,meta] of [['hop',{jumps:1}],['hop',{jumps:2}],['dash',{cancel:true}],
   ['launch',{advanced:'launcher'}],['slash',{advanced:'sweep'}],['impact',{power:5}],
   ['impact',{power:5,blocked:true}],['impact',{power:5,shattered:true}],['impact',{power:5,defeat:true}],
   ['denied',{reason:'mana'}],['denied',{reason:'cooldown'}]]){
  ctx.currentTime+=.3;audio.event(kind,meta);
 }
 assert.deepEqual(starts.slice(ix).map(x=>x[0]),['hop','airHop','cancel','lift','sweep','contact','blocked','shattered','defeat','denied','denied']);
 assert(starts.at(-2)[1]<starts.at(-1)[1]);
 audio.setMusicVolume(.7);audio.setEffectsVolume(0);assert.equal(gains[1].value,.53*.7);assert.equal(gains[2].value,0);
 audio.setMuted(true);assert.equal(gains[0].value,0);
 console.log('OK: PCM limits + 8 legacy + 12 skill mappings, jump, cancel, launcher, sweep, contact, denial, beat pitches, warning, rain/draft, anime casts and channel levels');
})().catch(e=>{console.error(e);process.exitCode=1});

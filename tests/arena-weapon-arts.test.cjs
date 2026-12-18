'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {create,weaponArts,weaponRoutes,artSlots}=require('../dist/arena-core.js');
const button={J:'attack',U:'basic',I:'mana',O:'fusion',S:'back',W:'up'};
function harness(weapon,mirror=false){
 const s=create(0,{advanced:true,training:true}),p=s.player,target=s.enemies[0],seen=new Map(),beats=new Set(),shots=new Map();
 const startHp=target.hp;
 let high=0;
 const run=(down,n)=>{
   for(let i=0;i<n;i++){
     s.step(1/120,{down});
     const m=p.advancedMove;
     if(m)seen.set(m.seq,m);
     for(const e of s.effects)if(e.seq&&e.beat>0&&e.advanced)beats.add(e.seq+':'+e.beat);
     for(const b of s.projectiles)if(!b.hostile)shots.set(b.id,{...b});
     assert([p.x,p.y,...s.projectiles.flatMap(x=>[x.x,x.y,x.vx,x.vy])].every(Number.isFinite));
     high=Math.max(high,p.y);
   }
 };
 const tap=(keys,n=30)=>{
   run(Object.fromEntries([...keys.replace('+','')].map(k=>[button[k],true])),4);
   run({},n-4);
 };
 if(mirror){target.x=p.x-1.75;p.yaw=-Math.PI/2}
 run({[weapon]:true},3);
 return {s,p,target,startHp,seen,beats,shots,run,tap,high:()=>high};
}
const chords=['U','W+U','S+U','I','W+I','S+I','O','W+O','S+O'];
test('36 independently tuned input variants have safe beats and hit in actual combat',()=>{
 const names=new Set();
 for(const [weapon,kit] of Object.entries(weaponArts)){
   assert.deepEqual(Object.keys(kit),artSlots);
   for(const [i,id] of artSlots.entries()){
     const d=kit[id];names.add(d.name);
     const g=harness(weapon);
     const chord=chords[i];g.tap(chord);g.run({},120);
     assert.equal(g.p.lastAdvancedMove?.variant,weapon+':'+id);
     assert.equal(g.p.lastAdvancedMove.name,d.name);
     assert.equal(g.p.lastAdvancedMove.cost,d.cost);
     assert.equal(g.p.lastAdvancedMove.originX,-2.5);
     assert(g.target.hp<g.startHp,weapon+' '+chord+' must hit');
     assert(d.beats.every(t=>t<d.active));
     assert(d.startup+d.beats.at(-1)<d.duration);
     assert(g.p.mana>=0&&g.p.mana<=100);
   }
 }
 assert.equal(names.size,36);
});
test('four distinct grounded recipes are buffered end-to-end, both directions',()=>{
 const routes=new Set();
 for(const [weapon,route] of Object.entries(weaponRoutes)){
   routes.add(route.keys.join(','));
   for(const mirror of [false,true]){
     const g=harness(weapon,mirror);
     for(const chord of route.keys)g.tap(chord);
     g.run({},78);
     assert.equal(g.seen.size,route.keys.length,weapon);
     assert.equal([...g.seen.values()].filter(m=>m.linked).length,route.keys.length-1,weapon);
     assert(g.p.combo>=9,weapon+' connects as a real hit chain');
     assert.equal(g.high(),0,weapon+' does not require launching the player');
     assert(g.shots.size>=4,weapon+' emits actual volleys');
     assert(g.p.mana<90);
   }
 }
 assert.equal(routes.size,4);
});
test('directional projectiles do what their motion suggests',()=>{
 const rain=harness('gun');rain.tap('S+O');rain.run({},75);
 assert.equal([...rain.shots.values()].filter(z=>z.path?.rain&&z.vy<0).length,5);
 const pierce=harness('gun');pierce.target.x+=2;pierce.tap('I');pierce.run({},80);
 assert([...pierce.shots.values()].some(z=>z.projectileStyle==='pierce'&&z.pass));
 const back=harness('chain');back.tap('S+I');back.run({},88);
 assert([...back.shots.values()].some(z=>z.returning&&z.vx<0));
 const low=harness('fist');low.target.x+=1;low.tap('S+I');low.run({},75);
 assert.equal(low.shots.size,3);
 assert([...low.shots.values()].every(z=>z.projectileStyle==='quake'&&z.path.low&&z.y<=.33));
});

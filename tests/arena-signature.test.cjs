'use strict';
const assert=require('node:assert/strict');
const {create,motionNames}=require('../dist/arena-core.js');
const dt=1/120;
function setup(weapon='sword',f=1,training=true){
  const s=create(0,{training}),p=s.player,t=s.enemies[0];
  const fx=new Map(),bolts=new Set();
  function run(down={},n=1,pressed={}){
    for(let i=0;i<n;i++){
      s.step(dt,{down,pressed:i?{}:pressed});
      for(const e of s.effects)if(e.motion)fx.set(e.id,e);
      for(const z of s.projectiles)if(z.motion==='signature')bolts.add(z.id);
      assert(p.x>=s.left&&p.x<=s.right&&p.z===0);
      assert(p.meter>=0&&p.meter<=p.maxMeter);
    }
  }
  run({[weapon]:true});
  const forward=f===1?'right':'left',backward=f===1?'left':'right';
  if(f===-1){
    t.x=p.x-1.75;
    run({left:true},2);run({},75);
  }
  function cast(id){
    run({back:true},7);assert.equal(p.motionFacing,f);
    run({},3);
    if(id==='reverse')run({[backward]:true,attack:true});
    else run({[forward]:true,signature:true});
  }
  return {s,p,t,fx,bolts,run,cast,forward,backward};
}
const table={
  sword:{reverse:[6,2,'slash'],signature:[15,5,'slash']},
  gun:{reverse:[7,2,'burst'],signature:[14,7,'charge']},
  chain:{reverse:[6,2,'chain'],signature:[13,5,'pull']},
  fist:{reverse:[6,1,'burst'],signature:[16,4,'burst']}
};
assert.equal(new Set(Object.values(motionNames).flatMap(v=>Object.values(v))).size,16);
for(const weapon of Object.keys(table))for(const id of ['reverse','signature'])for(const f of [1,-1]){
  const {p,t,cast,run,fx,bolts}=setup(weapon,f);
  t.hp=t.maxHp=50;
  const x=p.x;
  cast(id);
  assert.equal(p.motion?.id,id);
  assert.equal(p.motion.name,motionNames[weapon][id]);
  assert.equal(p.motion.facing,f);assert.equal(p.motion.seq,1);
  assert.equal(p.meter,id==='reverse'?100:0);
  assert.equal(p.motionHistory.at(-1),id==='reverse'?'J':'K');
  run({},235);
  const [damage,hits,kind]=table[weapon][id];
  assert.equal(p.combo,hits);
  assert.equal(t.maxHp-t.hp,damage,weapon+' '+id+' '+f);
  assert.equal(p.meter,100);assert.equal(p.y,0);assert.equal(t.y,0);
  const events=[...fx.values()];
  assert.equal(events[0].kind,'sigil');assert.equal(events[0].beat,0);
  for(const e of events){
    assert.equal(e.motion,id);assert.equal(e.seq,1);assert.equal(e.weapon,weapon);
    assert.equal(e.stage,3);assert([e.x,e.y,e.z,e.tx,e.ty,e.tz,e.radius,e.beat].every(Number.isFinite));
  }
  assert.equal(new Set(events.filter(e=>e.kind===kind).map(e=>e.beat)).size,hits);
  if(weapon==='gun'&&id==='signature')assert.equal(bolts.size,7);
  if(weapon==='gun'&&id==='reverse')assert((p.x-x)*f<-1.9);
}
{
  // Real inputs against a fresh 11-HP target. Two cuts, switch, two runes.
  const {s,p,t,run}=setup();
  run({attack:true},40);assert.equal(p.combo,2);
  run({swap:true},6);run({back:true},10);run({},5);run({left:true,attack:true},5);
  assert.equal(p.motion.name,'Hỏa Ấn');
  run({},90);assert.equal(t.hp,0);assert.equal(s.kills,1);assert.equal(p.combo,4);assert(p.grounded);
}
{
  // Touch-style diagonal release and a K press between display frames.
  const {s,p,t,run}=setup();
  run({back:true},10);run({back:true,right:true},6);run({},5);run({},1,{signature:true});
  assert.equal(p.motion.name,'Thiên Kiếm');assert.equal(p.meter,0);
  assert.deepEqual(p.motionHistory,['↓','↘','K']);
  run({},120);assert.equal(p.meter,100);assert.equal(t.hp,0);assert.equal(s.kills,1);
}
{
  const {p,t,run,cast}=setup('gun',1,false);
  assert.equal(p.meter,35);cast('signature');assert(p.meterDenied>0);
  assert.equal(p.motion,null);assert.equal(p.meter,35);assert.equal(t.hp,t.maxHp);
  run({},160);assert.equal(p.meterDenied,0);
  run({signature:true});assert(p.motionHint>0);assert.equal(p.motion,null);
}
{
  const {p,t,run,cast}=setup('sword',1,false);
  run({attack:true},40);assert.equal(p.meter,61);
  run({swap:true},6);run({attack:true},50);
  assert.equal(p.meter,100);assert.equal(t.hp,0);
  run({},12);cast('signature');assert.equal(p.meter,0);
  run({},170);assert.equal(p.meter,0,'signature must not refill itself');
}
{
  const {p,run}=setup();
  run({back:true},6);run({right:true},4);run({},20);run({signature:true});
  assert(!p.motion&&p.motionHint>0);
  run({signature:true,back:true},5);run({signature:true,right:true},50);
  assert.equal(p.motion,null,'held K must not cast');
  run({},80);run({back:true},8);run({left:true,signature:true});
  assert.equal(p.motion,null,'reverse K must not spend energy');
}
{
  const {p,s,t,run,cast}=setup();
  cast('reverse');
  s.projectiles.push({x:p.x+.3,y:1,z:0,vx:0,vy:0,vz:0,yaw:0,life:1,kind:'orb',hostile:true});
  run({},10);assert.equal(p.hp,p.maxHp);assert.equal(s.projectiles.length,0);
  run({},80);cast('signature');s.reset();run({},170);
  assert.equal(s.enemies[0].hp,t.maxHp,'reset clears delayed damage');
  assert.equal(p.motion,null);assert.equal(p.meter,100);
}
{
  const {p,t,s,run,cast}=setup('chain');
  t.hp=t.maxHp=40;t.x=p.x+2;
  const flank={...t,id:888,x:p.x+5.6};s.enemies.push(flank);
  cast('signature');run({},18);run({swap:true},5);assert.equal(p.weapon,'sword');
  run({},190);
  assert.equal(t.hp,27);assert.equal(flank.hp,27,'field persists through swap');
  assert(Math.abs(t.x-flank.x)<1.5,'chain field pulls targets inward');
}
{
  const {s,p,t,run,cast}=setup('fist');
  t.hp=3;const other={...t,id:777,x:t.x+3.8,hp:24,maxHp:24};s.enemies.push(other);
  cast('signature');run({},180);
  assert.equal(t.hp,0);assert.equal(other.hp,11);assert.equal(p.combo,4);
}
console.log('Spell core OK: 16 distinct names; J reverse/K signature, both facings, 8 timed effects, meter, training route, retarget, parry, pull, reset and stale-input checks.');

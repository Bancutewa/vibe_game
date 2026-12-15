'use strict';
const assert=require('node:assert/strict');
const {create,motionNames}=require('../dist/arena-core.js');
const dt=1/120;
function practice(weapon='sword',facing=1){
  const s=create(0,{training:true}),p=s.player,t=s.enemies[0],fx=new Map();
  const run=(down={},frames=1,pressed={})=>{
    for(let i=0;i<frames;i++){
      s.step(dt,{down,pressed:i?{}:pressed});
      for(const e of s.effects)if(e.motion)fx.set(e.id,e);
      assert(p.x>=s.left&&p.x<=s.right&&p.y>=0&&p.z===0);
    }
  };
  run({[weapon]:true});
  if(facing<0){
    t.x=p.x-1.75;
    run({left:true},2);run({},70); // turn, then let the old direction expire
  }
  return {s,p,t,run,fx,forward:facing>0?'right':'left'};
}
const expected={
  sword:{quarter:[6,'slash'],rush:[7,'dash','slash','slash']},
  gun:{quarter:[6,'shot','charge','shot'],rush:[6,'dash','shot','shot']},
  chain:{quarter:[3,'pull','pull'],rush:[6,'dash','chain']},
  fist:{quarter:[8,'burst','burst'],rush:[8,'dash','fist','fist','fist']}
};
for(const weapon of Object.keys(expected))for(const id of ['quarter','rush'])for(const face of [1,-1]){
  const {p,t,run,fx,forward}=practice(weapon,face);
  const arrow=face>0?'→':'←';
  run(id==='quarter'?{back:true}:{[forward]:true},5);
  run({},4);
  const x=p.x;
  run({[forward]:true,attack:true});
  const m=p.motion;
  assert.equal(m?.id,id);assert.equal(m.weapon,weapon);assert.equal(m.facing,face);
  assert.equal(m.name,motionNames[weapon][id]);assert.equal(m.seq,1);assert(p.motionCd>0);
  assert.deepEqual(p.motionHistory.slice(-3),[id==='quarter'?'↓':arrow,arrow,'J']);
  run({},65);
  const [damage,...kinds]=expected[weapon][id];
  assert.equal(t.hp,t.maxHp-damage,weapon+' '+id+' '+face);
  assert.deepEqual([...fx.values()].map(e=>e.kind),kinds);
  for(const e of fx.values()){
    assert.equal(e.stage,3);assert.equal(e.weapon,weapon);assert.equal(e.motion,id);assert.equal(e.seq,m.seq);
  }
  assert.equal(p.chain[weapon],0,'J command consumed before normal attack');
  assert(p.grounded&&t.y===0&&t.air===0);
  if(id==='rush')assert((p.x-x)*face>.1);else assert.equal(p.x,x);
}
for(const face of [1,-1]){
  const {p,run,forward}=practice('gun',face);
  // Stick rolling through a diagonal, without returning to neutral.
  run({back:true},15);run({back:true,[forward]:true},13);run({[forward]:true},28);
  run({[forward]:true,attack:true});
  assert.equal(p.motion.id,'quarter');
  assert.deepEqual(p.motionHistory.slice(-4),['↓',face>0?'↘':'↙',face>0?'→':'←','J']);
  run({},160);assert.deepEqual(p.motionHistory,[]);assert.equal(p.motion.seq,1);
}
{
  const {s,p,run}=practice();
  // Complete the command entirely inside melee hit-stop, using short taps
  // that all started and ended between animation frames.
  run({attack:true});const stop=s.clock;
  run({},1,{back:true});run({},1,{right:true,attack:true});
  assert.equal(s.clock,stop);run({},8);
  assert.equal(p.motion.id,'quarter');assert.equal(p.chain.sword,1);
  s.reset();assert.equal(p.motion,null);assert.deepEqual(p.motionHistory,[]);
  run({back:true});s.reset();run({right:true,attack:true});assert.equal(p.motion,null);
}
{
  const {p,run}=practice();
  run({attack:true},14);run({attack:true,back:true},6);run({attack:true,right:true},75);
  assert.equal(p.motion,null);assert(p.chain.sword>=2,'held J still chains');
}
{
  const {p,run}=practice();
  run({back:true},9);run({},68);run({right:true,attack:true});
  assert.equal(p.motion,null,'expired input');
}
{
  const {p,run}=practice();
  run({right:true},17);run({right:true,attack:true});
  assert.equal(p.motion,null,'rush requires neutral');
}
{
  const {p,run}=practice();
  run({back:true},7);run({left:true},5);run({left:true,attack:true});
  assert.equal(p.motion?.id,'reverse','reverse input uses the initial facing');
  assert.equal(p.motion.facing,1);
}
{
  const {p,run}=practice();
  run({jump:true},10);run({back:true},6);run({right:true,attack:true});
  assert(p.y>0&&p.motion.id==='quarter');
  run({},150);assert(p.grounded);
}
{
  const {s,t,p,run}=practice('chain');
  t.x=p.x+5;const other={...t,x:p.x-4,id:800};s.enemies.push(other);
  run({back:true},6);run({right:true,attack:true});run({},48);
  assert(Math.abs(t.x-p.x)<1.25&&Math.abs(other.x-p.x)<1.25);
  assert(t.hp<t.maxHp&&other.hp<other.maxHp);
}
{
  const {t,p,run}=practice('chain');
  t.kind='shield';t.x=p.x+5;
  run({right:true},5);run({},6);run({right:true,attack:true});run({},30);
  assert(t.broken>0);assert.equal(t.hp,t.maxHp-6);
}
{
  const {s,t,p,run}=practice();
  const other={...t,x:p.x+6,id:800};s.enemies.push(other);
  run({back:true},8);run({right:true,attack:true});run({},50);
  assert.equal(t.hp,t.maxHp-6);assert.equal(other.hp,other.maxHp-6);
  assert.equal(p.combo,1,'a single piercing attack scores once');
  run({right:true},4);run({},3);run({right:true,attack:true});
  assert.equal(p.motion.seq,2);assert.equal(p.motion.id,'rush');
}
console.log('Motion core OK: original eight commands, both facings, timed hits, FX, stick rolls, hit-stop, reset, air, armor, sweep and hold-J safeguards.');

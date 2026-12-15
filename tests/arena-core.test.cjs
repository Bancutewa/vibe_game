'use strict';
const assert=require('node:assert/strict');
const {create,missions}=require('../dist/arena-core.js');
const dt=1/120;
function play(s,seconds,pressed={},down={},released={}){
  for(let i=0;i<Math.round(seconds*120);i++)s.step(dt,{pressed:i?{}:pressed,down,released:i?{}:released});
}
const tap=(s,k,seconds=.05)=>play(s,seconds,{[k]:true});
const allValid=(s)=>{
  for(const z of [s.player,...s.enemies,...s.projectiles,...s.effects]){
    for(const k of ['x','y','z','yaw'])assert(Number.isFinite(z[k]),k);
  }
  for(const a of [s.player,...s.enemies]){
    assert(a.x>=s.left&&a.x<=s.right&&Math.abs(a.z)<=6&&a.y>=0);
    assert(a.hp>=0&&a.hp<=a.maxHp);
  }
  if(s.side)for(const a of [s.player,...s.enemies,...s.projectiles,...s.effects])assert(Math.abs(a.z)<1e-6);
};
assert.equal(missions.length,8);
assert.equal(new Set(missions.map(m=>m.theme)).size,8);
assert.deepEqual(missions.map(m=>m.waves.length),[2,3,3,2,3,3,3,2]);
for(let i=0;i<missions.length;i++){
  const s=create(i);
  assert.equal(s.bounds.right-s.bounds.left,s.waves===2?48:70);
  assert.equal(s.platforms.length,s.waves*5+1);
  assert(s.platforms.every(b=>b.x-b.width/2>=s.bounds.left&&b.x+b.width/2<=s.bounds.right));
  assert(s.platforms.every(b=>b.y<=4.2));
}
{
  const s=create(1),sniper=s.enemies.find(e=>e.kind==='sniper');
  s.enemies=[sniper];sniper.x=9;sniper.timer=0;
  play(s,1.5);assert.equal(sniper.mode,'seek');assert.equal(s.projectiles.length,0);
  sniper.x=3;play(s,.06);assert.equal(sniper.pose,'wind');
}
for(const i of [1,2,4]){
  const s=create(i),p=s.player;
  s.enemies=[]; // isolate the gate and jumping route into chamber two
  play(s,3.04,{},{right:true});
  assert.equal(s.wave,2);assert.equal(s.left,10);assert.equal(s.right,36);
  tap(s,'jump',.86);assert.equal(p.ledge.y,1.32);
  play(s,.82,{jump:true},{right:true});play(s,.08);
  assert.equal(p.ledge.y,2.58);assert.equal(p.ledge.ember,false);
  assert(p.grounded&&p.hp===p.maxHp);allValid(s);
  play(s,.8,{jump:true},{right:true});play(s,.08);
  assert.equal(p.ledge.y,4.13);assert.equal(p.ledge.ember,false);
  assert(s.effects.some(e=>e.kind==='ember'));allValid(s);
}
{
  const s=create(),p=s.player;
  assert(s.side&&p.grounded);assert.equal(s.platforms.length,s.waves*5+1);
  assert.equal(s.bounds.right,14+(s.waves-1)*22);
  // Run and jump through a platform from the live spawn, collect only once.
  p.hp=6;play(s,.11,{jump:true},{left:true});assert(s.effects.some(e=>e.kind==='hop'));
  play(s,.32,{},{left:true});play(s,.47);
  assert(s.effects.some(e=>e.kind==='land'));assert(s.effects.some(e=>e.kind==='ember'));
  assert(p.grounded&&p.ledge);assert.equal(p.hp,7);assert.equal(p.ledge.ember,false);
  assert.equal(p.y,p.ledge.y);
  tap(s,'special',.12);assert.equal(p.pose,'launch','a ledge counts as ground');
  play(s,.45,{},{back:true});assert.equal(p.y,0);assert.equal(p.ledge,null);
  play(s,.91,{jump:true});assert(p.grounded&&p.ledge);assert.equal(p.hp,7);
  allValid(s);s.reset();assert(s.platforms[0].ember);
}
{
  const s=create(0,{training:true}),p=s.player;
  // Attacks queue through hit-stop, and taps over a second apart still chain.
  tap(s,'attack',dt);tap(s,'attack',dt);tap(s,'attack',.67);
  assert.equal(p.chain.sword,3);assert.equal(p.combo,3);assert(p.grounded);
  s.reset();tap(s,'attack',1.36);tap(s,'attack',1.36);tap(s,'attack');
  assert.equal(p.chain.sword,3);assert.equal(p.combo,3);
  s.reset();play(s,.64,{},{attack:true});assert.equal(p.combo,3);
  play(s,.65,{swap:true},{attack:true});assert.equal(p.weapon,'gun');assert.equal(p.combo,6);
  assert.equal(s.kills,1);assert.equal(p.target,null);assert(p.grounded);
  assert(s.effects.some(e=>e.kind==='impact'&&e.defeat));
  s.reset();p.stun=.23;tap(s,'swap',.30);assert.equal(p.weapon,'gun');
  tap(s,'attack',.08);assert(s.effects.some(e=>e.kind==='shot'&&e.stage===1));
}
{
  const s=create(0,{training:true}),p=s.player,t=s.enemies[0];
  t.x=4.7;
  tap(s,'cycle');assert.equal(p.weapon,'chain');
  tap(s,'special',.26);assert.equal(p.pose,'pull');assert.equal(p.target,t.id);
  assert(Math.abs(t.x-p.x)<1.2);assert(t.stun>0);assert.equal(t.hp,9);
  const pull=s.effects.find(e=>e.kind==='pull');
  assert.equal(pull.tx,4.7);assert.equal(pull.tz,0);assert(p.cd.chain>0);
  tap(s,'cycle');assert.equal(p.weapon,'fist');tap(s,'special');
  assert.equal(p.pose,'burst');assert(p.cd.fist>1.3);assert.equal(t.hp,4);
  assert(s.effects.some(e=>e.kind==='burst'));
  tap(s,'swap');assert.equal(p.weapon,'sword');
  for(const k of ['gun','chain','fist','sword']){tap(s,k);assert.equal(p.weapon,k)}
}
for(const k of ['chain','fist']){
  const s=create(0,{training:true}),p=s.player;
  for(let i=1;i<=3;i++){
    play(s,.06,{[k]:i===1,attack:true});
    assert.equal(p.pose,k+i);assert.equal(p.chain[k],i);
    assert(s.effects.some(e=>e.kind===k&&e.stage===i&&[e.tx,e.ty,e.tz].every(Number.isFinite)));
    play(s,.28);
  }
  assert.equal(p.combo,3);assert.equal(s.enemies[0].hp,3);assert(p.grounded);
}
{
  const s=create(0,{training:true}),t=s.enemies[0];
  t.kind='shield';play(s,.08,{chain:true,special:true});
  assert(s.effects.some(e=>e.kind==='impact'&&e.blocked));
  assert.equal(t.hp,11);assert(!t.pull);assert.equal(t.broken,0);
  play(s,.12,{fist:true,special:true});assert(t.broken>0);assert.equal(t.hp,6);
  assert(s.effects.some(e=>e.kind==='impact'&&e.shattered));
  s.reset();const heavy=s.enemies[0];heavy.kind='brute';heavy.x=3;
  play(s,.34,{chain:true,special:true});assert.equal(heavy.x,3);assert(!heavy.pull);
}
{
  const s=create(0,{training:true}),p=s.player,t=s.enemies[0];const start=t.hp;
  play(s,3);assert.equal(p.hp,p.maxHp);
  tap(s,'special',.08);assert.equal(t.hp,start-2);assert(t.y>.25&&t.air>0);
  tap(s,'jump',.06);tap(s,'swap',.03);
  assert.equal(p.weapon,'gun');assert(p.y>.25);
  for(let i=1;i<=3;i++){
    tap(s,'attack',.21);
    assert.equal(p.chain.gun,i);assert(t.y>0);assert(p.y>0);
  }
  assert(t.hover>0);assert.equal(t.hp,start-6);
  tap(s,'swap');assert.equal(p.weapon,'sword');tap(s,'special',.3);
  assert.equal(t.hp,0);assert.equal(p.y,0);assert.equal(p.combo,5);
  assert(s.effects.some(e=>e.kind==='slam'));assert(p.style>35);
  assert.equal(s.phase,'fight');assert.equal(s.kills,1);play(s,1.3);
  assert.notEqual(s.enemies[0].id,t.id);assert.equal(s.enemies.length,1);assert.equal(s.wave,1);
  allValid(s);
}
{
  const s=create(),p=s.player;tap(s,'special',.075);
  assert(s.enemies[0].air>0,'first target can be launched immediately');
  s.reset();play(s,.30,{attack:true});tap(s,'attack',.3);tap(s,'attack',.25);
  assert.equal(p.chain.sword,3);assert.equal(s.kills,1);assert(p.style<15);
  const style=p.style;play(s,4);assert(p.style<style);assert.equal(p.combo,0);
}
{
  const s=create(0,{training:true}),p=s.player;
  tap(s,'attack',.06);tap(s,'swap',.05);tap(s,'attack',.08);tap(s,'swap',.03);tap(s,'attack',.08);
  assert.deepEqual(p.chain,{sword:2,gun:1,chain:0,fist:0});assert(p.combo>=3);assert(p.style>20);
}
{
  const s=create(0,{training:true}),p=s.player;tap(s,'swap');
  play(s,.87,{special:true},{special:true});assert(p.charge>.80&&p.charge<=1);assert.equal(p.pose,'charge');
  play(s,.02,{},{},{special:true});assert.equal(p.charge,0);assert.equal(p.pose,'charged');
  assert(s.projectiles.some(z=>z.kind==='charged'));play(s,.16);assert.equal(s.enemies[0].hp,4);
  play(s,.5);tap(s,'special',.18);assert.equal(s.enemies[0].hp,2);
}
{
  const s=create(0,{training:true,side:false});play(s,.05,{dash:true},{right:true,forward:true});
  assert(s.player.inv>0&&s.player.dashCd>0&&s.player.vx>0&&s.player.vz<0);
  play(s,3,{}, {right:true,forward:true});allValid(s);assert.equal(s.player.x,8);assert.equal(s.player.z,-6);
}
{
  const s=create(4);s.player.style=85;const before=s.player.hp;
  play(s,3.5);assert(s.player.hp<before);assert(s.player.style<54);
  play(s,50);assert.equal(s.phase,'dead');assert.equal(s.player.hp,0);
  s.reset(7);assert.equal(s.phase,'fight');assert.equal(s.wave,1);assert.equal(s.player.hp,8);
}
{
  const s=create(7);s.enemies.forEach(e=>e.hp=0);play(s,.4);
  assert(s.effects.some(e=>e.kind==='gate'&&e.x===14));
  assert.equal(s.wave,1);assert.equal(s.gate,14);
  play(s,3.01,{},{right:true});assert.equal(s.wave,2);assert.equal(s.gate,null);
  const boss=s.enemies.find(e=>e.kind==='boss');assert(boss);
  boss.hp=29;play(s,.2);assert(boss.angry);
  const tags=new Set;
  for(let n=0;n<120*14;n++){s.player.inv=99;s.step(dt);for(const e of s.effects)tags.add(e.kind);allValid(s)}
  assert(tags.has('warning')&&tags.has('slam')&&tags.has('shot'));
}
for(const side of [true,false])for(let i=0;i<missions.length;i++){
  const s=create(i,{side});const n=missions[i].waves.flat().length;
  // Exercise each wave using ordinary directional approach and weapon actions.
  // Side mode uses unmodified damage; the legacy 3D fixture isolates inputs.
  const p=s.player;
  for(let f=0;f<120*100&&s.phase==='fight';f++){
    if(!side)p.inv=1;
    const enemies=s.enemies.filter(e=>e.hp>0);
    const t=enemies.sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0];
    const down={},pressed={};
    if(t){
      const dx=t.x-p.x,dz=t.z-p.z;
      if(Math.hypot(dx,dz)>1.3){
        if(Math.abs(dx)>.35)down[dx<0?'left':'right']=true;
        if(Math.abs(dz)>.35)down[dz<0?'forward':'back']=true;
      }
      const gun=t.kind==='moth';
      if((p.weapon==='gun')!==gun)pressed.swap=true;
      if(t.kind==='shield'&&t.broken===0&&p.cd.sword===0)pressed.special=true;
      else down.attack=true;
    }else if(s.gate!==null)down.right=true;
    s.step(dt,{down,pressed});
    if(f%50===0)allValid(s);
  }
  assert.equal(s.phase,'clear','Stage '+(i+1));
  assert.equal(s.wave,s.waves);assert.equal(s.kills,n);assert.equal(s.projectiles.length,0);
  allValid(s);
}
console.log('Arena core OK: 8 side stages (normal damage), 8 legacy arenas, one-way ledges, embers, gates, buffered swaps and taps, 4 weapons, pull/burst, charge, juggle, training, bosses and reset.');

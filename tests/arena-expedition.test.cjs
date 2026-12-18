'use strict';
const assert=require('node:assert/strict');
const {create,missions}=require('../dist/arena-core.js');
const dt=1/120;
const simulate=(s,n,down={})=>{for(let i=0;i<n;i++)s.step(dt,{down})};
const live=s=>s.enemies.filter(e=>e.hp>0);
const ranged=e=>e.kind==='moth'||e.kind==='sniper';

for(let i=0;i<missions.length;i++){
  const regular=create(i,{advanced:true}),classic=create(i),hunt=create(i,{advanced:true,expedition:false});
  assert(regular.expedition&&!classic.expedition&&!hunt.expedition);
  assert.equal(hunt.bounds.right-hunt.bounds.left,classic.bounds.right-classic.bounds.left);
  assert.equal(regular.bounds.right-regular.bounds.left,regular.waves===2?75:109);
  assert(regular.platforms.length>=classic.platforms.length+regular.waves*3);
  assert(regular.platforms.every(l=>l.x-l.width/2>=regular.bounds.left&&l.x+l.width/2<=regular.bounds.right));
  assert.equal(regular.pack,1);assert.equal(regular.packs,2);assert.equal(live(regular).length,4);
  assert.equal(create(i,{advanced:true,training:true}).enemies.length,1);
}
// Reinforcements remain distinct and inside the current room, even at its edge.
for(const spot of ['left','middle','right']){
  const s=create(0,{advanced:true});
  s.player.x=spot==='middle'?0:s[spot];s.player.hp=6;s.enemies=[];
  simulate(s,45);assert.equal(s.gate,null);assert.equal(s.pack,1);
  simulate(s,30);assert.equal(s.pack,2);assert.equal(live(s).length,3);
  const xs=live(s).map(e=>e.x);
  assert.equal(xs.length,new Set(xs).size);
  assert(xs.every(x=>x>=s.left&&x<=s.right&&Math.abs(x-s.player.x)>=4));
  if(spot==='middle')assert(xs.some(x=>x<0)&&xs.some(x=>x>0));
  assert.equal(s.player.hp,7);
  s.enemies=[];simulate(s,2);assert.equal(s.gate,24);
  s.player.x=s.gate;simulate(s,60);
  assert.equal(s.wave,2);assert.equal(s.pack,1);assert.equal(s.gate,null);
  assert.equal(live(s).length,4);
}

// Exercise all the real stages with ordinary player damage, counting enemies
// and checking that the pressure budget allows only one wind/strike per role.
const totals=[];let sawRangedAndMelee=false,peak=0;
for(let i=0;i<missions.length;i++){
  const s=create(i,{advanced:true}),seen=new Set();let sawBoss=false;
  for(let f=0;f<120*95&&s.phase==='fight';f++){
    const living=live(s),target=living.reduce((a,b)=>!a||Math.abs(b.x-s.player.x)<Math.abs(a.x-s.player.x)?b:a,null);
    const down={};peak=Math.max(peak,living.length);
    for(const e of living){
      seen.add(e.id);assert(Number.isFinite(e.x)&&e.x>=s.left&&e.x<=s.right);
      if(e.kind==='boss'){sawBoss=true;assert.equal(living.length,1);}
    }
    const threat=living.filter(e=>e.mode==='wind'||e.mode==='strike');
    assert(threat.filter(ranged).length<=1);assert(threat.filter(e=>!ranged(e)).length<=1);
    sawRangedAndMelee ||= threat.length===2;
    if(target){if(Math.abs(target.x-s.player.x)>1.3)down[target.x>s.player.x?'right':'left']=true;down.attack=true;}
    else if(s.gate!==null)down.right=true;
    s.step(dt,{down});
  }
  assert.equal(s.phase,'clear','chapter '+(i+1));assert(s.player.hp>0);
  assert.equal(seen.size,s.kills);assert.equal(sawBoss,i===7);totals.push(s.kills);
}
assert(sawRangedAndMelee);
assert.equal(peak,6);
assert.deepEqual(totals,[15,23,24,15,24,24,26,9]);
console.log('Expedition OK: 8 cleared chapters, 75/109m layouts, paced and finite spawn packs up to '+peak+', solo boss, and '+totals.reduce((a,b)=>a+b,0)+' enemies.');

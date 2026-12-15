'use strict';
const assert=require('node:assert/strict');
const {create,advancedMoves:moves,missions,fusionNames}=require('../dist/arena-core.js');
const keys={J:'attack',U:'basic',I:'mana',O:'fusion',W:'up',S:'back',A:'left',D:'right',
 K:'jump',L:'dash',Q:'swap',T:'cycle',P:'signature',F:'special'};
function game(i=0,training=true){
 const s=create(i,{side:true,training,advanced:true}),p=s.player,fx=new Map(),moves=[],phases=new Set();
 function run(down={},frames=1){
   for(let f=0;f<frames;f++){
     s.step(1/120,{down});
     const m=p.advancedMove;
     if(m&&m.seq!==moves.at(-1)?.seq)moves.push(m);
     if(m)phases.add(m.phase);
     for(const e of s.effects)fx.set(e.id,e);
     assert(p.x>=s.left&&p.x<=s.right&&p.y>=0&&p.z===0);
     assert(p.mana>=0&&p.mana<=p.maxMana);
   }
 }
 function tap(chord,n=32){
   run(Object.fromEntries([...chord].map(k=>[keys[k],true])),Math.min(n,6));
   run({},n-6);
 }
 function route(text){for(const k of text.split(' '))tap(k);run({},80)}
 return {s,p,t:s.enemies[0],run,tap,route,moves,phases,events:()=>[...fx.values()]};
}
assert.equal(create().advanced,false);assert.equal(Object.keys(moves).length,18);
for(const d of Object.values(moves)){
 assert(d.hitbox.reach>0&&d.hitbox.height>0&&d.damage>0&&d.hitstun>0&&d.cost>=0);
 assert(d.cancel>d.startup&&d.cancel<d.duration);
 assert(d.beats.every(t=>t<d.active));
}
for(const [route,list,hits] of [
 ['J J J J','ground1 ground2 ground3 ground4',4],
 ['J J WJ K J J U','ground1 ground2 launcher air1 air2 basic',6],
 ['J J L J U I','ground1 ground2 ground3 basic mana',7],
 ['K J J WU WI','air1 air2 basicUp manaUp',5],
 ['J J O WO I','ground1 ground2 fusion fusionUp mana',9],
 ['SJ SJ SU O','sweep sweep basicDown fusion',5],
 ['J J U I','ground1 ground2 basic mana',6],
 ['K J J J','air1 air2 air3',3]
]){
 const g=game();g.route(route);
 assert.equal(g.moves.map(m=>m.id).join(' '),list,route);
 assert.equal(g.p.combo,hits,route);assert.equal(g.phases.size,3);
}
{
 const {s,p,run,tap,events}=game();
 tap('K',24);tap('K',25);tap('K',12);
 assert.equal(p.jumps,2);assert.deepEqual(events().filter(e=>e.kind==='hop').map(e=>e.jumps),[1,2]);
 run({},170);assert(p.grounded&&p.jumps===0);
 tap('J',13);tap('L',5);assert(p.dashLeft>0&&p.inv>0);
 assert(events().some(e=>e.kind==='dash'&&e.cancel));
 s.reset();run({attack:true},110);assert.equal(p.combo,4);
}
{
 const {p,run,t}=game();
 run({attack:true},5);assert.equal(p.advancedMove.phase,'startup');assert.equal(t.hp,60);
 run({},8);assert.equal(t.hp,59);
 run({},28);assert.equal(t.hp,59,'one hit per window');
 run({attack:true},2);run({up:true},12);assert.equal(p.lastAdvancedMove.id,'launcher');
}
{
 const {p,run,tap,events}=game();
 p.mana=2;tap('I');assert(p.manaDenied>0);assert(events().some(e=>e.kind==='denied'&&e.reason==='mana'));
 tap('U');assert(p.mana>9);p.mana=100;tap('WI',9);
 assert(p.mana>=75&&p.mana<76);
 run({},65);tap('O',50);tap('O',26);
 assert(events().some(e=>e.reason==='cooldown'));
}
for(const weapon of Object.keys(fusionNames))for(const [i,k] of ['O','WO','SO'].entries()){
 const g=game();g.run({[weapon]:true});g.tap(k,112);
 assert.equal(g.p.lastAdvancedMove.name,fusionNames[weapon][i]);assert(g.t.hp<60,weapon+' '+k);
 assert(g.events().some(e=>e.kind==='sigil'&&e.skill==='fusion'&&e.weapon===weapon));
}
{
 const g=game();g.p.boonDamage=2;g.p.mana=0;g.p.boonRegen=7;g.run({},120);
 assert(Math.abs(g.p.mana-10)<1e-6);g.tap('J');assert.equal(g.t.hp,58);
 g.tap('Q');g.tap('J');assert.equal(g.p.weapon,'gun');assert.equal(g.p.combo,2);
 g.s.reset();assert.equal(g.p.boonDamage,1);assert.equal(g.p.lastAdvancedMove,null);
}
for(const [route,id] of [['S DJ','quarter'],['S AJ','reverse'],['D DJ','rush'],['S DP','signature']]){
 const g=game();for(const tap of route.split(' '))g.tap(tap,12);
 assert.equal(g.p.motion?.id,id);assert.equal(g.moves.length,0);
}
let punish=false;
for(let i=0;i<missions.length;i++){
 const {s,p,run}=game(i,false);
 for(let f=0;f<120*90&&s.phase==='fight';f++){
   const t=s.enemies.filter(e=>e.hp>0).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];
   const down={};if(t){
     if(Math.abs(t.x-p.x)>1.3)down[t.x>p.x?'right':'left']=true;
     down.attack=true;
     if(t.exposed>0)punish=true;
   }else if(s.gate!==null)down.right=true;
   run(down);
 }
 assert.equal(s.phase,'clear','stage '+(i+1));assert(p.hp>0);
}
assert(punish,'heavy recovery window');
console.log('Advanced OK: 18 moves; 8 example routes; startup, active, recovery, cancels, double jump, MP, cooldown, 12 fusion variants, legacy inputs and 8 clears with normal damage.');

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../dist/arena-core.js');

test('direction response stays immediate while the rendered facing transitions in bounded steps',async()=>{
 const {bodyFacing,createBodyMotion}=await import('../dist/arena-motion-polish.js');
 const s=create(0,{advanced:true,training:true}),m=createBodyMotion();
 assert.equal(bodyFacing(m,s),1.21);
 s.step(1/120,{down:{left:true}});
 assert(s.player.vx<0&&Math.sin(s.player.yaw)<0);
 let prev=bodyFacing(m,s),mid=false,max=0;
 assert(prev>1.1);
 for(let k=0;k<20;k++){
  s.step(1/120,{down:{left:true}});
  const a=bodyFacing(m,s);
  assert(a<=prev+1e-8);max=Math.max(max,prev-a);mid ||= Math.abs(a)<.35;prev=a;
 }
 assert(mid&&max<.25&&prev< -1.20);
 const t=s.clock;
 assert.equal(bodyFacing(m,s),prev);assert.equal(s.clock,t);
});

test('renderer budget requires sustained load and uses hysteresis; hardware is unchanged',async()=>{
 const {renderBudget,adaptBudget,budgetScale}=await import('../dist/arena-motion-polish.js');
 const b=renderBudget();
 for(let k=0;k<29;k++)adaptBudget(b,21);
 assert.equal(b.tier,0,'do not flash between quality levels during a single hit');
 for(let k=0;k<40;k++)adaptBudget(b,21);
 assert.equal(b.tier,2);assert.equal(budgetScale(b.tier),.73);
 for(let k=0;k<100;k++)adaptBudget(b,6);
 assert.equal(b.tier,2,'brief clear lanes should not trigger a rebuild');
 for(let k=0;k<400;k++)adaptBudget(b,6);
 assert.equal(b.tier,0);
 for(let k=0;k<100;k++)adaptBudget(b,22,{hardware:true});
 assert.equal(b.tier,0);
});

test('the four weapon variants and three skill families draw bounded extra effects',async()=>{
 const {drawWeaponCrescendos}=await import('../dist/arena-weapon-fx.js');
 let path=[],draw=0,saved=0;
 const c={canvas:{width:1200,height:650},globalAlpha:1,save(){saved++},restore(){assert(saved-->0);this.globalAlpha=1},beginPath(){},closePath(){},
  moveTo(...a){assert(a.every(Number.isFinite));path.push(a)},lineTo(...a){assert(a.every(Number.isFinite));path.push(a)},
  ellipse(...a){assert(a.every(Number.isFinite));path.push(a)},fill(){draw++},stroke(){draw++}};
 const project=(x,y)=>[600+x*48,460-y*48];
 const samples=new Set();
 for(const weapon of ['sword','gun','chain','fist'])for(const skill of ['basic','fusion','signature']){
  const effect={weapon,kind:weapon==='gun'?'shot':weapon==='chain'?'chain':weapon==='fist'?'fist':'slash',
   skill:skill==='signature'?null:skill,motion:skill==='signature'?'signature':'reverse',life:.40,t:.11,beat:1,x:0,y:0,yaw:Math.PI/2};
  const s={advanced:true,effects:[{...effect,kind:'sigil'},effect]},start=draw;
  path=[];drawWeaponCrescendos(c,project,s,48,false,'back');drawWeaponCrescendos(c,project,s,48,false,'front');
  assert(path.length>8&&draw>start);
  if(skill==='fusion')samples.add(JSON.stringify(path));
 }
 assert.equal(samples.size,4,'identical presets do not count as variation');
 assert.equal(saved,0);
});

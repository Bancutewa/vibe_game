'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../dist/arena-core.js');
const P=(x,y)=>[420+x*42,480-y*42];
function recordingCanvas(){
 const stack=[],c={canvas:{width:840,height:550},globalAlpha:1,count:0,draw:0};
 c.save=()=>stack.push(c.globalAlpha);
 c.restore=()=>{assert(stack.length);c.globalAlpha=stack.pop()};
 for(const k of ['beginPath','closePath','moveTo','lineTo','ellipse','fillRect']){
  c[k]=(...args)=>{assert(args.every(Number.isFinite),k+' takes non-finite geometry');c.count++};
 }
 c.stroke=c.fill=()=>c.draw++;
 c.createRadialGradient=(...args)=>{assert(args.every(Number.isFinite));return {addColorStop(position){assert(position>=0&&position<=1)}}};
 c.snapshot=()=>{assert.equal(stack.length,0);return [c.draw,c.count]};
 return c;
}
test('mana VFX split charge and real impact into finite, expiring layers',async()=>{
 const {drawAnimeCast}=await import('../dist/arena-anime-fx.js');
 for(const [id,dir,cost,expected] of [['mana',null,20,3],['manaUp','up',25,2],['manaDown','back',25,3]]){
  const s=create(0,{side:true,advanced:true,training:true}), p=s.player;
  const aim={mana:true};if(dir)aim[dir]=true;
  const seen=new Set(),normal=recordingCanvas(),reduced=recordingCanvas();
  let charge=false,release=false,hit=false;
  for(let k=0;k<240;k++){
   s.step(1/120,{down:k===0?aim:{}});
   const move=p.advancedMove;
   if(move){assert.equal(move.id,id);assert.equal(move.cost,cost)}
   const before=normal.draw;
   for(const c of [normal,reduced])for(const layer of ['back','front'])
    drawAnimeCast(c,P,s,42,{layer,hand:P(p.x+.3,p.y+1),reduce:c===reduced});
   if(move?.phase==='startup'&&normal.draw>before)charge=true;
   for(const fx of s.effects){
    if(fx.beat&&fx.advanced===id){seen.add(fx.beat);if(normal.draw>before)release=true}
    if(fx.kind==='impact'&&fx.spell===id)hit=true;
   }
  }
  assert(charge&&release&&hit,id);
  assert.equal(seen.size,expected,id);
  assert(normal.snapshot()[0]>reduced.snapshot()[0]);
  const last=normal.draw;
  drawAnimeCast(normal,P,s,42,{layer:'front'});
  assert.equal(normal.draw,last,'old spell visuals must expire');
 }
});

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../dist/arena-core.js');

test('real attacks emit bounded depth meshes in world coordinates; disabling FX hides the pool',async()=>{
 const {volumePass}=await import('../dist/arena-volume-fx.js');
 const {Scene,Vector3}=await import('../dist/vendor/three.module.min.js');
 const root=new Scene(),v=volumePass(root);
 const directions=[null,'up','back'];
 let total=0;
 for(const weapon of ['sword','gun','chain','fist'])for(const dir of directions){
  const s=create(0,{advanced:true,side:true,training:true});
  s.step(1/120,{pressed:{[weapon]:true}});
  s.step(1/120,{pressed:{mana:true,...(dir?{[dir]:true}:{})}});
  let peak=0,zDepth=false,impact=false;
  for(let i=0;i<150;i++){
   s.step(1/120,{});
   const draw=v.update(s,{hand:new Vector3(s.player.x+.41,s.player.y+1,.22)});
   for(const n of v.pass.children)if(n.visible){
    const a=[...n.position.toArray(),...n.scale.toArray(),...n.quaternion.toArray()];
    assert(a.every(Number.isFinite));
    assert(n.material.depthTest&&n.material.depthWrite&&n.geometry.attributes.normal);
    if(Math.abs(n.position.z)>.27)zDepth=true;
   }
   peak=Math.max(peak,v.visibleCount);assert(v.visibleCount<=66);
   if(s.effects.some(f=>f.kind==='impact'&&f.artWeapon===weapon)&&v.visibleCount)impact=true;
   total+=draw.size;
  }
  assert(peak>=5&&zDepth,weapon+' '+dir+' has substantive world depth');
  assert(impact,weapon+' '+dir+' preserves actual impact');
  v.update(s,{enabled:false});
  assert(!v.pass.visible&&v.visibleCount===0);
 }
 assert(total>20,'multiple skills render and track actual traveling packets');
 assert(v.pass.children.length<205,'bounded reusable mesh pools');
});

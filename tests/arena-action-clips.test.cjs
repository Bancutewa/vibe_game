'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {weaponArts}=require('../dist/arena-core.js');

test('all weapon clips animate the actual Heliac rig on its simulated contact and remain finite',async()=>{
 const {actionClip}=await import('../dist/arena-action-clips.js');
 const {GLTFLoader}=await import('../dist/vendor/GLTFLoader.js');
 const {Vector3}=await import('../dist/vendor/three.module.min.js');
 const file=fs.readFileSync(__dirname+'/../dist/assets/hunter.glb');
 const {scene}=await new Promise((yes,no)=>new GLTFLoader().parse(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'',yes,no));
 const scratch=new Vector3(),lead=new Vector3(),heel=new Vector3(),body=new Vector3(),shapes=new Set();
 for(const [weapon,arts] of Object.entries(weaponArts))for(const [id,d] of Object.entries(arts)){
  const dir=id.endsWith('Up')?'up':id.endsWith('Down')?'down':'neutral';
  const kind=id.replace(/(Up|Down)$/,'');
  const read=(age,facing=1,grounded=true)=>{
   const obj=scene.clone(),n={};
   obj.traverse(o=>{n[o.name]=o});n.base=n.Body.position.y;
   obj.rotation.y=facing*1.21;
   const p={hp:8,x:0,grounded,advancedMove:{weapon,kind,id,dir,age,facing,originX:0,startup:d.startup,activeTime:d.active,duration:d.duration,beats:d.beats}};
   const clip=actionClip(obj,n,p,()=>{},null,null,false);
   assert(clip?.hand);
   obj.traverse(o=>assert(o.quaternion.toArray().every(Number.isFinite),id+' / '+o.name));
   const hand=clip.hand.getWorldPosition(lead).clone(),hip=n.Body.getWorldPosition(body).clone();
   const floor=n.ShinR.localToWorld(heel.set(-.036,-.394,.055)).y;
   return {hand,hip,floor,arm:n.ArmR.getWorldPosition(scratch).clone()};
  };
  const anticipation=read(d.startup*.58),release=read(d.startup+.009),late=read(d.startup+.66*d.active);
  const left=read(d.startup+.009,-1);
  assert(anticipation.hand.distanceTo(release.hand)>(weapon==='gun'?.30:.46),id+' swings its lead hand');
  assert(anticipation.hip.distanceTo(release.hip)>.28,id+' transfers body weight');
  assert(release.hand.distanceTo(late.hand)>.15,id+' keeps moving after contact');
  assert(release.floor>-.06&&release.floor<.16,id+' has a braced back foot');
  assert(Math.abs(left.hand.y-release.hand.y)<1e-7,id+' releases at the same height both ways');
  assert(read(d.startup+.022,1,false).hand.length()>0);
  if(id==='mana')shapes.add(release.hand.toArray().map(x=>x.toFixed(3)).join(','));
 }
 assert.equal(shapes.size,4);
});

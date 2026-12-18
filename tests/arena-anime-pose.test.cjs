'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const {create,advancedMoves}=require('../dist/arena-core.js');

test('anime mana poses extend the actual Heliac palms, keep feet planted, and respect both facings',async()=>{
  const {GLTFLoader}=await import('../dist/vendor/GLTFLoader.js');
  const {Vector3}=await import('../dist/vendor/three.module.min.js');
  const {applyAnimeCastPose,animeCastHand,animeCastPoseSample}=await import('../dist/arena-anime-pose.js');
  const glb=fs.readFileSync(path.resolve(__dirname,'../dist/assets/hunter.glb'));
  const bytes=glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength);
  const {scene}=await new Promise((yes,no)=>new GLTFLoader().parse(bytes,'',yes,no));

  function pose(id,age,face=1,options={}){
    const obj=scene.clone(),rig={};
    obj.traverse(o=>{rig[o.name]=o});
    rig.base=rig.Body.position.y;
    obj.rotation.y=face*1.21;
    const d=advancedMoves[id];
    const p={hp:8,pose:'charged',grounded:!options.air,
      advancedMove:{kind:options.kind||'mana',id,age,startup:d?.startup,activeTime:d?.active,duration:d?.duration}};
    const applied=applyAnimeCastPose(rig,p,!!options.reduced);
    const hand=animeCastHand(rig,p),right=rig.GloveR.getWorldPosition(new Vector3()),left=rig.GloveL.getWorldPosition(new Vector3());
    obj.traverse(o=>assert(o.quaternion.toArray().every(Number.isFinite),o.name));
    return {applied,rig,hand,right,left,p};
  }
  const load=pose('mana',.066),fire=pose('mana',.128),fireL=pose('mana',.128,-1);
  assert(load.applied&&fire.applied);
  assert(fire.hand.x-load.hand.x>.40,'held spell becomes a real forward extension');
  assert(fire.hand.x>.48&&fireL.hand.x<-.45,'palms point in the current facing direction');
  assert(Math.abs(fire.hand.y-fireL.hand.y)<1e-6);
  assert.equal(fire.rig.Sword.visible,false);
  assert.equal(fire.rig.Pistol.visible,false);
  const upLoad=pose('manaUp',.075),upFire=pose('manaUp',.149);
  assert(upFire.hand.y-upLoad.hand.y>.80,'ascending palm is substantially higher');
  assert(upFire.hand.distanceTo(upFire.right)<1e-7,'rising anchor is the leading palm');

  const lowLoad=pose('manaDown',.080),lowFire=pose('manaDown',.163);
  assert(lowFire.right.distanceTo(lowFire.left)-lowLoad.right.distanceTo(lowLoad.left)>.46,'release opens both arms');
  assert(lowFire.hand.y<.8,'radial spell visibly lands below the chest');
  const ground=lowFire.rig.ShinL.localToWorld(new Vector3(.036,-.394,.055)).y;
  assert(ground>-.035&&ground<.085,'crouch plants the foot on the floor');

  const settle=pose('mana',advancedMoves.mana.duration-.001);
  assert(settle.rig.Sword.visible,'the weapon can return as the cast finishes');
  assert(!pose('ground1',.1,1,{kind:'attack'}).applied,'normal attacks remain untouched');
  const slight=pose('mana',.122,1,{air:true,reduced:true});
  assert(slight.hand.toArray().every(Number.isFinite),'aerial/reduced-motion path');
  assert.deepEqual(animeCastPoseSample(fire.p.advancedMove),animeCastPoseSample(fire.p.advancedMove),
    'same simulation time is stable across hit-stop renders');
});

test('the original directional input still yields the mana choreography identifiers',()=>{
  for(const [hold,id] of [[{},'mana'],[{up:true},'manaUp'],[{back:true},'manaDown']]){
    const s=create(0,{side:true,advanced:true,training:true});
    for(let n=0;n<8;n++)s.step(1/120,{down:{...hold,mana:n===0}});
    assert.equal(s.player.lastAdvancedMove.id,id);
  }
});

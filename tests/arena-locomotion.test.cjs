'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const {create}=require('../dist/arena-core.js');

const assets=(async()=>{
  const {GLTFLoader}=await import('../dist/vendor/GLTFLoader.js');
  const {Vector3}=await import('../dist/vendor/three.module.min.js');
  const motion=await import('../dist/arena-locomotion.js');
  const file=fs.readFileSync(path.resolve(__dirname,'../dist/assets/hunter.glb'));
  const bytes=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength);
  const {scene}=await new Promise((resolve,reject)=>new GLTFLoader().parse(bytes,'',resolve,reject));
  return {scene,Vector3,...motion};
})();

async function harness(opts={}){
  const {scene,Vector3,createLocomotion,applyLocomotion}=await assets;
  const s=create(0,{side:true,advanced:true,training:true,...opts});
  const p=s.player;
  const obj=scene.clone(),n={};
  obj.traverse(o=>{n[o.name]=o});
  const basePose=['Body','Head','ArmR','ArmL','ForearmR','ForearmL','LegR','LegL','ShinR','ShinL','TailR','TailL'];
  const base=basePose.map(k=>n[k].quaternion.clone());
  n.base=n.Body.position.y;
  const g=createLocomotion();
  function frame(){
    obj.position.set(p.x,p.y,p.z);
    obj.rotation.y=Math.sin(p.yaw)<0?-1.21:1.21;
    n.Body.position.y=n.base;
    basePose.forEach((k,i)=>n[k].quaternion.copy(base[i]));
    const snap=JSON.stringify({x:p.x,y:p.y,z:p.z,yaw:p.yaw,pose:p.pose,move:p.advancedMove,vel:p.vx});
    const planted=applyLocomotion(g,obj,n,s);
    assert.equal(JSON.stringify({x:p.x,y:p.y,z:p.z,yaw:p.yaw,pose:p.pose,move:p.advancedMove,vel:p.vx}),snap);
    const feet=[n.ShinR.localToWorld(new Vector3(-.036,-.394,.055)),
      n.ShinL.localToWorld(new Vector3(.036,-.394,.055))];
    for(const k of basePose)assert(n[k].quaternion.toArray().every(Number.isFinite),k);
    return {feet,planted,x:p.x,mode:g.mode,plant:[...g.plant],hip:n.Body.position.y,pitch:n.Body.rotation.x};
  }
  function step(down={}){
    s.step(1/120,{down});
    return frame();
  }
  return {s,p,g,n,step,frame};
}

test('distance-driven gait plants the actual GLB boots in world-space going both directions',async t=>{
  for(const [training,dir] of [[true,'left'],[true,'right'],[false,'left'],[false,'right']]){
    const {step,frame,n,p}=await harness({training});
    if(!training)p.x=-10;
    let prior=frame(),count=0,maxSlip=0,maxError=0,maxSwing=0,maxKnee=0,firstPlant=-1;
    for(let i=0;i<132;i++){
      const curr=step({[dir]:true});
      for(let boot=0;boot<2;boot++){
        if(i>35&&curr.plant[boot]){
          if(firstPlant<0)firstPlant=i;
          count++;
          maxError=Math.max(maxError,Math.abs(.022-curr.feet[boot].y));
          if(prior.plant[boot])maxSlip=Math.max(maxSlip,
            Math.abs(curr.feet[boot].x-prior.feet[boot].x));
        }else if(i>35)maxSwing=Math.max(maxSwing,curr.feet[boot].y);
      }
      maxKnee=Math.max(maxKnee,Math.abs(n.ShinL.rotation.x));
      prior=curr;
    }
    assert(count>45&&firstPlant>=0,dir+' has a regular stance');
    t.diagnostic((training?'training':'expedition')+' '+dir+': '+maxSlip.toFixed(5)+' max horizontal slip/frame, '+maxError.toFixed(5)+' max floor height error');
    assert(maxSlip<.012,dir+' boot slip = '+maxSlip);
    assert(maxError<.016,dir+' contact error = '+maxError);

    assert(maxSwing>.255&&maxKnee>.55,dir+' clearly bends and lifts');
  }
});

test('release finishes the footstep and brakes the torso, then returns to guard',async()=>{
  const {step,frame,g,n}=await harness();
  const original=frame();
  let run;
  for(let i=0;i<90;i++)run=step({right:true});
  assert(run.hip<original.hip-.08);
  const stop=[];
  for(let i=0;i<45;i++)stop.push(step());
  const which=g.stopFoot;
  assert.equal(stop[0].mode,'stand');
  assert(stop[5].pitch<run.pitch-.20,'upper body checks momentum then recovers');
  assert(stop[5].hip<stop.at(-1).hip-.06,'weight compresses');
  assert(stop.every(f=>f.x===run.x),'character cannot drift while stopping');
  assert(Math.abs(stop[2].feet[which].x-stop[8].feet[which].x)<.011,'first contact continues straight through the stop');
  assert(Math.abs(stop.at(-1).feet[0].y-.022)<.056,'ready guard returns to the ground');
  const snapshot=n.LegR.quaternion.toArray();
  frame();
  assert.deepEqual(n.LegR.quaternion.toArray(),snapshot,'held simulation time is stable');
});

test('a jump has ascent/descent poses, lands into compression, and leaves attack logic alone',async()=>{
  const {step,frame,n,p}=await harness();
  frame();step({jump:true});
  assert(!p.grounded&&p.vy>0);
  const up=n.LegR.rotation.x;
  for(let i=0;i<125&&!p.grounded&&p.vy>=-.8;i++)step();
  assert(!p.grounded&&p.vy<0);
  assert(Math.abs(n.LegR.rotation.x-up)>.25,'descent is not the ascent pose');
  let landed=0;
  while(!p.grounded&&landed++<140)step();
  assert(p.grounded);
  let depth=0;
  for(let i=0;i<16;i++)depth=Math.max(depth,n.base-step().hip);
  assert(depth>.1,'landing compresses before recovering');
  let input;for(let i=0;i<5;i++)input=step({attack:true});
  assert(p.advancedMove);
  assert.equal(input.planted,false);
  assert.equal(input.mode,'attack');
});

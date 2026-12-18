'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');

async function load(){
  const {GLTFLoader}=await import('../dist/vendor/GLTFLoader.js');
  const {bindHeroSkin}=await import('../dist/arena-hero-skin.js');
  const raw=fs.readFileSync(path.join(__dirname,'../dist/assets/hunter.glb'));
  const bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  const {scene}=await new Promise((resolve,reject)=>new GLTFLoader().parse(bytes,'',resolve,reject));
  const rig={}; scene.traverse(o=>{rig[o.name]=o;});
  return {scene,rig,bindHeroSkin};
}
const pos=mesh=>mesh.geometry.getAttribute('position');
const normal=mesh=>mesh.geometry.getAttribute('normal');
function changes(mesh,base){
  const a=pos(mesh).array, moved=[];
  for(let i=0;i<a.length;i+=3){
    const distance=Math.hypot(a[i]-base[i],a[i+1]-base[i+1],a[i+2]-base[i+2]);
    assert(Number.isFinite(distance),mesh.name+' positions must stay finite');
    if(distance>1e-6) moved.push({index:i,distance});
  }
  return {moved,max:Math.max(0,...moved.map(change=>change.distance))};
}

test('real Heliac geometry bends at elbows, knees and coat hem without altering the rigid costume or asset',async()=>{
  const {scene,rig,bindHeroSkin}=await load();
  const deform=['ArmL','ForearmL','LegR','ShinR','TailL','TailR'];
  const rigid=['Body','Head','GloveL','GloveR','Pistol','Sword','Crescent'];
  const originals=Object.fromEntries([...deform,...rigid].map(name=>[name,rig[name].geometry]));
  const baseline=Object.fromEntries(deform.map(name=>[name,[pos(rig[name]).array.slice(),normal(rig[name]).array.slice()]]));
  const controller=bindHeroSkin(scene,rig);
  assert(controller);
  assert.equal(bindHeroSkin(scene,rig),controller,'same hero is not bound twice');
  assert.equal(controller.stats.jointCount,4);
  assert.equal(controller.stats.clothCount,2);
  assert(controller.stats.weightedVertices>2000);
  controller.update();
  for(const name of deform) assert.equal(changes(rig[name],baseline[name][0]).moved.length,0);
  const liners=[];
  scene.traverse(o=>{if(o.name.startsWith('HeliacJointFabric_'))liners.push(o);});
  assert.equal(liners.length,4);
  assert(liners.every(o=>!o.visible),'armor seams look exactly as authored in rest pose');

  rig.ForearmL.rotation.x=1.10;rig.ShinR.rotation.x=-1.25;
  rig.TailL.rotation.x=.46;rig.TailL.rotation.z=.22;rig.TailR.rotation.x=.37;
  controller.update();
  for(const name of deform){
    const data=changes(rig[name],baseline[name][0]),n=normal(rig[name]).array;
    assert(data.moved.length>80,name+' must have real, visible vertex motion');
    assert(data.max>.018,name+' motion must extend beyond rounding or overlays');
    assert(data.moved.length<pos(rig[name]).count,name+' must keep its rigid ends/anchor');
    assert.deepEqual(originals[name].getAttribute('position').array,baseline[name][0],name+' source geometry unchanged');
    for(const {index:i} of data.moved) assert(Math.abs(1-Math.hypot(n[i],n[i+1],n[i+2]))<.0015,name+' normal must remain normalized');
  }
  for(const name of rigid) assert.equal(rig[name].geometry,originals[name],name+' must remain rigid and original');
  const armL=liners.find(mesh=>mesh.name.endsWith('ArmL'));
  assert(armL.visible&&armL.geometry.index.count>0&&pos(armL).array.every(Number.isFinite));
  assert(armL.geometry.getAttribute('color').array.every(Number.isFinite),'software triangle renderer has ordinary color attributes');
  assert(liners.find(mesh=>mesh.name.endsWith('LegR')).visible);
  assert(!liners.find(mesh=>mesh.name.endsWith('ArmR')).visible);
  const v=pos(rig.ArmL).version,cl=pos(rig.TailL).version;
  controller.update();
  assert.equal(pos(rig.ArmL).version,v,'rendering an unchanged pose does not upload again');
  assert.equal(pos(rig.TailL).version,cl);
  const swing=changes(rig.TailL,baseline.TailL[0]).max;
  controller.update(true);
  const reduced=changes(rig.TailL,baseline.TailL[0]).max;
  assert(reduced>0&&reduced<swing*.79,'reduced motion softens coat follow-through without freezing the hunter');
  assert.equal(pos(rig.ArmL).version,v,'reduced motion does not remove primary character articulation');

  controller.restore();
  for(const name of deform){
    assert.deepEqual(pos(rig[name]).array,baseline[name][0],name+' old comparison positions');
    assert.deepEqual(normal(rig[name]).array,baseline[name][1],name+' old comparison normals');
  }
  assert(liners.every(o=>!o.visible));
  const restored=pos(rig.ArmL).version;
  controller.restore();
  assert.equal(pos(rig.ArmL).version,restored,'old renderer path does not repeat neutral upload');
  controller.update();
  assert(changes(rig.ArmL,baseline.ArmL[0]).max>.018,'switching back to the new renderer restores articulation');
});

test('unrecognized costumes opt out without buffer changes',async()=>{
  const {scene,rig,bindHeroSkin}=await load();
  const shape=rig.ArmL.geometry;
  delete rig.ShinR;
  assert.equal(bindHeroSkin(scene,rig),null);
  assert.equal(rig.ArmL.geometry,shape);
  let overlays=0;scene.traverse(o=>{if(o.name.startsWith('HeliacJointFabric_'))overlays++;});
  assert.equal(overlays,0);
});

test('CPU renderer shows the deforming surface, and classic mode restores the identical frame',async()=>{
  const {scene,rig,bindHeroSkin}=await load();
  const {OrthographicCamera}=await import('../dist/vendor/three.module.min.js');
  const {software}=await import('../dist/arena-fallback.js');
  const skin=bindHeroSkin(scene,rig);
  const camera=new OrthographicCamera(-1.98,1.98,2.12,-.22,.05,30);
  camera.position.set(0,0,7);
  const canvas={getContext:()=>({
    createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4),width,height}),
    putImageData:image=>{canvas.frame=image.data.slice();}
  })};
  const renderer=software(canvas);
  renderer.setSize(540,320);
  scene.rotation.y=.86;
  rig.ForearmL.rotation.x=1.19;rig.ForearmL.rotation.z=-.46;
  rig.ShinR.rotation.x=-1.25;rig.TailL.rotation.x=.55;rig.TailL.rotation.z=.27;
  renderer.render(scene,camera);
  const classic=canvas.frame;
  skin.update();
  renderer.render(scene,camera);
  const smooth=canvas.frame;
  let altered=0,opaqueClassic=0,opaqueSmooth=0;
  for(let i=0;i<classic.length;i+=4){
    if(classic[i+3]) opaqueClassic++;
    if(smooth[i+3]) opaqueSmooth++;
    if(classic[i]!==smooth[i]||classic[i+1]!==smooth[i+1]||
       classic[i+2]!==smooth[i+2]||classic[i+3]!==smooth[i+3]) altered++;
  }
  assert(opaqueClassic>9000&&opaqueSmooth>9000,'both paths render the real hunter');
  assert(opaqueSmooth/opaqueClassic>.93&&opaqueSmooth/opaqueClassic<1.07,'character scale and silhouette area preserved');
  assert(altered>180&&altered<opaqueClassic*.44,'both paths differ visibly at localized animated surfaces');
  skin.restore();
  renderer.render(scene,camera);
  assert.deepEqual(canvas.frame,classic,'same pose has the identical pixel output after restoring classic geometry');
});

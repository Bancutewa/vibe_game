'use strict';
const assert=require('node:assert/strict');
const {readFileSync,existsSync}=require('node:fs');
const {resolve,dirname}=require('node:path');
const root=resolve(__dirname,'../dist');
const read=(p)=>readFileSync(resolve(root,p),'utf8');
for(const page of ['index.html','classic/index.html','thien-lo.html','motion-lab.html']){
  const html=read(page), prior=new Set();
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)){assert(!prior.has(id),page+' duplicate '+id);prior.add(id)}
  for(const [,ref] of html.matchAll(/\b(?:src|href)="([^"]+)"/g)){
    if(/^([a-z]+:|#)/i.test(ref))continue;
    const path=ref.split(/[?#]/)[0];
    assert(existsSync(path.startsWith('/')?resolve(root,path.slice(1)):resolve(root,dirname(page),path)),page+' missing '+ref);
  }
}
for(const p of ['assets/hunter.glb','classic/assets/hunter.glb']){
  const buf=readFileSync(resolve(root,p));
  assert.equal(buf.toString('ascii',0,4),'glTF');
  assert.equal(buf.readUInt32LE(4),2);
  assert.equal(buf.readUInt32LE(8),buf.length);
  const gltf=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
  for(const name of ['Body','Head','ArmL','ForearmL','Pistol','ArmR','ForearmR','Sword','LegL','ShinL','LegR','ShinR','TailL','TailR'])
    assert(gltf.nodes.some(node=>node.name===name),p+' lacks '+name);
  if(p==='assets/hunter.glb'){
    for(const [name,parent] of [['GloveL','ForearmL'],['GloveR','ForearmR'],['Crescent','ForearmR']]){
      const idx=gltf.nodes.findIndex(node=>node.name===name);
      assert(idx>=0&&gltf.nodes[idx].mesh>=0,'required weapon mesh '+name);
      assert(gltf.nodes.find(node=>node.name===parent)?.children?.includes(idx),name+' not attached to '+parent);
    }
  }
  assert(buf.length<2*1024*1024,p+' goes over runtime model budget');
}
const wave=readFileSync(resolve(root,'assets/audio/cues.wav'));
assert.equal(wave.toString('ascii',0,4),'RIFF');
assert.equal(wave.toString('ascii',36,40),'data');
const rate=wave.readUInt32LE(28), lastSecond=wave.readUInt32LE(40)/rate;
const cues=JSON.parse(read('assets/audio/cues.json'));
for(const k of ['slash','shot','chain','pull','fist','burst','arc','rail','reap','quake','blocked','shattered','defeat','step','hop','land','ember','gate','clear','loss','draft'])
  assert(cues[k],k+' missing cue');
let last=0;
for(const [k,[start,length]] of Object.entries(cues)){
  assert(start>=last&&length>0&&start+length<=lastSecond,k+' invalid cue');
  assert(wave.subarray(44+Math.round(start*rate),44+Math.round((start+length)*rate)).some(x=>x!==0),k+' silent cue');
  last=start+length;
}
const classic=require('../dist/classic/arena-core.js').create();
for(let n=0;n<240;n++)classic.step(1/120,{down:{forward:true}});
assert(classic.player.z<-1,'classic must retain 3D arena controls');
console.log('Release assets: links, 2 GLBs, '+Object.keys(cues).length+' audio cues, classic arena');

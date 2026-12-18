'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');

const methods=['beginPath','closePath','moveTo','lineTo','quadraticCurveTo',
 'bezierCurveTo','fill','stroke','fillRect','ellipse','drawImage','rotate','translate'];
function gradient(args,draw) {
 for(const a of args)assert(Number.isFinite(a));
 if(args.length===6)assert(args[2]>=0&&args[5]>=0);
 return {addColorStop(t,color){assert(t>=0&&t<=1);assert.match(color,/^#[0-9a-f]{6}([0-9a-f]{2})?$/i);draw.push(['stop',t,color])}};
}
function context(){
 const draw=[], saved=[], c={draw,globalAlpha:1,save(){saved.push(this.globalAlpha)},restore(){assert(saved.length>0);this.globalAlpha=saved.pop()},
  createLinearGradient(...args){return gradient(args,draw)},createRadialGradient(...args){return gradient(args,draw)}};
 for(const method of methods)c[method]=(...args)=>{
  for(const a of args)if(typeof a==='number')assert(Number.isFinite(a));
  draw.push([method,...args.map(a=>typeof a==='object'?'bitmap':a)]);
 };
 return c;
}
const P=(x,y)=>[x*45+640,512-y*45], state={bounds:{left:-45,right:60}}, day={w:1280,h:720,base:512,index:0,x:0,unit:45,t:2.5,reduced:false,lite:false};

test('regional brushwork is cast from finite, distinct, world-aligned geometry',async()=>{
 const {washWorld,drawLandmarks}=await import('../dist/arena-world-art.js');
 const previous=global.OffscreenCanvas;
 let stamps=0;
 global.OffscreenCanvas=class {constructor(){stamps++}getContext(){return context()}};
 try{
  const geometry=new Set();
  for(let index=0;index<8;index++){
   const params={...day,index};
   const c=context();
   washWorld(c,params);
   assert(c.draw.some(o=>o[0]==='drawImage'),'a matte brush is used');
   c.draw.length=0;
   drawLandmarks(c,P,state,params);
   geometry.add(JSON.stringify(c.draw.filter(o=>o[0]==='lineTo'||o[0]==='bezierCurveTo')));
   assert.equal(c.globalAlpha,1);
  }
  assert.equal(geometry.size,8);
  const c=context();
  washWorld(c,day);
  assert.equal(stamps,8,'one reusable fog stamp is painted per district');
 }finally{if(previous===undefined)delete global.OffscreenCanvas;else global.OffscreenCanvas=previous}
});

test('the weather can stop without moving walkable platform boundaries',async()=>{
 const {drawLandmarks,paintPlatform}=await import('../dist/arena-world-art.js');
 const frozen={...day,index:2,reduced:true,lite:true};
 const a=context(),b=context(),moving=context();
 drawLandmarks(a,P,state,frozen);
 drawLandmarks(b,P,state,{...frozen,t:7});
 assert.deepEqual(a.draw,b.draw);
 drawLandmarks(moving,P,state,{...frozen,t:7,reduced:false});
 assert.notDeepEqual(a.draw,moving.draw);
 const p={x:1.6,width:3.8,y:2.62,ember:true},original=structuredClone(p);
 const c=context(),other=context();
 paintPlatform(c,P,p,2,1,true,false);paintPlatform(other,P,p,2,4,true,false);
 assert.deepEqual(c.draw,other.draw,'reduced motion also holds climb marker still');
 assert.deepEqual(p,original);
 const [x,y]=P(p.x-p.width/2,p.y),[x2]=P(p.x+p.width/2,p.y);
 assert(c.draw.some(([k,u,v],i)=>k==='moveTo'&&u===x&&v===y&&c.draw[i+1][0]==='lineTo'
  &&c.draw[i+1][1]===x2&&c.draw[i+1][2]===y),'stone face starts at true walking elevation');
});

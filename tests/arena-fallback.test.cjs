// Exercise the software rasterizer without requiring native graphics or a display.
'use strict';
const assert=require('node:assert/strict');
(async()=>{
 const T=await import('../dist/vendor/three.module.min.js');
 const {software}=await import('../dist/arena-fallback.js');
 const canvas={width:0,height:0,area:0,fb:null,getContext(){
  return {createImageData:(w,h)=>{
   this.fb=new Uint8ClampedArray(w*h*4);
   return {data:new Uint8ClampedArray(w*h*4),width:w,height:h};
  },putImageData:({data,width},_x,_y,x,y,w,h)=>{
   assert(x>=0&&y>=0&&x+w<=width&&y+h<=this.height);
   this.area=w*h;
   for(let iy=y;iy<y+h;iy++){
    const from=4*(iy*width+x),to=from+4*w;
    this.fb.set(data.subarray(from,to),from);
   }
  }};
 }};
 const renderer=software(canvas),view=new T.OrthographicCamera(-8,8,4,-4,.1,60);
 view.position.set(0,0,18);
 const scene=new T.Scene(),box=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0xbb3322}));
 const blue=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0x2233bb}));
 scene.add(box,blue); blue.position.z=-1;
 renderer.setSize(640,320);
 const read=(x,y)=>Array.from(canvas.fb.slice((640*y+x)*4,(640*y+x)*4+4));
 renderer.render(scene,view);
 const red=read(320,160);
 assert(red[0]>red[2]&&red[3]===255);
 assert(canvas.area<.03*640*320,'only pushes a player-sized region');
 box.position.x=3; renderer.render(scene,view);
 const rgb=read(320,160);
 assert(rgb[0]<rgb[2]&&rgb[3]===255,'previous depth must clear');
 assert.equal(read(440,160)[3],255);
 box.visible=false;blue.visible=false;renderer.render(scene,view);
 assert.equal(read(440,160)[3],0);assert.equal(read(320,160)[3],0);
 renderer.setSize(480,240);renderer.render(scene,view);assert(!canvas.fb.some(Boolean));
 box.visible=true;box.position.x=0;renderer.render(scene,view);
 assert(canvas.fb.some(Boolean));
 console.log('CPU rasterizer: small dirty writes, depth ordering, movement, disappearance and resize.');
})().catch(e=>{console.error(e);process.exitCode=1});

// Small CPU triangle rasterizer. Uses the exact same articulated meshes/materials and
// view-projection matrix as the hardware path; only the lit shading is approximated.
import {Matrix4,Matrix3} from './vendor/three.module.min.js';
export function software(canvas){
 const ctx=canvas.getContext('2d',{alpha:true}),m=new Matrix4(),pv=new Matrix4(),normal=new Matrix3();
 let depth,pixels,words,img,W=0,H=0,previous=null;
 let minX=0,minY=0,maxX=-1,maxY=-1;
 const packed=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
 const cache=new WeakMap();
 const lut=Uint8Array.from({length:2048},(_,i)=>Math.min(255,255*Math.pow(i/1024,1/2.2)));
 function draw(n){
  if(!n.visible||!n.isMesh||!n.geometry.attributes.position)return;
  const geo=n.geometry,attr=geo.attributes,pos=attr.position,index=geo.index?.array,clr=attr.color,nor=attr.normal,col=n.material.color;
  let c=cache.get(geo);
  if(!c){
    let len=pos.count;
    c={x:new Float32Array(len),y:new Float32Array(len),z:new Float32Array(len),l:new Float32Array(len)};
    cache.set(geo,c);
  }
  const {x,y,z,l}=c,A=m.multiplyMatrices(pv,n.matrixWorld).elements,B=normal.getNormalMatrix(n.matrixWorld).elements;
  for(let i=0;i<pos.count;i++){
    let a=pos.getX(i),b=pos.getY(i),d=pos.getZ(i);
    const inv=1/(A[3]*a+A[7]*b+A[11]*d+A[15]);
    x[i]=(1+(A[0]*a+A[4]*b+A[8]*d+A[12])*inv)*W*.5;
    y[i]=(1-(A[1]*a+A[5]*b+A[9]*d+A[13])*inv)*H*.5;
    z[i]=(A[2]*a+A[6]*b+A[10]*d+A[14])*inv;
    if(!nor){l[i]=1;continue}
    a=nor.getX(i);b=nor.getY(i);d=nor.getZ(i);
    const nx=B[0]*a+B[3]*b+B[6]*d,ny=B[1]*a+B[4]*b+B[7]*d,nz=B[2]*a+B[5]*b+B[8]*d;
    l[i]=.56+.64*Math.max(0,(-nx*.46+ny*.71+nz*.52)/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1));
  }
  const emiss=n.material.emissive,gl=n.material.emissiveIntensity||0,er=(emiss?.r||0)*gl,eg=(emiss?.g||0)*gl,eb=(emiss?.b||0)*gl;
  for(let j=0;j<(index?.length||pos.count);j+=3){
    const i=index?index[j]:j,k=index?index[j+1]:j+1,h=index?index[j+2]:j+2;
    const ax=x[i],ay=y[i],bx=x[k],by=y[k],cx=x[h],cy=y[h];
    const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),right=Math.min(W-1,Math.floor(Math.max(ax,bx,cx)-.5)),top=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),bottom=Math.min(H-1,Math.floor(Math.max(ay,by,cy)-.5));
    if(left>right||top>bottom)continue;
    const dx=bx-ax,dy=by-ay,ex=cx-ax,ey=cy-ay,det=dx*ey-dy*ex;
    if(Math.abs(det)<.0001)continue;
    if(left<minX)minX=left;if(top<minY)minY=top;if(right>maxX)maxX=right;if(bottom>maxY)maxY=bottom;
    const inv=1/det,du=ey*inv,dv=-dy*inv;
    const light=(l[i]+l[k]+l[h])/3;
    const red=lut[Math.min(2047,1024*(col.r*(clr?clr.getX(i):1)*light+er))|0],green=lut[Math.min(2047,1024*(col.g*(clr?clr.getY(i):1)*light+eg))|0],blue=lut[Math.min(2047,1024*(col.b*(clr?clr.getZ(i):1)*light+eb))|0];
    const rgba=(255<<24)|(blue<<16)|(green<<8)|red,az=z[i],bz=z[k]-az,cz=z[h]-az;
    for(let row=top;row<=bottom;row++){
     let u=((left+.5-ax)*ey-(row+.5-ay)*ex)*inv,v=(dx*(row+.5-ay)-dy*(left+.5-ax))*inv;
     for(let o=row*W+left,end=row*W+right;o<=end;o++,u+=du,v+=dv){
       if(u<0||v<0||u+v>1)continue;
       let dist=az+u*bz+v*cz;if(dist>depth[o])continue;
       depth[o]=dist;
       if(words)words[o]=rgba;
       else {const j=o*4;pixels[j]=red;pixels[j+1]=green;pixels[j+2]=blue;pixels[j+3]=255;}
     }
    }
  }
 }
 function clear(bounds){
  if(!bounds)return;
  const [x0,y0,x1,y1]=bounds;
  for(let y=y0;y<=y1;y++){
   const a=y*W+x0,b=y*W+x1+1;
   if(words)words.fill(0,a,b);else pixels.fill(0,a*4,b*4);
   depth.fill(Infinity,a,b);
  }
 }
 return {setSize(w,h){
  if(w===W&&h===H)return;
  canvas.width=W=w;canvas.height=H=h;
  img=ctx.createImageData(w,h);pixels=img.data;
  words=packed?new Uint32Array(pixels.buffer,pixels.byteOffset,w*h):null;
  depth=new Float32Array(w*h);depth.fill(Infinity);previous=null;
 },render(scene,camera){
  if(!img)return;
  scene.updateMatrixWorld();camera.updateMatrixWorld();pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  clear(previous);minX=W;minY=H;maxX=maxY=-1;
  scene.traverseVisible(draw);
  const current=maxX>=minX&&maxY>=minY?[minX,minY,maxX,maxY]:null;
  let dirty=current||previous;
  if(current&&previous)dirty=[Math.min(minX,previous[0]),Math.min(minY,previous[1]),Math.max(maxX,previous[2]),Math.max(maxY,previous[3])];
  if(dirty){
   const [x,y,right,bottom]=dirty;
   ctx.putImageData(img,0,0,x,y,right-x+1,bottom-y+1);
  }
  previous=current;
 }};
}

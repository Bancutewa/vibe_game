// Small CPU triangle rasterizer. Uses the exact same articulated meshes/materials and
// view-projection matrix as the hardware path; only the lit shading is approximated.
import {Matrix4,Matrix3} from '../vendor/three.module.min.js';
export function software(canvas){
 const ctx=canvas.getContext('2d',{alpha:true}),m=new Matrix4(),pv=new Matrix4(),normal=new Matrix3();
 let depth,pixels,img,W=0,H=0;const cache=new WeakMap();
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
    const inv=1/det,du=ey*inv,dv=-dy*inv;
    const light=(l[i]+l[k]+l[h])/3;
    const red=lut[Math.min(2047,1024*(col.r*(clr?clr.getX(i):1)*light+er))|0],green=lut[Math.min(2047,1024*(col.g*(clr?clr.getY(i):1)*light+eg))|0],blue=lut[Math.min(2047,1024*(col.b*(clr?clr.getZ(i):1)*light+eb))|0];
    const az=z[i],bz=z[k]-az,cz=z[h]-az;
    for(let row=top;row<=bottom;row++){
     let u=((left+.5-ax)*ey-(row+.5-ay)*ex)*inv,v=(dx*(row+.5-ay)-dy*(left+.5-ax))*inv;
     for(let o=row*W+left,end=row*W+right;o<=end;o++,u+=du,v+=dv){
       if(u<0||v<0||u+v>1)continue;
       let dist=az+u*bz+v*cz;if(dist>depth[o])continue;
       depth[o]=dist;pixels[o*4]=red;pixels[o*4+1]=green;pixels[o*4+2]=blue;pixels[o*4+3]=255;
     }
    }
  }
 }
 return {setSize(w,h){if(w===W&&h===H)return;canvas.width=W=w;canvas.height=H=h;img=ctx.createImageData(w,h);pixels=img.data;depth=new Float32Array(w*h)},render(scene,camera){
   if(!img)return;
   scene.updateMatrixWorld();camera.updateMatrixWorld();pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   pixels.fill(0);depth.fill(Infinity);scene.traverseVisible(draw);ctx.putImageData(img,0,0);
 }};
}

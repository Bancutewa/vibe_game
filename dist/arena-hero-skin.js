// CPU two-weight skin for Heliac's authored costume seams. The weighted vertices
// follow the existing pivots and are shared by the WebGL/2D triangle renderers.
// The approved GLB, rigid armor, face and weapon meshes are left untouched.
import {
  BufferGeometry, Float32BufferAttribute, DynamicDrawUsage, Color, Matrix4,
  Mesh, Quaternion, Vector3
} from './vendor/three.module.min.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const LENGTHS=[['ArmL','ForearmL',.102,.051],['ArmR','ForearmR',.102,.051],
               ['LegL','ShinL',.119,.067],['LegR','ShinR',.119,.067]];
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const A=V(),B=V(),N=V(),T=V();
const REL=new Matrix4(),UP=new Matrix4(),DOWN=new Matrix4();
const ID=new Quaternion(),Q=new Quaternion();

function capture(mesh){
  const shape=mesh.geometry.clone(), p=shape.getAttribute('position'), n=shape.getAttribute('normal');
  // Convert to independent Float32 buffers. Normals are not regenerated from
  // hard vertex seams, so the original sculpt's flat/highlight treatment stays.
  const pos=new Float32Array(p.count*3),nor=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    A.fromBufferAttribute(p,i).toArray(pos,i*3);N.fromBufferAttribute(n,i).toArray(nor,i*3);
  }
  const attrs=[new Float32BufferAttribute(pos.slice(),3),new Float32BufferAttribute(nor.slice(),3)];
  for(const a of attrs)a.setUsage(DynamicDrawUsage);
  shape.setAttribute('position',attrs[0]);shape.setAttribute('normal',attrs[1]);
  shape.computeBoundingSphere();shape.boundingSphere.radius+=.24;
  mesh.geometry=shape;
  return {mesh,pos,nor,attrs,entries:[]};
}
function weights(data,origin,axis,span,upper){
  const {pos,entries}=data;
  for(let i=0;i<pos.length;i+=3){
    A.fromArray(pos,i).sub(origin);
    const at=A.dot(axis), radial=Math.sqrt(Math.max(0,A.lengthSq()-at*at));
    // No effect on the bulk of the armor. Tight transition fixes the hard hinge
    // without relocating shoulders, cuffs, gloves, boot armor or weapons.
    const reach=(upper?smooth((at+span)/(2*span)):1-smooth((at+span)/(2*span)));
    const weight=Math.min(.64,reach)*(1-smooth((radial-span*.69)/(span*.78)));
    if(weight>.003)entries.push(i,weight);
  }
}
function transform(data,m){
  const [p,n]=data.attrs, a=p.array,b=n.array;
  for(let j=0;j<data.entries.length;j+=2){
    const i=data.entries[j],w=data.entries[j+1];
    A.fromArray(data.pos,i);B.copy(A).applyMatrix4(m);
    A.lerp(B,w).toArray(a,i);
    N.fromArray(data.nor,i);T.copy(N).transformDirection(m);
    N.lerp(T,w).normalize().toArray(b,i);
  }
  p.needsUpdate=n.needsUpdate=true;
}
function reset(data){
  const [p,n]=data.attrs;p.array.set(data.pos);n.array.set(data.nor);
  p.needsUpdate=n.needsUpdate=true;
}
function sleeve(upper,lower,axis,radius){
  const geometry=new BufferGeometry();
  const rings=7,sides=12,coords=[],normals=[],colors=[],items=[],indices=[];
  // Recessed underlayer only reveals itself when the two original armor
  // panels spread apart. The joint remains a continuous, weighted surface.
  const fabric=new Color(upper.name.startsWith('Arm')?'#231a30':'#222433');
  const basis=V(0,0,1).cross(axis).normalize(), across=V().crossVectors(axis,basis).normalize();
  for(let j=0;j<rings;j++){
    const t=j/(rings-1), w=smooth(t),along=(t-.5)*radius*3.5;
    const width=radius*(.78+.23*Math.sin(Math.PI*t));
    for(let k=0;k<sides;k++){
      const ang=k*Math.PI*2/sides;
      const normal=basis.clone().multiplyScalar(Math.cos(ang)).addScaledVector(across,Math.sin(ang));
      const local=axis.clone().multiplyScalar(along).addScaledVector(normal,width);
      items.push({local,normal,w});
      coords.push(...local.clone().add(lower.position).toArray());normals.push(...normal.toArray());
      const shade=.81+(.19+.14*j/rings)*Math.max(0,Math.cos(ang-.4));
      colors.push(fabric.r*shade,fabric.g*shade,fabric.b*shade);
      if(j<rings-1){
        const a=j*sides+k,b=j*sides+(k+1)%sides;
        indices.push(a,b,a+sides,b,b+sides,a+sides);
      }
    }
  }
  const p=new Float32BufferAttribute(coords,3),n=new Float32BufferAttribute(normals,3);
  p.setUsage(DynamicDrawUsage); n.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position',p);geometry.setAttribute('normal',n);
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));geometry.setIndex(indices);
  geometry.computeBoundingSphere();geometry.boundingSphere.radius+=radius*2.6;
  const mesh=new Mesh(geometry,upper.material);mesh.name='HeliacJointFabric_'+upper.name;
  mesh.visible=false;upper.add(mesh);
  return {mesh,p,n,items};
}
function deformSleeve(layer,lower,bindQ){
  // Interpolate rotation instead of averaging opposite vectors through the
  // hinge. This avoids volume collapse on a deep elbow/knee bend.
  Q.copy(bindQ).invert().premultiply(lower.quaternion);
  const bend=Q.angleTo(ID);
  layer.mesh.visible=bend>.09;
  if(!layer.mesh.visible)return;
  for(let i=0;i<layer.items.length;i++){
    const {local,normal,w}=layer.items[i];
    const q=VQ.copy(ID).slerp(Q,w);
    A.copy(local).applyQuaternion(q).add(lower.position).toArray(layer.p.array,i*3);
    N.copy(normal).applyQuaternion(q).toArray(layer.n.array,i*3);
  }
  layer.p.needsUpdate=layer.n.needsUpdate=true;
}
const VQ=new Quaternion();
function cloth(data,reduced){
  const {mesh,pos,nor,attrs,entries}=data;
  const [p,n]=attrs,a=p.array,b=n.array;
  const gain=reduced?.66:1, yaw=mesh.rotation.z, pitch=mesh.rotation.x;
  for(let j=0;j<entries.length;j+=2){
    const i=entries[j],w=entries[j+1];
    // The hem flexes more than the waist. Bending about a fixed pin preserves
    // material length much better than stretching vertices towards the feet.
    const theta=-pitch*w*.50*gain, psi=yaw*w*.68*gain;
    const x=pos[i],y=pos[i+1]+.135,z=pos[i+2]+.078;
    const h=Math.cos(theta),v=Math.sin(theta),c=Math.cos(psi),s=Math.sin(psi);
    const Y=y*h-z*v;
    a[i]=x*c-Y*s;a[i+1]=x*s+Y*c-.135;a[i+2]=y*v+z*h-.078;
    const nx=nor[i],ny=nor[i+1],nz=nor[i+2],ny2=ny*h-nz*v;
    b[i]=nx*c-ny2*s;b[i+1]=nx*s+ny2*c;b[i+2]=ny*v+nz*h;
  }
  p.needsUpdate=n.needsUpdate=true;
}
const good=o=>o?.isMesh&&o.geometry?.getAttribute('position')&&o.geometry.getAttribute('normal');
export function bindHeroSkin(root,rig){
  if(!root||!rig)return null;
  if(root.userData.heliacSkin)return root.userData.heliacSkin;
  if(!LENGTHS.every(([u,d])=>good(rig[u])&&good(rig[d])&&rig[d].parent===rig[u]&&rig[d].position.length()>.16))return null;
  if(!good(rig.TailL)||!good(rig.TailR))return null;
  const kits=[];
  for(const [u,d,span,radius] of LENGTHS){
    const upper=rig[u],lower=rig[d];lower.updateMatrix();
    const axis=lower.position.clone().normalize(), high=capture(upper),low=capture(lower);
    const rest=lower.matrix.clone(),invRest=rest.clone().invert(),q0=lower.quaternion.clone();
    const localAxis=axis.clone().applyQuaternion(q0.clone().invert());
    weights(high,lower.position,axis,span,true);weights(low,V(),localAxis,span,false);
    kits.push({upper,lower,high,low,rest,invRest,q0,seen:null,layer:sleeve(upper,lower,axis,radius)});
  }
  const tails=['TailL','TailR'].map(name=>{
    const data=capture(rig[name]);
    for(let i=0;i<data.pos.length;i+=3){
      const w=smooth(Math.max(-data.pos[i+1],-data.pos[i+2]*.84)/.71-.12);
      if(w>.005)data.entries.push(i,w);
    }
    return {data,seen:null};
  });
  let dirty=false;
  const api={
    stats:Object.freeze({jointCount:kits.length,clothCount:tails.length,
      weightedVertices:kits.reduce((n,k)=>n+(k.low.entries.length+k.high.entries.length)/2,0)+
      tails.reduce((n,k)=>n+k.data.entries.length/2,0)}),
    restore(){
      if(!dirty)return;
      for(const k of kits){reset(k.high);reset(k.low);k.layer.mesh.visible=false;k.seen=null;}
      for(const k of tails){reset(k.data);k.seen=null;}
      dirty=false;
    },
    update(reduced=false){
      dirty=true;
      for(const k of kits){
        const {lower}=k,q=lower.quaternion,p=lower.position;
        if(k.seen&&k.seen[0].equals(q)&&k.seen[1].equals(p))continue;
        if(k.seen){k.seen[0].copy(q);k.seen[1].copy(p);}else k.seen=[q.clone(),p.clone()];
        lower.updateMatrix();REL.copy(lower.matrix);
        transform(k.high,UP.multiplyMatrices(REL,k.invRest));
        transform(k.low,DOWN.copy(REL).invert().multiply(k.rest));
        deformSleeve(k.layer,lower,k.q0);
      }
      for(const k of tails){
        const r=k.data.mesh.rotation, q=k.seen;
        if(q&&q[0]===r.x&&q[1]===r.z&&q[2]===!!reduced)continue;
        k.seen=[r.x,r.z,!!reduced];cloth(k.data,!!reduced);
      }
    }
  };
  // Keep a non-enumerable marker so Three.js's Object3D.clone/userData
  // serialization does not copy functions or the deformer into snapshots.
  Object.defineProperty(root.userData,'heliacSkin',{value:api});
  return api;
}

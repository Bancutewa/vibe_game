/* Hầm Than: original rigid-part low-poly meshes and timed effects. No external dependencies. */
'use strict';
(() => {
const cv=document.getElementById('model');
const gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
const cpu=gl?null:cv.getContext('2d');
if(!gl&&!cpu)return;
const V=`attribute vec3 position,normal; uniform mat4 world; uniform vec3 color; uniform float shine, glow;
varying vec3 v;
void main(){ vec4 p=world*vec4(position,1.); vec3 cx=world[0].xyz,cy=world[1].xyz,cz=world[2].xyz;
vec3 n=normalize(cx*normal.x/dot(cx,cx)+cy*normal.y/dot(cy,cy)+cz*normal.z/dot(cz,cz));
float key=max(0.,dot(n,normalize(vec3(-.44,-.84,.56))));
float blue=max(0.,dot(n,normalize(vec3(.82,-.4,.4))));
float rim=pow(1.-abs(n.z),2.)*(.55+.45*n.x);
float spec=pow(max(0.,dot(n,normalize(vec3(-.2,-.52,.83)))),19.)*shine;
v=color*(.39+.65*key+.27*blue)+vec3(.45,.17,.056)*rim*shine+spec*vec3(.59,.57,.55)+color*glow;
v+=blue*shine*.16*vec3(.23,.40,.65);
gl_Position=vec4(p.x/240.-1.,1.-p.y/135.,-p.z/130.,1.);}`;
const S=`precision mediump float; varying vec3 v; uniform float alpha; void main(){gl_FragColor=vec4(clamp(v,0.,1.)*alpha,alpha);}`;
const pg=gl?.createProgram();let un,ap,an;
function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
if(gl){gl.attachShader(pg,sh(gl.VERTEX_SHADER,V));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,S));gl.linkProgram(pg);
if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));
gl.useProgram(pg);
un=Object.fromEntries(['world','color','shine','glow','alpha'].map(k=>[k,gl.getUniformLocation(pg,k)])),
 ap=gl.getAttribLocation(pg,'position'),an=gl.getAttribLocation(pg,'normal');
gl.enableVertexAttribArray(ap);gl.enableVertexAttribArray(an);}
const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function mul(a,b){const r=new Array(16);for(let j=0;j<16;j+=4)for(let i=0;i<4;i++)r[j+i]=a[i]*b[j]+a[i+4]*b[j+1]+a[i+8]*b[j+2]+a[i+12]*b[j+3];return r}
const T=(x,y,z)=>{const m=I();m[12]=x;m[13]=y;m[14]=z;return m}, S3=(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1], R=(a,i,j)=>{const m=I(),c=Math.cos(a),s=Math.sin(a);m[i*5]=m[j*5]=c;m[i*4+j]=s;m[j*4+i]=-s;return m};
const X=a=>R(a,1,2),Y=a=>R(a,2,0),Z=a=>R(a,0,1),mm=(...a)=>a.reduce(mul);
function mesh(verts,faces){const data=[];for(const f of faces){const A=verts[f[0]],B=verts[f[1]],C=verts[f[2]],x=B.map((v,i)=>v-A[i]),y=C.map((v,i)=>v-A[i]);let n=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],l=Math.hypot(...n)||1;n=n.map(x=>x/l);
for(let i=1;i<f.length-1;i++)for(const p of [A,verts[f[i]],verts[f[i+1]]])data.push(...p,...n)}
if(!gl)return {cpu:new Float32Array(data)};
const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return {b,n:data.length/6}}
function rings(rows,N=16,arc=2*Math.PI,theta=0){let v=[],f=[];const end=N+1;for(const [y,rx,rz,z=0,x=0] of rows)for(let i=0;i<=N;i++){const t=theta+i/N*arc;v.push([x+rx*Math.sin(t),y,z+rz*Math.cos(t)])}
for(let j=0;j<rows.length-1;j++)for(let i=0;i<N;i++){const u=j*end+i;f.push([u,u+1,u+1+end,u+end])}return mesh(v,f)}
function prism(poly,z=.08,bevel=.12){const N=poly.length,x=poly.reduce((s,p)=>s+p[0],0)/N,y=poly.reduce((s,p)=>s+p[1],0)/N; const v=[];
for(const [d,k] of [[-z,1],[z*.44,1],[z,1-bevel]])for(const p of poly)v.push([x+(p[0]-x)*k,y+(p[1]-y)*k,d]);const f=[Array.from({length:N},(_,i)=>N-1-i),Array.from({length:N},(_,i)=>2*N+i)];for(let j=0;j<2;j++)for(let i=0;i<N;i++){const a=j*N+i,b=j*N+(i+1)%N;f.push([a,b,b+N,a+N])}return mesh(v,f)}
const ball=rings([[-1,0,0],[-.84,.54,.54],[-.44,.9,.9],[0,1,1],[.45,.89,.89],[.84,.54,.54],[1,0,0]]),
 tube=rings([[-1,0,0],[-1,.89,.89],[-.88,1,1],[.83,1,1],[1,.87,.87],[1,0,0]],12),
 block=prism([[-1,-1],[1,-1],[1,1],[-1,1]],1,.16),
 diamond=prism([[0,-1],[.48,-.48],[.4,.65],[0,1],[-.4,.65],[-.48,-.48]],.20,.16),
 coat=rings([[.66,.46,.33,-.06],[.94,.39,.28],[1.22,.34,.26],[1.47,.30,.25]],20,5.10,.59),
 hood=rings([[2.28,.33,.29,-.048],[2.39,.44,.36,-.01],[2.83,.48,.39,-.10],[3.12,.36,.32,-.16],[3.27,.12,.13,-.19],[3.30,0,0,-.19]],20,4.78,.75),
 mask=prism([[-.10,-.33],[.17,-.27],[.29,-.05],[.29,.18],[.10,.31],[-.22,.24],[-.30,.07]],.10,.12),
 slit=prism([[.11,-.27],[.16,-.21],[.19,.02],[.17,.24],[.133,.22],[.145,.015]],.015,.02),
 blade=prism([[-.19,.22],[-.20,1.16],[-.11,1.76],[.09,1.60],[.24,1.24],[.24,.26],[.10,.18]],.073,.19),
 edge=prism([[.232,.29],[.245,1.25],[.093,1.61],[-.105,1.76],[.067,1.55],[.218,1.23]],.01,.03),
 tail=prism([[-.03,-.10],[-.19,-.07],[-.66,.05],[-1.14,-.07],[-1.38,.02],[-1.29,-.14],[-1.43,-.16],[-1.13,-.27],[-.64,-.13],[-.24,-.25],[.04,-.30]],.024,.10);
const skirtPanel=prism([[-.17,-.69],[.18,-.62],[.14,.03],[-.13,.05]],.061,.09);
const fracture=prism([[-.12,.21],[-.079,.10],[-.140,-.03],[-.110,-.16],[-.154,-.038],[-.094,.098]],.007,0);
const epaulet=prism([[-.18,-.02],[-.16,.10],[-.055,.16],[.108,.13],[.18,.045],[.14,-.09],[-.05,-.13]],.136,.29);
const cuirass=prism([[-.24,-.26],[-.285,.12],[-.16,.28],[.134,.28],[.25,.10],[.19,-.28],[.01,-.34]],.089,.24);
const crest=prism([[-.04,-.13],[.075,-.044],[.10,.095],[.015,.142],[-.08,.10],[-.12,-.035]],.03,.19);
const hem=rings([[2.39,.404,.348,-.004],[2.74,.465,.384,-.070],[2.96,.434,.339,-.125],[3.105,.350,.307,-.16]],12,.21,.76);
const palette={coat:[.16,.185,.30],indigo:[.205,.25,.41],thread:[.48,.43,.43],cloth:[.14,.145,.186],dark:[.088,.089,.11],steel:[.29,.32,.41],gun:[.18,.20,.29],edge:[.55,.55,.63],leather:[.29,.19,.15],rust:[.42,.18,.16],gold:[.68,.44,.23],mask:[.82,.73,.63],amber:[1,.46,.078],scarf:[.90,.40,.089],scarfShadow:[.52,.205,.057],aqua:[.11,1,.90]};
// Software rasterizer for browsers without a GPU context. Same vertices, lighting,
// keyframes and depth test as the WebGL path, not a pre-rendered sprite.
let bitmap,depth,blend=false,mapK=1,mapX=0,mapY=0;
function raster(v,m,color,shine,glow,opacity){
 const w=cv.width,h=cv.height,dx=w/480,dy=h/270,pix=bitmap.data;
 const a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],j=m[6],k=m[10],tx=m[12],ty=m[13],tz=m[14];
 const kx=1/(a*a+d*d+g*g),ky=1/(b*b+e*e+j*j),kz=1/(c*c+f*f+k*k);
 const ox=mapX*(1-mapK),oy=mapY*(1-mapK);
 for(let i=0;i<v.length;i+=18){
  const sx=v[i],sy=v[i+1],sz=v[i+2],ux=v[i+6],uy=v[i+7],uz=v[i+8],vx=v[i+12],vy=v[i+13],vz=v[i+14];
  const x0=((a*sx+b*sy+c*sz+tx)*mapK+ox)*dx,y0=((d*sx+e*sy+f*sz+ty)*mapK+oy)*dy,z0=g*sx+j*sy+k*sz+tz;
  const x1=((a*ux+b*uy+c*uz+tx)*mapK+ox)*dx,y1=((d*ux+e*uy+f*uz+ty)*mapK+oy)*dy,z1=g*ux+j*uy+k*uz+tz;
  const x2=((a*vx+b*vy+c*vz+tx)*mapK+ox)*dx,y2=((d*vx+e*vy+f*vz+ty)*mapK+oy)*dy,z2=g*vx+j*vy+k*vz+tz;
  const l=Math.max(0,Math.floor(Math.min(x0,x1,x2))),r=Math.min(w-1,Math.ceil(Math.max(x0,x1,x2)));
  const top=Math.max(0,Math.floor(Math.min(y0,y1,y2))),bottom=Math.min(h-1,Math.ceil(Math.max(y0,y1,y2)));
  const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,det=ax*by-ay*bx;
  if(Math.abs(det)<.001||r<l||bottom<top)continue;
  const nx=v[i+3]*kx,ny=v[i+4]*ky,nz=v[i+5]*kz,mx=a*nx+b*ny+c*nz,my=d*nx+e*ny+f*nz,mz=g*nx+j*ny+k*nz;
  const q=Math.hypot(mx,my,mz)||1,L=Math.max(0,(-.3995*mx-.7627*my+.5084*mz)/q);
  const rim=(1-Math.abs(mz)/q)**2*(.55+.45*mx/q)*shine,blue=Math.max(0,(.8231*mx-.4015*my+.4015*mz)/q);
  const spec=Math.max(0,(-.20*mx-.52*my+.83*mz)/q)**19*shine,mul=.39+.65*L+.27*blue+glow,sky=blue*shine*.16;
  const rr=Math.min(255,255*(color[0]*mul+.45*rim+.59*spec+.23*sky)),gg=Math.min(255,255*(color[1]*mul+.17*rim+.57*spec+.40*sky)),bb=Math.min(255,255*(color[2]*mul+.056*rim+.55*spec+.65*sky));
  for(let yy=top;yy<=bottom;yy++)for(let xx=l;xx<=r;xx++){
   const px=xx+.5-x0,py=yy+.5-y0,w1=(px*by-py*bx)/det,w2=(ax*py-ay*px)/det;
   if(w1<0||w2<0||w1+w2>1)continue;
   const z=z0+(z1-z0)*w1+(z2-z0)*w2,o=yy*w+xx;
   if(z<depth[o])continue;const q=o*4;
   if(!blend){depth[o]=z;pix[q]=rr;pix[q+1]=gg;pix[q+2]=bb;pix[q+3]=255}
   else{const u=(pix[q+3]/255)*(1-opacity),v2=u+opacity;if(v2<.001)continue;pix[q]=(pix[q]*u+rr*opacity)/v2;pix[q+1]=(pix[q+1]*u+gg*opacity)/v2;pix[q+2]=(pix[q+2]*u+bb*opacity)/v2;pix[q+3]=v2*255}
  }
 }
}
function send(mesh,transform,col,shine=.38,glow=0,alpha=1){
const a=typeof col==='string'?palette[col]:col;
if(!gl){raster(mesh.cpu,transform,a,shine,glow,alpha);return}
gl.bindBuffer(gl.ARRAY_BUFFER,mesh.b);gl.vertexAttribPointer(ap,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(an,3,gl.FLOAT,false,24,12);
gl.uniformMatrix4fv(un.world,false,transform);gl.uniform3fv(un.color,a);gl.uniform1f(un.shine,shine);gl.uniform1f(un.glow,glow);gl.uniform1f(un.alpha,alpha);gl.drawArrays(gl.TRIANGLES,0,mesh.n)
}
const rad=Math.PI/180;
function key(rows,t){let j=1;while(j<rows.length-1&&t>rows[j][0])j++;const a=rows[j-1],b=rows[j],f=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]))),s=f*f*(3-2*f);return a.slice(1).map((v,i)=>v+(b[i+1]-v)*s)}
// second | body lean | sword shoulder | forearm | sword angle | front leg | rear leg | bend | scarf
const moves={
 slash:[[0,-6,102,-51,-83,23,-15,.08,-18],[.035,-15,23,2,30,37,-29,.24,27],[.082,-17,49,-16,62,37,-31,.27,1],[.148,-7,72,-25,120,27,-20,.12,-11],[.24,0,-17,-23,-156,0,0,0,0]],
 cross:[[0,2,-94,34,-76,9,-12,.11,17],[.038,-19,39,-24,117,39,-24,.25,16],[.090,-24,57,-22,59,38,-34,.31,27],[.158,-13,74,-39,5,27,-24,.19,1],[.24,0,-17,-23,-156,0,0,0,0]],
 heavy:[[0,5,153,-39,-6,14,-12,.07,25],[.052,-17,45,-17,45,41,-35,.23,8],[.110,-26,62,-14,93,38,-39,.34,4],[.170,-13,65,-17,131,30,-33,.22,-11],[.24,0,-17,-23,-156,0,0,0,0]],
 dash:[[0,22,30,18,180,24,-46,.35,16],[.049,49,78,22,120,43,-77,.49,11],[.119,55,81,10,130,37,-69,.49,15],[.179,25,48,-14,177,25,-34,.28,8],[.24,0,-17,-23,-156,0,0,0,0]],
 fall:[[0,4,115,-54,-47,36,-50,.20,6],[.075,-5,155,-30,25,52,-55,.35,19],[.24,-17,53,-20,-174,53,-69,.30,28]],
 ember:[[0,-7,-18,-19,-153,9,-12,.08,12],[.055,-9,-37,-42,-142,14,-22,.11,19],[.14,19,-34,-26,-161,23,-24,.19,-6],[.23,11,-27,-21,-151,20,-16,.13,-17],[.33,0,-17,-23,-156,0,0,0,0]],
 fan:[[0,-9,16,-22,-79,10,-17,.10,27],[.083,-13,33,-43,-96,17,-29,.16,-2],[.17,23,65,-52,-36,27,-30,.21,-21],[.285,10,49,-45,-73,22,-15,.14,-11],[.4,0,-17,-23,-156,0,0,0,0]],
 nova:[[0,0,76,-43,11,14,-12,.10,8],[.085,-24,122,-58,42,27,-27,.31,-35],[.155,10,33,-31,125,41,-43,.5,54],[.28,-2,7,-35,162,28,-23,.26,20],[.43,0,-17,-23,-156,0,0,0,0]],
 meteor:[[0,-18,138,-39,11,20,-17,.13,-12],[.17,-10,158,-41,29,29,-24,.18,-35],[.30,16,79,-25,84,40,-34,.42,44],[.45,13,38,-12,133,40,-36,.51,26],[.69,5,-18,-24,-151,29,-22,.22,9],[.9,0,-17,-23,-156,0,0,0,0]],
 land:[[0,-35,9,8,-175,51,-44,.61,-16],[.075,-26,-20,8,-167,29,-40,.53,16],[.20,-8,-33,14,-157,18,-15,.16,9],[.30,0,-17,-23,-156,0,0,0,0]]
};
function actor(x,y,scale,face,mode,t,config={}){
 const {pose,turn,ghost,alpha=1,step=0,air=false}=config;
 let a=pose??(moves[mode]?key(moves[mode],t):[step? -10:0,-17-18*step,-23,-156,35*step,-35*step,air?.20:0,step*17]);
 if(!mode&&air)a=[-7,25,-48,-139,38,-43,.22,16];
 const [lean,swing,elbow,sword,front,back,bend,scarf]=a;
 const casting=['ember','fan','nova','meteor'].includes(mode);
 const castStrength=casting?Math.sin(Math.PI*Math.min(.99,.18+t*(mode==='meteor'?1.1:3))):0;
 const grounded=(!air&&mode!=='fall')||mode==='land';
 const foot=k=>{const ankle=(k-Math.max(0,k*.63)-bend*48)*rad;return -1.32+bend*.55+.62*Math.cos(k*rad)+.575*Math.cos(ankle)+.11*Math.sin(ankle)};
 if(grounded)y-=scale*Math.max(foot(front),foot(back));
 const BASE=mm(T(x,y,0),S3(scale*face,scale,scale),Y(turn??.63));
 const CORE=mm(BASE,T(0,-1.15+bend,0),Z(lean*rad),T(0,1.15,0));
 const HEAD=mm(CORE,T(0,-2.32,0),S3(.91,.86,.92),T(0,2.32,0));
 const d=(m,g,x,y,z,sx,sy,sz,col,sh=.35,em=0,rot=0)=>send(g,mm(m,T(x,-y,z),Z(rot*rad),S3(sx,-sy,sz)),ghost?[.08,.81,.72]:col,ghost?.1:sh,ghost?.3:em,alpha);
 // Textile layers and waistband
 d(CORE,ball,0,1.85,0,.44,.67,.34,'coat');
 d(CORE,ball,0,1.54,0,.37,.30,.29,'dark');
 d(CORE,cuirass,.006,1.96,.267,1.14,1,1,'gun',.70);
 d(CORE,crest,.111,2.04,.366,.61,.66,1,'gold',.84);
 d(CORE,block,.13,2.067,.391,.015,.052,.012,'amber',.02,.35,21);
 d(CORE,coat,0,0,0,1,1,1,'coat');
 for(const s of [-1,1]){
 const skirt=mm(CORE,T(s*.20,-1.46,.18),Z(s*(6+step*9)*rad));
 d(skirt,skirtPanel,0,0,0,1,1,1,'coat');
 d(skirt,block,s*.12,-.30,.057,.013,.32,.014,'thread',.12,0,s*4);
 d(skirt,block,-.01,-.62,.056,.144,.017,.012,'thread',.15,0,s*9);
 }
 d(CORE,tube,0,1.49,0,.384,.072,.291,'leather',.22);
 d(CORE,tube,0,1.41,.004,.366,.055,.287,'rust',.14);
 d(CORE,block,0,1.45,.297,.097,.062,.030,'gold',.75);
 d(CORE,block,0,1.45,.325,.058,.031,.02,'dark');
 d(CORE,block,-.14,1.93,.333,.048,.32,.026,'leather',.19,0,-34);
 d(CORE,block,-.10,1.84,.368,.052,.050,.017,'steel',.91,0,-34);
 d(CORE,block,.04,1.19,.306,.052,.206,.025,'rust',.16,0,8);
 d(CORE,tail,.056,1.405,.312,.38,.20,.47,'rust',.2,0,-77);
 d(CORE,ball,0,1.44,.335,.061,.068,.043,'rust',.16);
 d(CORE,block,-.23,2.13,.257,.021,.17,.012,'thread',.15,0,17);
 d(CORE,block,-.24,1.28,.235,.078,.117,.063,'leather',.21,0,-12);
 // Head and layered scarf, ceramic mask with amber cut.
 d(HEAD,ball,0,2.68,-.025,.374,.47,.35,'dark',.16);
 d(HEAD,hood,0,0,0,1,1,1,'coat',.24);
 d(HEAD,hem,0,0,0,1,1,1,'indigo',.30);
 d(HEAD,hem,0,0,0,-1,1,1,'thread',.16);
 d(HEAD,mask,.025,2.688,.269,1,1,1,'mask',.36,0,-7);
 d(HEAD,slit,.025,2.688,.378,1,1,1,'amber',0,1.8,-7);
 d(HEAD,fracture,.025,2.688,.373,1,1,1,'dark',0,0,-7);
 d(CORE,tube,0,2.285,.008,.39,.097,.34,'scarfShadow',.13,0,10);
 d(CORE,tube,.014,2.34,.025,.374,.102,.34,'scarf',.20,0,-12);
 d(CORE,ball,.25,2.23,.236,.177,.097,.105,'scarf',.21,0,20);
 d(CORE,tail,-.21,2.38,-.083,1.09,1,1,'scarf',.20,0,scarf+Math.sin(t*16)*5);
 d(CORE,tail,-.05,2.32,.268,.49,.72,1,'scarfShadow',.14,0,-49);
 for(const side of [-1,1]){
 const k=side>0?front:back;
 const hip=mm(BASE,T(side*.19,-1.32+bend*.55,side*.075),Z(k*rad));
 d(hip,ball,0,-.30,0,.157,.382,.17,'cloth',.24);
 const knee=mm(hip,T(0,.62,0),Z((-Math.max(0,k*.63)-bend*48)*rad));
 d(knee,ball,0,-.23,0,.113,.287,.13,'leather');
 d(knee,block,.013,-.197,.103,.092,.213,.047,'steel',.70);
 d(knee,tube,0,-.11,0,.123,.029,.144,'gold',.54);
 d(knee,tube,0,-.31,0,.115,.026,.127,'leather');
 d(knee,ball,.079,-.495,.034,.211,.112,.159,'leather',.39);
 d(knee,block,.072,-.55,.040,.198,.026,.149,'dark',.50);
 d(knee,block,.153,-.474,.070,.071,.016,.137,'steel',.47,0,6);
 d(knee,ball,.035,-.333,.144,.026,.036,.021,'gold',.56);
 const arm=mm(CORE,T(side*.376,-2.135,side===1?.18:-.03),Z((side===1?swing:casting?13-111*castStrength:17-step*34)*rad),X(side===1?-.20:.15));
 d(arm,ball,0,-.27,0,.142,.31,.148,'cloth');
 d(arm,epaulet,.023,-.037,.057,1.24,1,1.16,'steel',.94,0,-15);
 d(arm,epaulet,.038,-.12,.049,.90,.72,1.01,'gun',.78,0,-15);
 d(arm,ball,.023,-.151,.035,.177,.107,.176,'steel',.67,0,-15);
 d(arm,ball,.094,-.093,.199,.032,.030,.017,'gold',.80);
 d(arm,ball,-.068,-.054,.203,.026,.026,.017,'gold',.80);
 const wrist=mm(arm,T(0,.465,0),Z((side===1?elbow:casting?9-22*castStrength:28)*rad));
 d(wrist,tube,0,-.15,0,.115,.196,.119,'leather',.26);
 d(wrist,block,.023,-.149,.080,.091,.168,.048,'steel',.78);
 d(wrist,tube,0,-.083,0,.118,.031,.121,'gold',.68);
 d(wrist,tube,0,-.27,0,.113,.026,.119,'gold',.59);
 d(wrist,ball,0,-.356,.012,.088,.107,.084,'dark',.26);
 if(casting&&side===-1)d(wrist,crest,.005,-.33,.085,.45,.45,.5,mode==='fan'?[.75,.26,1]:mode==='nova'?'aqua':'amber',.03,1.7*castStrength);
 if(side===1){
 const grip=mm(wrist,T(.012,.347,.075),Z(sword*rad),Y(-.15));
 d(grip,blade,0,0,0,.94,.9,1,'steel',.91);
 d(grip,edge,0,0,.069,.94,.9,1,'edge',.86);
 d(grip,block,.005,.187,0,.24,.047,.11,'gold',.70);
 d(grip,tube,0,0,0,.058,.174,.06,'leather',.44);
 d(grip,ball,0,-.158,0,.087,.047,.071,'gold',.69);
 for(const h of [.38,.52])d(grip,ball,.001,h,.071,.026,.026,.016,'gold',.66);
 }
 }
}
function slice(begin,end,inner,outer,steps=26){const v=[],f=[];for(let i=0;i<=steps;i++){const t=i/steps,a=begin+(end-begin)*t,taper=Math.sin(Math.PI*t)**.72;v.push([Math.cos(a)*outer,Math.sin(a)*outer,.18*Math.sin(a)],[Math.cos(a)*(outer-(outer-inner)*taper),Math.sin(a)*(outer-(outer-inner)*taper),-.2*Math.sin(a)])}for(let i=0;i<steps;i++){const j=i*2;f.push([j,j+1,j+3,j+2])}return mesh(v,f)}
const crescent=slice(-1.35,1.30,.57,1),hotEdge=slice(-1.30,1.27,.953,1),ring=slice(0,Math.PI*2,.87,1,48);
function lines(x,y,t,n,color,len,spread,seed){
 for(let j=0;j<n;j++){
 const a=(j*2.39996+seed),v=12+(j*31%34),d=t*v,xx=x+Math.cos(a)*d*spread,yy=y+Math.sin(a)*d*.8+t*t*50,al=Math.max(0,1-t/.37);
 send(diamond,mm(T(xx,yy,3+j*.03),Z(a-Math.PI*.5),S3(.52,len*(.4+al),.48)),color,0,1.6,al*.84);
 }
}
const spellNames=new Set(['ember','fan','nova','meteor']);
function ribbon(a,b,inner=1,steps=36){
 const v=[],f=[];
 for(let i=0;i<=steps;i++){const angle=a+(b-a)*i/steps;const sin=Math.sin(angle),cos=Math.cos(angle);
  v.push([cos,sin,0],[cos*inner,sin*inner,0]);if(i){const n=i*2;f.push([n-2,n-1,n+1,n]);}
 }
 return mesh(v,f);
}
const glyph=ribbon(0,Math.PI*2,.93,44), glyphEdge=ribbon(0,Math.PI*2,.985,48), orbit=ribbon(-2.05,.8,.94,22);
const spellSphere=rings([[-1,0,0],[-.78,.61,.61],[-.36,.93,.93],[0,1,1],[.36,.93,.93],[.78,.61,.61],[1,0,0]],12);
const FIRE=[[1,.12,.02],[1,.39,.075],[1,.81,.34]];
const VOID=[[.32,.08,.96],[.63,.32,1],[.94,.70,1]];
const TIDE=[[.018,.43,.43],[.05,.89,.83],[.46,1,.92]];
const SUN=[[.84,.19,.016],[1,.55,.036],[1,.88,.46]];
const plume=prism([[-.16,1],[-.22,.42],[-.57,-.34],[0,-.96],[.50,-.26],[.22,.42]],.21,.18);
function clampV(t){return Math.max(0,Math.min(1,t))}
function trace(mesh,m,c,a,g=.8){if(a>.003)send(mesh,m,c,.08,g,Math.min(1,a))}
function flare(x,y,z,r,c,a){
 if(r<.15||a<.004)return;
 trace(spellSphere,mm(T(x,y,z),S3(r*.97,r*.97,r*.65)),c[0],a*.18,1.06);
 trace(spellSphere,mm(T(x,y,z+.2),S3(r*.66,r*.66,r*.48)),c[1],a*.65,1.24);
 trace(diamond,mm(T(x,y,z+.6),S3(r*.48,r*.50,.48)),c[2],a*.93,1.42);
}
function streak(x,y,z,angle,size,color,alpha){
 if(size>.15)trace(diamond,mm(T(x,y,z),Z(angle-Math.PI*.5),S3(.75,size,.65)),color,alpha,1.2);
}
function moteCloud(x,y,t,c,n,spread,rise,opacity=.8){
 const f=clampV(1-t/.52);for(let j=0;j<n;j++){
  const a=j*2.39996, v=.52+(j*31%29)/32, dist=spread*(1-Math.exp(-t*(3+j%3)))*v;
  const px=x+Math.cos(a)*dist,py=y+Math.sin(a)*dist*.38-t*rise*v+t*t*31;
  streak(px,py,8+Math.sin(a)*5,a+t*9,1.3+f*(2+j%4),c[j%3],opacity*f*f);
 }
}
function faceCircle(x,y,z,k,ang,sx,sy,m,c,opacity){
 trace(m,mm(T(x,y,z),Y(ang),S3(k*sx,k*sy,k*.64)),c,opacity,.9);
}
function groundCircle(x,y,z,k,spin,m,c,opacity){
 trace(m,mm(T(x,y,z),X(1.34),Z(spin),S3(k,k,k)),c,opacity,.84);
}
function spell(e){
 const t=e.t,d=e.face,x=e.x,y=e.y;
 if(e.kind==='ember'){
  if(t>.46)return;const a=clampV(1-t/.46), r=2+16*(1-Math.exp(-t*19));
  const ex=x+d*(10+(e.preview?t*39:0)),ey=y-15+Math.sin(t*22)*1.4;
  faceCircle(x+d*13,y-13,7,r,d*1.07,.88,.9,glyph,FIRE[1],a*.58);
  faceCircle(x+d*14,y-13,8,r*.64,d*1.02,1,1,glyphEdge,FIRE[2],a*.57);
  flare(ex,ey,10,Math.max(.2,(6+Math.sin(t*27)*1.8)*a),FIRE,a);
  for(let i=0;i<10;i++){const u=i/9,o=t*18+u*Math.PI*2,px=ex-d*(u*17+t*12),py=ey+Math.cos(o)*(1+u*4);
   streak(px,py,8+Math.sin(o)*3,-d*.12+(d<0?Math.PI:0),4+u*5,FIRE[i%3],a*(1-u*.65));}
  moteCloud(x+d*12,y-14,t,FIRE,9,24,23,.9);
 }else if(e.kind==='fan'){
  if(t>.50)return;const a=clampV(1-t/.50);
  for(let j=-1;j<=1;j++){
   const u=Math.max(0,t-Math.abs(j)*.024),r=4+19*(1-Math.exp(-u*13));
   const bx=x+d*(10+Math.abs(j)*1.3),by=y-15+j*6;
   faceCircle(bx,by,9,r,d*(.96+j*.12),1,1,orbit,VOID[(j+4)%3],a*.72);
   const len=e.preview?42:16, px=bx+d*u*len,py=by+j*u*12;
   flare(px,py,12,4.1*(.65+a*.46),VOID,a);
   for(let i=0;i<6;i++)streak(px-d*i*2.9,py-j*i*.76,8+i*.18,Math.atan2(j*.24,d),4.5+i*.68,VOID[(i+1)%3],a*(1-i*.13));
  }
  moteCloud(x+d*15,y-12,t,VOID,12,22,24,.9);
 }else if(e.kind==='nova'){
  if(t>.67)return;
  const f=clampV(1-t/.67),q=(1-Math.exp(-t*12)),size=9+q*51;
  groundCircle(x,y-1,4,size,2*t,glyph,TIDE[1],f*.91);
  groundCircle(x,y-1,5,size*.87,-3*t,glyphEdge,TIDE[2],f*.7);
  groundCircle(x,y-1,6,size*.64,-2*t,glyph,TIDE[0],f*.58);
  const hSize=size*.71;
  for(let i=0;i<3;i++)trace(orbit,mm(T(x,y-16,3+i),Y(i*1.047+t*3),Z(i*.22-1.2),S3(hSize,hSize*.72,hSize*.4)),TIDE[i],f*f*.71,1);
  for(let i=0;i<10;i++){const a=i*.6283+t*.8,r=size*.92;
   streak(x+Math.cos(a)*r,y-2+Math.sin(a)*r*.22,7+Math.sin(a)*r*.09,a-.75,2+f*3.7,TIDE[i%3],f*.85);}
  moteCloud(x,y-4,t,TIDE,16,50,27,.85);
 }else if(e.kind==='meteor'){
  const f=clampV(1-t/.92),g=clampV(1-t/.43),k=12+116*(1-Math.exp(-t*9));
  groundCircle(x,y-1,5,k,.7*t,glyph,SUN[1],f*.88);
  groundCircle(x,y-1,6,k*.93,-t,glyphEdge,SUN[2],f*.97);
  groundCircle(x,y-1,7,k*.60,-t*3.7,glyph,SUN[0],f*.72);
  groundCircle(x,y-1,9,k*.51,-t*3.7,glyphEdge,SUN[1],f*.72);
  for(let j=0;j<7;j++){
   const a=j*2.39996, delay=(j%4)*.043, u=t-delay;
   if(u<0||u>.52)continue;
   const fade=clampV(1-u/.52), width=2.6+j%3, height=(21+11*(j%5))*Math.sin(Math.PI*clampV(u/.51))**.72+1;
   const px=x+Math.cos(a)*k*(.23+j%3*.16),py=y-2+Math.sin(a)*k*.12;
   trace(plume,mm(T(px,py-height*.46,8+Math.sin(a)*3),Y(a+t),Z(.27*Math.cos(a)),S3(width,height*.56,3)),SUN[0],fade*.69,1.27);
   trace(plume,mm(T(px,py-height*.40,12+Math.sin(a)*3),Y(a+.45),Z(.20*Math.cos(a)),S3(width*.53,height*.43,2)),SUN[2],fade*.86,1.67);
  }
  for(let j=0;j<5;j++){
   const delay=j*.020,u=t-delay;if(u<0||u>.51)continue;
   const a=clampV(1-u/.51),r=1+g*(2.7+(j%4)),qx=x+(j-2)*(4+t*8);
   const qy=y-9-Math.min(77,38+u*92);
   streak(qx,qy,9+j*.22,-Math.PI/2+(j-2)*.11,32*a+16,SUN[j%3],a*.76);
   flare(qx,y-8,12,r,SUN,a);
  }
  for(let i=0;i<14;i++){const a=i*.4488, r=k*.89;
   streak(x+Math.cos(a)*r,y-2+Math.sin(a)*r*.22,10+Math.sin(a)*r*.08,-Math.PI*.5+.25*Math.cos(a),3+g*(3+i%9),SUN[i%3],f*.80);}
  moteCloud(x,y-4,t,SUN,27,103,79,.95);
 }
}
function effect(e){const t=e.t,v=e.face,xx=e.x,yy=e.y;
 if(spellNames.has(e.kind)){spell(e);return;}
 if(e.kind==='dash'){
  for(let j=3;j>=1;j--){const z=t-j*.027;if(z<0||z>.16)continue;
   actor(xx+v*(Math.min(z,.16)*286),yy,6.8,v,'dash',z,{ghost:true,alpha:(.22-j*.024)*Math.max(0,1-t/.28)});
  }
  if(t<.27){let a=1-t/.27;for(let j=0;j<6;j++)send(diamond,mm(T(xx+v*(t*240-j*6),yy-2-j*2,2),Z(v*1.5),S3(.36,5+j%3,.36)),'aqua',0,.95,a*.44)}
 }else if(e.kind==='land'){
  if(t>.36)return;const a=1-t/.36,k=5+t*98;
  send(ring,mm(T(xx,yy-.65,3),X(.95),S3(k,k*.65,1)),[1,.28,.032],0,1.2,a*.63);
  send(ring,mm(T(xx,yy-.62,4),X(1.11),S3(k*.86,k*.62,.8)),[1,.67,.17],0,1.8,a*.83);
  lines(xx,yy-4,t,15,'amber',2.6,1.9,7);lines(xx,yy-3,t,7,[.55,.35,.24],2.9,1.5,.3);
 }else{
  if(t>.26)return;const a=Math.max(0,1-t/.23),span=.56+Math.sin(Math.min(1,t/.125)*1.57)*.51;
  const tilt=e.kind==='heavy'?-.51:e.kind==='cross'?.37:-.16;
  const u=mm(T(xx+v*(7+t*20),yy-11,5),S3(v,1,1),Z(tilt),Y(.25),S3(26*span,14+10*t,5));
  send(crescent,u,[.038,.91,.80],0,1.2,a*.56);
  send(crescent,mm(u,T(.025,-.09,-.32),S3(.93,1.11,1)),[.02,.73,.70],0,.65,a*.18);
  send(hotEdge,mm(u,T(0,0,.12)),[.38,1,.94],0,1.1,a*.94);
  if(t>.015)lines(xx+v*25,yy-11,t-.015,e.kind==='heavy'?14:8,'amber',1.6,1.4,3);
 }
}
function begin(w,h){
 const ratio=Math.min(1.7,devicePixelRatio||1),ww=Math.max(480,Math.min(gl?1664:Math.max(550,Math.min(w,960)),Math.round(w*ratio))),hh=Math.round(ww*9/16);
 if(cv.width!==ww||cv.height!==hh){cv.width=ww;cv.height=hh}
 blend=false;mapK=1;
 if(cpu){
  if(!bitmap||bitmap.width!==ww){bitmap=cpu.createImageData(ww,hh);depth=new Float32Array(ww*hh)}
  bitmap.data.fill(0);depth.fill(-Infinity);return;
 }
 gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.depthMask(true);
}
function transparent(){blend=true;if(gl){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}}
function done(){if(gl)gl.depthMask(true);else cpu.putImageData(bitmap,0,0)}
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();window.Forge=null;document.documentElement.classList.add('no3d')});
window.Forge={
 get mode(){return gl?'webgl':'software3d'},
 game(p,fx,clock,offset,visible){
 begin(cv.clientWidth,cv.clientHeight);
 if(visible)actor(p.x+6.5+offset,p.y+p.h,6.8,p.face,p.pose,p.poseT,{step:p.ground?Math.sin(clock*28)*Math.min(1,Math.abs(p.vx)/96):0,air:!p.ground});
 transparent();
 for(const e of fx)effect({...e,x:e.x+offset});done();
 },
 display(mode,t){
 begin(cv.clientWidth,cv.clientHeight);
 const menu=mode==='show',x=menu?357:224,y=226;
 const spin=menu?.38+Math.sin(t*.7)*.45:.65;
 const airborne=mode==='fall'?72*(1-Math.min(1,t/.26)*.84):0;
 const slide=mode==='dash'?(Math.min(t,.16)/.16-.5)*112:0;
 actor(x+slide,y-airborne,menu?43:49,1,menu?null:mode,t,{turn:spin,step:menu?Math.sin(t*1.7)*.045:0});
 transparent();
 if(!menu&&mode!=='fall'){
  // Magnify the same 3D effect geometry in inspection view.
  const k= mode==='meteor'?1.55:mode==='nova'?2.85:mode==='dash'?2.4:3.3, ex=x+slide;
  if(gl)gl.viewport(Math.round((ex-ex*k)*cv.width/480),Math.round(((270-y)-(270-y)*k)*cv.height/270),Math.round(cv.width*k),Math.round(cv.height*k));
  else{mapK=k;mapX=ex;mapY=y}
  effect({kind:mode,x:mode==='dash'?ex-Math.min(t,.16)*286:ex,y,t,face:1,preview:true});
 }
 done();
 }
};
document.documentElement.dataset.renderer=window.Forge.mode;
})();

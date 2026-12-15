/* Hand-built, deterministic stage backdrops. Baked once; no image requests. */
'use strict';
window.Foundry=(()=>{
const W=480,H=270,F=226;
const themes={
 gate:['#171321','#4c313e','#281c2b','#ff924e','#916168'],
 steam:['#10252a','#37505a','#192b33','#a2e9df','#5d9195'],
 crystal:['#0c1d33','#234365','#122846','#49cfee','#507cb4'],
 chains:['#1b1925','#512e32','#31222c','#ffa15b','#9b6263'],
 storm:['#13122d','#4c396b','#242344','#a683fa','#6c69a4'],
 lava:['#201023','#682c31','#321927','#ff8b48','#ac5356'],
 arena:['#271726','#644037','#321e26','#f8b664','#af817b'],
 heart:['#240e20','#6a2036','#380f26','#ff5469','#a24962'],
};
const paintIndex=['gate','steam','crystal','chains','storm','lava','arena','heart'];
function rng(seed){return()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/2**32}
const bounds=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
function poly(c,p,color){c.beginPath();c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);c.closePath();c.fillStyle=color;c.fill()}
function stroke(c,p,color,w=1){c.beginPath();c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
function oval(c,x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill()}
function radial(c,x,y,r,color,alpha='86'){const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,color+alpha);g.addColorStop(1,color+'00');bounds(c,x-r,y-r,r*2,r*2,g)}
function gradient(c,x0,y0,x1,y1,colors){const g=c.createLinearGradient(x0,y0,x1,y1);colors.forEach(([n,v])=>g.addColorStop(n,v));return g}
function arch(c,x,y,w,h,col){c.fillStyle=col;c.beginPath();c.moveTo(x,y+h);c.lineTo(x,y+w*.41);c.bezierCurveTo(x,y+w*.13,x+w*.25,y+w*.04,x+w*.5,y);c.bezierCurveTo(x+w*.75,y+w*.04,x+w,y+w*.13,x+w,y+w*.41);c.lineTo(x+w,y+h);c.closePath();c.fill()}
const rock=(n,base,x0,x1,r,variance)=>Array.from({length:n+1},(_,i)=>[x0+(x1-x0)*i/n,base-r()*variance]);
function pillars(c,sites,p){
 const [n,m,d,a,l]=p;
 for(const [x,w,top] of sites){
  poly(c,[[x-w*.16,227],[x+w*1.24,227],[x+w*.79,top],[x+w*.11,top]],n);
  poly(c,[[x+w*.54,226],[x+w*.90,226],[x+w*.64,top],[x+w*.48,top]],d);
  stroke(c,[[x+w*.73,221],[x+w*.61,top+4]],l+'7c',.55);
  for(let y=top+21;y<220;y+=22)poly(c,[[x,y],[x+w*.73,y-3],[x+w*.74,y],[x,y+3]],m+'76');
 }
}
function stalactites(c,r,n,color){
 const q=[[0,0]];
 for(let j=0;j<n;j++){const x=(j/n)*W,w=7+r()*22;q.push([x,4+r()*8],[x+w*.3,7+r()*39],[x+w*.46,16+r()*29],[x+w*.7,4+r()*13])}
 q.push([W+5,0]);poly(c,q,color);
}
function chain(c,x,start,end,sway,color,scale=1){
 for(let y=start,i=0;y<end;y+=8*scale,i++){const xx=x+Math.sin(y*.029+x)*sway;c.beginPath();c.ellipse(xx,y,(i%2?1.75:3.05)*scale,4.4*scale,-.11,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=1.25*scale;c.stroke()}
}
function stones(c,x,y,w,h,r,highlight){
 for(let i=0;i<3;i++)for(let j=0;j<6;j++){const at=x+j*w/6+(i%2)*3+r()*3,py=y+i*h/3+r()*2;stroke(c,[[at,py],[at+2,py-1],[at+w/9,py],[at+w/7,py+1]],highlight,.45)}
}
function gate(c,p,r){
 const [n,m,d,a,l]=p;
 for(let z=0;z<2;z++){
 const s=z===0?.64:1;const sites=z===0?[11,96,191,284,378,453]:[35,188,342];
 for(const x of sites){const w=88*s,y=(z===0?91:49)+r()*16;
 arch(c,x,y,w,223-y,d);
 arch(c,x+4*s,y+6*s,w-8*s,220-y,n);
 arch(c,x+10*s,y+14*s,w-20*s,216-y,gradient(c,x,y,x,y+160,[[0,n],[.66,d],[1,a+'46']]));
 for(let j=0;j<6;j++)bounds(c,x+(12+j*11)*s,y+35*s,2*s,176-y,n);
 for(let y1=y+35;y1<226;y1+=25){bounds(c,x+6*s,y1,w-12*s,1.1,d);bounds(c,x+4*s,y1,w*.06,1,l+'84')}
 }
 }
 pillars(c,[[0,32,22],[122,31,15],[275,28,22],[429,36,10]],p);
 for(const x of [58,229,381]){radial(c,x,125,48,a,'3a');poly(c,[[x-5,115],[x+5,115],[x+3,128],[x-2,128]],n);bounds(c,x-2.2,117,4.2,7.7,a+'b8');bounds(c,x-.8,119,1.7,8,a);stroke(c,[[x,111],[x,80]],l+'65',.6)}
}
function tanks(c,p,r){
 const [n,m,d,a,l]=p;
 for(const [x,y,w,h] of [[56,70,59,132],[122,98,36,117],[211,45,77,163],[322,83,58,132],[402,58,66,160]]){
  stroke(c,[[x+w*.45,y],[x+w*.45,y-13],[x+w*.3,y-22],[x+w*.3,2]],d,7);
  arch(c,x,y,w,h,gradient(c,x,y,x+w,y,[[0,n],[.25,d],[.54,m],[1,n]]));
  c.beginPath();c.ellipse(x+w*.5,y+15,w*.5,12,0,Math.PI,2*Math.PI);c.strokeStyle=l+'9c';c.lineWidth=.65;c.stroke();
  for(let j=0;j<3;j++){bounds(c,x+2,y+38+j*25,w-4,1,d);bounds(c,x+5,y+39+j*25,w-10,.6,l+'77')}
  bounds(c,x+w*.22,y+29,w*.07,h*.65,l+'46');
  oval(c,x+w*.64,y+50,6,6,n);oval(c,x+w*.64,y+50,3.7,3.7,a+'5f');stroke(c,[[x+w*.64,y+50],[x+w*.64+2,y+47]],a+'dd',.8);
 }
 for(let j=0;j<3;j++){let y=38+j*9;stroke(c,[[-2,y],[132,y],[144,y-12],[331,y-12],[347,y],[480,y]],n,4.5);stroke(c,[[-2,y-1.3],[132,y-1.3],[144,y-13.3],[331,y-13.3],[347,y-1.3],[480,y-1.3]],l+'64',.66)}
}
function crystal(c,p,r){
 const [n,m,d,a,l]=p;
 function prism(x,y,h,lean,w,light){
   radial(c,x+lean*.6,y-h*.55,h*.87,a,light);
   const t=x+lean;
   poly(c,[[x-w,y],[t-w*.53,y-h*.81],[t+w*.37,y-h],[t+w*.81,y-h*.76],[x+w,y]],d);
   poly(c,[[x-w,y],[t-w*.53,y-h*.81],[t+w*.37,y-h],[x-w*.1,y]],m);
   poly(c,[[x-w*.1,y],[t+w*.37,y-h],[t+w*.81,y-h*.76],[x+w,y]],l+'9b');
   stroke(c,[[x-w*.1,y],[t+w*.37,y-h]],a+'89',.78);
   stroke(c,[[t-w*.40,y-h*.59],[t,y-h*.77]],a+'87',.64);
 }
 for(let j=0;j<19;j++){const h=17+r()*79;prism(j*26+r()*17,229,h,r()*55-24,2+r()*7,'17')}
 for(const [x,y,h,k,w] of [[25,234,114,17,13],[57,240,73,-17,9],[434,245,109,-16,11],[467,242,147,-15,11],[179,216,55,-9,7],[300,210,82,14,8]])prism(x,y,h,k,w,'32');
 for(let i=0;i<120;i++){const x=r()*480,y=34+r()*183;if(r()<.5)oval(c,x,y,r()*1.2+.1,r()*.6,l+'59')}
}
function gear(c,x,y,r,dark,line){
 const p=[];
 for(let k=0;k<18;k++)for(let j=0;j<4;j++){const a=(k+(j===0?0:j===1?.18:j===2?.6:.78))*Math.PI/9,rad=(j===1||j===2?r:r-4);p.push([x+Math.sin(a)*rad,y+Math.cos(a)*rad])}
 poly(c,p,dark);oval(c,x,y,r*.72,r*.72,line);oval(c,x,y,r*.67,r*.67,dark);oval(c,x,y,r*.40,r*.40,line);oval(c,x,y,r*.35,r*.35,dark);oval(c,x,y,r*.16,r*.16,line);
}
function chains(c,p,r){
 const [n,m,d,a,l]=p;radial(c,245,119,107,a,'47');
 c.save();c.globalAlpha=.8;gear(c,230,103,84,n,l+'7c');gear(c,321,146,38,d,l+'72');gear(c,133,151,45,d,l+'62');c.restore();
 for(const [x,w] of [[30,24],[75,19],[123,8],[184,12],[273,19],[358,12],[408,20],[457,17]]){
  chain(c,x,-5,197+r()*41,3+l.length/4,d,.97+w/31);chain(c,x+2,-3,176+r()*45,3,l+'62',.7+w/32);
 }
 for(const x of [47,413]){radial(c,x,85,57,a,'41');poly(c,[[x-12,93],[x-8,74],[x+9,74],[x+10,94]],d);bounds(c,x-5,77,8,14,a+'a9')}
}
function storm(c,p,r){
 const [n,m,d,a,l]=p;
 for(let i=0;i<10;i++){const k=i%3,x=i*58+17,w=18+r()*25,y=29+r()*95;arch(c,x,y,w,228-y,k===1?n:d);poly(c,[[x,y+25],[x+w/2,y-24],[x+w,y+25]],k===1?n:d);stroke(c,[[x+w*.52,y-2],[x+w*.52,223]],l+'67',.7)}
 const lines=[[[0,99],[77,134],[139,75],[195,123],[254,91],[310,141],[374,88],[480,115]],[[59,42],[71,74],[81,71],[77,105],[96,131]],[[376,51],[399,72],[390,84],[414,107],[421,148]]];
 for(const pts of lines){stroke(c,pts,a+'35',7);stroke(c,pts,a+'5a',3);stroke(c,pts,a+'9c',.7)}
 for(const [x,y] of [[74,117],[239,108],[399,125]]){radial(c,x,y,55,a,'4d');oval(c,x,y,7,7,n);oval(c,x,y,4,4,a+'b2');stroke(c,[[x-2,y+3],[x+1,y-2],[x+1,y],[x+3,y-3]],'#e4d7ff',.75)}
}
function lava(c,p,r){
 const [n,m,d,a,l]=p;
 for(let i=0;i<4;i++){
 const ridge=rock(28,139+i*29,0,W,r,29+i*2);
 poly(c,[...ridge,[W,227],[0,227]],[m,l+'6b',d,n][i]);stroke(c,ridge,l+'70',.65);
 }
 for(const [x,w,k] of [[60,10,50],[123,7,109],[274,13,47],[395,19,61],[450,14,30]]){
 radial(c,x,185,80,a,'32');
 poly(c,[[x-w*.25,k],[x+w*.41,k+12],[x+w*.21,120],[x+w*.74,147],[x+w*.47,218],[x-w*.63,226],[x-w*.4,161],[x-w*.86,116]],gradient(c,x,k,x,225,[[0,n],[.39,a+'21'],[.82,a+'60'],[1,'#ffaa4fab']]));
 stroke(c,[[x,k+20],[x-w*.3,117],[x+w*.14,162],[x+w*.1,226]],a+'89',.7);
 }
}
function arena(c,p,r){
 const [n,m,d,a,l]=p;
 for(const x of [-60,30,141,250,360,425]){arch(c,x,81,86,152,d);arch(c,x+7,88,72,141,n);arch(c,x+21,109,44,124,m+'71');for(let y=143;y<218;y+=7)bounds(c,x+9,y,69,2,d)}
 for(let i=0;i<3;i++){const y=135+i*25;poly(c,[[0,y-14],[W,y-14],[W,y-10],[0,y-7]],m+'7b')}
 for(const x of [73,221,386]){chain(c,x,0,47,1,d,.75);poly(c,[[x-9,41],[x+9,41],[x+7,119],[x,109],[x-7,119]],'#78393d9e');stroke(c,[[x-8,44],[x-6,113]],l+'8c',.7);poly(c,[[x-2,62],[x+1,57],[x+4,76],[x-2,81],[x-5,74]],a+'68')}
}
function heart(c,p,r){
 const [n,m,d,a,l]=p;
 radial(c,238,112,149,a,'6f');radial(c,238,110,91,a,'32');
 const shell=gradient(c,154,55,308,194,[[0,n],[.47,d],[.68,m],[1,n]]);
 arch(c,137,33,202,191,shell);arch(c,155,52,166,173,n);
 arch(c,169,60,138,123,gradient(c,169,60,303,195,[[0,m],[.37,d],[.79,a+'9d'],[1,'#ffa261cf']]));
 for(let i=0;i<10;i++)bounds(c,175+i*13.7,93,2.3,85,d+'b5');
 for(let i=0;i<5;i++)bounds(c,166,100+i*19,144,2,d+'ad');
 for(const [side,x] of [[-1,143],[1,334]]){
  for(let j=0;j<4;j++){const y=83+j*23;stroke(c,[[x,y],[x+side*(37+j*12),y],[x+side*(47+j*12),y+14],[x+side*176,y+14]],n,6);stroke(c,[[x,y-2],[x+side*(37+j*12),y-2],[x+side*(47+j*12),y+12],[x+side*176,y+12]],l+'5a',1.2)}
  chain(c,x,-4,207,2,l+'6a',1);
 }
}
const paintings={gate,steam:tanks,crystal,chains,storm,lava,arena,heart};
const cache={};
function bake(key,p){
 const [n,m,d,a,l]=p,art=document.createElement('canvas');art.width=W*2;art.height=H*2;
 const c=art.getContext('2d');c.scale(2,2);const r=rng(77+paintIndex.indexOf(key)*132);
 bounds(c,0,0,W,H,gradient(c,0,0,0,H,[[0,n],[.52,d],[.84,m],[1,n]]));
 for(let i=0;i<4;i++)radial(c,(i+1)*91,100+r()*114,85+r()*65,l,'22');
 c.save();c.globalAlpha=.32;
 for(let i=0;i<5;i++)poly(c,[[52+i*92,0],[64+i*89,0],[113+i*102,231],[70+i*84,214]],gradient(c,0,6,0,219,[[0,l+'87'],[1,l+'00']]));
 c.restore();
 paintings[key](c,p,r);
 if(key==='lava'||key==='crystal')stalactites(c,r,35,n);
 if(key==='heart'||key==='gate')stalactites(c,r,22,n+'ad');
 const q=c.createRadialGradient(241,143,41,241,142,264);q.addColorStop(0,'#140d1900');q.addColorStop(1,'#080610a0');bounds(c,0,0,W,H,q);
 for(let i=0;i<2350;i++){const x=r()*W,y=r()*F;bounds(c,x,y,.35+r(),.25+r()*.68,i%4===0?l+'45':'#07071744')}
 return art;
}
function scene(c,room,stage,time,open){
 let key=stage.theme||paintIndex[room]||'gate';if(!themes[key])key='gate';
 const p=themes[key],[n,m,d,a,l]=p,r=rng((room+1)*111);
 if(!cache[key])cache[key]=bake(key,p);
 c.save();c.drawImage(cache[key],0,0,W,H);
 for(let j=0;j<46;j++){const x=(j*103.07+time*(1+j%4))%W,y=(248-(j*17+time*(4+j%17))%222);c.globalAlpha=.06+.19*(1+Math.sin(time*2+j));oval(c,x,y,.38+j%3*.23,.36+j%3*.29,j%5?a:l)}
 c.globalAlpha=1;
 // Door and lamps sit behind the combat surface.
 radial(c,459,202,39,open?'#80f4cc':a,open?'70':'22');
 arch(c,446,174,27,53,n);arch(c,448,176,23,52,l);arch(c,450,178,19,50,open?'#183643':n);
 if(open){
 const shimmer=.5+.19*Math.sin(time*6);c.globalAlpha=shimmer;
 arch(c,454,182,11,44,gradient(c,454,181,454,226,[[0,'#50edc700'],[.8,'#71f1c88a'],[1,'#9effd4']]));c.globalAlpha=1;
 }else{
 for(let k=0;k<4;k++)bounds(c,450.6+k*5,179,1.47,48,l);
 bounds(c,450,211,19,2.1,l);oval(c,459.5,212,2,2,a);
 }
 // Readable hard edges and a subdued foreground lip.
 bounds(c,0,F,W,44,gradient(c,0,F,0,H,[[0,d],[.38,n],[1,'#08080f']]));
 function ledge(x,y,w,h,floor=false){
 const edge=floor?2.4:1.7;
 poly(c,[[x-1,y],[x+w,y],[x+w-1,y+3],[x+w-7,y+h],[x+5,y+h],[x,y+3]],gradient(c,x,y,x,y+h,[[0,l],[.22,m],[.6,d],[1,n]]));
 for(let at=x+3,j=0;at<x+w-3;j++){const v=3+r()*22;bounds(c,at,y,Math.min(v,x+w-at),edge,j%4?l:a+'b0');if(j%2)stroke(c,[[at,y+edge],[at-1,y+h-3]],n+'c7',1);at+=v+2}
 if(floor)stones(c,x,y+11,w,21,r,l+'60');
 else for(const at of [x+6,x+w-7]){poly(c,[[at-2,y+h-2],[at+2,y+h-2],[at,y+h+4]],n);oval(c,at,y+h-3,.9,.9,l)}
 }
 ledge(0,F,W,16,true);for(const [x,y,w] of stage.ledges)ledge(x,y,w,7.5);
 const front=gradient(c,0,252,0,270,[[0,'#09081100'],[1,'#090811']]);bounds(c,0,249,W,21,front);
 c.restore();
}
return {scene};
})();

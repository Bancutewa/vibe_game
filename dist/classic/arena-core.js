/* HẦM THAN / Heliac. Deterministic arena rules. World-space metres; Y is up. */
(function (root) {
  'use strict';
  const missions = [
    ['Cổng Tro','Khe nứt đầu tiên','Áp sát, nhấn F hất tung rồi Q đổi sang súng.','gate',['guard guard','guard guard moth']],
    ['Hầm Áp Suất','Cuộc rượt đuổi trong hơi nóng','Thấy vòng sáng dưới chân? Lướt ra trước khi nó nổ.','steam',['guard sniper','moth guard guard']],
    ['Mỏ Lam Thạch','Những bóng ma trên cao','Giữ F với súng để tích đạn xuyên nhiều mục tiêu.','crystal',['moth moth guard','sniper moth sniper']],
    ['Xưởng Xích','Kẻ Canh Xích','Tránh cú dậm chân của hộ vệ rồi đánh lúc nó khựng lại.','chains',['guard shield','brute guard']],
    ['Tháp Lôi','Lời thề của sấm','Phá thế thủ bằng F của kiếm hoặc phát súng tích đầy.','storm',['shield guard moth','sniper moth shield']],
    ['Cầu Dung Nham','Không được dừng bước','Đổi hướng khi dấu đỏ xuất hiện, tránh bị ép sát góc.','lava',['guard shield sniper','moth guard moth','brute']],
    ['Đấu Trường Xỉ','Vệ Sĩ Xỉ Thép','Xử lý địch bay trước khi đối đầu hộ vệ.','arena',['sniper guard moth','shield guard guard','brute sniper']],
    ['Tim Lò','Kẻ nuốt mặt trời','Cai Lò đổi nhịp ở nửa máu. Đợi hiệu lệnh rồi lướt ngang.','heart',['shield moth','boss']]
  ].map(([name,subtitle,hint,theme,waves])=>({name,subtitle,hint,theme,waves:waves.map(w=>w.split(' '))}));
  const TYPES={
    guard: {hp:8,speed:2.1,range:1.53},
    moth:  {hp:4,speed:2.3,range:7.8,fly:true,ranged:true},
    sniper:{hp:6,speed:1.4,range:9,ranged:true},
    shield:{hp:11,speed:1.65,range:1.8},
    brute: {hp:30,speed:1.85,range:3.0,big:true},
    boss:  {hp:66,speed:2.65,range:3.8,big:true}
  };
  const EPS=1e-6;
  const clip=(n,min,max)=>Math.max(min,Math.min(n,max));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function bounds(a){
    a.x=clip(a.x,-8,8); a.z=clip(a.z,-6,6);
  }
  function pose(a,tag,force=false){
    if(a.pose!==tag||force){a.pose=tag;a.poseT=0}
  }
  function tick(a,keys,dt){
    for(const k of keys)a[k]=Math.max(0,a[k]-dt);
  }
  function rank(style){
    return style>=96?'SSS':style>=82?'SS':style>=67?'S':style>=48?'A':style>=30?'B':style>=13?'C':'D';
  }
  function create(index=0,{training=false}={}){
    const s={step,reset,training};
    let sequence=0,marks=[],hazardAt=Infinity,waveDelay=0,signTime=0,hitStop=0,commands={},lastDown={};
    const p={}; s.player=p;
    function tell(message,duration=1.75){s.notice=message;signTime=duration}
    function reset(i=s.mission){
      i=clip(Number(i)|0,0,missions.length-1);
      Object.assign(s,{mission:i,clock:0,phase:'fight',wave:0,waves:training?1:missions[i].waves.length,enemies:[],effects:[],projectiles:[],notice:'',kills:0,bestRank:'D',bestStyle:0});
      Object.assign(p,{
        x:0,y:0,z:2.5,yaw:Math.PI,vx:0,vy:0,vz:0,hp:8,maxHp:8,weapon:'sword',
        pose:'idle',poseT:0,inv:0,style:0,rank:'D',charge:0,charging:false,
        dashCd:0,dashLeft:0,dashX:0,dashZ:0,stun:0,lock:0,holdAir:0,attackCd:0,specialCd:0,
        cd:{sword:0,gun:0},chain:{sword:0,gun:0},chainUntil:{sword:0,gun:0},
        combo:0,comboTime:0,lastFamily:'',sameFamily:0,comboFamily:'',recent:[],swapped:false,swapTime:0,
        slam:false,slamCd:0,target:null,slashCount:0,aim:0,arc:0
      });
      commands={};lastDown={};marks=[];waveDelay=0;hitStop=0;signTime=0;
      hazardAt=['steam','storm','lava'].includes(missions[i].theme)?4.3:Infinity;
      spawnWave();
      return s;
    }
    function effect(kind,a,life=.32,radius=1,hostile=false,extras={}){
      const e={id:++sequence,kind,x:a.x,y:a.y||0,z:a.z,yaw:a.yaw||0,t:0,life,radius,hostile,...extras};
      s.effects.push(e);return e;
    }
    function spawnWave(){
      const i=training?0:s.wave++,list=training?['guard']:missions[s.mission].waves[i];
      if(training)s.wave=1;
      // First encounter keeps one target within a short approach of the player.
      const spots=i%2?[[4.6,-2.7],[-4.5,-1],[0,-4.6],[6,2]]:[[-1.05,-.45],[3.65,-3.6],[-4.9,-3.5],[5,3]];
      for(let j=0;j<list.length;j++){
        const kind=list[j],stats=TYPES[kind],fly=!!stats.fly;
        const [sx,sz]=kind==='boss'?[0,-3.5]:training?[p.x,p.z>0?p.z-1.75:p.z+1.75]:s.mission===0&&!i&&!j?[-.65,-.06]:spots[j];
        const x=!training&&distance({x:sx,z:sz},p)<2.4?(p.x>0?-4:4):sx;
        const y=fly?1.45:0;
        const e={id:++sequence,x,y,z:sz,yaw:Math.atan2(p.x-x,p.z-sz),vy:0,vx:0,vz:0,
          kind,hp:training?11:stats.hp,maxHp:training?11:stats.hp,pose:'idle',poseT:0,inv:0,timer:.68+j*.24,wind:0,
          mode:'seek',stun:0,flash:0,hover:0,broken:0,air:0,pattern:0,hit:false,angry:false};
        s.enemies.push(e);effect('spawn',e,.57,stats.big?1.6:.81,true);
      }
      tell(training?'F → Nhảy → Q → J J J → Q → F':s.wave===1?missions[s.mission].hint:'Đợt '+s.wave+' / '+s.waves,s.wave===1?3.3:1.5);
    }
    function nearest(axisX,axisZ,range,preferAir=false){
      let best=null,value=Infinity;
      for(const e of s.enemies){
        if(e.hp<=0)continue;
        const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);
        if(d>range)continue;
        const dot=(axisX*dx+axisZ*dz)/Math.max(.01,d);
        const score=d-(dot*.90)-(preferAir&&e.air>0?3:0)-(e.id===p.target ? .42 : 0);
        if(score<value){value=score;best=e}
      }
      return best;
    }
    function aim(axisX,axisZ,range,preferAir){
      const e=nearest(axisX,axisZ,range,preferAir);
      if(e){p.target=e.id;p.yaw=Math.atan2(e.x-p.x,e.z-p.z)}
      else if(axisX||axisZ)p.yaw=Math.atan2(axisX,axisZ);
      return e;
    }
    function nextAttack(family){return {id:++sequence,family,scored:false}}
    function score(a,air){
      if(a.scored)return;
      a.scored=true;
      const switched=p.swapped&&p.swapTime>0;
      const repeated=p.lastFamily===a.family;
      p.sameFamily=repeated?p.sameFamily+1:0;
      // Normal chain variations cannot be farmed by holding down one button.
      const gain=(repeated?(p.sameFamily===1?2.0:p.sameFamily===2?.8:-1.1):7)+(switched?5:0)+(air&&p.sameFamily<2?2.5:0);
      p.style=clip(p.style+gain,0,100);p.lastFamily=a.family;p.swapped=false;
      p.combo++;p.comboTime=2.6;p.rank=rank(p.style);
      if(p.style>s.bestStyle){s.bestStyle=p.style;s.bestRank=p.rank}
    }
    function hurt(from){
      if(p.inv>0||p.dashLeft>0||s.phase!=='fight')return;
      p.hp-=1;p.inv=1.07;p.stun=.23;p.slam=false;p.holdAir=0;
      p.style=Math.max(0,p.style*.57-6);p.combo=0;p.rank=rank(p.style);
      p.charge=0;p.charging=false;p.lastFamily='';p.sameFamily=0;p.lock=0;
      const dyaw=Math.atan2(p.x-from.x,p.z-from.z);
      p.vx=Math.sin(dyaw)*4.1;p.vz=Math.cos(dyaw)*4.1;
      pose(p,p.hp===0?'dead':'hurt',true);
      effect('impact',{...p,y:p.y+1},.30,.85,true);
      hitStop=.043;
      if(p.hp===0){s.phase='dead';tell('Tàn lửa');return}
    }
    function hit(e,attack,amount,kind,dx,dz){
      if(e.hp<=0)return false;
      const stats=TYPES[e.kind],air=e.air>0||e.y>.3;
      const front=dx*Math.sin(e.yaw)+dz*Math.cos(e.yaw)<-.12;
      if(e.kind==='shield'&&e.broken<=0&&e.mode==='seek'&&front&&!air){
        if(kind==='launch'||kind==='slam'||kind==='charged'){
          e.broken=3.3;tell('Vỡ giáp',.86);
        }else{
          if(kind==='slash'&&p.chain.sword===3){e.broken=1.4;amount=1}
          else{effect('impact',{...e,y:e.y+1.08},.21,.42,true);return false}
        }
      }
      const melee=kind==='slash'||kind==='launch'||kind==='slam';
      e.hp=Math.max(0,e.hp-amount);e.flash=.10;
      score(attack,air);
      effect('impact',{...e,y:e.y+(stats.fly?.42:1.0)},.22,amount>=4?.91:.53,false,{power:amount});
      if(melee)hitStop=Math.max(hitStop,kind==='slam'?.047:amount>=4?.036:.017);
      if(e.hp===0){
        pose(e,'dead',true);s.kills++;e.mode='dead';
        effect('impact',{...e,y:e.y+.68},.38,stats.big?1.65:1.05);
        return true;
      }
      if(!stats.big){
        const force=kind==='slam'?5.2:kind==='charged'?4.3:kind==='slash'&&p.chain.sword===3?5:.90;
        e.vx=dx*force;e.vz=dz*force;
        if(kind==='launch'){e.vy=10.7;e.air=1.48;e.hover=.0;e.y=Math.max(.06,e.y);e.stun=.76}
        else if(kind==='slam'){e.vy=-18;e.hover=0;e.air=0;e.y=0;e.stun=.81}
        else if(e.air>0){
          e.vy=kind==='shot'?(attack.finisher?3.3:1.65):3.7;
          e.hover=kind==='shot'&&attack.finisher?.37:.14;e.air=1;e.stun=.41;
        }else if(kind==='charged'||melee){e.stun=kind==='charged'?.39:.23}
        if(e.stun>0){pose(e,'hurt',true);e.mode='seek';e.timer=Math.max(.18,e.timer)}
      }
      return true;
    }
    function swordCut(kind,axisX,axisZ){
      const special=kind==='launch',n=p.chain.sword;
      const a=nextAttack(special?'launch':'slash');
      const target=aim(axisX,axisZ,3.35,p.y>.14);
      const sx=Math.sin(p.yaw),sz=Math.cos(p.yaw);
      if(target){
        const lunge=clip(distance(target,p)-1.1,0,special?.76:.58);
        p.x+=sx*lunge;p.z+=sz*lunge;bounds(p)
      }
      pose(p,special?'launch':'slash'+n,true);
      p.attackCd=special?.24:n===3?.41:.24;
      p.lock=special?.31:n===3?.35:.23;
      if(special)p.cd.sword=.84;
      if(p.y>.08)p.holdAir=.155;
      const reach=special?2.32:n===3?2.58:2.22;
      effect(kind,p,special?.41:.27,reach,false,{stage:n});
      for(const e of s.enemies){
        const d=distance(e,p),dot=((e.x-p.x)*sx+(e.z-p.z)*sz)/Math.max(.01,d);
        if(d>reach+(TYPES[e.kind].big?.35:0)||d>.5&&dot<(n===3?-.46:.04))continue;
        const dy=e.y-p.y;
        if(dy>(special?2.5:1.55)||dy< -1.7)continue;
        hit(e,a,special?2:n===3?4:2,kind,sx,sz);
      }
    }
    function slam(){
      p.slam=true;p.holdAir=0;p.vy=-20;p.attackCd=.32;p.lock=.38;
      p.cd.sword=.64;p.inv=Math.max(p.inv,.18);pose(p,'slam',true);
      const e=nearest(0,0,3.2,true);
      if(e){p.x+=(e.x-p.x)*.46;p.z+=(e.z-p.z)*.46;bounds(p)}
    }
    function landSlam(){
      p.slam=false;p.lock=.23;p.attackCd=.24;p.inv=Math.max(p.inv,.16);
      const a=nextAttack('slam');
      effect('slam',p,.54,3.12);
      for(const e of s.enemies){
        const d=distance(e,p);if(d>3.12)continue;
        hit(e,a,5,'slam',(e.x-p.x)/Math.max(d,.01),(e.z-p.z)/Math.max(d,.01))
      }
    }
    function shot(axisX,axisZ,charge=null){
      const strong=charge!==null,charged=strong&&charge>=.69,n=p.chain.gun;
      const target=aim(axisX,axisZ,22,true),a=nextAttack(strong?'charged':'shot');
      const speed=strong?23:27,x=p.x,y=p.y+1.20,z=p.z;
      const vx=Math.sin(p.yaw)*speed,vz=Math.cos(p.yaw)*speed;
      const ty=target?target.y+(TYPES[target.kind].fly?.44:.98):y;
      const duration=target?distance(target,p)/speed:.4;
      const vy=(ty-y)/Math.max(.045,duration);
      a.finisher=n===3&&!strong;
      pose(p,strong?'charged':'shot'+n,true);
      p.attackCd=strong?.32:n===3?.35:.18;p.lock=strong?.29:.18;
      if(p.y>.05){p.holdAir=n===3?.25:.145;p.vy=Math.max(p.vy,-.2)}
      if(strong)p.cd.gun=.46;
      const kind=charged?'charged':'shot';
      s.projectiles.push({id:++sequence,x,y,z,vx,vy,vz,yaw:p.yaw,kind,hostile:false,life:1.02,
        damage:strong?(charged?7:2+Math.floor(charge*4)):a.finisher?2:1,target:target?.id,
        seen:[],source:a,follow:!charged,radius:charged?.57:.28});
      effect(strong?'charge':'shot',{x:x+vx*.028,y,z:z+vz*.028,yaw:p.yaw},strong?.38:.20,strong?1.25:.66);
      p.charging=false;p.charge=0;
    }
    function enemyShot(e,offset=0){
      const x=e.x,z=e.z,y=e.y+(TYPES[e.kind].fly?.49:1.1);
      const yaw=Math.atan2(p.x-x,p.z-z)+offset,speed=e.kind==='boss'?7.2:e.kind==='sniper'?7.4:5.6;
      const vy=(p.y+.9-y)*speed/Math.max(1,distance(p,e));
      s.projectiles.push({id:++sequence,x,y,z,yaw,vx:Math.sin(yaw)*speed,vz:Math.cos(yaw)*speed,vy,
        kind:'orb',hostile:true,life:3.2,radius:.22});
      effect('shot',{x,y,z,yaw},.22,.49,true);
    }
    function updateShots(dt){
      for(const z of s.projectiles){
        z.life-=dt;
        if(!z.hostile&&z.follow){
          const e=s.enemies.find(e=>e.id===z.target&&e.hp>0);
          if(e){
            const d=distance(e,z),span=Math.max(.025,d/27);
            z.vx=(e.x-z.x)/span;z.vz=(e.z-z.z)/span;
            z.vy=(e.y+(TYPES[e.kind].fly?.45:.98)-z.y)/span
          }
        }
        z.x+=z.vx*dt;z.y+=z.vy*dt;z.z+=z.vz*dt;
        if(z.hostile){
          if(distance(p,z)<.57&&z.y>p.y-.10&&z.y<p.y+1.89){hurt(z);z.life=0}
        }else{
          for(const e of s.enemies){
            if(e.hp<=0||z.seen.includes(e.id))continue;
            const d=distance(e,z),stats=TYPES[e.kind];
            if(d>z.radius+(stats.big?.69:.44)||z.y<e.y-.10||z.y>e.y+(stats.fly?1.1:stats.big?2.58:2))continue;
            z.seen.push(e.id);hit(e,z.source,z.damage,z.kind,Math.sin(z.yaw),Math.cos(z.yaw));
            if(z.kind!=='charged'){z.life=0;break}
          }
        }
        if(z.y<-.1||Math.abs(z.x)>8.7||Math.abs(z.z)>6.8)z.life=0;
      }
      s.projectiles=s.projectiles.filter(z=>z.life>0);
    }
    function warn(x,z,r,delay){
      const marker=effect('warning',{x,y:.02,z},delay,r,true);marks.push(marker);
    }
    function updateThreats(dt){
      if(!training&&s.clock>=hazardAt&&s.enemies.some(e=>e.hp>0)){
        const theme=missions[s.mission].theme;
        warn(p.x,p.z,theme==='storm'?1.75:1.50,theme==='steam'?1.15:.98);
        if(theme==='lava')warn(clip(p.x+2.7,-7,7),clip(p.z-1.4,-5,5),1.5,1.14);
        hazardAt=s.clock+(theme==='steam'?5.0:3.7);
      }
      for(const m of marks){
        if(m.t+EPS<m.life)continue;
        effect('slam',m,.41,m.radius,true);
        if(p.y<.81&&distance(m,p)<m.radius)hurt(m);
      }
      marks=marks.filter(m=>m.t+EPS<m.life);
    }
    function updateEnemy(e,dt){
      e.poseT+=dt;if(e.hp<=0)return;
      const stats=TYPES[e.kind],boss=e.kind==='boss';
      tick(e,['timer','stun','flash','broken','hover','air'],dt);
      if(boss&&e.hp<e.maxHp*.5&&!e.angry){e.angry=true;tell('Cai Lò • Cuồng nộ',1.4)}
      if(e.air>0||e.vy!==0||(!stats.fly&&e.y>0)){
        if(e.hover<=0){e.vy-=21*dt;e.y+=e.vy*dt}
        e.x+=e.vx*dt;e.z+=e.vz*dt;bounds(e);
        if(e.y<=0){e.vy=0;e.air=0;e.y=0;e.stun=Math.max(e.stun,.18)}
        else return;
      }
      if(stats.fly)e.y=1.35+Math.sin(s.clock*2.2+e.id)*.24;
      if(e.stun>0){
        e.x+=e.vx*dt;e.z+=e.vz*dt;e.vx*=Math.exp(-7*dt);e.vz*=Math.exp(-7*dt);
        bounds(e);return;
      }
      const dx=p.x-e.x,dz=p.z-e.z,d=Math.max(.01,Math.hypot(dx,dz));
      if(training){pose(e,'idle');e.yaw=Math.atan2(dx,dz);return}
      if(e.mode==='seek'){
        e.yaw=Math.atan2(dx,dz);
        if(e.timer<=0&&(d<stats.range||boss&&e.pattern%3===1)){
          e.mode='wind';e.hit=false;
          e.attack=stats.ranged?'shot':boss&&e.pattern%3===1?'fan':stats.big&&e.pattern%2===0?'quake':'rush';
          e.timer=stats.big?(e.angry?.54:.78):stats.ranged?.52:e.kind==='shield'?.66:.52;
          e.wind=e.timer;e.pattern++;pose(e,'wind',true);
          if(e.attack==='quake')warn(e.x,e.z,boss?3.45:3.04,e.timer);
          else if(e.attack==='rush')effect('warning',{x:e.x+Math.sin(e.yaw)*.91,y:.025,z:e.z+Math.cos(e.yaw)*.91,yaw:e.yaw},e.timer,stats.big?1.48:.97,true);
          else effect('charge',e,e.timer,.7,true);
        }else{
          const step=stats.ranged?(d>5.3?1:d<2.9?-.54:0):d>1.08?1:0;
          const speed=stats.speed*(e.angry?1.25:1)*(1+s.mission*.026);
          const drift=stats.ranged&&d<6.8?(e.id%2===0?.51:-.51):0;
          e.vx=(dx*step+dz*drift)*speed/d;e.vz=(dz*step-dx*drift)*speed/d;
          e.x+=e.vx*dt;e.z+=e.vz*dt;pose(e,step||drift?'run':'idle');
        }
      }else if(e.mode==='wind'&&e.timer<=0){
        e.mode='strike';pose(e,'strike',true);e.timer=stats.big?.34:.20;
        if(e.attack==='shot'||e.attack==='fan'){
          const arc=e.attack==='fan'?(e.angry?[-.57,-.29,0,.29,.57]:[-.28,0,.28]):[0];
          for(const v of arc)enemyShot(e,v);
        }else if(e.attack==='rush')effect('slash',e,.26,stats.big?2.35:1.45,true);
      }else if(e.mode==='strike'){
        if(e.attack==='rush'){
          const sx=Math.sin(e.yaw),sz=Math.cos(e.yaw),speed=stats.big?6:2.6;
          e.x+=sx*speed*dt;e.z+=sz*speed*dt;
          if(!e.hit&&distance(e,p)<(stats.big?2.15:1.56)&&p.y<1.0&&dx*sx+dz*sz>-.4){
            hurt(e);e.hit=true
          }
        }
        if(e.timer<=0){e.mode='seek';e.timer=e.angry?.48:stats.ranged?1.75:stats.big?.85:.96}
      }
      bounds(e);
    }
    function updatePlayer(dt,down){
      p.poseT+=dt;
      tick(p,['dashCd','dashLeft','inv','attackCd','stun','lock','holdAir','swapTime','comboTime','slamCd'],dt);
      tick(p.cd,['sword','gun'],dt);
      if(p.comboTime<=0){p.combo=0;p.lastFamily='';p.sameFamily=0;p.style=Math.max(0,p.style-6.8*dt);p.rank=rank(p.style)}
      for(const k of ['sword','gun'])if(s.clock>p.chainUntil[k])p.chain[k]=0;
      let dx=Number(!!down.right)-Number(!!down.left),dz=Number(!!down.back)-Number(!!down.forward);
      const length=Math.hypot(dx,dz);if(length){dx/=length;dz/=length}
      if(commands.swap&&p.stun===0){
        p.weapon=p.weapon==='sword'?'gun':'sword';p.charging=false;p.charge=0;
        p.swapped=!!p.combo;p.swapTime=1.25;p.attackCd=0;
        if(!p.slam&&!p.dashLeft){p.lock=0;pose(p,'idle')}
        effect('swap',p,.31,1.3,false,{weapon:p.weapon});commands.swap=0;
      }
      if(commands.dash&&p.stun<=0&&p.dashCd<=0&&!p.slam){
        p.dashLeft=.16;p.dashCd=.52;p.inv=Math.max(p.inv,.22);p.holdAir=0;
        p.dashX=length?dx:Math.sin(p.yaw);p.dashZ=length?dz:Math.cos(p.yaw);
        p.yaw=Math.atan2(p.dashX,p.dashZ);p.vy=0;p.lock=0;p.attackCd=0;
        p.charge=0;p.charging=false;commands.dash=0;
        pose(p,'dash',true);effect('dash',p,.33,2.61);
      }
      if(p.stun<=0&&!p.slam&&!p.dashLeft){
        if(commands.jump&&p.y<=EPS){p.vy=10.5;p.holdAir=0;commands.jump=0;p.lock=0;pose(p,'jump',true)}
        if(commands.special){
          if(p.weapon==='sword'&&p.y>.04){slam();commands.special=0}
          else if(p.weapon==='sword'&&p.cd.sword<=0){swordCut('launch',dx,dz);commands.special=0}
          else if(p.weapon==='gun'&&p.cd.gun<=0){p.charging=true;p.charge=0;pose(p,'charge',true);commands.special=0}
        }
        if(p.charging){
          p.charge=clip(p.charge+dt/1.01,0,1);aim(dx,dz,22,true);
          if(commands.release||!down.special){shot(dx,dz,p.charge);commands.release=0}
        }else if((commands.attack||down.attack)&&p.attackCd<=0&&!p.slam){
          const k=p.weapon;
          p.chain[k]=p.chain[k]%3+1;p.chainUntil[k]=s.clock+1.08;
          if(k==='sword')swordCut('slash',dx,dz);else shot(dx,dz);
          commands.attack=0;
        }
      }
      if(p.stun>0){p.vx*=Math.exp(-6*dt);p.vz*=Math.exp(-6*dt)}
      else if(p.dashLeft>0){p.vx=p.dashX*17.4;p.vz=p.dashZ*17.4}
      else{
        const speed=p.slam?0:p.charging?2.7:p.lock>0?3.6:5.75;
        p.vx=dx*speed;p.vz=dz*speed;
        if(!p.charging&&!p.slam&&p.lock<=0){
          if(length)p.yaw=Math.atan2(dx,dz);
          pose(p,p.y>EPS||p.vy>0?'jump':length?'run':'idle');
        }
      }
      p.x+=p.vx*dt;p.z+=p.vz*dt;bounds(p);
      if(!p.dashLeft&&!p.holdAir){p.vy-=22.4*dt;p.y+=p.vy*dt}
      if(p.y<=0){p.y=0;p.vy=0;if(p.slam)landSlam()}
      p.specialCd=p.cd[p.weapon];
    }
    function step(dt,input={}){
      if(s.phase!=='fight'||!Number.isFinite(dt)||dt<=0)return;
      const {down={},pressed={},released={}}=input;
      for(const name of ['attack','swap','jump','dash','special']){
        if(pressed[name]||(down[name]&&!lastDown[name]))commands[name]=name==='attack'?.165:.125;
        if(name==='special'&&(released.special||(!down.special&&lastDown.special)))commands.release=.14;
      }
      lastDown={...down};
      if(hitStop>0){hitStop=Math.max(0,hitStop-dt);return}
      dt=Math.min(dt,.05);s.clock+=dt;
      signTime-=dt;if(signTime<=0)s.notice='';
      for(const f of s.effects)f.t+=dt;
      s.effects=s.effects.filter(f=>f.t<f.life);
      updatePlayer(dt,down);
      for(const k in commands)commands[k]=Math.max(0,commands[k]-dt);
      for(const e of s.enemies)updateEnemy(e,dt);
      // Separate crowded silhouettes without interfering with air juggles.
      for(let i=0;i<s.enemies.length;i++){
        const e=s.enemies[i];if(e.hp<=0||e.air>0||e.mode!=='seek')continue;
        for(let j=0;j<i;j++){
          const b=s.enemies[j];if(b.hp<=0||Math.abs(b.y-e.y)>.7)continue;
          const d=distance(e,b);
          if(d>0&&d<.92){const q=(.92-d)*.28/d; e.x+=(e.x-b.x)*q;e.z+=(e.z-b.z)*q;bounds(e)}
        }
      }
      updateShots(dt);updateThreats(dt);
      s.enemies=s.enemies.filter(e=>e.hp>0||e.poseT<.32);
      if(s.phase!=='fight')return;
      if(!s.enemies.some(e=>e.hp>0)){
        if(!waveDelay){
          waveDelay=.89;s.projectiles=[];marks=[];s.effects=s.effects.filter(e=>!e.hostile);
          if(!training&&s.wave===s.waves){s.phase='clear';tell('Đã thanh tẩy • '+missions[s.mission].name);return}
          tell(training?'Mục tiêu mới':'Đã dọn đợt '+s.wave,.75);
        }
        waveDelay-=dt;
        if(waveDelay<=0){waveDelay=0;p.hp=Math.min(p.maxHp,p.hp+1);spawnWave()}
      }
    }
    return reset(index);
  }
  const api={missions,create};
  if(root)root.ArenaCore=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:null);

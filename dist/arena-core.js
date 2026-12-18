/* HẦM THAN / Heliac. Deterministic arena rules. World-space metres; Y is up. */
(function (root) {
  'use strict';
  const missions = [
    ['Cổng Tro','Khe nứt đầu tiên','Giữ J để nối ba đòn. Nhấn Q giữa chuỗi để đổi vũ khí.','gate',['guard guard','guard guard moth']],
    ['Hầm Áp Suất','Cuộc rượt đuổi trong hơi nóng','Thấy vòng sáng dưới chân? Lướt ra trước khi nó nổ.','steam',['guard sniper','guard guard sniper','moth guard guard']],
    ['Mỏ Lam Thạch','Những bóng ma trên cao','Giữ F với súng để tích đạn xuyên nhiều mục tiêu.','crystal',['moth moth guard','shield moth','sniper moth sniper']],
    ['Xưởng Xích','Kẻ Canh Xích','Lưỡi Xích • Nhấn F kéo lính nhẹ về phía mình.','chains',['guard shield','brute guard']],
    ['Tháp Lôi','Lời thề của sấm','Găng Xung Kích • Nhấn F phá giáp và đánh bật kẻ địch.','storm',['shield guard moth','shield guard sniper','sniper moth shield']],
    ['Cầu Dung Nham','Không được dừng bước','Đổi hướng khi dấu đỏ xuất hiện, tránh bị ép sát góc.','lava',['guard shield sniper','moth guard moth','brute']],
    ['Đấu Trường Xỉ','Vệ Sĩ Xỉ Thép','Xử lý địch bay trước khi đối đầu hộ vệ.','arena',['sniper guard moth','shield guard guard','brute sniper']],
    ['Tim Lò','Kẻ nuốt mặt trời','Cai Lò đổi nhịp ở nửa máu. Đợi hiệu lệnh rồi lướt ngang.','heart',['shield moth','boss']]
  ].map(([name,subtitle,hint,theme,waves])=>({name,subtitle,hint,theme,waves:waves.map(w=>w.split(' '))}));
  // The original arenas remain available to Classic, training and Hunt.
  // Expedition rooms have two authored packs, except the solo final boss.
  // Pack order matters: melee pressures up close; ranged threats
  // are disclosed as a distinct arrival, not spawned directly on the player.
  const EXPEDITIONS=[
    ['guard guard guard guard / guard moth guard','guard guard moth guard / guard moth guard shield'],
    ['guard guard sniper guard / guard moth sniper','guard guard sniper shield / guard guard moth sniper','moth guard guard shield / sniper guard moth guard'],
    ['moth moth guard guard / moth guard sniper','shield moth guard guard / shield moth moth guard','sniper moth sniper guard / moth shield guard sniper moth'],
    ['guard shield guard guard / guard guard shield moth','brute guard guard / shield guard moth guard'],
    ['shield guard moth guard / guard shield sniper','shield guard sniper guard / guard moth guard sniper','sniper moth shield guard / shield moth guard sniper guard'],
    ['guard shield sniper guard / moth guard moth','moth guard moth shield / guard sniper guard shield guard moth','brute guard guard / moth shield sniper guard'],
    ['sniper guard moth guard / guard guard shield moth','shield guard guard sniper / shield moth guard guard guard','brute sniper guard guard moth / shield moth guard sniper'],
    ['shield moth guard guard / shield moth sniper guard','boss']
  ].map(w=>w.map(group=>group.split(' / ').map(pack=>pack.split(' '))));
  const TYPES={
    guard: {hp:8,speed:2.1,range:1.53},
    moth:  {hp:4,speed:2.3,range:7.8,fly:true,ranged:true},
    sniper:{hp:6,speed:1.4,range:9,ranged:true},
    shield:{hp:11,speed:1.65,range:1.8},
    brute: {hp:30,speed:1.85,range:3.0,big:true},
    boss:  {hp:66,speed:2.65,range:3.8,big:true}
  };
  const EPS=1e-6,STRIDE=22,WEST=12,EAST=14,WARD_STRIDE=34,WARD_WEST=17,WARD_EAST=24;
  const WEAPONS=['sword','gun','chain','fist'];
  // Seconds, world metres, and damage units. No collision is resolved by the
  // renderer. A hit can connect only inside an active window, once per pulse.
  function art(name,startup,active,recovery,reach,height,damage,knockback,hitstun,cancel,extra={}){
    return {name,startup,active,recovery,duration:startup+active+recovery,
      hitbox:{reach,height,behind:extra.radial?reach:.35},damage,knockback,hitstun,cancel,
      cost:0,cooldown:0,beats:[0],step:.78,...extra};
  }
  const advancedMoves={
    ground1:art('Khai kiếm',.045,.075,.115,2.24,1.77,1,1,.23,.16),
    ground2:art('Phản kích',.055,.075,.130,2.25,1.77,1,1,.24,.17),
    ground3:art('Xoáy ngang',.07,.09,.145,2.48,1.88,2,1.5,.27,.20),
    ground4:art('Đoạn kích',.085,.115,.22,2.74,2,4,7,.41,.30,{breaker:true}),
    launcher:art('Hất tung',.065,.11,.19,2.52,2.62,2,1,.55,.13,{launch:true,breaker:true}),
    sweep:art('Quét chân',.055,.095,.18,2.73,1.04,2,2,.38,.18,{radial:true}),
    air1:art('Không kích I',.04,.085,.115,2.52,2.6,1,.7,.26,.15),
    air2:art('Không kích II',.045,.085,.13,2.52,2.6,1,.7,.26,.16),
    air3:art('Giáng kích',.07,.115,.18,2.62,2.6,3,5,.37,.22,{spike:true}),
    basic:art('Lướt cắt',.075,.14,.19,2.64,2.2,3,3,.36,.22,{step:2.8}),
    basicUp:art('Thăng long',.07,.13,.22,2.45,3.1,3,.45,.48,.19,{rise:true,launch:true,breaker:true}),
    basicDown:art('Địa chấn',.115,.175,.19,3.18,2.8,4,4,.43,.29,{spike:true,breaker:true,radial:true,step:0}),
    mana:art('Tam hỏa',.09,.21,.18,11,2.85,2,1,.26,.31,{cost:20,beats:[0,.085,.17],step:0}),
    manaUp:art('Cột thiên hỏa',.105,.21,.20,3.6,5,3,.3,.38,.32,{cost:25,launch:true,breaker:true,beats:[0,.16]}),
    manaDown:art('Hắc triều',.12,.27,.20,4.3,3.15,2,0,.44,.40,{cost:25,radial:true,breaker:true,beats:[0,.12,.24],step:0}),
    fusion:art('Cộng hưởng',.095,.235,.21,3.6,2.3,3,2,.34,.34,{breaker:true,cooldown:1.2,beats:[0,.175]}),
    fusionUp:art('Nghịch thiên',.095,.23,.20,3.28,4.2,3,.3,.40,.33,{breaker:true,cooldown:1.2,launch:true,beats:[0,.16]}),
    fusionDown:art('Tàn diệt',.135,.275,.25,3.95,2.9,2,2,.40,.42,{radial:true,breaker:true,cooldown:1.2,beats:[0,.12,.24],step:0})
  };
  const fusionNames={sword:['Kiếm ảnh','Kiếm thăng','Kiếm trận'],gun:['Liên thanh','Pháo thăng','Mưa đạn'],
    chain:['Xích kéo','Xích bổng','Vòng xích'],fist:['Song quyền','Thăng quyền','Địa quyền']};
  // Nine authored arts for each weapon. Direction changes the attack's shape,
  // beats and body travel, not just its paint or display name.
  const artSlots=['basic','basicUp','basicDown','mana','manaUp','manaDown','fusion','fusionUp','fusionDown'];
  const evolve=(id,options={})=>{
    const d=advancedMoves[id];
    const e={...d,...options,hitbox:{...d.hitbox}};
    if(options.reach!=null)e.hitbox.reach=options.reach;
    if(options.height!=null)e.hitbox.height=options.height;
    e.hitbox.behind=e.radial?e.hitbox.reach:.35;
    e.duration=e.startup+e.active+e.recovery;
    return e;
  };
  const weaponArts={
    sword:{
      basic:evolve('basic',{name:'Lướt cắt',travel:1.32}),
      basicUp:evolve('basicUp',{name:'Thăng long'}),
      basicDown:evolve('basicDown',{name:'Địa chấn'}),
      mana:evolve('mana',{projectileStyle:'ember',travel:.59}),
      manaUp:evolve('manaUp',{travel:.38}),manaDown:evolve('manaDown',{travel:-.30}),
      fusion:evolve('fusion',{name:fusionNames.sword[0]}),
      fusionUp:evolve('fusionUp',{name:fusionNames.sword[1]}),
      fusionDown:evolve('fusionDown',{name:fusionNames.sword[2]})
    },
    gun:{
      basic:evolve('basic',{name:'Lùi nòng',startup:.08,active:.105,recovery:.115,cancel:.145,damage:2,travel:-.66,projectileStyle:'needle',beats:[0]}),
      basicUp:evolve('basicUp',{name:'Tinh hỏa',startup:.085,active:.145,recovery:.135,cancel:.195,damage:2,launch:false,rise:false,travel:-.26,projectileStyle:'rise',beats:[0]}),
      basicDown:evolve('basicDown',{name:'Trượt đạn',startup:.065,active:.145,recovery:.15,cancel:.178,damage:1,spike:false,radial:false,travel:.95,projectileStyle:'ricochet',beats:[0,.105]}),
      mana:evolve('mana',{name:'Xuyên tinh',startup:.105,active:.10,recovery:.22,cancel:.205,cost:18,damage:5,breaker:true,travel:-.84,projectileStyle:'pierce',beats:[0]}),
      manaUp:evolve('manaUp',{name:'Chùm sao',startup:.075,active:.275,recovery:.145,cancel:.29,cost:22,damage:2,launch:false,travel:-.40,projectileStyle:'fan',beats:[0,.088,.176]}),
      manaDown:evolve('manaDown',{name:'Hỏa châu',startup:.12,active:.24,recovery:.16,cancel:.31,cost:21,damage:3,radial:false,travel:-1.02,projectileStyle:'ricochet',beats:[0,.15]}),
      fusion:evolve('fusion',{name:fusionNames.gun[0],startup:.06,active:.255,recovery:.14,cancel:.26,damage:2,travel:-.57,projectileStyle:'barrage',beats:[0,.055,.11,.165,.22]}),
      fusionUp:evolve('fusionUp',{name:fusionNames.gun[1],startup:.13,active:.16,recovery:.22,cancel:.259,damage:4,travel:-.92,projectileStyle:'rise',beats:[0,.11]}),
      fusionDown:evolve('fusionDown',{name:fusionNames.gun[2],startup:.15,active:.31,recovery:.23,cancel:.43,damage:2,travel:-.22,projectileStyle:'rain',beats:[0,.075,.15,.225,.3]})
    },
    chain:{
      basic:evolve('basic',{name:'Móc hồn',startup:.11,active:.135,recovery:.14,cancel:.20,reach:5.8,damage:2,step:0,pull:true}),
      basicUp:evolve('basicUp',{name:'Treo xiềng',startup:.11,active:.15,recovery:.175,cancel:.24,reach:4.3,height:4.85,rise:false,step:.25,beats:[0]}),
      basicDown:evolve('basicDown',{name:'Quét xích',startup:.09,active:.175,recovery:.155,cancel:.22,reach:4.8,height:1.35,damage:2,spike:false,step:0,beats:[0,.11]}),
      mana:evolve('mana',{name:'Phi xích',startup:.105,active:.235,recovery:.14,cancel:.30,cost:19,damage:2,projectileStyle:'lash',beats:[0,.15],step:0}),
      manaUp:evolve('manaUp',{name:'Xiềng nguyệt',startup:.135,active:.19,recovery:.15,cancel:.27,cost:23,damage:3,launch:false,projectileStyle:'crest',beats:[0,.12],travel:.38}),
      manaDown:evolve('manaDown',{name:'Vòng hồi xích',startup:.13,active:.26,recovery:.18,cancel:.35,cost:22,damage:3,radial:false,projectileStyle:'return',beats:[0,.17],travel:-.44}),
      fusion:evolve('fusion',{name:fusionNames.chain[0],startup:.12,active:.26,recovery:.155,cancel:.32,reach:5.45,damage:2,step:0,pull:true,beats:[0,.12,.21]}),
      fusionUp:evolve('fusionUp',{name:fusionNames.chain[1],startup:.145,active:.20,recovery:.19,cancel:.30,reach:5.15,height:5.15,damage:4,step:.34,beats:[0,.12]}),
      fusionDown:evolve('fusionDown',{name:fusionNames.chain[2],startup:.16,active:.265,recovery:.18,cancel:.38,reach:5.25,height:2.1,damage:2,beats:[0,.095,.19]})
    },
    fist:{
      basic:evolve('basic',{name:'Bộ đột quyền',startup:.065,active:.12,recovery:.145,cancel:.166,reach:1.9,damage:2,travel:1.70,beats:[0,.076]}),
      basicUp:evolve('basicUp',{name:'Hổ thăng',startup:.095,active:.105,recovery:.18,cancel:.19,reach:2.1,height:3.7,damage:4,rise:true,travel:.90}),
      basicDown:evolve('basicDown',{name:'Chấn cước',startup:.12,active:.13,recovery:.165,cancel:.21,reach:2.6,height:1.55,damage:5,travel:.16}),
      mana:evolve('mana',{name:'Xung chưởng',startup:.135,active:.12,recovery:.17,cancel:.218,cost:18,damage:4,projectileStyle:'wave',travel:.57,beats:[0]}),
      manaUp:evolve('manaUp',{name:'Lôi chưởng',startup:.095,active:.18,recovery:.17,cancel:.222,cost:23,damage:3,launch:true,projectileStyle:'upper',travel:.60,beats:[0,.10]}),
      manaDown:evolve('manaDown',{name:'Địa mạch',startup:.16,active:.225,recovery:.17,cancel:.325,cost:25,damage:2,radial:false,projectileStyle:'quake',travel:.16,beats:[0,.08,.16]}),
      fusion:evolve('fusion',{name:fusionNames.fist[0],startup:.072,active:.225,recovery:.16,cancel:.27,reach:2.3,damage:2,travel:.91,beats:[0,.09,.18]}),
      fusionUp:evolve('fusionUp',{name:fusionNames.fist[1],startup:.085,active:.25,recovery:.20,cancel:.31,reach:2.62,height:3.5,damage:3,rise:true,travel:1.08,beats:[0,.10,.20]}),
      fusionDown:evolve('fusionDown',{name:fusionNames.fist[2],startup:.155,active:.245,recovery:.20,cancel:.34,reach:3.35,height:1.47,damage:3,step:0,beats:[0,.15]})
    }
  };
  const weaponRoutes={
    sword:{title:'Nhịp chém dẫn chưởng',keys:['J','U','I','O','I'],tip:'Lướt vào tầm kiếm, xen Kiếm ảnh giữa hai loạt Tam hỏa.'},
    gun:{title:'Liên pháo mặt đất',keys:['S+U','I','O','W+I','U'],tip:'Trượt bắn, xuyên tinh rồi giữ áp lực từ xa.'},
    chain:{title:'Kéo và quật tầm trung',keys:['U','I','S+I','S+O','W+I'],tip:'Móc địch lại gần, ném xích hồi rồi khóa vòng để nối Xiềng nguyệt.'},
    fist:{title:'Quyền chưởng liên hoàn',keys:['U','O','I','S+I','I'],tip:'Áp sát, đấm đôi, rồi xen sóng mặt đất giữa hai Xung chưởng.'}
  };
  // Projectile paths have gameplay effect: vertical attack cones, ground
  // pulses, piercing rounds, a returning chain and vertical target rain.
  const shotsByStyle={
    needle:{speed:31,steer:.8,radius:.27},rise:{speed:24,lift:9,steer:.36,radius:.43},
    ricochet:{speed:23,lift:-4,bounce:true,radius:.38,steer:.46},
    pierce:{speed:37,pass:true,radius:.50,steer:.45},
    fan:{speed:26,lift:5,spread:4,radius:.36,steer:.63},
    barrage:{speed:32,spread:4,radius:.33,steer:.76},
    rain:{speed:0,rain:true,radius:.44},lash:{speed:22,pass:true,radius:.42,steer:.73},
    crest:{speed:22,lift:6,spread:4,radius:.53,steer:.54},
    return:{speed:19,returnAfter:.25,radius:.48,pass:true,steer:.50},
    wave:{speed:17,radius:.68,pass:true,steer:.38},
    upper:{speed:18,lift:9,radius:.59,steer:.60},
    quake:{speed:15,low:true,radius:.62,pass:true}
  };
  const motionNames={
    sword:{quarter:'Nguyệt Trảm',rush:'Ảnh Bộ',reverse:'Lưỡi Gió',signature:'Thiên Kiếm'},
    gun:{quarter:'Tam Tinh',rush:'Trượt Bắn',reverse:'Hỏa Ấn',signature:'Tinh Vân'},
    chain:{quarter:'Vòng Xiềng',rush:'Xích Đột',reverse:'Khóa Hồn',signature:'Vực Xiềng'},
    fist:{quarter:'Địa Chấn',rush:'Liên Quyền',reverse:'Chấn Chưởng',signature:'Lôi Mạch'}
  };
  // Beat timestamps run on simulation time so hit-stop also freezes follow-ups.
  const motions={
    sword:{quarter:['slash3',.38,0,[0]],rush:['slash3',.39,4.65,[0,.105]]},
    gun:{quarter:['charged',.43,0,[0,.075,.15]],rush:['shot3',.37,3.1,[0,.145]]},
    chain:{quarter:['pull',.48,0,[0]],rush:['chain3',.46,3.45,[.09]]},
    fist:{quarter:['burst',.49,0,[0,.17]],rush:['fist3',.43,3.65,[0,.10,.21]]}
  };
  // Detached spells keep their own timeline, origin and target after the
  // player swaps weapons. Only the short cast animation locks movement.
  const spells={
    sword:{reverse:['slash3',3.1,[0,.22]],signature:['slash3',3.3,[.06,.25,.44,.63,.84]]},
    gun:{reverse:['shot3',1.55,[.20,.52]],signature:['charged',1.4,[.04,.20,.36,.52,.68,.84,1]]},
    chain:{reverse:['chain3',4.8,[.03,.33]],signature:['pull',4.3,[.08,.38,.68,.98,1.28]]},
    fist:{reverse:['fist3',2.25,[.06]],signature:['burst',2.6,[.08,.37,.66,.95]]}
  };
  const emptySlots=()=>({sword:0,gun:0,chain:0,fist:0});
  const clip=(n,min,max)=>Math.max(min,Math.min(n,max));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  // Route tuples: X relative to encounter centre, top, length, ember.
  // Steps are <2.4 m apart vertically (one jump). A full-speed hop covers
  // ~4.5 m on the way up. The floor stays continuous under every route.
  const ROUTES=[
    [[-7,1.32,3.6],[-2.55,2.58,3,1],[1.8,4.13,3.3,1],[6.2,2.78,3.1],[10.7,1.36,3.6]],
    [[-7.15,1.58,3.7],[-2.7,3.18,3.2,1],[1.7,1.42,3.3],[6.35,2.83,3.4],[10.6,4.18,3,1]],
    [[-7.2,1.18,3.8],[-2.7,2.98,3.5],[1.9,3.57,3.35,1],[6.3,1.51,3.9],[10.45,2.91,3,1]],
    [[-6.75,1.85,3.55],[-2.45,3.38,3.2,1],[1.6,4.07,3.2],[6.15,2.16,3.7,1],[10.7,1.04,3.25]],
    [[-7.15,1.22,3.65],[-2.55,2.08,3.35],[1.7,3.97,3.15,1],[6.25,3.42,3.35,1],[10.5,1.6,3.05]]
  ];
  function routes(mission,waves,training,wide){
    if(training)return [-5,5].map(x=>({x,y:1.32,z:0,width:3.2,ember:false}));
    const layout=[];
    for(let w=0;w<waves;w++){
      const stairs=w===1&&[1,2,4].includes(mission);
      const pattern=ROUTES[stairs?0:(mission+w*2)%ROUTES.length];
      // Starting lookout and a low introductory ledge to the left of spawn.
      if(!w)layout.push({x:-5,y:1.32,z:0,width:3.1,ember:true},
                         {x:-9.35,y:2.92,z:0,width:3.4,ember:false},
                         {x:-1.32,y:2.59,z:0,width:2.15,ember:false});
      for(const [offset,y,width,bonus] of pattern){
        if(!w&&offset<0)continue;
        layout.push({x:w*(wide?WARD_STRIDE:STRIDE)+offset,y,z:0,width,ember:!!bonus});
      }
      if(wide){
        const c=w*WARD_STRIDE;
        // A second, lower path reaches toward the exit and the next room.
        // Widths and height changes support ordinary jumps, not only dashes.
        if(!w)layout.push({x:-14.05,y:1.25,z:0,width:3.5,ember:false});
        layout.push({x:c+14.8,y:1.58,z:0,width:3.5,ember:false},
                    {x:c+19.1,y:2.86,z:0,width:3.85,ember:false},
                    {x:c+22.05,y:1.12,z:0,width:2.85,ember:false});
      }
    }
    return layout;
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
  function create(index=0,{training=false,side=true,advanced=false,expedition=advanced}={}){
    const wide=!!(expedition&&side&&advanced&&!training);
    const s={step,reset,training,side,advanced,expedition:wide};
    let inputs=[],aSeq=0,artState=null,upBuffer=0,downBuffer=0,dropTime=0;
    let sequence=0,marks=[],hazardAt=Infinity,waveDelay=0,packDelay=0,nextEnemyWindAt=0,signTime=0,hitStop=0,commands={},lastDown={};
    let equip='',queued=[];
    let trail=[],lastDir='',displayUntil=0,pending=null,active=null,fields=[];
    const p={}; s.player=p;
    function bounds(a){
      a.x=clip(a.x,s.left,s.right);
      a.z=side?0:clip(a.z,-6,6);
      if(side)a.vz=0;
    }
    function tell(message,duration=1.75){s.notice=message;signTime=duration}
    function reset(i=s.mission){
      i=clip(Number(i)|0,0,missions.length-1);
      Object.assign(s,{mission:i,clock:0,phase:'fight',wave:0,waves:training?1:missions[i].waves.length,pack:0,packs:1,enemies:[],effects:[],projectiles:[],notice:'',kills:0,bestRank:'D',bestStyle:0});
      s.bounds=side?{left:wide?-WARD_WEST:-WEST,right:wide?WARD_EAST+(s.waves-1)*WARD_STRIDE:EAST+(s.waves-1)*STRIDE}:{left:-8,right:8};
      s.gate=null;s.platforms=side?routes(i,s.waves,training,wide):[];
      Object.assign(p,{
        x:side?-2.5:0,y:0,z:side?0:2.5,yaw:side?Math.PI/2:Math.PI,vx:0,vy:0,vz:0,hp:8,maxHp:8,weapon:'sword',
        grounded:true,ledge:null,drop:0,coyote:0,apex:0,
        pose:'idle',poseT:0,inv:0,style:0,rank:'D',charge:0,charging:false,
        dashCd:0,dashLeft:0,dashX:0,dashZ:0,stun:0,lock:0,holdAir:0,attackCd:0,specialCd:0,
        cd:emptySlots(),chain:emptySlots(),chainUntil:emptySlots(),
        combo:0,comboTime:0,lastFamily:'',sameFamily:0,comboFamily:'',recent:[],swapped:false,swapTime:0,
        slam:false,slamCd:0,target:null,slashCount:0,aim:0,arc:0,
        motion:null,motionHistory:[],motionCd:0,motionFacing:0,motionHint:0,
        maxMeter:100,meter:training?100:35,meterDenied:0,meterRecovery:0,ward:0
      });
      if(advanced)Object.assign(p,{advancedMove:null,lastAdvancedMove:null,advancedCd:{basic:0,mana:0,fusion:0},
        mana:100,maxMana:100,boonDamage:1,boonRegen:0,manaDenied:0,artDenied:null,jumps:0,abilityTimers:{},airChain:0,airUntil:0});
      inputs=[];artState=null;aSeq=0;upBuffer=downBuffer=dropTime=0;
      commands={};lastDown={};equip='';queued=[];marks=[];waveDelay=0;packDelay=0;nextEnemyWindAt=0;hitStop=0;signTime=0;
      trail=[];lastDir='';displayUntil=0;pending=null;active=null;fields=[];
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
      if(training){s.wave=1;fields=[];s.projectiles=[]}
      const center=side?i*(wide?WARD_STRIDE:STRIDE):0;
      s.left=center-(side?(wide?WARD_WEST:WEST):8);s.right=center+(side?(wide?WARD_EAST:EAST):8);s.gate=null;
      s.pack=0;s.packs=wide?EXPEDITIONS[s.mission][i].length:1;
      if(wide)spawnPack();
      else placePack(list,center,i,false);
      tell(training?'Giữ J → Q → tiếp tục giữ J':s.wave===1?missions[s.mission].hint:'Đợt '+s.wave+' / '+s.waves,s.wave===1?3.3:1.5);
    }
    function spawnPack(){
      const i=s.wave-1,pack=s.pack++;
      placePack(EXPEDITIONS[s.mission][i][pack],i*WARD_STRIDE,i,pack>0);
      nextEnemyWindAt=Math.max(nextEnemyWindAt,s.clock+.46);
      if(pack){tell('Quái tiếp viện · Cụm '+s.pack+' / '+s.packs,1.45);}
    }
    function placePack(list,center,i,reinforcements){
      // First encounter keeps one target within a short approach of the player.
      const spots=i%2?[[4.6,-2.7],[-4.5,-1],[0,-4.6],[6,2]]:[[-1.05,-.45],[3.65,-3.6],[-4.9,-3.5],[5,3]];
      const slots=[];
      if(wide){
        if(reinforcements){
          // Choose the side with room, then flank if there is room on both.
          // Keep 4+ metres from the player to make each new telegraph legible.
          const back=s.right-p.x>=p.x-s.left?1:-1;
          for(let j=0;j<list.length;j++)for(const sign of [back,-back]){
            const offset=(sign===back?4.5:5.25)+2.7*j,x=p.x+sign*offset;
            if(x>s.left+.5&&x<s.right-.5)slots.push(x);
          }
        }else{
          // Fanned-out arrival, with one approachable enemy at the front.
          slots.push(...(i?[-4.6,-.35,3.5,7.2,10.7,14.1]:[.06,4.37,7.95,11.6,15.13,18.6]).map(x=>center+x));
        }
      }
      for(let j=0;j<list.length;j++){
        const kind=list[j],stats=TYPES[kind],fly=!!stats.fly;
        const [sx,sz]=side?
          [training?p.x+(p.x>s.right-2?-1.75:1.75):wide&&kind!=='boss'?slots[j]:center+(kind==='boss'?1.35:(i?[-2.42,.21,2.88]:[.06,4.37,7.95])[j]),0]:
          kind==='boss'?[0,-3.5]:training?[p.x,p.z>0?p.z-1.75:p.z+1.75]:s.mission===0&&!i&&!j?[-.65,-.06]:spots[j];
        const x=!side&&!training&&distance({x:sx,z:sz},p)<2.4?(p.x>0?-4:4):sx;
        const y=fly?1.45:0;
        const health=training?(advanced?60:11):stats.hp;
        const e={id:++sequence,x,y,z:sz,yaw:Math.atan2(p.x-x,p.z-sz),vy:0,vx:0,vz:0,
          kind,hp:health,maxHp:health,pose:'idle',poseT:0,inv:0,timer:.68+j*.24,wind:0,
          arrival:wide?.30+Math.min(.22,j*.045):0,
          mode:'seek',stun:0,flash:0,hover:0,broken:0,air:0,pattern:0,hit:false,angry:false};
        s.enemies.push(e);effect('spawn',e,.57,stats.big?1.6:.81,true);
      }
    }
    function nearest(axisX,axisZ,range,preferAir=false){
      let best=null,value=Infinity;
      for(const e of s.enemies){
        if(e.hp<=0)continue;
        const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);
        if(d>range)continue;
        const dot=(axisX*dx+axisZ*dz)/Math.max(.01,d);
        const sticky=e.id===p.target&&dot>=0;
        const score=d-(dot*1.13)-(preferAir&&e.air>0?3:0)-(sticky?.85:0);
        if(score<value){value=score;best=e}
      }
      return best;
    }
    function aim(axisX,axisZ,range,preferAir){
      const e=nearest(axisX,axisZ,range,preferAir);
      p.target=e?.id??null;
      if(e){if(distance(e,p)>.01)p.yaw=Math.atan2(e.x-p.x,e.z-p.z)}
      else if(axisX||axisZ)p.yaw=Math.atan2(axisX,axisZ);
      return e;
    }
    function nextAttack(family){return {id:++sequence,family,scored:false}}
    // Sample transitions even during hit-stop. The leading edge locks facing;
    // turning around on the last arrow must not turn a backward input into a move.
    function readMotion(down,pressed,attack,signature){
      if(!side)return false;
      const held=k=>!!(down[k]||pressed[k]);
      const l=held('left'),r=held('right'),d=held('back');
      const token=l&&r?'×':d?(l?'↙':r?'↘':'↓'):l?'←':r?'→':'';
      const now=s.clock;
      if(displayUntil<now)p.motionHistory=[];
      const show=k=>{p.motionHistory.push(k);if(p.motionHistory.length>8)p.motionHistory.shift();displayUntil=now+1.2};
      while(trail.length&&now-trail[0].time>.54+EPS)trail.shift();
      if(token!==lastDir){
        lastDir=token;
        if(token==='×')trail=[];
        else{
          if(token)show(token);
          trail.push({token,time:now,face:Math.sin(p.yaw)<0?-1:1});
        }
      }
      p.motionFacing=trail.findLast(k=>k.token==='↓')?.face||0;
      if(!attack&&!signature)return false;
      show(signature?(advanced?'P':'K'):'J');
      p.motionFacing=0;
      if(signature){p.motionHint=1.2;p.meterDenied=0}
      const keys=trail;trail=[];
      // Short release grace accommodates touch and taps between display frames.
      if(keys.at(-1)?.token===''&&now-keys.at(-1).time<=.105)keys.pop();
      const end=keys.at(-1);
      if(!end||!end.token||end.token==='↓')return false;
      let facing=end.token==='←'||end.token==='↙'?-1:1;
      const straight=facing<0?'←':'→',diagonal=facing<0?'↙':'↘';
      const neutral=keys.at(-2)?.token==='';
      const start=keys.at(-3);
      let id='';
      if(end.token===straight&&neutral&&start?.token===straight&&start.face===facing)id='rush';
      else{
        let i=keys.length-2;
        if(keys[i]?.token===diagonal)i--;
        if(keys[i]?.token==='')i--;
        if(keys[i]?.token==='↓'){
          id=keys[i].face===facing?'quarter':'reverse';
          facing=keys[i].face;
        }
      }
      if(signature){
        if(id!=='quarter')return false;
        p.motionHint=0;
        if(p.meter<p.maxMeter){p.meterDenied=1.2;return true}
        id='signature';
      }
      if(!id)return false;
      pending={id,facing,until:now+.69};queued=[];
      return true;
    }
    function score(a,air){
      if(a.scored)return;
      a.scored=true;
      const switched=p.swapped&&p.swapTime>0;
      const repeated=p.lastFamily===a.family;
      if(advanced&&a.restore)p.mana=Math.min(p.maxMana,p.mana+a.restore);
      // Earn on contact, never on whiffs or the ultimate's own hits.
      if(!a.signature)p.meter=Math.min(p.maxMeter,p.meter+(repeated?9:17)+(switched?9:0)+(air?3:0));
      if(p.meter===p.maxMeter)p.meterDenied=0;
      p.sameFamily=repeated?p.sameFamily+1:0;
      // Normal chain variations cannot be farmed by holding down one button.
      const gain=(repeated?(p.sameFamily===1?2.0:p.sameFamily===2?.8:-1.1):7)+(switched?5:0)+(air&&p.sameFamily<2?2.5:0);
      p.style=clip(p.style+gain,0,100);p.lastFamily=a.family;p.swapped=false;
      p.combo++;p.comboTime=wide?2.85:2.6;p.rank=rank(p.style);
      if(p.style>s.bestStyle){s.bestStyle=p.style;s.bestRank=p.rank}
    }
    function hurt(from){
      if(p.inv>0||p.dashLeft>0||s.phase!=='fight')return;
      if(advanced){finishArt();inputs=[]}
      p.hp-=1;p.inv=1.07;p.stun=.23;p.slam=false;p.holdAir=0;
      p.style=Math.max(0,p.style*.57-6);p.combo=0;p.rank=rank(p.style);
      p.charge=0;p.charging=false;p.lastFamily='';p.sameFamily=0;p.lock=0;queued=[];active=null;
      const dyaw=Math.atan2(p.x-from.x,p.z-from.z);
      p.vx=Math.sin(dyaw)*4.1;p.vz=Math.cos(dyaw)*4.1;
      pose(p,p.hp===0?'dead':'hurt',true);
      effect('impact',{...p,y:p.y+1},.30,.85,true);
      hitStop=.043;
      if(p.hp===0){s.phase='dead';tell('Tàn lửa');return}
    }
    function hit(e,attack,amount,kind,dx,dz){
      if(e.hp<=0)return false;
      if(advanced)amount=Math.max(1,Math.round(amount*p.boonDamage*(e.exposed>0?1.35:1)*10)/10);
      const stats=TYPES[e.kind],air=e.air>0||e.y>.3,armored=e.kind==='shield'&&e.broken<=0;
      const front=dx*Math.sin(e.yaw)+dz*Math.cos(e.yaw)<-.12;
      if(e.kind==='shield'&&e.broken<=0&&e.mode==='seek'&&front&&!air){
        if(kind==='launch'||kind==='slam'||kind==='charged'||kind==='burst'||attack.breakGuard){
          e.broken=3.3;tell('Vỡ giáp',.86);
        }else{
          if((kind==='slash'&&p.chain.sword===3)||attack.finisher&&['chain','fist'].includes(kind)){e.broken=1.4;amount=1}
          else{effect('impact',{...e,y:e.y+1.08},.21,.42,true,{blocked:true});return false}
        }
      }
      const melee=['slash','launch','slam','chain','pull','fist','burst'].includes(kind);
      e.hp=Math.max(0,advanced?Math.round((e.hp-amount)*10)/10:e.hp-amount);e.flash=.10;
      score(attack,air);
      effect('impact',{...e,y:e.y+(stats.fly?.42:1.0)},.22,amount>=4?.91:.53,false,{power:amount,finisher:!!attack.finisher,shattered:armored&&e.broken>0,...(attack.artWeapon?{artWeapon:attack.artWeapon}:{}),...(attack.spell?{spell:attack.spell}:{}),...(attack.projectileStyle?{projectileStyle:attack.projectileStyle}:{})});
      if(melee)hitStop=Math.max(hitStop,wide?(kind==='slam'?.042:amount>=4?.031:.013):(kind==='slam'?.047:amount>=4?.036:.017));
      if(e.hp===0){
        pose(e,'dead',true);s.kills++;e.mode='dead';
        effect('impact',{...e,y:e.y+.68},.38,stats.big?1.65:1.05,false,{defeat:true,...(attack.artWeapon?{artWeapon:attack.artWeapon}:{}),...(attack.spell?{spell:attack.spell}:{}),...(attack.projectileStyle?{projectileStyle:attack.projectileStyle}:{})});
        return true;
      }
      if(!stats.big){
        const force=kind==='burst'?12:kind==='slam'?5.2:kind==='charged'?4.3:kind==='slash'&&p.chain.sword===3?5:melee&&attack.finisher?4:.90;
        e.vx=dx*force;e.vz=dz*force;
        e.pull=null;
        if(kind==='pull'&&e.kind!=='shield'){
          const d=distance(e,p),t=clip(d-1.15,0,d);
          e.pull={x:e.x-dx*t,z:e.z-dz*t,left:.19};
          e.vx=e.vz=e.vy=e.air=e.hover=0;e.stun=.60;
        }else if(kind==='launch'||attack.lift){e.vy=10.7;e.air=1.48;e.hover=.0;e.y=Math.max(.06,e.y);e.stun=.76}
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
      const target=aim(axisX,axisZ,3.55,!p.grounded);
      const sx=Math.sin(p.yaw),sz=Math.cos(p.yaw);
      if(target){
        const lunge=clip(distance(target,p)-1.1,0,special?1.23:1.32);
        p.x+=sx*lunge;p.z+=sz*lunge;bounds(p)
      }
      pose(p,special?'launch':'slash'+n,true);
      p.attackCd=special?.24:n===3?.41:.24;
      p.lock=special?.31:n===3?.35:.23;
      if(special)p.cd.sword=.84;
      if(!p.grounded)p.holdAir=.155;
      const reach=special?2.32:n===3?2.58:2.22;
      effect(kind,p,special?.41:.27,reach,false,{stage:n});
      for(const e of s.enemies){
        const d=distance(e,p),dot=((e.x-p.x)*sx+(e.z-p.z)*sz)/Math.max(.01,d);
        if(d>reach+(TYPES[e.kind].big?.35:0)||d>.5&&dot<(n===3?-.46:.04))continue;
        const dy=e.y-p.y;
        if(dy>(special?2.5:1.77)||dy< -1.85)continue;
        hit(e,a,special?2:n===3?4:2,kind,sx,sz);
      }
    }
    // Chain sweeps reach through a group. Gauntlets trade that reach for
    // shorter recovery and a close-range armor-breaking radial pulse.
    function alternateAttack(special,dx,dz){
      const k=p.weapon,isChain=k==='chain',n=special?0:p.chain[k];
      const kind=special?(isChain?'pull':'burst'):k;
      const radius=isChain?(special?7.6:n===3?5.3:4.6):(special?3.35:n===3?2.1:1.72);
      const target=aim(dx,dz,radius+(!isChain&&!special?1.12:0),!p.grounded);
      const sx=Math.sin(p.yaw),sz=Math.cos(p.yaw);
      if(target&&!isChain&&!special){
        const advance=clip(distance(p,target)-.91,0,1.12);
        p.x+=sx*advance;p.z+=sz*advance;bounds(p);
      }
      const life=isChain?(special?.39:n===3?.42:.27):(special?.40:n===3?.32:.16);
      const a=nextAttack(kind);a.finisher=n===3;
      pose(p,special?kind:k+n,true);p.lock=life;p.attackCd=life;
      if(special)p.cd[k]=isChain?1.2:1.45;
      if(!p.grounded)p.holdAir=.11;
      effect(kind,p,life,radius,false,{stage:n,tx:target?.x??(p.x+sx*radius),
        ty:target?target.y+(TYPES[target.kind].fly?.45:1):p.y+1,tz:target?.z??(p.z+sz*radius)});
      for(const e of s.enemies){
        if(e.hp<=0)continue;
        const d=distance(e,p),ux=d<.01?sx:(e.x-p.x)/d,uz=d<.01?sz:(e.z-p.z)/d;
        if(d>radius+(TYPES[e.kind].big?.35:0)||Math.abs(e.y-p.y)>(isChain?2.85:1.85))continue;
        if(kind!=='burst'&&d>.52&&ux*sx+uz*sz<(isChain&&n===3?-.4:.01))continue;
        const damage=isChain?(special?2:n===3?4:2):(special?5:n===3?5:n===2?1:2);
        hit(e,a,damage,kind,ux,uz);
      }
    }
    function castMotion(){
      const {id,facing}=pending,weapon=p.weapon;
      const spell=spells[weapon][id],signature=id==='signature';
      const [tag,duration,travel,beats]=spell?
        [spell[0],signature?.66:.48,weapon==='gun'&&!signature?-2.05:0,[]]:motions[weapon][id];
      if(signature){
        if(p.meter<p.maxMeter){pending=null;p.meterDenied=1.2;return}
        p.meter=0;p.meterRecovery=duration;p.meterDenied=0;
        p.inv=Math.max(p.inv,.36);
      }
      const m=p.motion={id,weapon,seq:(p.motion?.seq||0)+1,time:s.clock,
        facing,name:motionNames[weapon][id]};
      const target=s.enemies.filter(e=>e.hp>0&&(e.x-p.x)*facing>=0&&Math.abs(e.y-p.y)<2.9)
        .sort((a,b)=>distance(p,a)-distance(p,b))[0];
      p.target=target?.id??null;
      // Only the sword cuts all the way through. Other rushes brake at contact.
      const reach=travel>0&&target&&weapon!=='sword'?clip(distance(p,target)-.88,.15,travel):travel;
      active={...m,beats,cursor:0,age:0,reach,origin:p.x,seen:new Set(),
        meta:{motion:id,weapon,stage:3,seq:m.seq}};
      if(advanced)finishArt();
      p.yaw=facing*Math.PI/2;
      p.attackCd=p.motionCd=p.lock=duration;
      pose(p,tag,true);
      p.charging=false;p.charge=0;commands.release=commands.special=0;
      if(!p.grounded)p.holdAir=.15;
      if(spell)placeField(active,target,spell);
      if(travel){
        p.inv=Math.max(p.inv,.21);
        effect('dash',{...p,yaw:travel<0?-p.yaw:p.yaw},.32,Math.abs(reach),false,active.meta);
      }
      pending=null;
    }
    function placeField(m,target,[,radius,beats]){
      const {weapon:k,facing:f}=m,signature=m.id==='signature';
      const aimed=signature&&k!=='gun'&&target&&distance(p,target)<=7.8;
      const offset=signature?(k==='gun'?.75:3.75):k==='gun'?1:k==='fist'?1.65:0;
      const x=clip(aimed?target.x:p.x+offset*f,s.left,s.right),y=aimed?target.y:p.y;
      Object.assign(m.meta,{tx:x,ty:y+1,tz:0,beat:0});
      const sigil=effect('sigil',p,signature?beats.at(-1)+.36:.56,radius,false,m.meta);
      fields.push({k,f,x,y,radius,beats,signature,meta:m.meta,sigil,age:0,i:0,
        origin:p.x,target:aimed?target.id:null});
      if(!signature&&k==='sword')p.ward=.44;
    }
    function fieldBeat(b,i){
      const {k,f,radius,signature}=b;
      const a=nextAttack(k+':'+b.meta.motion);
      a.breakGuard=a.signature=signature;
      const final=i===b.beats.length-1;
      let {x,y}=b;
      if(k==='gun'&&!signature)x=clip(b.origin+f*(i?3:1),s.left,s.right);
      // The storm follows its marked enemy, then chains to the nearest survivor.
      if(k==='fist'&&signature){
        const nearby=s.enemies.filter(e=>e.hp>0&&Math.abs(e.x-b.x)<5);
        const next=nearby.find(e=>e.id===b.target)||nearby.sort((a,c)=>Math.abs(a.x-b.x)-Math.abs(c.x-b.x))[0];
        if(next){b.target=next.id;b.sigil.tx=b.x=x=next.x;b.y=y=next.y;b.sigil.ty=y+1}
      }
      const info={...b.meta,beat:i+1,tx:x,ty:y+1,tz:0};
      const loc={x,y,z:0,yaw:f*Math.PI/2};
      if(k==='gun'&&signature){
        const near=s.enemies.filter(e=>e.hp>0&&Math.abs(e.x-x)<11)
          .sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];
        const dir=near?Math.sign(near.x-x)||f:f;
        const bolt={...loc,y:y+1.1+.48*Math.sin(i*2.4),yaw:dir*Math.PI/2};
        effect('charge',bolt,.24,.84,false,info);
        s.projectiles.push({...bolt,...info,id:++sequence,kind:'charged',vx:dir*27,vy:0,vz:0,
          hostile:false,life:.75,damage:2,target:near?.id,seen:[],source:a,follow:true,radius:.44});
        return;
      }
      const chain=k==='chain',sword=k==='sword';
      const kind=chain?'chain':sword?'slash':'burst';
      const damage=signature?(chain?(final?5:2):sword?3:final?6:i===2?4:3):
        chain?(final?4:2):sword?3:k==='gun'?(final?4:3):6;
      if(chain){
        for(const dir of [f,-f]){
          const endpoint=clip(x+dir*radius,s.left,s.right);
          effect(signature?'pull':'chain',loc,.34,radius,false,{...info,tx:endpoint});
        }
      }else{
        if(sword&&i%2)loc.yaw*=-1;
        effect(kind,loc,sword?.27:.37,radius,false,info);
      }
      for(const e of s.enemies){
        if(!e.hp||Math.abs(e.x-x)>radius||Math.abs(e.y-y)>(chain?2.85:2.15))continue;
        const dir=Math.sign(e.x-x)||f;
        if(!hit(e,a,damage,kind,dir,0)||e.hp<=0||TYPES[e.kind].big)continue;
        if(chain){
          e.stun=signature?.45:.68;e.vx=e.vz=0;
          if(signature&&e.kind!=='shield'){
            e.vy=e.air=e.hover=0;
            e.pull={x:x+(e.x-x)*.40,z:0,left:.20};
          }
        }else if(k==='fist'&&!signature){
          e.vx=dir*19;e.stun=.43;
        }else if(signature&&!final)e.vx*=.16;
      }
    }
    function updateFields(dt){
      for(const b of fields){
        b.age+=dt;
        while(b.i<b.beats.length&&b.age+EPS>=b.beats[b.i])fieldBeat(b,b.i++);
      }
      if(fields.length)fields=fields.filter(b=>b.i<b.beats.length);
    }
    function motionBolt(m,a,i){
      const wave=m.weapon==='sword',fan=m.id==='quarter'&&!wave;
      const charged=wave||fan&&i===1;
      const x=p.x,y=p.y+(wave?1.50:fan?[1.14,1.65,.68][i]:1.17);
      const fx={x,y,z:0,yaw:p.yaw};
      effect(wave?'slash':charged?'charge':'shot',wave?p:fx,wave?.36:.23,wave?3.52:1.1,false,m.meta);
      s.projectiles.push({...fx,...m.meta,id:++sequence,kind:charged?'charged':'shot',
        vx:m.facing*(wave?17:27),vy:0,vz:0,hostile:false,life:wave?.70:.79,
        damage:wave?6:fan?2:3,target:p.target,seen:[],source:a,
        follow:m.id==='rush',radius:wave?.69:charged?.48:.30});
    }
    function motionBeat(m,i){
      const {weapon:k,facing:f,meta}=m,rush=m.id==='rush';
      const a=nextAttack(k+':'+m.id);
      a.finisher=true;
      if(k==='gun'||k==='sword'&&!rush){motionBolt(m,a,i);return}
      if(k==='sword'){
        effect('slash',p,.28,2.8,false,meta);
        return; // This cut uses a swept hit box for the entire slide.
      }
      const chain=k==='chain';
      const kind=chain?(rush?'chain':'pull'):(rush?'fist':'burst');
      const radius=chain?(rush?5.65:6.6):(rush?2.26:2.17);
      const x=kind==='burst'?clip(p.x+f*(i?3.6:1.1),s.left,s.right):p.x;
      const point={x,y:p.y,z:0,yaw:p.yaw};
      const damage=chain?(rush?6:3):rush?(i===2?4:2):4;
      a.breakGuard=kind==='chain';
      const tx=(d,reach)=>({...meta,tx:x+d*reach,ty:p.y+1.05,tz:0});
      if(kind==='pull'){
        for(const dir of [f,-f])effect(kind,point,.44,radius,false,tx(dir,radius));
      }else effect(kind,point,rush?.25:.36,radius,false,tx(f,kind==='fist'?1.54:radius));
      for(const e of s.enemies){
        const d=e.x-x,dir=Math.sign(d)||f;
        if(rush&&d*f<-.45||Math.abs(d)>radius||Math.abs(e.y-p.y)>(chain?2.88:2.1))continue;
        hit(e,a,damage,kind,dir,0);
      }
    }
    function advanceMotion(dt){
      const m=active;
      m.age+=dt;
      while(m.cursor<m.beats.length&&m.age+EPS>=m.beats[m.cursor])motionBeat(m,m.cursor++);
      if(m.id==='rush'&&m.weapon==='sword'){
        m.cut??=nextAttack('sword:rush');m.cut.finisher=true;m.cut.breakGuard=true;
        for(const e of s.enemies){
          if(m.seen.has(e.id)||Math.abs(e.y-p.y)>2.07)continue;
          if((e.x-m.origin)*m.facing<-.5||(e.x-p.x)*m.facing>1.62)continue;
          m.seen.add(e.id);hit(e,m.cut,7,'slash',m.facing,0);
        }
      }
      if(m.age>=.24)active=null;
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
      const vx=Math.sin(p.yaw)*speed,vz=side?0:Math.cos(p.yaw)*speed;
      const ty=target?target.y+(TYPES[target.kind].fly?.44:.98):y;
      const duration=target?distance(target,p)/speed:.4;
      const vy=(ty-y)/Math.max(.045,duration);
      a.finisher=n===3&&!strong;
      pose(p,strong?'charged':'shot'+n,true);
      p.attackCd=strong?.32:n===3?.35:.18;p.lock=strong?.29:.18;
      if(!p.grounded){p.holdAir=n===3?.25:.145;p.vy=Math.max(p.vy,-.2)}
      if(strong)p.cd.gun=.46;
      const kind=charged?'charged':'shot';
      s.projectiles.push({id:++sequence,x,y,z,vx,vy,vz,yaw:p.yaw,kind,hostile:false,life:1.02,
        damage:strong?(charged?7:2+Math.floor(charge*4)):a.finisher?2:1,target:target?.id,
        seen:[],source:a,follow:!charged,radius:charged?.57:.28});
      effect(strong?'charge':'shot',{x:x+vx*.028,y,z:z+vz*.028,yaw:p.yaw},strong?.38:.20,strong?1.25:.66,false,{stage:strong?0:n});
      p.charging=false;p.charge=0;
    }
    function enemyShot(e,offset=0){
      const x=e.x,z=e.z,y=e.y+(TYPES[e.kind].fly?.49:1.1);
      const yaw=side?(p.x<x?-1:1)*Math.PI/2:Math.atan2(p.x-x,p.z-z)+offset;
      const speed=e.kind==='boss'?7.2:e.kind==='sniper'?7.4:5.6;
      const vy=(p.y+.9-y)*speed/Math.max(1,distance(p,e))+(side?offset*speed:0);
      s.projectiles.push({id:++sequence,x,y,z,yaw,vx:Math.sin(yaw)*speed,vz:side?0:Math.cos(yaw)*speed,vy,
        kind:'orb',hostile:true,life:3.2,radius:.22});
      effect('shot',{x,y,z,yaw},.22,.49,true);
    }
    function evolveShot(z,path,dt){
      z.elapsed+=dt;
      if(path.rain)return;
      if(path.low){z.y=z.ground+.32;return}
      if(path.returnAfter&&z.elapsed>=path.returnAfter){
        // The outbound blade can catch an opponent again on its way back.
        if(!z.returning){
          z.returning=true;z.seen=[];z.source={...nextAttack('art:chain:return'),projectileStyle:'return'};
          z.yaw+=Math.PI;z.vx*=-1.15;z.vz*=-1.15;
        }
        z.vy+=(z.ground+.95-z.y)*5*dt;
        return;
      }
      if(path.steer){
        const target=s.enemies.find(e=>e.id===z.target&&e.hp>0);
        if(target&&!path.rain){
          const d=distance(target,z),cap=target.y+(TYPES[target.kind].fly?.45:.92);
          const span=Math.max(.04,d/z.speed);
          // Only the vertical pitch corrects late; the shot cannot reverse
          // direction to chase a target that dodges behind the hero.
          const rate=Math.min(1,dt*(d<1.62?88:8+path.steer*17));
          z.vy+=(clip((cap-z.y)/span,-19,19)-z.vy)*rate;
        }
      }
      if(path.bounce&&z.vy<0&&z.y+z.vy*dt<z.ground+.12){z.y=z.ground+.12;z.vy=3.8}
    }
    function updateShots(dt){
      for(const z of s.projectiles){
        z.life-=dt;
        if(!z.hostile&&z.path){
          const path=z.path;evolveShot(z,path,dt);
        }else if(!z.hostile&&z.follow){
          const e=s.enemies.find(e=>e.id===z.target&&e.hp>0);
          if(e){
            const d=distance(e,z),span=Math.max(.025,d/27);
            z.vx=(e.x-z.x)/span;z.vz=(e.z-z.z)/span;
            z.vy=(e.y+(TYPES[e.kind].fly?.45:.98)-z.y)/span
          }
        }
        z.x+=z.vx*dt;z.y+=z.vy*dt;z.z+=z.vz*dt;
        if(z.hostile){
          if(p.ward>0&&distance(p,z)<3.1&&Math.abs(z.y-p.y-1)<2.25){
            effect('impact',z,.26,.7,false,{blocked:true});z.life=0;continue;
          }
          if(distance(p,z)<.57&&z.y>p.y-.10&&z.y<p.y+1.89){hurt(z);z.life=0}
        }else{
          for(const e of s.enemies){
            if(e.hp<=0||z.seen.includes(e.id))continue;
            const d=distance(e,z),stats=TYPES[e.kind];
            if(d>z.radius+(stats.big?.69:.44)||z.y<e.y-.10||z.y>e.y+(stats.fly?1.1:stats.big?2.58:2))continue;
            z.seen.push(e.id);hit(e,z.source,z.damage,z.kind,Math.sin(z.yaw),Math.cos(z.yaw));
            if(!(z.pass??(z.kind==='charged'))){z.life=0;break}
          }
        }
        if(z.y<-.1||z.x<s.left-.7||z.x>s.right+.7||Math.abs(z.z)>6.8)z.life=0;
      }
      s.projectiles=s.projectiles.filter(z=>z.life>0);
    }
    function warn(x,z,r,delay){
      const marker=effect('warning',{x,y:.02,z},delay,r,true);marks.push(marker);
    }
    function updateThreats(dt){
      if(!training&&s.clock>=hazardAt&&s.enemies.some(e=>e.hp>0)){
        if(wide&&s.enemies.some(e=>e.hp>0&&e.mode==='wind')){
          hazardAt=s.clock+.42;
        }else{
          const theme=missions[s.mission].theme;
          warn(p.x,p.z,theme==='storm'?1.75:1.50,theme==='steam'?1.15:.98);
          if(theme==='lava')warn(clip(p.x+(p.x>s.right-3?-3:3),s.left+1,s.right-1),side?0:clip(p.z-1.4,-5,5),1.5,1.14);
          hazardAt=s.clock+(theme==='steam'?5.0:3.7);
          if(wide)nextEnemyWindAt=Math.max(nextEnemyWindAt,s.clock+.36);
        }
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
      if(e.pull){
        const t=e.pull,frac=Math.min(1,dt/t.left);
        e.x+=(t.x-e.x)*frac;e.z+=(t.z-e.z)*frac;e.y+=((stats.fly?.72:0)-e.y)*frac;
        t.left-=dt;bounds(e);
        if(t.left<=EPS)e.pull=null;
        return;
      }
      if(e.air>0||e.vy!==0||(!stats.fly&&e.y>0)){
        if(e.hover<=0){e.vy-=21*dt;e.y+=e.vy*dt}
        e.x+=e.vx*dt;e.z+=e.vz*dt;bounds(e);
        if(e.y<=0){e.vy=0;e.air=0;e.y=0;e.stun=Math.max(e.stun,.18)}
        else return;
      }
      if(stats.fly&&e.stun<=0)e.y=1.35+Math.sin(s.clock*2.2+e.id)*.24;
      if(e.stun>0){
        e.x+=e.vx*dt;e.z+=e.vz*dt;e.vx*=Math.exp(-7*dt);e.vz*=Math.exp(-7*dt);
        bounds(e);return;
      }
      const dx=p.x-e.x,dz=p.z-e.z,d=Math.max(.01,Math.hypot(dx,dz));
      if(training){pose(e,'idle');if(d>.01)e.yaw=Math.atan2(dx,dz);return}
      if(wide&&e.arrival>0){e.arrival=Math.max(0,e.arrival-dt);return}
      if(advanced&&e.exposed>0){
        e.exposed=Math.max(0,e.exposed-dt);pose(e,'hurt');return;
      }
      if(e.mode==='seek'){
        if(d>.01)e.yaw=Math.atan2(dx,dz);
        // Never start a volley from beyond the readable part of the lane.
        const sameRole=wide&&s.enemies.some(b=>b!==e&&b.hp>0&&!!TYPES[b.kind].ranged===!!stats.ranged&&(b.mode==='wind'||b.mode==='strike'));
        if(e.timer<=0&&(!wide||!sameRole&&s.clock>=nextEnemyWindAt)&&(!side||d<6.95)&&(d<stats.range||boss&&e.pattern%3===1)){
          e.mode='wind';e.hit=false;
          if(wide)nextEnemyWindAt=s.clock+(stats.big?.56:.43);
          e.attack=stats.ranged?'shot':boss&&e.pattern%3===1?'fan':stats.big&&e.pattern%2===0?'quake':'rush';
          e.timer=stats.big?(e.angry?.54:.78):stats.ranged?.52:e.kind==='shield'?.66:.52;
          e.wind=e.timer;e.pattern++;pose(e,'wind',true);
          if(e.attack==='quake')warn(e.x,e.z,boss?3.45:3.04,e.timer);
          else if(e.attack==='rush')effect('warning',{x:e.x+Math.sin(e.yaw)*.91,y:.025,z:side?0:e.z+Math.cos(e.yaw)*.91,yaw:e.yaw},e.timer,stats.big?1.48:.97,true);
          else effect('charge',e,e.timer,.7,true);
        }else{
          const step=stats.ranged?(d>5.3?1:d<2.9?-.54:0):d>(sameRole?1.65:1.08)?1:0;
          const speed=stats.speed*(e.angry?1.25:1)*(1+s.mission*.026);
          const drift=!side&&stats.ranged&&d<6.8?(e.id%2===0?.51:-.51):0;
          e.vx=(dx*step+dz*drift)*speed/d;e.vz=(dz*step-dx*drift)*speed/d;
          e.x+=e.vx*dt;e.z+=e.vz*dt;pose(e,step||drift?'run':'idle');
        }
      }else if(e.mode==='wind'&&e.timer<=0){
        e.mode='strike';pose(e,'strike',true);e.timer=stats.big?.34:.20;
        if((e.attack==='shot'||e.attack==='fan')&&(!side||d<8.6)){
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
        if(e.timer<=0){
          e.mode='seek';e.timer=e.angry?.48:stats.ranged?1.75:stats.big?.85:.96;
          if(advanced&&stats.big&&e.attack==='quake'){
            e.exposed=.78;e.timer=.93;
            tell('Sơ hở sau cú dậm • +35% sát thương',.78);
          }
        }
      }
      bounds(e);
    }
    function switchWeapon(){
      const k=equip==='swap'?(p.weapon==='sword'?'gun':'sword'):
        equip==='cycle'?(p.weapon==='chain'?'fist':'chain'):equip;
      equip='';commands.equip=0;
      if(k===p.weapon)return;
      if(advanced)finishArt();
      active=null;p.motionCd=0;
      p.weapon=k;p.charging=false;p.charge=0;commands.release=0;
      p.swapped=!!p.combo;p.swapTime=1.4;p.attackCd=0;
      if(!p.dashLeft){p.lock=0;pose(p,p.grounded?'idle':'jump')}
      effect('swap',p,.31,1.3,false,{weapon:p.weapon});
    }
    function finishArt(){
      if(!artState)return;
      artState=null;p.advancedMove=null;p.lock=p.attackCd=0;
    }
    function chord(down){
      if(down.up)return 'up';
      if(down.back)return 'down';
      return upBuffer>s.clock?'up':downBuffer>s.clock?'down':'neutral';
    }
    function artInput(down,pressed,edge,attack){
      // Keep direction on each physical edge; allow a very small late chord.
      if(edge('up')){upBuffer=s.clock+(wide?.095:.075);downBuffer=0}
      if(edge('back')){downBuffer=s.clock+(wide?.095:.075);upBuffer=0}
      const dir=chord(down);
      if(dir!=='neutral')for(const q of inputs){
        if(q.dir==='neutral'&&s.clock-q.time<(wide?.049:.035))q.dir=dir;
      }
      const kind=['fusion','mana','basic'].find(k=>edge(k))||(attack?'attack':'');
      if(!kind)return;
      if(kind!=='attack'){trail=[];p.motionFacing=0}
      if(kind!=='attack'||dir!=='neutral')inputs=inputs.filter(q=>q.kind!=='attack');
      if(inputs.length<3){
        // A short queue survives the longest recovery. Keep J responsive,
        // while intentional U/I/O edges take priority over held normal fire.
        const special=kind!=='attack';
        const wait=special?(inputs.length?.87:.60):(wide?.53:.48);
        inputs.push({kind,dir,time:s.clock,until:s.clock+wait});
      }
    }
    function artTag(k,n){
      return ({sword:'slash',gun:'shot',fist:'fist',chain:'chain'})[k]+Math.min(3,n);
    }
    function beginArt(q,dx,dz,previous){
      const {kind,dir}=q,k=p.weapon,air=!p.grounded;
      const normal=kind==='attack',neutral=dir==='neutral',fusion=kind==='fusion';
      let stage=1,id;
      if(normal&&neutral){
        if(air&&p.airChain>=3&&p.airUntil>=s.clock)return;
        stage=air?(p.airUntil>=s.clock?p.airChain+1:1):p.chain[k]%4+1;
        id=(air?'air':'ground')+stage;
      }else if(normal)id=dir==='up'?'launcher':'sweep';
      else id=kind+(dir==='up'?'Up':dir==='down'?'Down':'');
      const def=weaponArts[k][id]||advancedMoves[id];
      const timer=k+':'+id;
      if(p.mana+EPS<def.cost||p.abilityTimers[timer]>0){
        const reason=p.mana+EPS<def.cost?'mana':'cooldown';
        if(reason==='mana')p.manaDenied=.85;
        p.artDenied={reason,kind,dir,until:s.clock+.8};
        effect('denied',p,.19,.3,false,{advanced:id,skill:kind,weapon:k,reason});
        return;
      }
      if(normal&&neutral){
        if(air){p.airChain=stage;p.airUntil=s.clock+.92}
        else{p.chain[k]=stage;p.chainUntil[k]=s.clock+1.3}
      }
      const projectile=!!def.projectileStyle||k==='gun'&&neutral&&normal;
      const box={...def.hitbox};
      if(k==='chain'&&neutral&&normal)box.reach+=1.28;
      if(k==='fist'&&neutral&&normal)box.reach-=.35;
      if(projectile)box.reach=18;
      if(def.radial)box.behind=box.reach;
      const target=aim(dx,dz,box.reach+Math.max(def.step,def.travel||0)+.32,air);
      const f=Math.sin(p.yaw)<0?-1:1;
      const name=def.name;
      const link=!!previous&&previous.weapon===k&&previous.id!==id;
      const travel=def.travel==null?(projectile?0:target?clip(distance(target,p)-1.1,0,def.step):kind==='basic'?def.step:0):
        def.travel>0&&target?Math.min(def.travel,Math.max(.12,distance(target,p)-.74)):def.travel;
      const m={id,kind,dir,air,name,weapon:k,variant:k+':'+id,seq:++aSeq,time:s.clock,age:0,duration:def.duration,
        linked:link,linkDepth:link?(previous.linkDepth||0)+1:0,originX:p.x,travel,projectileStyle:def.projectileStyle||null,
        beats:def.beats,stage,phase:'startup',startup:def.startup,activeTime:def.active,facing:f,hitbox:box,
        cancelAt:Math.max(def.cancel,def.startup+def.beats.at(-1)+.002),cost:def.cost};
      const poseStage=normal&&neutral?stage:3;
      const tag=def.launch?'launch':def.spike?'slam':id==='mana'?'charged':
        id==='sweep'?'slash3':id==='manaDown'?'burst':artTag(k,poseStage);
      artState={m,def,origin:p.x,advance:travel,projectile,tag,beat:-1,next:0,hits:new Set()};
      p.advancedMove=p.lastAdvancedMove=m;
      p.artDenied=null;p.manaDenied=0;
      p.lock=p.attackCd=def.duration;p.mana=Math.max(0,p.mana-def.cost);
      if(def.cooldown)p.abilityTimers[timer]=def.cooldown;
      if(air){p.holdAir=def.spike?0:.11;if(def.spike)p.vy=-15}
      pose(p,tag,true);
      if(!normal){
        const meta={skill:kind,advanced:id,stage:3,seq:m.seq,beat:0,weapon:k,projectileStyle:m.projectileStyle,
          motion:fusion?'signature':'reverse',tx:p.x+f*Math.min(box.reach,2),ty:p.y+1,tz:0};
        effect('sigil',p,def.duration,Math.min(4,box.reach),false,meta);
      }
    }
    function performArt(dt){
      if(!artState)return;
      const a=artState,{m,def,projectile}=a,{id,stage,weapon:k,kind,hitbox:box}=m;
      m.age+=dt;
      const t=m.age-def.startup;
      m.phase=t<-EPS?'startup':t<def.active?'active':'recovery';
      if(m.age+EPS>=def.duration){finishArt();return}
      if(m.phase!=='active')return;
      const sx=Math.sin(p.yaw),sz=side?0:Math.cos(p.yaw);
      const normal=kind==='attack',fusion=kind==='fusion';
      const visual=def.launch?'launch':def.spike?'slam':id==='sweep'?'slash':
        id==='manaDown'||fusion&&k==='fist'?'burst':def.pull?'pull':
        k==='fist'?'fist':k==='chain'?'chain':'slash';
      if(a.next<def.beats.length&&t+EPS>=def.beats[a.next]){
        a.beat=a.next++;a.hits.clear();
        const last=a.next===def.beats.length;
        const attack=a.attack=nextAttack('art:'+k+':'+id);
        if(!normal)attack.artWeapon=k;
        attack.restore=normal||kind==='basic'?7:0;
        attack.finisher=last&&(stage===4||stage===3&&m.air||fusion);
        attack.breakGuard=!!def.breaker;
        if(kind==='mana'&&k==='sword')attack.spell=id;
        if(m.projectileStyle)attack.projectileStyle=m.projectileStyle;
        if(def.rise&&a.beat===0){p.vy=8.85;p.holdAir=0;p.grounded=false;p.jumps=Math.max(1,p.jumps)}
        const meta={advanced:id,skill:kind,seq:m.seq,beat:a.next,stage:normal&&id!=='sweep'?Math.min(stage,3):3,
          weapon:k,tx:p.x+sx*box.reach,ty:p.y+1,tz:p.z+sz*box.reach};
        if(projectile){
          const target=s.enemies.find(e=>e.id===p.target&&e.hp>0);
          const style=m.projectileStyle, path=shotsByStyle[style];
          const charged=path?!!path.pass||fusion||def.breaker:fusion||kind==='mana'&&last||stage===4;
          const rain=!!path?.rain,step=(r)=>r[a.beat%r.length];
          const pos={x:rain?(target?.x??p.x+sx*5)+step([0,-.42,.39,-.28,.25]):p.x+(path?sx*.28:0),
            y:rain?(target?.y??p.y)+3.65:p.y+(path?.low ? .32 : style==='ricochet' ? .58 : 1.12)+(style==='ember'?(a.beat-1)*.21:0),z:p.z,yaw:p.yaw};
          let speed=path?.speed??27,vy=rain?-18:path?.lift||0;
          if(path?.spread)vy+=path.spread*step([0,1,-1,.6,-.6]);
          if(def.launch)attack.lift=a.beat===0;
          const flight=style==='return'?1.24:rain?.42:.87;
          s.projectiles.push({...pos,...meta,projectileStyle:style,id:++sequence,vx:sx*speed,vy,vz:sz*speed,hostile:false,
            kind:charged?'charged':'shot',life:path?flight:.77,damage:def.damage,source:attack,target:target?.id,
            ...(style==='ember'?{castOriginX:p.x}:{}),...(path?{path,speed,elapsed:0,ground:p.y,pass:path.pass??false}:{}),
            follow:!path,radius:path?.radius??(charged?.52:.3),seen:[]});
          effect(charged?'charge':'shot',pos,.25,charged?.98:.63,false,{...meta,projectileStyle:style});
        }else effect(visual,p,Math.min(.43,def.duration),box.reach,false,meta);
      }
      if(projectile||!a.attack)return;
      // Continuous tests across the active interval catch enemies that enter
      // after startup; a target may be damaged only once per beat.
      for(const e of s.enemies){
        if(e.hp<=0||a.hits.has(e.id))continue;
        const dx=e.x-p.x,dz=e.z-p.z,along=dx*sx+dz*sz;
        if(along< -box.behind||along>box.reach+(TYPES[e.kind].big?.3:0))continue;
        if(Math.abs(dx*sz-dz*sx)>1.5||Math.abs(e.y-p.y)>box.height)continue;
        a.hits.add(e.id);
        const dir=along<0?-1:1;
        if(!hit(e,a.attack,def.damage,visual,dir*sx,dir*sz)||!e.hp||TYPES[e.kind].big)continue;
        e.stun=Math.max(e.stun,def.hitstun);
        if(!e.pull){
          const force=a.next===def.beats.length?def.knockback:.35;
          e.vx=dir*sx*force;e.vz=dir*sz*force;
        }
        if((id==='manaDown'||id==='fusionDown'&&k==='chain')&&e.kind!=='shield')e.pull={x:p.x+dx*.38,z:p.z+dz*.38,left:.09};
        if(fusion&&k==='fist'&&id==='fusionDown'&&a.next===def.beats.length)e.vx=dir*sx*11;
        if(def.launch&&a.beat>0)e.vy=3.65;
      }
    }
    function tryArt(down,dx,dz){
      inputs=inputs.filter(q=>q.until>=s.clock);
      if(active||pending||p.charging||p.slam)return;
      const m=p.advancedMove;
      const queued=inputs[0];
      if(m&&m.age+EPS<m.cancelAt||!m&&p.attackCd>0)return;
      if(queued&&queued.dir==='neutral'&&s.clock-queued.time<(wide?.033:.026))return;
      const q=inputs.shift()||(down.attack&&s.gate===null&&!down.up&&!down.back?{kind:'attack',dir:'neutral'}:null);
      if(q){finishArt();beginArt(q,dx,dz,m)}
    }
    function vertical(dt,down){
      const prevY=p.y,wasGrounded=p.grounded,slamming=p.slam;
      p.apex=Math.max(p.apex,prevY);
      if(!p.dashLeft&&!p.holdAir){p.vy-=22.4*dt;p.y+=p.vy*dt}
      p.ledge=null;
      // One-way ledges: jump through, catch on descent, hold down to pass.
      if(side&&!p.slam&&(!down.back||advanced&&dropTime<.20)&&!p.drop&&p.vy<=0){
        for(const ledge of s.platforms){
          if(Math.abs(p.x-ledge.x)>ledge.width*.5+.04)continue;
          if(prevY+EPS<ledge.y||p.y>ledge.y+EPS)continue;
          p.ledge=ledge;p.y=ledge.y;p.vy=0;
          if(ledge.ember){
            ledge.ember=false;
            if(p.hp<p.maxHp){p.hp++;tell('Nhặt than hồng • +1 máu',.92)}
            else{
              p.style=Math.min(100,p.style+8);p.rank=rank(p.style);
              if(p.style>s.bestStyle){s.bestStyle=p.style;s.bestRank=p.rank}
              tell('Nhặt than hồng • +8 phong cách',.92);
            }
            effect('ember',{...p,y:p.y+.43},.59,1.1);
          }
          break;
        }
      }
      if(p.y<=0){p.y=0;p.vy=0;if(p.slam)landSlam()}
      p.grounded=!!p.ledge||p.y===0&&p.vy<=0;
      if(wasGrounded&&!p.grounded&&p.vy<=0&&!down.back)p.coyote=.105;
      if(p.grounded){
        if(advanced){p.jumps=0;p.airChain=0;p.airUntil=0}
        const drop=p.apex-p.y;
        if(!wasGrounded&&!slamming&&drop>.35)effect('land',p,.29,clip(.45+drop*.18,.55,1.55),false,{drop});
        p.coyote=0;p.apex=p.y;
      }
    }
    function updatePlayer(dt,down){
      p.poseT+=dt;
      if(advanced){
        p.mana=Math.min(p.maxMana,p.mana+(3+p.boonRegen)*dt);
        tick(p,['manaDenied'],dt);tick(p.abilityTimers,Object.keys(p.abilityTimers),dt);
        dropTime=down.back&&!inputs.length&&!p.advancedMove?dropTime+dt:0;
      }
      tick(p,['dashCd','dashLeft','inv','attackCd','stun','lock','holdAir','swapTime','comboTime','slamCd','coyote','drop','motionCd','ward','meterRecovery','meterDenied','motionHint'],dt);
      if(training&&!p.meterRecovery){p.meter=p.maxMeter;p.meterDenied=0}
      tick(p.cd,WEAPONS,dt);
      if(p.comboTime<=0){p.combo=0;p.lastFamily='';p.sameFamily=0;p.style=Math.max(0,p.style-6.8*dt);p.rank=rank(p.style)}
      for(const k of WEAPONS)if(s.clock>p.chainUntil[k])p.chain[k]=0;
      let dx=Number(!!down.right)-Number(!!down.left),dz=side?0:Number(!!down.back)-Number(!!down.forward);
      const length=Math.hypot(dx,dz);if(length){dx/=length;dz/=length}
      if(commands.equip&&p.stun===0&&!p.slam)switchWeapon();
      if(commands.dash&&p.stun<=0&&p.dashCd<=0&&!p.slam){
        const cancel=!!artState;
        finishArt();
        active=null;
        p.dashLeft=.16;p.dashCd=.52;p.inv=Math.max(p.inv,.22);p.holdAir=0;
        p.dashX=length?dx:Math.sin(p.yaw);p.dashZ=side?0:length?dz:Math.cos(p.yaw);
        p.yaw=Math.atan2(p.dashX,p.dashZ);p.vy=0;p.lock=0;p.attackCd=0;
        p.charge=0;p.charging=false;commands.dash=0;
        pose(p,'dash',true);effect('dash',p,.33,2.61,false,{cancel});
      }
      queued=queued.filter(t=>t>=s.clock);
      if(pending&&pending.until<s.clock)pending=null;
      if(p.stun<=0&&!p.slam&&!p.dashLeft){
        if(p.ledge&&down.back&&(!advanced||dropTime>=.20)){
          p.drop=.2;p.ledge=null;p.grounded=false;p.vy=-2;p.holdAir=0;commands.jump=0;
        }
        if(commands.jump&&!active&&(p.grounded||p.coyote>0||advanced&&p.jumps<2)
            &&(!artState||artState.m.age>=artState.def.cancel)){
          if(advanced){
            p.jumps=p.grounded||p.coyote>0?1:2;
            p.airChain=0;p.airUntil=0;finishArt();
          }
          p.vy=10.5;p.holdAir=0;p.coyote=0;commands.jump=0;p.lock=0;p.grounded=false;p.ledge=null;pose(p,'jump',true);
          effect('hop',p,.30,.82,false,{jumps:p.jumps||1});
        }
        if(pending&&p.motionCd<=0)castMotion();
        if(commands.special&&!active&&!pending){
          finishArt();
          const k=p.weapon;
          if(k==='sword'&&!p.grounded&&p.y>.04){slam();commands.special=0}
          else if(p.cd[k]<=0){
            if(k==='sword')swordCut('launch',dx,dz);
            else if(k==='gun'){p.charging=true;p.charge=0;pose(p,'charge',true)}
            else alternateAttack(true,dx,dz);
            commands.special=0;
          }
        }
        if(p.charging){
          p.charge=clip(p.charge+dt/1.01,0,1);aim(dx,dz,22,true);
          if(commands.release||!down.special){shot(dx,dz,p.charge);commands.release=0}
        }else if(advanced)tryArt(down,dx,dz);
        else if(!pending&&(queued.length||down.attack&&s.gate===null)&&p.attackCd<=0&&!p.slam){
          const k=p.weapon;
          p.chain[k]=p.chain[k]%3+1;p.chainUntil[k]=s.clock+1.72;
          if(k==='sword')swordCut('slash',dx,dz);
          else if(k==='gun')shot(dx,dz);
          else alternateAttack(false,dx,dz);
          queued.shift();
        }
      }
      if(p.stun>0){p.vx*=Math.exp(-6*dt);p.vz*=Math.exp(-6*dt)}
      else if(p.dashLeft>0){p.vx=p.dashX*17.4;p.vz=p.dashZ*17.4}
      else if(active){
        const t=clip((active.age+dt)/.20,0,1);
        const x=active.origin+active.facing*active.reach*(1-(1-t)**2);
        p.vx=(clip(x,s.left,s.right)-p.x)/dt;p.vz=0;
      }
      else if(artState){
        const a=artState,t=a.m.age,u=a.def.startup+.03;
        const slope=x=>{const f=clip(x/u,0,1);return a.def.travel==null?f:f*f*(3-2*f)};
        const speed=a.advance*(slope(t+dt)-slope(t))/dt;
        p.vx=Math.sin(p.yaw)*speed+dx*1.25;p.vz=side?0:Math.cos(p.yaw)*speed+dz*1.25;
      }
      else{
        const speed=p.slam?0:p.charging?2.7:p.lock>0?3.6:wide?6.35:5.75;
        p.vx=dx*speed;p.vz=dz*speed;
        if(!p.charging&&!p.slam&&p.lock<=0){
          if(length)p.yaw=Math.atan2(dx,dz);
          pose(p,!p.grounded?'jump':length?'run':'idle');
        }
      }
      p.x+=p.vx*dt;p.z+=p.vz*dt;bounds(p);
      if(active)advanceMotion(dt);
      if(advanced){
        performArt(dt);
        p.advancedCd.fusion=p.abilityTimers[p.weapon+':fusion']||0;
      }
      vertical(dt,down);
      p.specialCd=p.cd[p.weapon];
    }
    function step(dt,input={}){
      if(s.phase!=='fight'||!Number.isFinite(dt)||dt<=0)return;
      let {down={},pressed={},released={}}=input;
      if(advanced){
        if(down.down)down={...down,back:true};
        if(pressed.down)pressed={...pressed,back:true};
      }
      const edge=k=>pressed[k]||(down[k]&&!lastDown[k]);
      // Q and T can cancel recovery. Do not accidentally replay old buffered
      // strikes under a new weapon; simultaneous select+attack is intentional.
      for(const k of ['swap','cycle',...WEAPONS]){
        if(edge(k)){equip=k;commands.equip=.44;queued=[];inputs=[];pending=null;commands.special=0}
      }
      const attack=edge('attack');
      if(readMotion(down,pressed,attack,edge('signature')))inputs=[];
      else if(advanced)artInput(down,pressed,edge,attack);
      else if(attack&&queued.length<2)queued.push(s.clock+.72);
      for(const k of ['jump','dash','special']){
        if(edge(k))commands[k]=k==='special'?.30:wide?.22:.18;
      }
      if(released.special||(!down.special&&lastDown.special))commands.release=.18;
      lastDown={...down};
      if(hitStop>0){
        if(!wide||hitStop>=dt){hitStop=Math.max(0,hitStop-dt);return}
        // A tiny contact freeze should never quantize to an extra whole frame.
        dt-=hitStop;hitStop=0;
      }
      dt=Math.min(dt,.05);s.clock+=dt;
      signTime-=dt;if(signTime<=0)s.notice='';
      for(const f of s.effects)f.t+=dt;
      s.effects=s.effects.filter(f=>f.t<f.life);
      updatePlayer(dt,down);
      updateFields(dt);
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
      if(p.target!==null&&!s.enemies.some(e=>e.hp>0&&e.id===p.target))p.target=null;
      if(s.phase!=='fight')return;
      if(!s.enemies.some(e=>e.hp>0)){
        if(wide&&s.pack<s.packs){
          if(!packDelay){
            packDelay=.56;s.projectiles=[];marks=[];s.effects=s.effects.filter(e=>!e.hostile);fields=[];
            tell('Có quái tiếp viện!',.67);
          }
          packDelay=Math.max(0,packDelay-dt);
          if(!packDelay){
            if(p.hp<p.maxHp){p.hp++;effect('ember',p,.45,.92)}
            spawnPack();hazardAt=Math.max(hazardAt,s.clock+2.4);
          }
          return;
        }
        if(!waveDelay&&s.gate===null){
          waveDelay=side&&!training?.40:.89;s.projectiles=[];marks=[];s.effects=s.effects.filter(e=>!e.hostile);
          if(!training)fields=[];
          if(!training&&s.wave===s.waves){s.phase='clear';tell('Đã thanh tẩy • '+missions[s.mission].name);return}
          if(side&&!training){
            s.gate=s.right;tell('Đi tiếp sang phải →',Infinity);
            effect('gate',{x:s.gate,y:0,z:0},.92,1.8);
          }
          else tell(training?'Mục tiêu mới':'Đã dọn đợt '+s.wave,.75);
        }
        waveDelay=Math.max(0,waveDelay-dt);
        if(!waveDelay&&(s.gate===null||p.x>=s.gate-.18)){
          p.hp=Math.min(p.maxHp,p.hp+1);spawnWave();
          if(hazardAt<Infinity)hazardAt=Math.max(hazardAt,s.clock+2.4);
        }
      }
    }
    return reset(index);
  }
  const api={missions,create,motionNames,advancedMoves,fusionNames,weaponArts,weaponRoutes,artSlots};
  if(root)root.ArenaCore=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:null);

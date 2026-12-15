/* One life, four encounters. This state never writes the campaign checkpoint. */
(function(root){
  'use strict';
  const depth=4;
  const regions=[[0,1],[2,3],[4,5,6],[7]];
  const boons=[
    {id:'vigor',name:'Huyết Giáp',desc:'Tăng thêm 2 máu tối đa',label:'SINH LỰC'},
    {id:'fury',name:'Nanh Đỏ',desc:'Tăng 20% sát thương gây ra',label:'SÁT THƯƠNG'},
    {id:'well',name:'Giếng Ma',desc:'Hồi thêm 5 ma lực mỗi giây',label:'MA LỰC'}
  ];
  function create(random=Math.random){
    const bonus={vigor:0,fury:0,well:0};
    let current=regions[0][Math.max(0,Math.min(1,Math.floor(random()*2)))],round=1,phase='play',choices=[];
    let carried=null, path=[current];
    function enter(p){
      const bonusHP=bonus.vigor*2, base=p.maxHp;
      p.maxHp=base+bonusHP;
      const hp=carried?Math.min(p.maxHp,carried.hp+2+(bonusHP-carried.bonusHP)):p.maxHp;
      p.hp=Math.max(1,hp);
      p.boonDamage=1+bonus.fury*.20;
      p.boonRegen=bonus.well*5;
      if(carried){p.mana=Math.min(p.maxMana,Math.max(carried.mana,45));p.meter=carried.meter}
    }
    function finish(won,p){
      if(phase!=='play')return;
      if(!won){phase='lost';return}
      if(round===depth){phase='won';return}
      carried={hp:p.hp,mana:p.mana,meter:p.meter,bonusHP:bonus.vigor*2};
      const pool=regions[round],offset=Math.max(0,Math.min(pool.length-1,Math.floor(random()*pool.length)));
      choices=boons.map((b,i)=>({...b,mission:pool[(i+offset)%pool.length]}));
      phase='choose';
    }
    function choose(id){
      if(phase!=='choose')return null;
      const pick=choices.find(x=>x.id===id);
      if(!pick)return null;
      bonus[id]++;current=pick.mission;path.push(current);round++;phase='play';choices=[];
      return current;
    }
    return {enter,finish,choose, get choices(){return choices.slice()}, get path(){return path.slice()},
      get phase(){return phase},get mission(){return current},get round(){return round},depth};
  }
  const api={create,depth};if(typeof module==='object'&&module.exports)module.exports=api;else root.HuntRun=api;
})(typeof window==='object'?window:globalThis);

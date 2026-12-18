// Presentation state is independent of combat facing, collision and input.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const mix=(a,b,t)=>a+(b-a)*t;

export function createBodyMotion(){
  return {state:null,t:-1,yaw:1.21,from:1.21,target:1.21,age:1,turnTime:.13,turnWeight:0};
}

export function bodyFacing(m,s,reduced=false){
  const p=s.player,t=s.clock||0;
  const target=Math.sin(p.yaw||0)<0?-1.21:1.21;
  const attacking=!!(p.advancedMove||(p.motion&&t-p.motion.time<.54)||p.dashLeft);
  const inWind=p.advancedMove?.phase==='startup';
  const dt=clamp(t-m.t,0,.10);
  if(m.state!==s||t<m.t){m.yaw=m.from=m.target=target;m.state=s;m.age=1}
  if(m.target!==target){
    m.from=m.yaw;m.target=target;m.age=0;
    m.turnTime=p.dashLeft?.072:attacking?.070:reduced?.108:.157;
  }
  if(attacking&&!p.dashLeft&&inWind)m.turnTime=Math.min(m.turnTime,.065);
  m.age+=dt;
  m.yaw=mix(m.from,m.target,ease(m.age/m.turnTime));
  m.turnWeight=1-ease(Math.abs(Math.sin(m.yaw))/.79);
  m.t=t;
  return m.yaw;
}

// Draw calls measured within the renderer, not framerate of an inactive tab.
// Keep a hysteresis window to avoid jumping between quality tiers.
export function renderBudget(){return {ema:0,slow:0,fast:0,tier:0,samples:0}}
export function adaptBudget(b,cost,{active=true,hardware=false}={}){
  if(!active||hardware||!Number.isFinite(cost)||cost<0)return b.tier;
  b.ema=b.samples?mix(b.ema,Math.min(cost,45),.10):cost;
  b.samples++;
  if(b.ema>14.8){b.slow++;b.fast=0}
  else if(b.ema<8.1){b.fast++;b.slow=0}
  else{b.fast=0;b.slow=0}
  if(b.slow>=30&&b.tier<2){b.tier++;b.slow=0;b.fast=0}
  if(b.fast>=180&&b.tier>0){b.tier--;b.slow=0;b.fast=0}
  return b.tier;
}
export const budgetScale=tier=>[1,.87,.73][tier]||1;

'use strict';
// Visual rig only: none of these poses change the player's collision body or input.
const LHMotion=(()=>{
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
 const point=(x,y)=>({x,y}),blend=(a,b,t)=>point(mix(a.x,b.x,t),mix(a.y,b.y,t));
 function init(p){return p.motion||(p.motion={phase:0,run:0,launch:0,land:0,impact:0,grounded:p.ground,lean:0});}
 function launch(p){const a=init(p);a.launch=1;a.land=0;}
 function update(p,dt,wasGround,impactVy){const a=init(p);a.launch=Math.max(0,a.launch-dt/0.18);a.land=Math.max(0,a.land-dt/0.27);
  if(!wasGround&&p.ground&&impactVy>90){a.land=1;a.impact=clamp(impactVy/850,.28,1);a.launch=0;}
  a.run=mix(a.run,p.ground?clamp(Math.abs(p.vx)/240,0,1):0,1-Math.exp(-dt*15));
  if(p.ground)a.phase+=Math.abs(p.vx)*dt/112*Math.PI*2;
  a.lean=mix(a.lean,clamp(p.vx*p.face/350,-1,1),1-Math.exp(-dt*12));a.grounded=p.ground;
 }
 // Two-bone joint with fixed segment lengths. Bending stays stable as poses blend.
 function joint(a,b,upper,lower,bend=1){const dx=b.x-a.x,dy=b.y-a.y,d=clamp(Math.hypot(dx,dy),.01,upper+lower-.01),angle=Math.atan2(dy,dx),offset=Math.acos(clamp((upper*upper+d*d-lower*lower)/(2*upper*d),-1,1));return point(a.x+Math.cos(angle-bend*offset)*upper,a.y+Math.sin(angle-bend*offset)*upper);}
 function pose(p,clock=0,preview=false){const a=preview?{phase:0,run:0,lean:0,launch:0,land:0,impact:0}:init(p),run=a.run,phase=a.phase,air=!p.ground&&!preview;
  let squash=a.land*Math.sin((1-a.land)*Math.PI)*a.impact,hip=point(0,-23+run*3+Math.cos(phase*2)*run*1.2+squash*9),lean=a.lean*.32;
  let front=point(5,0),back=point(-6,0),rearHand=point(-11,-23),weapon=point(13,-28),weaponAngle=0;
  const stride=t=>point(Math.cos(t)*19,-Math.max(0,-Math.sin(t))*12);
  front=blend(front,stride(phase),run);back=blend(back,stride(phase+Math.PI),run);
  rearHand=blend(rearHand,point(-13-Math.cos(phase)*9,-27+Math.sin(phase)*8),run);
  weapon=blend(weapon,point(hip.x+Math.cos(lean)*18+Math.sin(lean)*10,hip.y+Math.sin(lean)*18-Math.cos(lean)*10+Math.sin(phase*2)*.4),run);weaponAngle=run*(.12+Math.sin(phase*2)*.025);
  let state=run>.2?'run':'idle';
  if(air){const apex=1-clamp(Math.abs(p.vy)/360,0,1),fall=clamp(p.vy/650,0,1);state=p.vy<-160?'rise':p.vy>160?'fall':'apex';lean=.13+fall*.10;hip.y=-28-apex*2;
   front=point(12-apex*3,-10-apex*9+fall*8);back=point(-12-apex*3,-6-apex*5-fall*3);rearHand=point(-18,-34-apex*5);weapon=point(15,-32-apex*3);weaponAngle=-.12+fall*.2;
   if(a.launch>0){const t=a.launch;hip.y+=t*4;front=blend(front,point(14,-5),t);back=blend(back,point(-8,1),t);rearHand=blend(rearHand,point(-18,-20),t);state='push-off';}
  }
  if(squash>0){front=blend(front,point(14,0),squash);back=blend(back,point(-14,0),squash);rearHand=blend(rearHand,point(-21,-23),squash);weapon.y+=squash*4;lean+=squash*.15;state='landing';}
  if(p.wallSlide){lean=-.18;front=point(12,-9);back=point(8,0);rearHand=point(18,-47);weapon=point(14,-35);state='wall-slide';}
  if(p.stomp){lean=.1;hip.y=-30;front=point(7,-4);back=point(-8,-13);rearHand=point(-8,-40);state='dive';}
  if(p.dash>0){lean=.9;hip.y=-22;front=point(16,-2);back=point(-19,-11);rearHand=point(-22,-30);weapon=point(17,-28);state='dash';}
  const attack=p.attackAnim;
  if(!preview&&attack&&p.dash<=0){const t=clamp(1-attack.life/attack.max,0,1),snap=Math.sin(Math.min(1,t/.4)*Math.PI/2),recover=1-clamp((t-.45)/.55,0,1);
   if(attack.type==='blade'){const reverse=attack.combo===1?-1:1,sweep=(-1.6+snap*2.8)*reverse;lean+=(-.22+snap*.58)*recover;hip.x+=snap*4*recover;weapon=point(hip.x+14+Math.cos(sweep)*8,hip.y-16+Math.sin(sweep)*15);rearHand=point(hip.x-15-snap*5,hip.y-14);weaponAngle=sweep*.7;state='strike';if(p.ground){front=point(10+snap*7,0);back=point(-10,0);}}
   else{const kick=Math.sin(Math.min(1,t/.32)*Math.PI)*(1-t);lean-=kick*(attack.heavy?.22:.12);weapon.x-=kick*(attack.heavy?7:3);weapon.y-=kick*2;rearHand=point(weapon.x-7,weapon.y+4);state='fire';}
  }
  // Feet stay planted in the ground plane; the torso carries the landing compression.
  return{state,hip,lean,front,back,rearHand,weapon,weaponAngle,squash,run,phase,frontKnee:joint(hip,front,15,16,1),backKnee:joint(point(hip.x-3,hip.y),back,15,16,1)};
 }
 function arms(q){const local=(x,y)=>point(q.hip.x+x*Math.cos(q.lean)-y*Math.sin(q.lean),q.hip.y+x*Math.sin(q.lean)+y*Math.cos(q.lean));
  const farShoulder=local(-7,-17),nearShoulder=local(8,-17),reach=(a,b)=>{let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,k=clamp(d,8,22)/d;return point(a.x+dx*k,a.y+dy*k);};
  let farHand=reach(farShoulder,q.rearHand),farElbow=joint(farShoulder,farHand,12,11,-1),nearHand=reach(nearShoulder,q.weapon),nearElbow=joint(nearShoulder,nearHand,12,11,-1);
  // A bent running arm swings from its shoulder; the elbow cannot flip IK branches.
  if(q.state==='run'||q.state==='idle'){let swing=Math.cos(q.phase)*.65-.15,fore=Math.atan2(-2-Math.cos(q.phase)*6,9),el=local(-7+Math.sin(swing)*12,-17+Math.cos(swing)*12),hand=point(el.x+Math.cos(fore+q.lean)*11,el.y+Math.sin(fore+q.lean)*11);farElbow=blend(farElbow,el,q.run);farHand=blend(farHand,hand,q.run);}
  return{farShoulder,farElbow,farHand,nearShoulder,nearElbow,nearHand};
 }
 return{init,launch,update,pose,joint,arms};
})();
if(typeof module!=='undefined')module.exports=LHMotion;

'use strict';
// Side annexes are carved outside the main district. Their gates cannot seal a relay or standard outlet.
for(const [id,base,name,tag,faction,root] of [
 ['aerie','satellite','THE SERAPH AERIE','FORBIDDEN UPLINK','SKYWARD',50],
 ['deadlink','blacksite','DEADLINK ARSENAL','EXECUTION NETWORK','EXECUTOR',34]
]){
 const b=LH.biomes[base];LH.biomes[id]={...b,name,tag,faction,secret:true,
  desc:id==='aerie'?'A hidden aerial relay reached through the maintenance climb. Skyward machines defend the forbidden uplink.':'A sealed weapons network beyond an execution sentry. Reflect its fatal round to steal access.',
  material:{...b.material},bot:{...b.bot},score:{...b.score,title:id==='aerie'?'Wings Above the Choir':'The Reflected Verdict',root,index:id==='aerie'?21:22}};
}
const normalRoutes=LH.routeOptions;
LH.routeOptions=(id,depth)=>id==='aerie'&&[1,4,7].includes(depth)?LH.stages[depth+1].slice(0,2):id==='deadlink'&&[1,4,7].includes(depth)?LH.stages[depth+1].slice(1,3):normalRoutes(id,depth);
const campaignBoss=LH.bossFor;
LH.bossFor=(id,depth)=>campaignBoss(id==='aerie'?({2:'rail',5:'harbor',8:'stormworks'}[depth]||id):id==='deadlink'?({2:'datacourt',5:'refinery',8:'dreamgate'}[depth]||id):id,depth);
function renderDifficulties(){
 const panel=$('difficultyPanel');panel.replaceChildren();
 const label=document.createElement('label');label.textContent='ESCALATION / ';label.setAttribute('for','difficultySelect');panel.append(label);
 const select=document.createElement('select');select.id='difficultySelect';select.setAttribute('aria-label','Run difficulty');
 LH.difficulties.forEach((d,i)=>{const option=document.createElement('option');option.value=String(i);option.disabled=!LH.difficultyUnlocked(save,i);option.textContent=d.name+(save.wins.includes(i)?' / CLEARED':option.disabled?' / BEAT '+LH.difficulties[i-1].name:'');select.append(option);});
 select.value=String(G.difficulty);select.onchange=()=>{const tier=Number(select.value);if(!LH.difficultyUnlocked(save,tier))return;G.difficulty=tier;save.difficulty=tier;persist();renderDifficulties();};panel.append(select);
 const d=LH.difficulties[G.difficulty],info=document.createElement('small');info.textContent=`${d.hp}× ENEMY HP · ${d.damage}× DAMAGE · ${Math.round(d.heal*100)}% BASE HEALING. Wins unlock the next difficulty and chassis.`;panel.append(info);
}
function attachGateTurrets(){
 for(const gate of G.world.skillGates||[]){const pad=G.world.surfaces.findIndex(p=>Math.abs(p.y-gate.floor)<1&&gate.turretX>=p.x&&gate.turretX<=p.x+p.w);
  const enemy=createEnemy({x:gate.turretX,type:'turret',pad,zone:gate.zone});
  Object.assign(enemy,{dir:-(gate.forward||1),gateTurret:true,gateId:gate.id,hp:1,maxHp:1,spawn:0,label:'EXECUTION SENTRY'});G.room.enemies.push(enemy);
 }
}
function executionDeath(){if(G.state!=='playing'||G.admin?.active&&G.admin.invulnerable)return;G.p.hp=0;beginDeath();}
function executionAim(gate,p){
 const x=gate.turretX-25*(gate.forward||1),y=gate.floor-27;
 const tx=p.x+p.w/2,ty=clamp(p.y+p.h/2,gate.y+12,gate.floor-12);
 return{x,y,tx,ty,angle:Math.atan2(ty-y,tx-x)};
}
function executionShot(gate,p){
 const aim=executionAim(gate,p),w=22,h=12;
 return{x:aim.x-w/2,y:aim.y-h/2,w,h,vx:Math.cos(aim.angle)*520,vy:Math.sin(aim.angle)*520,
  life:1.3,damage:99999,pierce:0,hit:new Set(),enemy:true,execution:true,gateId:gate.id,color:'#ff647b'};
}
function updateSkillGates(dt){
 if(G.admin?.active&&G.admin.freezeEnemies)return;
 for(const gate of G.world.skillGates||[]){
  if(gate.open)continue;gate.cool-=dt;
  const p=G.p,inside=((gate.forward||1)>0?p.x+p.w>gate.triggerX&&p.x<gate.x:p.x<gate.triggerX&&p.x+p.w>gate.x+gate.w)&&p.y+p.h>gate.y&&p.y<gate.floor;
  if(!inside){gate.windup=0;continue;}
  if(gate.cool<=0&&!gate.windup){gate.windup=1;gate.cool=2.1;sound(760,.15,'square',.05);}
  if(gate.windup>0){gate.windup-=dt;if(gate.windup<=0){
   G.bullets.push(executionShot(gate,p));
   gate.windup=0;
  }}
  // Crossing by dash, teleport or collision overlap cannot bypass a live sentry.
  if((gate.forward||1)>0?p.x+p.w>=gate.x-2:p.x<=gate.x+gate.w+2)executionDeath();
 }
}
function openParryGate(id){
 const gate=G.world.skillGates?.find(g=>g.id===id);if(!gate||gate.open)return;
 gate.open=true;gate.windup=0;
 for(let ty=gate.y/LH.T;ty<(gate.y+gate.h)/LH.T;ty++)G.world.tiles[ty*G.world.cols+gate.x/LH.T]=0;
 for(const e of G.room.enemies)if(e.gateId===id)e.dead=true;
 G.bullets=G.bullets.filter(b=>b.gateId!==id||b.parried);G.atlasKey=null;
 effect('ring',gate.turretX,gate.floor-40,'#9ae8ef',.6,{radius:130});toast('EXECUTION SENTRY REVERSED / DEADLINK OUTLET OPEN');sound(520,.3,'sine');
}
function drawSecretExit(r){const{x,y}=r.feature,open=hasAbility(r.skill)&&(!r.gate||r.gate.open)&&G.district.relays===2&&districtBossReady(),color=open?'#baf2cf':'#b9a3e8';
 R.rect(x-32,y-105,64,105,'#111a2b');R.glow(x-34,y-110,5,110,color,9);R.glow(x+29,y-110,5,110,color,9);R.line(x-34,y-110,x+34,y-110,color,5);
 R.text(LH.biomes[r.route].name,x,y-135,color,10,'center');R.text(open?'TRANSFER / E':r.gate&&!r.gate.open?'SECURITY LOCKDOWN':'AWAITING CLEARANCE',x,y-57,color,9,'center');
}
function drawSkillGates(){
 const climb=G.world.wallChallenge;
 if(climb&&inView(climb)){R.line(climb.x+4,climb.y,climb.x+4,climb.floor,'#bba3df',2);R.line(climb.x+climb.w-4,climb.y,climb.x+climb.w-4,climb.floor,'#bba3df',2);
  R.rect(climb.x-68,climb.floor-84,264,24,'#08161ff2');R.text('MAINTENANCE RISER / RESTRICTED',climb.x+64,climb.floor-68,'#c8b7ec',10,'center');}
 for(const gate of G.world.skillGates||[]){if(!inView({x:Math.min(gate.warningX,gate.x)-150,y:gate.y-80,w:900,h:240}))continue;
  const x=gate.warningX,y=gate.y-56;R.rect(x-30,y,330,44,'#1a0c17f2');R.text('OPTIONAL / LETHAL EXECUTION SENTRY',x-20,y+17,'#ff91a9',10);R.text('PARRY ITS ROUND. ARMOR / DODGE WILL NOT SAVE YOU.',x-20,y+34,'#d9bac3',8);
  if(!gate.open){R.glow(gate.x,gate.y,gate.w,gate.h,'#c2466566',9);if(gate.windup>0){const aim=executionAim(gate,G.p);R.line(aim.x,aim.y,aim.tx,aim.ty,'#f96b8e',2);R.text('EXECUTION ROUND CHARGING',gate.turretX,gate.y-10,'#ff91a9',10,'center');}}
  else R.text('SENTRY REVERSED / PASSAGE OPEN',gate.x,gate.y-15,'#a8e9cd',10,'center');
 }
}

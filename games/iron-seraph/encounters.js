'use strict';
function livingBoss(){return G.room?.enemies.find(e=>e.type==='boss'&&!e.dead);}
function districtBossReady(){return !livingBoss();}
function bossInCombat(){const e=livingBoss();return !!e&&G.state==='playing'&&G.world.awakened&&Math.abs(e.x-G.p.x)<850&&Math.abs(e.y-G.p.y)<550;}
function hostileBlast(x,y,radius,damage,color){effect('ring',x,y,color,.42,{radius});burst(x,y,color,20,200);if(Math.hypot(G.p.x+15-x,G.p.y+28-y)<radius&&LH.lineClear(G.world,x,y-8,G.p.x+15,G.p.y+25))hurtPlayer(damage,x);sound(82,.16,'sawtooth',.035);}
function lobEnemy(e,targetX=G.p.x){const x=e.x+e.w/2,y=e.y+15,dx=clamp(targetX-x,-550,550);G.bullets.push({x,y,w:13,h:13,vx:dx/1.05,vy:-430,life:1.5,enemy:true,grenade:true,damage:22*e.damageScale,color:LH.biomes[G.district.biome].accent,blast:100,gravity:760});effect('ring',targetX+15,G.p.y+56,'#f2ac8c',.65,{radius:65});}
function summonGuard(e,type){let alive=G.room.enemies.filter(a=>a.summoned&&!a.dead&&Math.abs(a.x-e.x)<800);if(alive.length>=5)return;let x=clamp(e.x+(e.combo%2?1:-1)*140,e.arena.x+55,e.arena.x+e.arena.w-55),spec={x,type,pad:G.world.surfaces.indexOf(e.pad),zone:e.zone};let a=createEnemy(spec);a.summoned=true;a.hp*=.65;a.maxHp=a.hp;a.spawn=.9;G.room.enemies.push(a);effect('ring',a.x+a.w/2,a.y+a.h/2,LH.biomes[G.district.biome].color,.6,{radius:70});}
function phaseEnemy(e){let old=e.x;for(let sign of[-1,1]){let x=clamp(G.p.x+sign*180,e.arena.x+30,e.arena.x+e.arena.w-e.w-30);if(!LH.bodyBlocked(G.world,{x,y:e.floor-e.h,w:e.w,h:e.h})){effect('ring',e.x+e.w/2,e.y+30,'#c5a7ee',.35,{radius:60});e.x=x;e.y=e.floor-e.h;effect('ring',e.x+e.w/2,e.y+30,'#c5a7ee',.35,{radius:60});return;}}e.x=old;}
function bossUpdate(e,dt){const p=G.p,spec=e.bossSpec,phase=e.hp<e.maxHp*.3?2:e.hp<e.maxHp*.65?1:0,dx=p.x-e.x,dy=p.y+25-e.y-e.h*.4,color=LH.biomes[G.district.biome].accent;
 if(e.windup<=0)e.dir=dx>=0?1:-1;e.y=e.floor-e.h;if(['regent','roc','mirage','choir','magistrate'].includes(spec.id))e.y-=12+Math.sin(e.phase*.6)*10;
 if(e.windup<=0){e.x=clamp(e.x+(Math.abs(dx)>270?e.dir*(45+phase*12)*dt*e.mobility:0),e.arena.x+35,e.arena.x+e.arena.w-e.w-35);if(e.cool<=0){e.mode=e.combo++%spec.patterns.length;e.pattern=spec.patterns[e.mode];e.windup=e.pattern==='lance'?1.05:e.pattern==='charge'?.85:.78;e.aim=Math.atan2(dy,dx);e.targetX=p.x;}}
 else {e.windup-=dt;if(e.windup<=0){let a=e.aim;if(e.pattern==='fan')for(let i=-3-phase;i<=3+phase;i++)enemyBullet(e,a+i*.14,310+phase*30,{damage:18});
 if(e.pattern==='radial'){let n=10+phase*4;for(let i=0;i<n;i++)enemyBullet(e,i/n*Math.PI*2+e.combo*.11,240+phase*25,{damage:17});}
 if(e.pattern==='lance'){let sx=e.x+e.w/2,sy=e.y+e.h*.4,end=LH.laserEnd(G.world,sx,sy,a,1800);effect('laser',sx,sy,color,.25,{tx:end.x,ty:end.y,width:9+phase*2});if(lineDistance(p.x+15,p.y+28,sx,sy,end.x,end.y)<24)hurtPlayer((23+phase*3)*e.damageScale,e.x);}
 if(e.pattern==='wave')for(let sign of[-1,1])G.bullets.push({x:e.x+e.w/2,y:e.floor-27,w:34,h:26,vx:sign*(310+phase*50),vy:0,life:3.8,enemy:true,damage:(19+phase*3)*e.damageScale,color,wave:true});
 if(e.pattern==='mortar'){lobEnemy(e,e.targetX);if(phase>0){lobEnemy(e,e.targetX-130);lobEnemy(e,e.targetX+130);}}
 if(e.pattern==='summon'){summonGuard(e,spec.adds);if(phase>0){e.combo++;summonGuard(e,spec.adds);}}
 if(e.pattern==='blink'){phaseEnemy(e);for(let i=-2;i<=2;i++)enemyBullet(e,Math.atan2(p.y-e.y,p.x-e.x)+i*.1,350,{damage:19});}
 if(e.pattern==='charge'){e.charge=.46;e.chargeDir=e.dir;effect('enemySlash',e.x+e.w/2,e.y+e.h*.5,color,.25,{dir:e.dir,radius:130});}
 e.cool=Math.max(.38,(1.15-phase*.24-G.run.depth*.025)/LH.difficulties[G.run.difficulty||0].speed);sound(90,.17,'sawtooth',.04);}}
 if(e.charge>0){e.charge-=dt;let nx=e.x+e.chargeDir*530*dt;if(!LH.bodyBlocked(G.world,{...e,x:nx}))e.x=nx;else e.charge=0;}
 if(overlap(e,p))hurtPlayer((e.charge>0?30:23)*e.damageScale,e.x,e);
}
function specialistUpdate(e,dt){if(!['charger','bomber','turret','medic','summoner','phase','artillery'].includes(e.type))return false;const p=G.p,dx=p.x-e.x,dy=p.y-e.y,color=LH.biomes[G.district.biome].accent;
 if(e.windup<=0)e.dir=dx>=0?1:-1;if(!['turret','artillery'].includes(e.type)){let speed=e.type==='charger'?125:60;if(e.type==='phase')speed=115;e.vx=(Math.abs(dx)>230?Math.sign(dx)*speed*e.speedScale:0)*e.mobility;if(e.charge>0){e.charge-=dt;e.vx=e.chargeDir*560;}e.vy=Math.min(900,e.vy+GRAVITY*dt);LH.moveBody(G.world,e,dt);}
 if(e.cool<=0&&e.windup<=0&&Math.abs(dx)<850&&Math.abs(dy)<450&&LH.lineClear(G.world,e.x+e.w/2,e.y+10,p.x+15,p.y+20)){e.windup=e.type==='artillery'?1.15:e.type==='charger'?.55:.7;e.aim=Math.atan2(p.y+25-e.y-e.h*.4,p.x+15-e.x-e.w/2);e.targetX=p.x;}
 else if(e.windup>0){e.windup-=dt;if(e.windup<=0){
 if(e.type==='charger'){e.charge=.38;e.chargeDir=e.dir;effect('enemySlash',e.x+e.w/2,e.y+25,color,.2,{dir:e.dir,radius:100});}
 if(e.type==='bomber'||e.type==='artillery'){lobEnemy(e,e.targetX);if(e.type==='artillery'){lobEnemy(e,e.targetX-100);lobEnemy(e,e.targetX+100);}}
 if(e.type==='turret')for(let i=-1;i<=1;i++)enemyBullet(e,e.aim+i*.10,410,{damage:13});
 if(e.type==='medic'){let ally=activeEnemies().filter(a=>a!==e&&a.hp<a.maxHp&&distance(a,e)<380).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];if(ally){ally.hp=Math.min(ally.maxHp,ally.hp+ally.maxHp*.16);effect('bolt',e.x+15,e.y+20,'#a4e6a1',.5,{tx:ally.x+ally.w/2,ty:ally.y+20});}else enemyBullet(e,e.aim,280,{damage:11,color:'#a4e6a1'});}
 if(e.type==='summoner'){e.combo++;summonGuard(e,'drone');enemyBullet(e,e.aim,280,{damage:10});}
 if(e.type==='phase'){phaseEnemy(e);for(let i=-1;i<=1;i++)enemyBullet(e,Math.atan2(p.y-e.y,p.x-e.x)+i*.10,420,{damage:16});}
 e.cool=(e.type==='medic'?3.8:e.type==='summoner'?4.5:e.type==='artillery'?3.2:e.type==='charger'?2.5:1.9)/e.speedScale;sound(190,.08,'square',.02);
 }}
 if(overlap(e,p))hurtPlayer((e.charge>0?25:14)*e.damageScale,e.x,e);return true;
}

'use strict';
// Combat rhythm and presentation. Fixed-step simulation remains authoritative.
const LHFlow=(()=>{
 const zoom=1.24,view=()=>({w:W/zoom,h:H/zoom});
 function buffer(action,cooldown){if(cooldown>0&&cooldown<=.14){(G.p.inputBuffer||(G.p.inputBuffer={}))[action]=.15;return true;}return false;}
 function pre(dt){const p=G.p;if(!p||G.state!=='playing')return;for(const key of Object.keys(p.inputBuffer||{})){p.inputBuffer[key]-=dt;if(p.inputBuffer[key]<=0)delete p.inputBuffer[key];}if(G.run.flowTime>0)G.run.flowTime=Math.max(0,G.run.flowTime-dt);if(!G.run.flowTime)G.run.chain=0;}
 function tick(dt){const p=G.p;if(p.attackAnim){p.attackAnim.life-=dt;if(p.attackAnim.life<=0)p.attackAnim=null;}if(p.strike){p.strike.delay-=dt;if(p.strike.delay<=0){const s=p.strike;p.strike=null;if(p.dash<=0){p.vx+=p.face*(s.combo===2?135:75);rawFire(s.weapon,s.angle,s.bonus);}}}
 const buffered=p.inputBuffer||{};for(const [key,ready,fn]of[['attack',p.attack,primaryAttack],['dash',p.dashCool,dash],['special',p.skill,special],['parry',p.parryCool,parry]])if(buffered[key]>0&&ready<=0){delete buffered[key];fn();}
 for(const part of G.scrap||[]){part.life-=dt;part.vy+=650*dt;part.x+=part.vx*dt;part.y+=part.vy*dt;part.angle+=part.spin*dt;}G.scrap=(G.scrap||[]).filter(p=>p.life>0).slice(-48);
 }
 function scatter(e,heavy=false){const c=LH.biomes[G.district.biome].material;G.scrap=G.scrap||[];for(let i=0;i<(heavy?12:6);i++){if(G.scrap.length>=48)G.scrap.shift();G.scrap.push({x:e.x+e.w*.5,y:e.y+e.h*.5,vx:between(G.rng,-230,230),vy:between(G.rng,-330,-70),w:between(G.rng,3,9),h:between(G.rng,2,7),angle:0,spin:between(G.rng,-9,9),life:between(G.rng,.3,.85),color:i%2?c.cap:c.trim});}}
 function onHit(e,oldHp,w){if(e.hp===oldHp||e.gateTurret)return;const melee=w?.type==='blade',heavy=(w?.damage||0)>55;G.hitstop=Math.max(G.hitstop||0,e.dead?.04:melee?.024:heavy?.018:.008);if(!e.dead&&e.type!=='boss'&&(e.poiseCool||0)<=G.time){const shielded=e.type==='shield'&&!w?.bypass&&(G.p.x-e.x)*e.dir>0;if(!shielded){e.stun=Math.max(e.stun,heavy?.16:melee?.085:.035);e.poiseCool=G.time+(heavy?.65:.42);e.knock=(e.x>=G.p.x?1:-1)*(heavy?180:melee?120:50);}}
 effect('impactShard',e.x+e.w*.5,e.y+e.h*.42,w?.color||'#ffe2b0',.13,{dir:G.p.face,radius:heavy?30:18});}
 function drawScrap(){for(const p of G.scrap||[]){ctx.save();ctx.globalAlpha=Math.min(1,p.life*3);ctx.translate(p.x,p.y);ctx.rotate(p.angle);R.rect(-p.w/2,-p.h/2,p.w,p.h,p.color);R.rect(-p.w/2,-p.h/2,p.w,1,'#d5dfc3');ctx.restore();}}
 function enemyNavigate(e){e.drop=Math.max(0,(e.drop||0)-G.step);if(e.dead||e.type==='boss'||e.gateTurret||['turret','artillery','drone'].includes(e.type)||e.stun>0||e.windup>0||LH.storyRoomAt(G.world,G.p))return;const p=G.p,dx=p.x-e.x,dy=p.y-e.y;if(Math.abs(dx)>650||Math.abs(dy)>360)return;
 if(e.ground&&dy<-65&&Math.abs(dx)<330&&(e.navCool||0)<G.time){const nx=e.x+Math.sign(dx)*45;if(!LH.bodyBlocked(G.world,{...e,x:nx,y:e.y-75})){e.vy=-590;e.navCool=G.time+.8;}}
 else if(e.wall&&e.ground&&(e.navCool||0)<G.time){e.vy=-560;e.navCool=G.time+.9;}
 if(e.ground&&dy>85&&Math.abs(dx)<380&&G.world.platforms.some(pad=>Math.abs(e.y+e.h-pad.y)<3&&e.x+e.w>pad.x&&e.x<pad.x+pad.w)){e.drop=.25;e.y+=5;e.vy=120;}
 }
 function populate(d){const w=d.world;if(w.flowPatrols)return;w.flowPatrols=true;const r=LH.rng(d.seed^0x87d43);for(const z of Object.values(d.zones)){if(!['entry','combat','elite','relay'].includes(z.kind))continue;const base=w.spawns.filter(s=>s.zone===z.id);if(z.kind==='entry'){for(let i=0;i<2;i++){let x=w.start.x+400+i*95,pad=w.surfaces.findIndex(s=>Math.abs(s.y-z.floor)<1&&x>s.x+20&&x<s.x+s.w-20);if(pad>=0)w.spawns.push({x,pad,zone:z.id,type:i?'gunner':'stalker',flow:true});}continue;}
 // Give a patrol complementary jobs rather than rolling a room full of support units.
 if(base.length>1){base[0].type=d.depth>3?'charger':'stalker';base[1].type=d.depth>5?'sniper':'gunner';}
 if(z.bounds.h<300||r()>.6)continue;const pads=w.platforms.map((p,i)=>({p,index:w.surfaces.indexOf(p)})).filter(({p,index})=>index>=0&&p.x>=z.bounds.x&&p.x+p.w<=z.bounds.x+z.bounds.w&&p.y>z.bounds.y+90&&p.y<z.floor-65&&p.w>125);if(!pads.length)continue;const chosen=LH.pick(r,pads),x=chosen.p.x+chosen.p.w*.55;const body={x:x-16,y:chosen.p.y-54,w:32,h:54};if(!LH.bodyBlocked(w,body))w.spawns.push({x,pad:chosen.index,zone:z.id,type:d.depth>3?'bomber':'gunner',flow:true,elite:z.kind==='elite'});
 }}
 function canEngage(e){const c=G.camera,v=view(),visible=e.x+e.w>c.x-50&&e.x<c.x+v.w+50&&e.y+e.h>c.y-70&&e.y<c.y+v.h+70;if(visible)e.aware=true;return visible||e.aware&&['stalker','charger','phase'].includes(e.type)&&Math.abs(e.x-G.p.x)<750&&Math.abs(e.y-G.p.y)<400;}
 function pressure(){const p=G.p;if(G.world&&!G.world.awakened&&Math.abs(p.x-G.world.start.x)>190)G.world.awakened=true;}
 function drawAtmosphere(){if(G.state!=='playing'||!G.p)return;const r=G.run;if((r.chain||0)>=3&&r.flowTime>0){R.text('KINETIC FLOW',W-25,H-95,'#9be5de',9,'right');R.text(r.chain+' ELIMINATIONS',W-25,H-76,'#e4f3c4',13,'right');R.rect(W-135,H-65,110*Math.min(1,r.flowTime/4.5),2,'#9be5de');}}
 const rawFire=fireReceiver;
 fireReceiver=function(w,a,bonus=1){const p=G.p,melee=w.type==='blade';let combo=melee&&p.lastStrike>G.time-.65?((p.combo||0)+1)%3:0;p.combo=combo;p.lastStrike=G.time;const duration=melee?Math.max(.17,stats().rate):w.type==='arc'?.22:w.trail?.3:.16;p.attackAnim={type:w.type,heavy:w.damage>55,combo,life:duration,max:duration};
 if(melee){LHAudio.event('swing',combo+1);p.strike={weapon:w,angle:a,bonus:bonus*(combo===2?1.22:1),combo,delay:Math.min(.065,Math.max(.022,w.rate*.1))};}else rawFire(w,a,bonus);};
 const rawPrimary=primaryAttack;primaryAttack=function(bufferInput=true){if(G.state!=='playing')return;if(G.p.dash>0&&currentWeapon().type==='blade'){if(bufferInput)buffer('attack',G.p.dash);return;}if(G.p.attack>0){if(bufferInput)buffer('attack',G.p.attack);return;}rawPrimary();};
 const rawDash=dash;dash=function(){if(G.state!=='playing')return;const p=G.p;if(p.dashCool>0){buffer('dash',p.dashCool);return;}const direction=(G.keys.KeyD||G.keys.ArrowRight?1:0)-(G.keys.KeyA||G.keys.ArrowLeft?1:0)||G.pad?.move||p.face;p.face=Math.sign(direction);rawDash();if(p.dash>0){p.dashDir=p.face;p.attack=Math.min(p.attack,.08);p.strike=null;p.attackAnim=null;p.burstQueue=[];}};
 const rawSpecial=special;special=function(pointer=false){if(G.state==='playing'&&G.p.skill>0){buffer('special',G.p.skill);return;}rawSpecial(pointer);};
 const rawParry=parry;parry=function(){if(G.state==='playing'&&G.p.parryCool>0){buffer('parry',G.p.parryCool);return;}rawParry();};
 const rawWeaponHit=applyWeaponHit;applyWeaponHit=function(e,damage,x,w){const hp=e.hp;rawWeaponHit(e,damage,x,w);onHit(e,hp,w);};
 const rawKill=killEnemy;killEnemy=function(e){if(e.dead)return;scatter(e,e.type==='boss');LHAudio.event('break');rawKill(e);G.run.chain=(G.run.flowTime>0?G.run.chain||0:0)+1;G.run.flowTime=4.5;G.run.bestChain=Math.max(G.run.bestChain||0,G.run.chain);};
 const rawParried=successfulParry;successfulParry=function(e=null){rawParried(e);LHAudio.event('parry');G.hitstop=Math.max(G.hitstop,.045);effect('impactShard',G.p.x+15,G.p.y+25,'#b8fff1',.2,{dir:G.p.face,radius:55});};
 return{zoom,view,pre,tick,drawScrap,drawAtmosphere,enemyNavigate,canEngage,populate,pressure};
})();


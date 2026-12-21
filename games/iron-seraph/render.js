'use strict';
const R={rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);},text(text,x,y,color='#c6d5bd',size=10,align='left'){ctx.fillStyle=color;ctx.font=`${size}px "IBM Plex Mono",monospace`;ctx.textAlign=align;ctx.fillText(text,x,y);ctx.textAlign='left';},glow(x,y,w,h,color,blur=12){ctx.save();ctx.shadowColor=color;ctx.shadowBlur=blur;this.rect(x,y,w,h,color);ctx.restore();},line(x,y,tx,ty,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();},ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}};
const noise=n=>{let x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
function drawBackground(){drawDistrictBackdrop();}
function drawPlatform(p){let x=p.x,y=p.y,mat=LH.biomes[G.district?.biome||'sink'].material;R.rect(x-2,y+2,p.w+4,p.h,'#071216');R.rect(x,y,p.w,p.h,mat.wall);R.rect(x,y,p.w,3,mat.cap);R.rect(x,y+3,p.w,4,mat.trim);R.rect(x,y+7,p.w,4,'#162522');R.rect(x,y+11,p.w,2,'#071519');
 if(p.ground){for(let i=0;i<p.w;i+=115){R.rect(x+i+6,y+22,103,52,'#17282a');R.rect(x+i+10,y+26,95,1,'#3b5146');R.rect(x+i+10,y+28,2,40,'#2b4239');R.rect(x+i+103,y+28,2,40,'#2b4239');for(let j=0;j<5;j++)R.rect(x+i+38,y+38+j*5,45,1,'#365144');}for(let i=0;i<p.w;i+=180){ctx.save();ctx.beginPath();ctx.rect(x+i,y+7,64,6);ctx.clip();for(let n=-10;n<80;n+=16){ctx.fillStyle='#a6a366';ctx.beginPath();ctx.moveTo(x+i+n,y+7);ctx.lineTo(x+i+n+8,y+7);ctx.lineTo(x+i+n,y+15);ctx.lineTo(x+i+n-8,y+15);ctx.fill();}ctx.restore();}R.rect(x,y+p.h-5,p.w,5,'#070f17');}
 else{R.rect(x+7,y+14,p.w-14,4,'#3b5142');for(let i=14;i<p.w-12;i+=48){R.rect(x+i,y+9,24,2,'#63745a');R.rect(x+i,y+14,3,3,'#88947c');}ctx.strokeStyle='#263e37';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+18,y+18);ctx.lineTo(x+50,y+48);ctx.lineTo(x+92,y+18);ctx.moveTo(x+p.w-18,y+18);ctx.lineTo(x+p.w-45,y+48);ctx.lineTo(x+p.w-75,y+18);ctx.stroke();R.glow(x+p.w-20,y+5,10,2,'#b0d49a',5);}
}
function drawFeature(r){const{x,y}=r.feature;if(r.kind==='story'){drawStoryFeature(r);return;}if(r.kind==='shortcut'){drawShortcutFeature(r);return;}
 if(r.kind==='relay'){let c=r.activated?'#dbf995':'#82e3da';SeraphArt.plate(x-20,y-48,40,48,'#283d39','#8ca9a5');R.rect(x-25,y-53,50,8,'#5b7463');R.rect(x-15,y-43,30,25,'#0a1e25');R.glow(x-11,y-39,22,2,c,9);R.text(r.activated?'✓':'◇',x,y-21,c,15,'center');R.rect(x-10,y-10,20,2,'#5e7c60');R.glow(x-3,y-70,6,6,c,12);R.line(x,y-64,x,y-53,'#52675c',2);R.text(r.activated?'RELAY ONLINE':'RELAY TERMINAL',x,y-86,c,8,'center');}
 if(r.kind==='armory'){SeraphArt.plate(x-32,y-35,64,35,'#293a46','#8c9cac');R.rect(x-35,y-40,70,9,'#7882a0');R.glow(x-24,y-26,48,4,r.lootTaken?'#485363':'#b8b3ef',9);R.rect(x-15,y-17,30,6,'#a8c9ca');R.rect(x+3,y-14,6,9,'#a8c9ca');R.text(r.lootTaken?'ARMORY OPENED':'FIELD ARMORY / E',x,y-61,'#b8b3ef',8,'center');}
 if(r.kind==='cache'){SeraphArt.plate(x-27,y-28,54,28,'#314236','#9eab87');R.rect(x-29,y-33,58,9,r.lootTaken?'#3d4b3b':'#9a9e62');R.rect(x-23,y-19,46,14,'#192a2b');R.rect(x-3,y-29,6,27,'#576446');R.glow(x-5,y-20,10,5,r.lootTaken?'#3e5446':'#e4d898',8);R.text(r.lootTaken?'SALVAGED':'SALVAGE CACHE',x,y-55,r.lootTaken?'#697f70':'#e4d898',8,'center');}
 if(r.kind==='med'){SeraphArt.plate(x-20,y-58,40,58,'#304b42','#9cb7a0');R.rect(x-24,y-63,48,7,'#6a9477');R.rect(x-14,y-50,28,31,'#102824');R.glow(x-3,y-45,6,21,r.activated?'#456655':'#94efb6',8);R.glow(x-10,y-37,20,5,r.activated?'#456655':'#94efb6',8);R.rect(x-10,y-11,20,3,'#6a7e61');R.text(r.activated?'STATION DEPLETED':'HUMAN SAFEHOUSE',x,y-84,'#9de2b4',8,'center');}
 if(r.kind==='secretExit'){drawSecretExit(r);return;}
 if(r.kind==='exit'||r.kind==='boss'){let open=G.district.relays===2&&r.cleared,c=open?'#dcfa97':'#de8ca8';R.rect(x-43,y-126,11,126,'#49604e');R.rect(x+32,y-126,11,126,'#49604e');R.rect(x-43,y-133,86,10,'#72866b');R.glow(x-30,y-121,3,117,c,15);R.glow(x+27,y-121,3,117,c,15);ctx.globalAlpha=.13+Math.sin(G.clock*3)*.04;R.rect(x-25,y-118,50,118,c);ctx.globalAlpha=1;R.text(r.kind==='boss'?(G.run.depth===9?'ENCLAVE UPLINK':LH.bossFor(G.district.biome,G.run.depth).name):LH.biomes[r.route].name,x,y-154,c,10,'center');R.text(open?(r.kind==='boss'&&G.run.depth<9?'GUARDIAN DOWN':'TRANSFER [E]'):`${G.district.relays}/2 RELAYS`,x,y-80,c,8,'center');}}
function drawHazards(){drawDistrictHazards();}
function drawHuman(x,y,scale=1,preview=false){const p=preview?{face:1,ground:true,inv:0,recoil:0,vx:0,vy:0,attack:0,build:G.selected}:G.p,b=LH.builds.find(b=>b.id===p.build),mod=mods(),q=LHMotion.pose(p,G.clock,preview),hip=q.hip,receiver=preview?LH.defaultWeapon(p.build):currentWeapon();
 if(!preview&&p.death)return;
 R.ellipse(x+15*scale,y+58*scale,(p.ground?19:14)*scale,3*scale,'#030b1166');ctx.save();ctx.translate(x+15*scale,y+56*scale);ctx.scale(scale*p.face,scale);if(!preview&&p.roll&&p.dash>0){ctx.translate(0,-23);ctx.rotate((1-p.dash/.18)*Math.PI*2);ctx.translate(0,23);}if(p.inv>0&&Math.floor(G.clock*17)%2===0)ctx.globalAlpha=.45;
 const limb=(a,k,f,rear=false,arm=false)=>SeraphArt.limb(a,k,f,rear,arm,b.color,mod>3||rank('speed')>0);
 // Far limbs precede the body; all joints are posed before drawing either side.
 limb({x:hip.x-3,y:hip.y},q.backKnee,q.back,true);
 const arms=LHMotion.arms(q),drawArm=(a,k,f,rear)=>SeraphArt.limb(a,k,f,rear,true,b.color,mod>5);drawArm(arms.farShoulder,arms.farElbow,arms.farHand,true);
 // Split coat tails and scarf trail behind the forward-leaning torso.
 ctx.fillStyle=b.id==='ghost'?'#393849':'#414b47';ctx.beginPath();ctx.moveTo(hip.x-10,hip.y-14);ctx.lineTo(hip.x-16-q.run*7,hip.y+13);ctx.lineTo(hip.x-3,hip.y+4);ctx.lineTo(hip.x+8,hip.y+11);ctx.lineTo(hip.x+10,hip.y-6);ctx.closePath();ctx.fill();
 limb(hip,q.frontKnee,q.front);
 ctx.save();ctx.translate(hip.x,hip.y);ctx.rotate(q.lean);if(preview)ctx.translate(0,Math.sin(G.clock*2)*.6);
 SeraphArt.heroTorso(b,mod);SeraphArt.heroHead(b,mod);
 ctx.fillStyle=b.id==='ghost'?'#af6c8a':'#8f5d70';ctx.beginPath();ctx.moveTo(-8,-20);ctx.quadraticCurveTo(-21,-15,-29-Math.abs(p.vx)*.025,-18+Math.sin(G.clock*9)*3);ctx.lineTo(-23,-11+Math.sin(G.clock*9-.8)*3);ctx.lineTo(-7,-15);ctx.fill();
 if(b.id==='bulwark'){R.rect(-17,-20,12,9,'#9c9b7e');R.rect(6,-20,12,9,'#929981');R.rect(-8,-13,16,12,'#809182');R.rect(-5,-10,10,2,'#d7d1a0');}
 if(b.id==='architect'){R.rect(-18,-22,7,25,'#5e8881');R.glow(-17,-18,3,15,b.color,8);}
 if(b.id==='ghost'||b.id==='wraith'){R.line(-11,-16,-13,10,b.color+'88',1);}
 if(rank('armor'))R.rect(-11,-17,3,16,'#a6b7a0');if(rank('haste'))R.glow(-9,-33,2,7,'#9be3cf',5);if(mod>12){R.rect(-8,-40,16,4,'#708d83');R.glow(-3,-34,10,2,'#c6ffac',10);}ctx.restore();
 // Keep the weapon readable while sprinting; firing overrides the relaxed carry.
 let aim=preview||p.attack<=0?q.weaponAngle:b.attack==='blade'?q.weaponAngle:p.face===1?(p.aim||0):Math.PI-(p.aim||Math.PI);if(!preview&&G.pad?.aim&&receiver.type!=='blade'){const live=Math.atan2(G.pad.aim.y,G.pad.aim.x);aim=p.face===1?live:Math.PI-live;}const grip=arms.nearHand;
 // Arms use narrower hands than the boots rendered by the leg helper.
 drawArm(arms.nearShoulder,arms.nearElbow,grip,false);
 ctx.save();ctx.translate(grip.x,grip.y);ctx.rotate(aim);const recoil=p.recoil>0?-3:0;ctx.translate(recoil,0);
 if(b.attack==='blade'){drawBladeReceiver(receiver,b.color);}
 else if(b.attack==='arc'){R.rect(1,-4,14,9,'#335f65');R.glow(12,-5,3,10,b.color,9);R.glow(3,-2,4,4,b.color,6);}
 else{let len=(b.attack==='rail'?33:b.attack==='shotgun'?22:23)+(receiver.tier-1)*2;SeraphArt.plate(1,-5,len,8,'#1b323c','#a6b9b4');SeraphArt.plate(4,-8,len-7,4,'#607780','#bdc6b4');for(let n=10;n<len-3;n+=4)R.rect(n,-3,1,3,'#111f2b');R.rect(2,3,7,5,'#314847');R.rect(7,-3,len-9,2,b.color);if(receiver.burst>1)SeraphArt.plate(9,3,7,9,'#3a505b','#94a79e');if(receiver.count>4){R.line(9,5,len-5,5,'#697b7c',3);R.rect(len-3,-6,5,9,'#64777e');}if(receiver.pierce>0)for(let n=8;n<len-3;n+=6)R.line(n,-6,n,3,receiver.color||b.color,1);if(b.attack==='rail')R.rect(6,-11,11,4,'#576f79');R.glow(1+len,-4,3,5,receiver.color||b.color,4);if(receiver.count>3)R.rect(9,-9,12,3,'#8c9d8c');if(receiver.tier>=4)R.glow(13,-3,8,2,receiver.color||b.color,7);}ctx.restore();ctx.restore();}
function drawEnemy(e){if(e.dead)return;if(e.type==='boss'){drawBossVariant(e);return;}if(['turret','artillery'].includes(e.type)){drawSiegeUnit(e);return;}let x=e.x,y=e.y,boss=e.type==='boss',heavy=e.type==='shield',color=e.hit>0?'#effad1':LH.biomes[G.district.biome].bot.body,accent=e.elite?'#f3bb7f':LH.biomes[G.district.biome].bot.eye;R.ellipse(x+e.w/2,y+e.h+2,e.w*.65,5,'#030b1155');ctx.save();ctx.translate(Math.round(x+e.w/2),Math.round(y));if(e.spawn>0)ctx.globalAlpha=.6;
 SeraphArt.machine(e);
 if(e.hp<e.maxHp&&!boss){R.rect(-e.w/2,-11,e.w,3,'#37464b');R.rect(-e.w/2,-11,e.w*e.hp/e.maxHp,3,accent);}if(e.stun>0)R.text('ϟ',0,-20,'#dbf995',17,'center');ctx.restore();drawFactionGear(e);
 // Readable attack telegraphs: the line stops tracking before the attack fires.
 if(e.windup>0){let sx=x+e.w/2,sy=y+e.h*.4;if(e.type==='stalker'){ctx.fillStyle='#f37d9a22';ctx.fillRect(e.aim>0?sx:sx-130,y,130,e.h);R.text('!',sx,y-23,'#ffbfc9',15,'center');}else if(boss&&e.mode===2){R.rect(e.arena.x,e.floor-12,e.arena.w,4,'#e49cc755');}else if(!boss||e.mode===0||e.mode===1){let end=LH.laserEnd(G.world,sx,sy,e.aim,e.type==='sniper'?1450:75),tx=end.x,ty=end.y;ctx.save();ctx.setLineDash([6,8]);R.line(sx,sy,tx,ty,'#ff83a989',e.type==='sniper'||boss?2:1);ctx.restore();R.glow(sx-3,sy-3,6,6,'#fca5b9',8);R.text('!',sx,y-17,'#ffe2a0',15,'center');}}
 if(boss){const bw=460,bx=G.camera.x+(W-bw)/2;R.text(G.district.biome==='blacksite'?'EXECUTION ENGINE / ZERO':'THE WARDEN / ADAPTIVE CORE',W/2+G.camera.x,109+G.camera.y,'#efa9d4',10,'center');R.rect(bx,119+G.camera.y,bw,5,'#403347');R.rect(bx,119+G.camera.y,bw*Math.max(0,e.hp/e.maxHp),5,'#e69ad4');}}
function drawEffects(){for(let ef of G.effects){let t=ef.life/ef.max;ctx.save();ctx.globalAlpha=Math.min(1,t*2);if(ef.type==='ring'){ctx.strokeStyle=ef.color;ctx.lineWidth=3*t;ctx.beginPath();ctx.arc(ef.x,ef.y,ef.radius*(1-t)+8,0,Math.PI*2);ctx.stroke();ctx.globalAlpha*=.12;ctx.fillStyle=ef.color;ctx.fill();}
 if(ef.type==='slash'||ef.type==='enemySlash'){ctx.translate(ef.x,ef.y);ctx.scale(ef.dir,1);ctx.strokeStyle=ef.color;ctx.shadowColor=ef.color;ctx.shadowBlur=9;ctx.lineWidth=10*t;ctx.beginPath();ctx.arc(0,0,ef.radius*(1.1-t*.2),-1.05,.8);ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle='#e5f8d9';ctx.beginPath();ctx.arc(0,0,ef.radius*(1.05-t*.2),-.9,.5);ctx.stroke();}
 if(ef.type==='impactShard'){ctx.translate(ef.x,ef.y);ctx.rotate(ef.dir>0?-.35:2.8);for(let n=0;n<5;n++){const angle=n*1.256;R.line(Math.cos(angle)*5,Math.sin(angle)*5,Math.cos(angle)*ef.radius*t,Math.sin(angle)*ef.radius*t,ef.color,n%2?1:2);}R.line(-ef.radius*t,0,ef.radius*t,0,'#fff5ce',2*t);}
 if(ef.type==='guard'){ctx.strokeStyle=ef.color;ctx.lineWidth=4;ctx.beginPath();ctx.arc(ef.x,ef.y,ef.radius,ef.dir>0?-.95:Math.PI-.95,ef.dir>0?.95:Math.PI+.95);ctx.stroke();}if(ef.type==='thrust'){R.line(ef.x,ef.y,ef.x+ef.dir*ef.radius*(1.2-t*.2),ef.y,ef.color,5*t);}
 if(ef.type==='laser'){ctx.shadowColor=ef.color;ctx.shadowBlur=15;R.line(ef.x,ef.y,ef.tx,ef.ty,ef.color,ef.width*t);R.line(ef.x,ef.y,ef.tx,ef.ty,'#ffe4f3',2*t);}
 if(ef.type==='bolt'){ctx.strokeStyle=ef.color;ctx.shadowColor=ef.color;ctx.shadowBlur=8;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ef.x,ef.y);for(let i=1;i<=8;i++){let n=i/8;ctx.lineTo(ef.x+(ef.tx-ef.x)*n+Math.sin(i*73+G.clock*100)*8,ef.y+(ef.ty-ef.y)*n+Math.cos(i*53+G.clock*100)*8);}ctx.stroke();}
 if(ef.type==='muzzle'){ctx.translate(ef.x,ef.y);ctx.scale(ef.dir,1);ctx.fillStyle='#f0ffb5';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(24,0);ctx.lineTo(0,7);ctx.lineTo(5,0);ctx.closePath();ctx.fill();}
 if(ef.type==='afterimage'){R.rect(ef.x+3,ef.y+9,24,36,ef.color+'44');R.rect(ef.x+10,ef.y,14,13,ef.color+'55');}ctx.restore();}}
function inView(b,margin=100){const c=G.camera;return b.x+(b.w||40)>c.x-margin&&b.x<c.x+LHFlow.view().w+margin&&b.y+(b.h||60)>c.y-margin&&b.y<c.y+LHFlow.view().h+margin;}
function drawTerrain(){const w=G.world,c=G.camera,T=LH.T,biome=LH.biomes[G.district.biome],mat=biome.material;let x0=Math.max(0,Math.floor(c.x/T)-1),x1=Math.min(w.cols-1,Math.ceil((c.x+LHFlow.view().w)/T)+1),y0=Math.max(0,Math.floor(c.y/T)-1),y1=Math.min(w.rows-1,Math.ceil((c.y+LHFlow.view().h)/T)+1);
 for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){if(!w.tiles[ty*w.cols+tx])continue;const top=ty>0&&!w.tiles[(ty-1)*w.cols+tx],bottom=ty<w.rows-1&&!w.tiles[(ty+1)*w.cols+tx],left=tx>0&&!w.tiles[ty*w.cols+tx-1],right=tx<w.cols-1&&!w.tiles[ty*w.cols+tx+1],mask=+top+2*bottom+4*left+8*right,tile=SeraphArt.tile(biome,mask,(tx*7+ty*3)%4);if(tile)ctx.drawImage(tile,tx*T,ty*T);else R.rect(tx*T,ty*T,T,T,top?mat.cap:mat.wall);}
 for(let p of w.platforms)if(inView(p,50))drawPlatform(p);
 for(let shaft of w.shafts){if(!inView(shaft))continue;R.line(shaft.x+12,shaft.y-80,shaft.x+12,shaft.y+shaft.h,'#496e6144',3);R.line(shaft.x+shaft.w-12,shaft.y-80,shaft.x+shaft.w-12,shaft.y+shaft.h,'#496e6144',3);for(let y=shaft.y+30;y<shaft.y+shaft.h;y+=128)R.glow(shaft.x+9,y,6,3,biome.color,8);}
 for(let a of w.openRects){if(a.kind!=='chamber'||!inView(a))continue;let x=a.x+a.w*.5,y=a.y+7;R.rect(x-42,y-5,84,10,'#2e4545');R.glow(x-34,y+5,68,3,biome.color,14);ctx.fillStyle=biome.color+'07';ctx.beginPath();ctx.moveTo(x-32,y+8);ctx.lineTo(x-135,a.y+a.h);ctx.lineTo(x+135,a.y+a.h);ctx.lineTo(x+32,y+8);ctx.fill();if(a.w>600){R.rect(a.x+12,a.y+22,4,a.h-22,'#324e4555');R.rect(a.x+a.w-16,a.y+22,4,a.h-22,'#324e4555');}}
}
// Adjacent shafts share a landing: gather their directions before laying out one sign.
function shaftSigns(shafts){
 const signs=[];
 for(const shaft of shafts)for(const [y,direction] of [[shaft.y,'down'],[shaft.y+shaft.h,'up']]){
  const x=shaft.x+shaft.w/2;
  let sign=signs.find(s=>Math.abs(s.x-x)<80&&Math.abs(s.y-y)<80);
  if(!sign){sign={x,y,up:false,down:false};signs.push(sign);}
  sign[direction]=true;
 }
 return signs;
}
function drawShaftSigns(){
 if(G.run.depth!==0)return;
 const w=G.world;
 if(!w.shaftSigns)w.shaftSigns=shaftSigns(w.shafts);
 for(const sign of w.shaftSigns){if(Math.abs(sign.x-w.start.x)>1250)continue;
  const rows=[];
  if(sign.up)rows.push(['↑','DOUBLE JUMP','CLIMB']);
  if(sign.down)rows.push(['↓','S + SPACE','DROP']);
  const height=rows.length*24+16,x=sign.x-137,y=sign.y-84-height;
  if(!inView({x,y,w:274,h:height},0))continue;
  R.rect(x,y,274,height,'#08161ff2');R.rect(x,y,2,height,'#8ac6b3');
  rows.forEach(([arrow,key,label],i)=>{
   const baseline=y+24+i*24;
   if(i)R.rect(x+12,baseline-17,250,1,'#36564b');
   R.text(arrow,x+14,baseline,'#d8f995',13);
   R.text(key,x+37,baseline,'#e0e9dd',11);
   R.text(label,x+260,baseline,'#95b9a9',10,'right');
  });
 }
}
function atlasImage(){
 const d=G.district,w=G.world;let cache=G.atlasCache;
 if(!cache||cache.world!==w){const cv=document.createElement('canvas'),bright=document.createElement('canvas');cv.width=bright.width=1200;cv.height=bright.height=Math.ceil(1200*w.height/w.width);const a=cv.getContext('2d'),b=bright.getContext('2d'),scale=cv.width/w.width;
  for(const [c,color]of[[a,'#20372f'],[b,'#749178']]){c.save();c.scale(scale,scale);c.fillStyle='#0a151c';c.fillRect(0,0,w.width,w.height);c.fillStyle=color;for(const r of w.openRects)c.fillRect(r.x,r.y,r.w,r.h);if(c===b){c.strokeStyle='#c0dab1';c.lineWidth=8;for(const p of w.platforms){c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x+p.w,p.y);c.stroke();}}c.restore();}
  cache=G.atlasCache={world:w,canvas:cv,bright,scale,seen:new Set(),count:-1};
 }
 if(cache.count!==d.explored.size){const a=cache.canvas.getContext('2d');for(const id of d.explored){if(cache.seen.has(id))continue;cache.seen.add(id);const[x,y]=id.split(',').map(Number),left=clamp(Math.floor(x*128*cache.scale),0,cache.canvas.width),top=clamp(Math.floor(y*128*cache.scale),0,cache.canvas.height),right=clamp(Math.ceil((x+1)*128*cache.scale),0,cache.canvas.width),bottom=clamp(Math.ceil((y+1)*128*cache.scale),0,cache.canvas.height);if(right>left&&bottom>top)a.drawImage(cache.bright,left,top,right-left,bottom-top,left,top,right-left,bottom-top);}cache.count=d.explored.size;}
 G.atlasKey=d.seed+':'+d.explored.size;G.atlasImage=cache.canvas;return cache.canvas;
}
function drawAtlas(a,x,y,width,height,mini=false){const w=G.world,img=atlasImage(),s=Math.min((width-20)/w.width,(height-20)/w.height),ox=x+(width-w.width*s)/2,oy=y+(height-w.height*s)/2;a.fillStyle=mini?'#071219d9':'#0b171c';a.fillRect(x,y,width,height);a.drawImage(img,ox,oy,w.width*s,w.height*s);
 for(let f of w.features){if(!G.district.explored.has(Math.floor(f.x/128)+','+Math.floor((f.y-20)/128)))continue;if(f.kind==='cache'&&f.lootTaken)continue;a.fillStyle=f.kind==='relay'?(f.activated?'#d8f995':'#82e3da'):f.kind==='med'?'#9cecb9':['cache','armory'].includes(f.kind)?'#e4c788':'#f49db9';a.beginPath();a.arc(ox+f.x*s,oy+(f.y-28)*s,mini?2.2:5,0,Math.PI*2);a.fill();}
 drawExplorationAtlas(a,ox,oy,s,mini);
 a.fillStyle='#edffc8';a.strokeStyle='#10281c';a.lineWidth=2;a.beginPath();a.arc(ox+(G.p.x+15)*s,oy+(G.p.y+28)*s,mini?3:7,0,Math.PI*2);a.fill();a.stroke();if(!mini){a.fillStyle='#a9c59c';a.font='11px "IBM Plex Mono",monospace';a.fillText('SOLID / EXPLORED     DIM / UNSURVEYED     ● YOU',x+18,y+height-15);}}
function miniMap(){drawAtlas(ctx,W-230,H-93,212,75,true);R.text('M / CONTINUOUS WORLD',W-224,H-101,'#9cb899',8);}
function drawExecutionBolt(b){
 ctx.save();ctx.translate(b.x+b.w/2,b.y+b.h/2);ctx.rotate(Math.atan2(b.vy,b.vx));
 R.glow(-b.w/2,-b.h/2,b.w,b.h,b.color,12);
 R.rect(-b.w/2+3,-2,b.w-6,4,'#fff0e5');ctx.restore();
}
function drawGame(){ctx.clearRect(0,0,W,H);drawBackground();ctx.save();if(G.shake>0&&G.state==='playing')ctx.translate((noise(G.clock*392)-.5)*G.shake,(noise(G.clock*872)-.5)*G.shake);
 if(G.state==='menu'||!G.world){drawPlatform({x:400,y:590,w:880,h:130,ground:true});drawPlatform({x:30,y:475,w:250,h:19});SeraphArt.plate(495,383,110,207,'#20323d','#687d7b');R.rect(505,396,90,179,'#10202b');for(let y=410;y<565;y+=18)R.line(514,y,586,y,'#465e64',1);R.line(515,392,585,392,'#b2d4a3',2);drawHuman(540,350,4.5,true);R.text('ONE MORE TOMORROW.',600,664,'#839d88',10);}
 else {const c=G.camera;ctx.save();ctx.scale(LHFlow.zoom,LHFlow.zoom);ctx.translate(-Math.round(c.x),-Math.round(c.y));LHStageArt.rooms();drawWorldLandmarks();drawTerrain();drawShaftSigns();drawSkillGates();drawExploration();for(let f of G.world.features)if(inView({x:f.x-100,y:f.y-170,w:200,h:170})){drawFeature({...f,feature:{x:f.x,y:f.y},cleared:!G.room.enemies.some(e=>e.type==='boss'&&!e.dead)});}const st=G.world.start;if(inView({x:st.x-100,y:st.y-40,w:300,h:100})){R.rect(st.x-80,st.y-12,45,68,'#243d35');R.glow(st.x-75,st.y-8,35,3,'#b8e6a4',12);R.text('ENCLAVE',st.x-57,st.y+17,'#b8d4af',8,'center');}
 drawHazards();for(let d of G.room.drops){if(d.taken||!inView(d))continue;let item=d.kind==='weapon'?{color:LH.weapons.find(w=>w.id===d.weaponId)?.color||'#b8b3ef',glyph:'⌁'}:LH.items.find(i=>i.id===d.item);if(!item)continue;R.ellipse(d.x+8,d.y+27,14,3,'#0005');R.glow(d.x+5,d.y+5+Math.sin(G.clock*4)*3,12,12,item.color,12);R.text(item.glyph,d.x+11,d.y+15+Math.sin(G.clock*4)*3,'#142f29',12,'center');}for(let e of G.room.enemies)if(inView(e,180))drawEnemy(e);LHFlow.drawScrap();drawEffects();if(G.state==='assembling')drawAssembly();else drawHuman(G.p.x,G.p.y);drawChassisDebris();if(G.pad?.aim&&G.state==='playing'){const a=aim().a,tx=G.p.x+15+Math.cos(a)*145,ty=G.p.y+22+Math.sin(a)*145;R.line(tx-9,ty,tx-4,ty,'#d6efac',2);R.line(tx+4,ty,tx+9,ty,'#d6efac',2);R.line(tx,ty-9,tx,ty-4,'#d6efac',2);R.line(tx,ty+4,tx,ty+9,'#d6efac',2);}if(G.p.drone>0){let x=G.p.x-40,y=G.p.y-45+Math.sin(G.clock*7)*4;R.rect(x-12,y,24,10,'#42686a');R.glow(x-3,y+3,6,3,'#8ff6de',10);R.line(x-20,y-3,x+20,y-3,'#91c8c6',2);}
 for(let b of G.bullets){if(!inView(b))continue;if(b.wave){R.glow(b.x,b.y,b.w,b.h,b.color+'aa',12);}else if(b.grenade){ctx.save();ctx.translate(b.x,b.y);ctx.rotate(G.clock*14);R.glow(-5,-5,10,10,'#e5bf85',7);ctx.restore();}else if(b.execution){drawExecutionBolt(b);}else{ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));R.glow(-b.w,0,b.trail?55:b.w*1.7,b.h,b.color||'#e2ffad',b.trail?14:7);ctx.restore();}}
 for(let p of G.particles){ctx.globalAlpha=Math.max(0,p.life/p.max);R.rect(p.x,p.y,p.size,p.size,p.color);}ctx.globalAlpha=1;for(let t of G.texts){ctx.globalAlpha=Math.min(1,t.life*2);R.text(t.text,t.x,t.y,t.color,10,'center');}ctx.globalAlpha=1;ctx.restore();miniMap();LHFlow.drawAtmosphere();if(G.flash>0){ctx.globalAlpha=G.flash*.6;R.rect(0,0,W,H,'#e07c9c');ctx.globalAlpha=1;}}
 ctx.restore();if(G.state==='dying'){R.text('NEURAL LINK FAILING',W/2,H*.25,'#f3a3b4',22,'center');R.text('CONSCIOUSNESS UPLOAD / '+Math.min(100,Math.floor(G.p.death.age/1.65*100))+'%',W/2,H*.25+29,'#b6c4ae',10,'center');}let v=ctx.createRadialGradient(W*.5,H*.48,180,W*.5,H*.5,W*.72);v.addColorStop(0,'#030a0e00');v.addColorStop(1,'#030a0e99');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
}
const frameMetrics={fps:60,simulationMs:0,drawMs:0,steps:0,discarded:0,readout:0};
const frameTime=()=>typeof performance!=='undefined'?performance.now():Date.now();
let lastFrame=0;function frame(now){requestAnimationFrame(frame);const elapsed=(now-lastFrame)/1000||1/60,dt=Math.min(.1,elapsed);lastFrame=now;if(typeof Controller!=='undefined')Controller?.poll(dt);
 const available=G.accumulator+dt;G.accumulator=Math.min(available,G.step*4);frameMetrics.discarded+=Math.max(0,available-G.accumulator);let steps=0,begin=frameTime();while(G.accumulator+1e-9>=G.step&&steps<4){fixedUpdate(G.step);G.accumulator=Math.max(0,G.accumulator-G.step);steps++;}frameMetrics.simulationMs=frameTime()-begin;begin=frameTime();drawGame();frameMetrics.drawMs=frameTime()-begin;frameMetrics.steps=steps;frameMetrics.fps+=(Math.min(240,1/Math.max(.001,elapsed))-frameMetrics.fps)*.05;
 frameMetrics.readout+=dt;if(frameMetrics.readout>.5){frameMetrics.readout=0;const el=$('performanceReadout');if(el){el.classList.toggle('hidden',!G.admin?.active);if(G.admin?.active)el.textContent=Math.round(frameMetrics.fps)+' FPS / SIM '+frameMetrics.simulationMs.toFixed(1)+'ms / DRAW '+frameMetrics.drawMs.toFixed(1)+'ms / '+steps+' STEPS';}}
}
// Parser-loaded art must exist before the first frame. Keep future polls alive if one draw fails.
let frameLoopStarted=false;function startFrameLoop(){if(frameLoopStarted)return;frameLoopStarted=true;requestAnimationFrame(frame);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startFrameLoop,{once:true});else startFrameLoop();

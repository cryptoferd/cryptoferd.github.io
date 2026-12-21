'use strict';
const ASSEMBLY_DURATION=3.6;
function assemblyParts(p){return[
 {name:'LOCOMOTOR FRAME',x:p.x-7,y:p.y+32,w:44,h:31,color:'#758579'},
 {name:'CORE / NEURAL LINK',x:p.x-19,y:p.y+16,w:59,h:17,color:'#52605a'},
 {name:'CRANIAL INTERFACE',x:p.x+1,y:p.y-3,w:29,h:19,color:'#c2a183'},
 {name:'ARMS / RECEIVER',x:p.x+23,y:p.y+8,w:65,h:38,color:'#82988b'}
];}
function beginAssembly(){
 G.state='assembling';G.assembly={age:0,placed:0};G.debris=[];G.keys={};G.mouse.down=false;
 G.p.face=1;G.p.inv=0;G.p.vx=0;G.p.vy=0;G.p.death=null;G.banner=0;
 $('roomBanner').classList.add('hidden');$('interact').classList.add('hidden');setTouch(false);
 sound(100,.22,'sawtooth',.03);
}
function updateAssembly(dt){
 const a=G.assembly;if(!a)return;a.age+=dt;
 const parts=assemblyParts(G.p);
 while(a.placed<parts.length&&a.age>=.45+a.placed*.58+.44){
  const part=parts[a.placed++];burst(part.x+part.w/2,part.y+part.h/2,'#eddd9b',12,100);sound(180+a.placed*95,.075,'square',.025);
 }
 for(const p of G.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=300*dt;}G.particles=G.particles.filter(p=>p.life>0);
 if(a.age>=ASSEMBLY_DURATION){G.assembly=null;G.state='playing';G.keys={};G.mouse.down=false;G.p.inv=2;G.p.motion=null;G.enterDelay=.25;setTouch(true);canvas.focus();banner('CHASSIS ONLINE','NEURAL LINK STABLE / '+LH.biomes[G.district.biome].name);sound(520,.18,'sine',.03);}
}
function drawAssembly(){
 const a=G.assembly,p=G.p;if(!a)return;
 const floor=p.y+p.h,parts=assemblyParts(p),base={x:p.x-139,y:floor-136},tray={x:p.x-126,y:floor-46};
 R.rect(p.x-171,floor-16,74,16,'#304b50');R.rect(p.x-149,floor-139,20,124,'#2c3e49');R.rect(p.x-145,floor-131,5,105,'#597c7b');
 R.rect(p.x-142,floor-50,45,9,'#8a9d88');R.rect(p.x-145,floor-41,51,7,'#283b3e');
 R.ellipse(p.x+15,floor+2,49,5,'#80d5bd33');R.line(p.x-33,floor+3,p.x+64,floor+3,'#a6debf',2);
 // Render completed body regions from the same rig used during play.
 for(let i=0;i<parts.length;i++)if(a.age>=.45+i*.58+.44){const part=parts[i];ctx.save();ctx.beginPath();ctx.rect(part.x,part.y,part.w,part.h);ctx.clip();drawHuman(p.x,p.y);ctx.restore();}
 if(a.age>2.8)drawHuman(p.x,p.y);
 const step=clamp(Math.floor((a.age-.45)/.58),0,3),local=clamp((a.age-.45-step*.58)/.44,0,1),part=parts[step],target={x:part.x+part.w/2,y:part.y+part.h/2},ease=local*local*(3-2*local);
 let hand={x:tray.x+(target.x-tray.x)*ease,y:tray.y+(target.y-tray.y)*ease-Math.sin(local*Math.PI)*38};
 if(a.age<.45)hand={x:tray.x,y:tray.y-25};
 if(a.age>2.8){let retreat=clamp((a.age-2.8)/.6,0,1);hand={x:target.x+(base.x+35-target.x)*retreat,y:target.y+(base.y+25-target.y)*retreat};}
 const elbow=LHMotion.joint(base,hand,105,120,-1);
 for(const [u,v]of[[base,elbow],[elbow,hand]]){R.line(u.x,u.y,v.x,v.y,'#101c24',17);R.line(u.x,u.y,v.x,v.y,'#80938a',11);R.line(u.x+2,u.y-2,v.x+2,v.y-2,'#c0c9a3',2);}
 for(const joint of[base,elbow,hand]){R.ellipse(joint.x,joint.y,9,9,'#293e45');R.ellipse(joint.x,joint.y,4,4,'#a1d4bd');}
 R.line(hand.x-9,hand.y+3,hand.x-9,hand.y+13,'#a4b5a1',3);R.line(hand.x+9,hand.y+3,hand.x+9,hand.y+13,'#a4b5a1',3);
 if(a.age>=.45&&a.age<2.8&&local<1){R.rect(hand.x-8,hand.y+8,16,12,part.color);R.glow(hand.x-3,hand.y+11,6,2,'#d8f995',5);}
 if(local>.83&&a.age<2.8){for(let n=0;n<6;n++){let angle=n*1.8+G.clock*19,len=8+Math.sin(n+G.clock*9)*5;R.line(hand.x,hand.y,hand.x+Math.cos(angle)*len,hand.y+Math.sin(angle)*len,'#ffe7a1',1);}}
 R.text('ENCLAVE FABRICATION / '+Math.min(100,Math.floor(a.age/ASSEMBLY_DURATION*100))+'%',p.x+15,p.y-90,'#a8e5cc',12,'center');
 R.text(a.age>2.8?'CALIBRATING MOTOR SYSTEMS':parts[step].name,p.x+15,p.y-69,'#b1c0ad',9,'center');
}
function shatterChassis(){
 const p=G.p,b=stats().build;
 const components=[[-5,-1,16,14,'#c2a183'],[-8,16,22,19,'#52605a'],[-15,20,8,16,'#758579'],[19,20,8,16,'#758579'],[-7,37,9,18,'#465356'],[8,37,9,18,'#758579'],[21,28,30,7,'#82988b'],[-13,33,15,8,'#8f5d70']];
 G.debris=components.map(([x,y,w,h,color],i)=>({x:p.x+15+x,y:p.y+y,w,h,color,vx:(i%2?1:-1)*between(G.rng,100,290),vy:-between(G.rng,150,390),angle:between(G.rng,-.3,.3),spin:between(G.rng,-11,11),bounces:0}));
 burst(p.x+15,p.y+28,'#f5c898',42,330);burst(p.x+15,p.y+28,b.color,24,240);effect('ring',p.x+15,p.y+28,b.color,.4,{radius:105});
}
function updateChassisDebris(dt){
 for(const part of G.debris||[]){const impact=part.vy;part.vy=Math.min(800,part.vy+1050*dt);part.angle+=part.spin*dt;LH.moveBody(G.world,part,dt);
  if(part.ground){part.vx*=Math.exp(-9*dt);part.spin*=Math.exp(-8*dt);if(impact>100&&part.bounces<2){part.vy=-impact*.28;part.bounces++;}}
 }
}
function drawChassisDebris(){
 for(const part of G.debris||[]){ctx.save();ctx.translate(part.x+part.w/2,part.y+part.h/2);ctx.rotate(part.angle);ctx.globalAlpha=G.p?.death?clamp((1.8-G.p.death.age)/.7,0,1):1;
  R.rect(-part.w/2,-part.h/2,part.w,part.h,part.color);R.rect(-part.w/2,-part.h/2,part.w,2,'#bcc3a2');R.glow(-2,-1,4,2,'#a4d9c4',3);ctx.restore();
 }
}
function openProgressReset(){
 if(G.admin?.active){toast('EXIT ADMIN TESTING BEFORE RESETTING NORMAL PROGRESS');return;}if(G.state!=='menu')return;showState('resetProgress');$('resetAcknowledge').checked=false;$('confirmReset').disabled=true;$('resetError').textContent='';$('cancelReset').focus();
}
function cancelProgressReset(){if(G.state!=='resetProgress')return;goMenu();$('resetProgressBtn').focus();}
function confirmProgressReset(){
 if(G.admin?.active||G.state!=='resetProgress'||!$('resetAcknowledge').checked)return false;
 const fresh=LH.cleanSave();
 try{localStorage.setItem(SAVE,JSON.stringify(fresh));}catch(_){$('resetError').textContent='Progress could not be reset because browser storage is unavailable. Your current progress is still loaded.';return false;}
 // The fresh primary save takes precedence even if an old fallback key cannot be removed.
 for(const key of['last-human-neon-v1','last-human-neon-v2'])try{localStorage.removeItem(key);}catch(_){}
 save=fresh;Object.assign(G,{selected:'vanguard',difficulty:0,run:null,world:null,district:null,room:null,p:null,zone:null,assembly:null,debris:[],bullets:[],effects:[],particles:[],texts:[],keys:{},seed:0,atlasKey:null,atlasImage:null,near:null,shake:0,flash:0});
 $('runReport').innerHTML='';$('runReport').classList.add('hidden');goMenu();toast('ARCHIVE ERASED / A FRESH START');$('deployBtn').focus();return true;
}
$('resetProgressBtn').onclick=openProgressReset;$('cancelReset').onclick=cancelProgressReset;$('confirmReset').onclick=confirmProgressReset;
$('resetAcknowledge').onchange=()=>{$('confirmReset').disabled=!$('resetAcknowledge').checked;};
document.addEventListener('keydown',e=>{if(G.state!=='resetProgress')return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancelProgressReset();return;}if(e.key!=='Tab')return;const controls=[$('resetAcknowledge'),$('cancelReset'),$('confirmReset')].filter(el=>!el.disabled),index=controls.indexOf(document.activeElement),next=(index+(e.shiftKey?-1:1)+controls.length)%controls.length;e.preventDefault();e.stopImmediatePropagation();controls[next].focus();});

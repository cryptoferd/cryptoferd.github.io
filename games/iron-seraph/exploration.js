'use strict';
function readWorldStory(feature){
 const entry=LH.storyEntry(feature.storyId);if(!entry)return;G.entryReturn=G.state==='journal'?'journal':'playing';showState('archiveEntry');
 if(!save.archives.includes(entry.id)){save.archives.push(entry.id);persist();}feature.read=true;
 $('archiveEyebrow').textContent=LH.biomes[entry.biome].name+' / RECOVERED HUMAN RECORD';$('archiveTitle').textContent=entry.title;
 $('archiveContext').textContent=entry.context;$('archiveText').textContent=entry.text;$('archiveCount').textContent=save.archives.length+' / '+LH.storyEntries.length+' RECORDS PRESERVED';
}
function closeWorldStory(){if(G.state!=='archiveEntry')return;if(G.entryReturn==='journal'){showState('journal');renderJournal();}else showState('playing');}
function openJournal(){
 if(['dying','assembling','story','resetProgress','admin'].includes(G.state))return;
 if(G.state==='journal'){closeJournal();return;}
 G.journalReturn=G.state==='archiveEntry'?(G.entryReturn==='journal'?G.journalReturn:'playing'):G.state;showState('journal');renderJournal();
}
function closeJournal(){if(G.state==='journal')showState(G.journalReturn||'menu');}
function renderJournal(){
 $('journalCount').textContent=save.archives.length+' / '+LH.storyEntries.length+' RECORDS';$('journalCards').replaceChildren();
 for(const entry of LH.storyEntries.filter(e=>save.archives.includes(e.id))){const card=document.createElement('button');card.className='journal-card';const tag=document.createElement('small');tag.textContent=LH.biomes[entry.biome].name;const title=document.createElement('strong');title.textContent=entry.title;const context=document.createElement('p');context.textContent=entry.context;card.append(tag);card.append(title);card.append(context);card.onclick=()=>readWorldStory({storyId:entry.id});$('journalCards').append(card);}
 if(!save.archives.length)$('journalCards').textContent='No records recovered yet. Look for warm lights and abandoned human objects in signal-shielded shelters. Press E to examine them.';
}
function storyWeaponsBlocked(){if(!LH.storyRoomAt(G.world,G.p))return false;if((G.quietWarning||0)<G.clock){toast('SIGNAL-SHIELDED SHELTER / WEAPONS STAND DOWN');G.quietWarning=G.clock+2;}return true;}
function restoreStoryBoundary(enemy,old){if(LH.storyRoomAt(G.world,enemy)){enemy.x=old.x;enemy.y=old.y;enemy.vx=0;enemy.vy=0;enemy.dir*=-1;}}
function openWorldShortcut(f){
 const door=f.door;if(door.open)return;const correct=door.axis==='y'?G.p.y+28>door.y+door.h:(G.p.x+15-door.x)*door.side>0;if(!correct||!LH.lineClear(G.world,G.p.x+15,G.p.y+28,f.x,f.y-28)){toast('OVERRIDE IS ON THE FAR SIDE');return;}
 door.open=true;f.activated=true;const w=G.world;
 for(let y=door.y/LH.T;y<(door.y+door.h)/LH.T;y++)for(let x=door.x/LH.T;x<(door.x+door.w)/LH.T;x++)w.tiles[y*w.cols+x]=0;
 G.district.zones[door.a].links[door.axis==='y'?'D':'R']=door.b;G.district.zones[door.b].links[door.axis==='y'?'U':'L']=door.a;G.atlasKey=null;effect('ring',f.x,f.y-28,'#a9e5bb',.4,{radius:75});sound(130,.3,'sawtooth',.03);toast('MAINTENANCE LOOP RESTORED / '+door.savedSteps+' SECTORS SAVED');
}
function drawWorldLandmarks(){
 const biome=LH.biomes[G.district.biome];
 for(const room of G.world.storyRooms||[]){if(!inView(room))continue;const cx=room.x+room.w/2;const light=ctx.createRadialGradient(cx,room.y+room.h*.65,20,cx,room.y+room.h*.65,room.w*.65);light.addColorStop(0,'#e8bd6930');light.addColorStop(1,'#ba8c4000');ctx.fillStyle=light;ctx.fillRect(room.x,room.y,room.w,room.h);R.rect(cx-28,room.y+8,56,8,'#89917a');R.glow(cx-20,room.y+16,40,3,'#f1ce8c',12);}
 for(const item of G.world.landmarks||[]){const b=item.bounds;if(!inView(b))continue;const x=b.x+b.w/2,y=b.y+b.h*.55;ctx.save();ctx.globalAlpha=.23;
  if(['pump','reactor'].includes(item.art)){R.ellipse(x,y,Math.min(125,b.w*.25),Math.min(110,b.h*.3),biome.material.trim);R.ellipse(x,y,72,72,biome.bg);for(let i=0;i<8;i++){const angle=i*Math.PI/4+G.clock*.08;R.line(x+Math.cos(angle)*25,y+Math.sin(angle)*25,x+Math.cos(angle)*91,y+Math.sin(angle)*91,biome.color,9);}R.line(b.x+22,y,x-112,y,biome.material.cap,24);R.line(x+112,y,b.x+b.w-22,y,biome.material.cap,24);}
  else if(item.art==='forge'){R.rect(x-100,b.y+35,200,35,biome.material.cap);R.rect(x-77,b.y+70,20,b.h-90,biome.material.trim);R.rect(x+57,b.y+70,20,b.h-90,biome.material.trim);R.rect(x-62,y-20,124,55,biome.color);for(let i=0;i<5;i++)R.line(x-90+i*44,b.y+15,x-90+i*44,b.y+70,biome.color,3);}
  else if(item.art==='archive'){for(let k=-2;k<=2;k++){R.rect(x+k*72-24,b.y+42,48,b.h-48,biome.material.trim);for(let j=0;j<6;j++){R.rect(x+k*72-17,b.y+58+j*42,34,22,biome.material.cap);R.glow(x+k*72+10,b.y+62+j*42,3,2,biome.color,4);}}}
  else if(item.art==='neon'){for(let k=-2;k<=2;k++)for(let j=0;j<3;j++)R.rect(x+k*66-24,b.y+50+j*75,48,47,j%2?biome.color:biome.material.cap);R.line(b.x+20,b.y+38,b.x+b.w-20,b.y+62,biome.accent,3);}
  else if(item.art==='garden'){for(let k=-3;k<=3;k++){R.line(x+k*37,b.y+b.h,x+k*50,b.y+48,biome.color,5);R.ellipse(x+k*50,b.y+95+(k%2)*25,24,13,biome.material.cap);}}
  else if(item.art==='lab'){for(let k=-1;k<=1;k++){R.rect(x+k*115-35,b.y+45,70,b.h-68,biome.material.trim);R.ellipse(x+k*115,y,18,39,biome.accent);R.line(x+k*115,b.y+30,x+k*115,b.y+60,biome.color,3);}}
  else{R.rect(b.x+24,y-35,b.w-48,95,biome.material.trim);for(let k=0;k<Math.floor(b.w/90)-1;k++)R.rect(b.x+45+k*90,y-23,58,34,biome.color);R.line(b.x+12,y+70,b.x+b.w-12,y+70,biome.material.cap,6);}
  ctx.restore();R.text(item.name,x,b.y+26,biome.color,13,'center');
 }
}
function drawStoryFeature(f){
 const e=LH.storyEntry(f.storyId);if(!e)return;const x=f.x,y=f.y,color='#eccb91';
 R.ellipse(x,y+1,48,4,'#eccb9122');
 // Small scene details turn each record into a place rather than a floating log pickup.
 if(e.object==='terminal'){R.rect(x-154,y-57,42,57,'#4a5146');R.rect(x-149,y-51,32,20,'#192d2e');R.glow(x-140,y-46,15,2,color,4);R.rect(x-151,y-19,36,5,'#969a7d');R.ellipse(x-133,y-9,12,4,'#b0a585');R.line(x-171,y-8,x-196,y-8,'#7b8170',5);}
 else if(e.object==='cot'){R.line(x-103,y,x-103,y-123,'#718374',4);R.line(x-103,y-123,x-33,y-123,'#718374',4);R.glow(x-57,y-121,30,4,color,12);R.rect(x-93,y-55,32,45,'#465a56');R.line(x-73,y-32,x-42,y-19,'#9aa88f',2);}
 else if(e.object==='radio'){R.rect(x-48,y-7,96,7,'#5c6d61');R.line(x-41,y,x-41,y-15,'#718374',3);R.rect(x-125,y-21,28,21,'#314a48');R.rect(x-122,y-18,22,15,'#aa9c7d');R.rect(x-119,y-15,16,9,'#667968');}
 else if(e.object==='locker'){R.rect(x-103,y-11,18,11,'#76816d');R.rect(x-79,y-11,18,11,'#76816d');R.rect(x-138,y-34,28,34,'#3f524c');R.line(x-135,y-26,x-113,y-26,'#9e9b7a',2);}
 else if(e.object==='memorial'){for(let i=0;i<4;i++){R.rect(x-142+i*19,y-8,7,8,'#6d715c');R.glow(x-140+i*19,y-13,3,5,color,6);}R.rect(x-143,y-4,75,4,'#3b5048');}
 else if(e.object==='seed'){for(let i=0;i<3;i++){R.rect(x-170+i*24,y-18,20,18,'#52634f');R.line(x-160+i*24,y-18,x-160+i*24,y-36,'#9bc78b',2);R.ellipse(x-156+i*24,y-29,7,3,'#b0dc94');}}
 if(e.object==='cot'){R.rect(x-36,y-24,72,10,'#6d7970');R.rect(x-32,y-32,25,8,'#b5ae94');R.rect(x-24,y-24,55,10,'#796c65');R.line(x-29,y-14,x-29,y,'#52665f',5);R.line(x+29,y-14,x+29,y,'#52665f',5);}
 else if(e.object==='memorial'){R.rect(x-32,y-51,64,51,'#243d40');for(let i=0;i<5;i++)R.line(x-24,y-42+i*8,x+23-(i%2)*12,y-42+i*8,'#89998b',2);R.glow(x-3,y-11,6,10,color,10);}
 else if(e.object==='radio'){R.rect(x-29,y-29,58,29,'#52605a');R.rect(x-23,y-23,26,17,'#172b30');R.glow(x+13,y-21,5,4,color,7);R.line(x+12,y-29,x+21,y-59,'#a9b9a7',2);R.ellipse(x+15,y-9,4,4,'#a3b29d');}
 else if(e.object==='locker'){R.rect(x-23,y-69,46,69,'#42575b');R.rect(x-18,y-64,36,57,'#263d43');R.line(x,y-62,x,y-6,'#7e9082',1);R.rect(x-7,y-37,3,10,color);R.rect(x+5,y-37,3,10,color);}
 else if(e.object==='seed'){R.rect(x-32,y-27,64,27,'#3c5345');R.glow(x-25,y-24,50,3,'#a8de93',7);for(let i=-2;i<=2;i++){R.line(x+i*10,y-27,x+i*12,y-48-(i%2)*8,'#9bc78b',2);R.ellipse(x+i*12+4,y-43-(i%2)*8,6,3,'#b0dc94');}}
 else{R.rect(x-25,y-55,50,55,'#344e4d');R.rect(x-20,y-49,40,27,'#10292e');for(let i=0;i<4;i++)R.glow(x-15,y-43+i*5,25-(i%2)*9,2,color,3);R.rect(x-29,y-20,58,8,'#718171');}
 R.text(e.title.toUpperCase(),x,y-91,color,10,'center');R.text(save.archives.includes(e.id)?'RECORD PRESERVED / E':'EXAMINE / E',x,y-75,'#b3c3ac',8,'center');
}
function drawShortcutFeature(f){
 const d=f.door,c=d.open?'#b6e9b8':'#d6a47d';if(!inView({x:d.x-180,y:d.y-50,w:d.w+360,h:d.h+150}))return;
 if(d.axis==='y'){if(!d.open){R.rect(d.x,d.y,d.w,d.h,'#3b4c4a');for(let x=d.x+8;x<d.x+d.w;x+=24)R.rect(x,d.y+4,13,24,'#7b8371');}R.rect(f.x-8,f.y-32,16,32,'#2d4546');R.glow(f.x-4,f.y-26,8,7,c,6);R.text(d.open?'SERVICE HATCH OPEN':'SERVICE HATCH / OVERRIDE BELOW',d.x+d.w/2,d.y-18,c,8,'center');return;}
 if(!d.open){R.rect(d.x,d.y,d.w,d.h,'#3b4c4a');for(let y=d.y+7;y<d.floor;y+=15)R.rect(d.x+3,y,26,5,'#7b8371');R.glow(d.x+12,d.y+15,8,4,c,7);}else{R.line(d.x,d.y,d.x+32,d.y,c,3);R.line(d.x,d.y,d.x,d.y+12,c,3);}
 R.rect(f.x-8,f.y-33,16,33,'#2d4546');R.glow(f.x-4,f.y-27,8,7,c,6);R.text(d.open?'MAINTENANCE LOOP OPEN':'SHUTTER / FAR-SIDE OVERRIDE',d.x+16,d.y-18,c,8,'center');
}
function drawExploration(){
 for(const room of G.world.storyRooms||[]){if(!inView(room))continue;R.line(room.x+3,room.y+20,room.x+3,room.y+room.h,'#eccb9155',2);R.line(room.x+room.w-3,room.y+20,room.x+room.w-3,room.y+room.h,'#eccb9155',2);R.text('HUMAN REMNANTS / SIGNAL SHIELD ACTIVE',room.x+room.w/2,room.y+28,'#d9cba0',10,'center');R.rect(room.x+25,room.y+room.h-45,56,45,'#273a3d');R.rect(room.x+32,room.y+room.h-48,43,7,'#858f7b');}
 for(const z of Object.values(G.district.zones)){if(!inView(z.bounds)||['story','skillWall','skillParry'].includes(z.kind)||Object.keys(z.links).length<3)continue;
  const links=Object.entries(z.links).map(([dir,id])=>({dir,z:G.district.zones[id]})).sort((a,b)=>(b.z.routeChoice?5:b.z.landmark?4:b.z.kind==='story'?3:b.z.kind==='cache'?2:0)-(a.z.routeChoice?5:a.z.landmark?4:a.z.kind==='story'?3:a.z.kind==='cache'?2:0)).slice(0,2);
  const x=z.bounds.x+12,y=z.floor-76;R.rect(x,y,265,44,'#0a1820ed');links.forEach((link,i)=>{const label=link.z.routeChoice||link.z.landmark|| (link.z.kind==='story'?'HUMAN SIGNAL / QUIET':link.z.kind==='elite'?'GUARDED SALVAGE':link.z.kind==='skillWall'?'MAINTENANCE RISER':link.z.kind==='skillParry'?'SECURITY VAULT':link.z.sectionName);R.text(({L:'←',R:'→',U:'↑',D:'↓'})[link.dir]+' '+label.slice(0,29),x+9,y+17+i*17,'#aac2b0',8);});
 }
}
function drawExplorationAtlas(a,ox,oy,s,mini){
 const d=G.district,w=G.world;
 for(const landmark of w.landmarks||[])if(d.zones[landmark.zone].visited&&!mini){a.fillStyle='#c4d8a5';a.font='9px monospace';a.fillText(landmark.name.slice(0,22),ox+(landmark.bounds.x+20)*s,oy+(landmark.bounds.y+30)*s);}
 for(const f of w.features)if(f.kind==='story'&&d.explored.has(Math.floor(f.x/128)+','+Math.floor((f.y-20)/128))){a.fillStyle=save.archives.includes(f.storyId)?'#aaa487':'#eccb91';a.fillRect(ox+f.x*s-3,oy+(f.y-28)*s-3,6,6);}
 for(const door of w.shortcuts){const z=d.zones[door.a],b=d.zones[door.b];if(!z.visited&&!b.visited)continue;a.strokeStyle=door.open?'#b4e8ad':'#d89a7d';a.lineWidth=mini?2:3;a.beginPath();a.moveTo(ox+door.x*s,oy+door.y*s);a.lineTo(ox+(door.axis==='y'?door.x+door.w:door.x)*s,oy+(door.axis==='y'?door.y:door.floor)*s);a.stroke();}
 if(!mini)for(const f of w.features)if(f.kind==='exit'&&d.explored.has(Math.floor(f.x/128)+','+Math.floor((f.y-20)/128))){a.fillStyle='#dba5b7';a.font='8px monospace';a.fillText(LH.biomes[f.route].name.slice(0,22),ox+f.x*s+5,oy+(f.y-28)*s);}
 if(!mini)for(const z of Object.values(d.zones))if(z.visited)for(const id of Object.values(z.links)){const next=d.zones[id];if(next.visited)continue;a.fillStyle='#b0af99';a.font='12px monospace';a.fillText('?',ox+(z.cx+next.cx)*.5*s,oy+(z.floor+next.floor)*.5*s-6);}
}
$('closeArchiveEntry').onclick=closeWorldStory;$('entryJournal').onclick=openJournal;$('journalBtn').onclick=openJournal;$('closeJournal').onclick=closeJournal;

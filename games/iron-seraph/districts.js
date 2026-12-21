'use strict';
// Authored spatial recipes, connected by the seeded district graph. Coordinates are relative to chamber floors.
(()=>{
 const sections={
  pump:{name:'PUMP GALLERY',w:768,h:320,pads:[[32,96,224],[256,192,224],[480,96,224]],risk:'sheltered'},
  drain:{name:'DRAINAGE CONCOURSE',w:832,h:256,pads:[[64,96,192],[512,96,224]],risk:'exposed'},
  sluice:{name:'SLUICE OVERLOOK',w:640,h:448,pads:[[32,96,192],[192,192,192],[352,288,224]],risk:'sheltered'},
  gantry:{name:'ASSEMBLY GANTRY',w:832,h:448,pads:[[32,96,224],[224,192,224],[448,288,256],[608,96,160]],risk:'exposed'},
  press:{name:'PRESS HALL',w:832,h:320,pads:[[64,192,256],[512,192,256],[288,96,224]],risk:'exposed'},
  coolant:{name:'COOLANT SERVICEWAY',w:544,h:256,pads:[[32,96,192],[288,96,192]],risk:'sheltered'},
  terrace:{name:'ROOF TERRACES',w:736,h:448,pads:[[32,96,192],[192,192,224],[416,288,224]],risk:'exposed'},
  tenement:{name:'TENEMENT WALK',w:640,h:384,pads:[[32,96,224],[288,96,224],[160,192,224]],risk:'sheltered'},
  street:{name:'SIGNAL COURTYARD',w:832,h:320,pads:[[64,96,224],[512,192,224],[320,96,192]],risk:'exposed'},
  stacks:{name:'STORAGE STACKS',w:608,h:448,pads:[[32,96,192],[192,192,192],[352,288,192]],risk:'sheltered'},
  gallery:{name:'OBSERVATION GALLERY',w:832,h:384,pads:[[32,192,288],[512,192,288],[288,96,256]],risk:'exposed'},
  vault:{name:'VAULT ANTECHAMBER',w:544,h:320,pads:[[32,96,192],[256,192,224]],risk:'sheltered'},
  spine:{name:'POWER SPINE',w:608,h:448,pads:[[32,96,192],[160,192,224],[352,288,192]],risk:'exposed'},
  hangar:{name:'UPLINK HANGAR',w:832,h:448,pads:[[32,96,256],[288,192,256],[544,288,224]],risk:'exposed'},
  lab:{name:'OBSERVATION LAB',w:736,h:384,pads:[[32,96,224],[256,192,224],[480,96,192]],risk:'sheltered'},
  bridge:{name:'SERVICE BRIDGE',w:768,h:320,pads:[[32,96,224],[256,96,224],[480,96,224]],risk:'exposed'}
 };
 LH.sections=sections;
 const families={
  water:{vertical:.32,loops:.33,sections:['pump','drain','sluice'],art:'pump'},forge:{vertical:.48,loops:.28,sections:['gantry','press','coolant'],art:'forge'},
  neon:{vertical:.82,loops:.43,sections:['terrace','tenement','street'],art:'neon'},archive:{vertical:.76,loops:.29,sections:['stacks','gallery','vault'],art:'archive'},
  rail:{vertical:.68,loops:.35,sections:['bridge','hangar','spine'],art:'rail'},reactor:{vertical:.75,loops:.3,sections:['spine','coolant','gantry'],art:'reactor'},
  lab:{vertical:.52,loops:.36,sections:['lab','gallery','vault'],art:'lab'},garden:{vertical:.62,loops:.4,sections:['terrace','lab','sluice'],art:'garden'},
  furnace:{vertical:.5,loops:.3,sections:['press','spine','gantry'],art:'forge'},harbor:{vertical:.35,loops:.38,sections:['bridge','hangar','drain'],art:'rail'},
  bunker:{vertical:.42,loops:.28,sections:['vault','gallery','coolant'],art:'archive'},ice:{vertical:.65,loops:.31,sections:['stacks','bridge','vault'],art:'archive'},
  space:{vertical:.84,loops:.34,sections:['hangar','spine','bridge'],art:'rail'},crypt:{vertical:.7,loops:.35,sections:['stacks','sluice','vault'],art:'pump'},
  citadel:{vertical:.8,loops:.4,sections:['gallery','spine','terrace'],art:'archive'},storm:{vertical:.85,loops:.39,sections:['bridge','hangar','terrace'],art:'reactor'},
  spire:{vertical:.9,loops:.32,sections:['spine','gallery','hangar'],art:'reactor'}
 };
 const places={
  sink:['PUMP STATION 04','THE GREAT DRAIN','ENCLAVE NINE'],foundry:['THE EMPTY SHIFT','CHASSIS PRESS 6','COOLANT HEART'],warrens:['THE LAST TENEMENT','EVACUATION SQUARE','THE BROKEN MARQUEE'],
  reactor:['TURBINE NINE','THE LOAD BALANCER','EMERGENCY CORE'],rail:['PLATFORM ZERO','THE SIGNAL BRIDGE','THE UNCLAIMED TRAIN'],lab:['OBSERVATION THEATRE','THE DONOR WARD','PRINT BAY 12'],
  greenhouse:['THE SEED BANK','ROOT ENGINE','THE GLASS ORCHARD'],archive:['MEMORY INDEX ZERO','THE LISTENING ROOM','THE ERASURE STACK'],markets:['THE SILENT EXCHANGE','RADIO ROW','THE RATION COUNTER'],
  furnace:['THE ASH BELL','RECLAMATION THROAT','THE NAMELESS FURNACE'],harbor:['CRANE NINETEEN','THE SEALED MANIFEST','THE HUMAN CARGO DOCK'],blacksite:['COMMAND BUNKER','THE REDACTED GALLERY','OPERATIONS ZERO'],
  cryovault:['THE THAW CHAMBER','THE SLEEPING REGIMENT','THE LAST WARM PIPE'],satellite:['THE HUMAN FREQUENCY','UPLINK MIRROR','ARRAY CONTROL'],catacombs:['THE COPPER MEMORIAL','THE BURIAL ENGINE','THE FIRST MACHINE'],
  citadel:['THE PETITION HALL','THE REGENT’S BRIDGE','THE EMPTY THRONE'],stormworks:['THE LIGHTNING HARVEST','STORM ANCHOR','THE WIND CHOIR'],spire:['THE CONSENSUS ENGINE','THE HUMAN UPLINK','THE CHOIR’S HEART'],
  datacourt:['THE WITNESS STAND','THE VERDICT ENGINE','THE APPEAL ARCHIVE'],refinery:['THE MERCURY TOWER','DISTILLATION ZERO','THE POISON SUMP'],dreamgate:['THE RECURSION MIRROR','THE FALSE ENCLAVE','THE WAKING THRESHOLD'],
  aerie:['THE FORBIDDEN ANTENNA','THE SKYWARD ROOST','THE LOST TRANSMISSION'],deadlink:['THE EXECUTION LEDGER','THE REVERSED BARREL','THE SEALED ARMORY']
 };
 LH.districtProfile=id=>({...families[LH.biomes[id].family]||families.water,landmarks:places[id]||places.sink});
 LH.planDistrict=(zones,seed,biome,depth)=>{
  const random=LH.rng(seed^0x57bc821),distance=LH.distances(zones,'0,3'),all=Object.values(zones);
  let free=all.filter(z=>['combat','elite'].includes(z.kind)&&z.gx>1);
  // Promote actual graph locations into quiet story rooms, spread across the district.
  const ordered=free.slice().sort((a,b)=>distance[a.id]-distance[b.id]||a.seed-b.seed);
  for(let i=0;i<2;i++){let at=Math.min(ordered.length-1,Math.floor(ordered.length*(i?.76:.22))),z=ordered.splice(at,1)[0];if(z){z.kind='story';z.storyIndex=i;z.cleared=true;}}
  // Skill branches are leaf routes carved into existing cells, never a separate edge annex.
  if(depth<8)for(const kind of['skillParry','skillWall']){
   const candidates=all.filter(z=>['combat','elite','cache'].includes(z.kind)&&z.gx>1&&!(z.gx===2&&(z.gy===3||zones['1,3'].links.U===('1,'+z.gy)||zones['1,3'].links.D===('1,'+z.gy)))&&(z.links.L||z.links.R)).sort((a,b)=>((a.seed^seed)>>>0)-((b.seed^seed)>>>0));
   for(const z of candidates){const keep=z.links.L?'L':'R',old={...z.links},opposite={L:'R',R:'L',U:'D',D:'U'};
    for(const [dir,id]of Object.entries(old))if(dir!==keep){delete z.links[dir];delete zones[id].links[opposite[dir]];}
    if(Object.keys(LH.distances(zones,'0,3')).length===all.length){z.kind=kind;z.cleared=true;break;}
    z.links=old;for(const[dir,id]of Object.entries(old))zones[id].links[opposite[dir]]=z.id;
   }
  }
  const named=all.filter(z=>['combat','elite'].includes(z.kind)).sort((a,b)=>distance[a.id]-distance[b.id]);
  const profile=LH.districtProfile(biome);
  for(let i=0;i<3;i++){let z=named[Math.min(named.length-1,Math.floor(named.length*(.15+i*.33)))];if(z)z.landmark=profile.landmarks[i];}
  for(const z of all){const rr=LH.rng(z.seed^seed),neighbors=Object.values(z.links).map(id=>zones[id].section),options=profile.sections.filter(id=>!neighbors.includes(id));z.section=LH.pick(rr,options.length?options:profile.sections);z.routeRisk=sections[z.section].risk;z.sectionName=sections[z.section].name;
   if(z.kind==='story'){z.sectionName='ABANDONED HUMAN SHELTER';z.routeRisk='quiet';}
   if(z.kind==='elite')z.routeRisk='salvage';
  }
  // The protected opening fork always offers a short exposed crossing and a longer service loop.
  const second=zones['2,3'],first=zones['1,3'];
  const exposed=profile.sections.find(id=>sections[id].risk==='exposed')||profile.sections[0],sheltered=profile.sections.find(id=>sections[id].risk==='sheltered')||profile.sections[1];
  if(second){second.section=exposed;second.sectionName=sections[exposed].name;second.routeRisk='exposed';second.routeChoice='SHORT CROSSING / EXPOSED';}
  for(const id of Object.values(first.links)){const z=zones[id];if(z.gx===1&&z.gy!==3){for(const loop of[z,zones['2,'+z.gy]])if(loop&&!['story','skillWall','skillParry'].includes(loop.kind)){loop.section=sheltered;loop.sectionName=sections[sheltered].name;loop.routeRisk='sheltered';}z.routeChoice='SERVICE LOOP / SHELTERED';}}
  const salvage=all.find(z=>['cache','combat'].includes(z.kind)&&z.gx>2&&Object.keys(z.links).length===1);if(salvage){salvage.kind='elite';salvage.routeRisk='salvage';salvage.sectionName='GUARDED SALVAGE';}
 };
 LH.sectionShape=(z)=>z.kind==='story'?{w:640,h:320}:sections[z.section];
 LH.placeSection=(w,z)=>{
  if(['entry','boss','story'].includes(z.kind))return;
  const section=sections[z.section];for(const [x,rise,width]of section.pads)w.platforms.push({x:z.bounds.x+x,y:z.floor-rise,w:Math.min(width,z.bounds.w-x-16),h:14,section:z.section});
 };
 LH.carveSkillZone=(w,z,carve)=>{
  if(!['skillWall','skillParry'].includes(z.kind))return false;
  z.cx=z.baseX;const floor=z.floor,cx=z.cx;z.bounds={x:cx-416,y:floor-544,w:832,h:544};z.center={x:cx,y:floor-32};
  if(z.kind==='skillWall'){
   const right=!!z.links.L,x=cx+(right?224:-352),top=floor-416;
   carve(cx-416,floor-128,832,128,'skillFoyer');carve(x,top-128,128,floor-top+128,'wallChallenge');carve(right?cx-288:cx-352,top-128,640,128,'skillVault');
   w.wallChallenge={x,y:top-128,w:128,h:floor-top+128,floor,top,zone:z.id};z.feature={x:cx+(right?-224:224),y:top};
   w.features.push({id:'aerie-outlet',kind:'secretExit',skill:'wallJump',route:'aerie',...z.feature,zone:z.id});
  }else{
   carve(cx-416,floor-128,832,128,'parryChallenge');
   const forward=z.links.L?1:-1,gate={id:'execution-gate',forward,x:cx+(forward>0?224:-256),y:floor-128,w:32,h:128,floor,open:false,cool:1.8,turretX:cx+128*forward,triggerX:cx-256*forward,warningX:cx+(forward>0?-320:16),zone:z.id};
   for(let ty=gate.y/LH.T;ty<floor/LH.T;ty++)w.tiles[ty*w.cols+gate.x/LH.T]=1;
   (w.skillGates||(w.skillGates=[])).push(gate);z.feature={x:cx+336*forward,y:floor};w.features.push({id:'deadlink-outlet',kind:'secretExit',skill:'parry',route:'deadlink',...z.feature,gate,zone:z.id});
  }return true;
 };
 LH.finishDistrict=(w,zones,depth,biome,carve)=>{
  w.storyRooms=Object.values(zones).filter(z=>z.kind==='story').map(z=>({...z.bounds,zone:z.id}));w.landmarks=[];w.shortcuts=[];
  for(const z of Object.values(zones)){
   if(z.landmark){w.landmarks.push({name:z.landmark,zone:z.id,bounds:z.bounds,art:LH.districtProfile(biome).art});w.features.push({id:'landmark-'+z.id,kind:'landmark',name:z.landmark,x:z.cx,y:z.floor,zone:z.id});}
   if(z.kind==='story'){const f=w.features.find(f=>f.id===z.id);f.storyId=biome+':'+z.storyIndex;f.zone=z.id;}
   if(z.kind==='elite')w.features.push({id:'salvage-'+z.id,kind:'armory',guarded:true,x:z.feature.x,y:z.floor,zone:z.id,lootTaken:false});
  }
  const distance=LH.distances(zones,'0,3'),candidates=[];
  for(const a of Object.values(zones)){const b=zones[(a.gx+1)+','+a.gy];if(!b||a.links.R||['skillWall','skillParry','story','entry'].includes(a.kind)||['skillWall','skillParry','story','entry'].includes(b.kind)||b.bounds.x-a.bounds.x-a.bounds.w<64)continue;let separation=LH.distances(zones,a.id)[b.id];if(separation>=3)candidates.push({a,b,separation});}
  candidates.sort((a,b)=>b.separation-a.separation||a.a.seed-b.a.seed);
  for(const {a,b,separation}of candidates.slice(0,2)){
   const x=LH.clamp(Math.round((a.cx+b.cx)/2/LH.T)*LH.T,a.bounds.x+a.bounds.w,b.bounds.x-LH.T),y=a.floor-128;
   carve(a.cx,y,b.cx-a.cx,128,'shortcut');const side=distance[a.id]<distance[b.id]?1:-1;
   const door={id:'shortcut-'+a.id,a:a.id,b:b.id,x,y,w:32,h:128,floor:a.floor,side,open:false,savedSteps:separation-1};
   for(let ty=y/LH.T;ty<a.floor/LH.T;ty++)w.tiles[ty*w.cols+x/LH.T]=1;
   w.shortcuts.push(door);w.features.push({id:door.id,kind:'shortcut',x:x+(side>0?80:-80),y:a.floor,door});
  }
  // Floor hatches add reversible vertical shortcuts where no horizontal shutter fits.
  const vertical=[];
  for(const a of Object.values(zones)){const b=zones[a.gx+','+(a.gy+1)];if(!b||a.links.D||['skillWall','skillParry'].includes(a.kind)||['skillWall','skillParry'].includes(b.kind))continue;const separation=LH.distances(zones,a.id)[b.id];if(separation>=3)vertical.push({a,b,separation});}
  vertical.sort((a,b)=>b.separation-a.separation||a.a.seed-b.a.seed);
  for(const {a,b,separation}of vertical){if(w.shortcuts.length>=2)break;
   const x=a.baseX-160,y=a.floor;carve(x,y-96,320,b.floor-y+96,'shortcutShaft');
   const shaft={x,y,w:320,h:b.floor-y,upper:a.id,lower:b.id,steps:[],shortcut:true};
   for(let sy=b.floor-96,i=0;sy>y;sy-=96,i++){const p={x:x+(i%2?128:24),y:sy,w:168,h:14,shaft:true};w.platforms.push(p);shaft.steps.push(p);}
   const bridge={x,y,w:320,h:12,bridge:true};w.platforms.push(bridge);shaft.steps.push(bridge);w.shafts.push(shaft);
   const door={id:'shortcut-'+a.id+'-hatch',axis:'y',a:a.id,b:b.id,x,y,w:320,h:32,floor:y+32,side:1,open:false,savedSteps:separation-1};
   for(let tx=x/LH.T;tx<(x+320)/LH.T;tx++)w.tiles[y/LH.T*w.cols+tx]=1;
   w.shortcuts.push(door);w.features.push({id:door.id,kind:'shortcut',x:x+160,y:y+96,door});
  }
 };
 LH.storyRoomAt=(w,body)=>body&&w?.storyRooms?.find(r=>{const x=body.x+(body.w||0)/2,y=body.y+(body.h||0)/2;return x>r.x&&x<r.x+r.w&&y>r.y&&y<r.y+r.h;});
})();

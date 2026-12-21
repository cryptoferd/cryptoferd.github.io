'use strict';
function adminBiomes(depth){return [...LH.stages[depth],...(depth>0&&depth<9?['aerie','deadlink']:[])];}
function adminSelect(parent,label,id,choices,value){
 const row=document.createElement('label');row.className='admin-field';const caption=document.createElement('span');caption.textContent=label;row.append(caption);
 const input=document.createElement('select');input.id=id;input.setAttribute('aria-label',label);for(const [key,text]of choices){const option=document.createElement('option');option.value=String(key);option.textContent=text;input.append(option);}input.value=String(value);row.append(input);$(parent).append(row);return input;
}
function adminCheck(parent,label,id,checked){const row=document.createElement('label');row.className='admin-check';const input=document.createElement('input');input.type='checkbox';input.id=id;input.checked=!!checked;row.append(input);const text=document.createElement('span');text.textContent=label;row.append(text);$(parent).append(row);return input;}
function refreshAdminBiomes(selected){
 const input=$('adminBiome'),depth=Number($('adminDepth').value);input.replaceChildren();for(const id of adminBiomes(depth)){const option=document.createElement('option');option.value=id;option.textContent=LH.biomes[id].name;input.append(option);}input.value=adminBiomes(depth).includes(selected)?selected:LH.stages[depth][0];
}
function refreshAdminWeapons(selected){const input=$('adminReceiver'),cls=$('adminClass').value;input.replaceChildren();for(const w of LH.weapons.filter(w=>w.class===cls)){const option=document.createElement('option');option.value=w.id;option.textContent=w.name+' / TIER '+w.tier;input.append(option);}input.value=LH.weapons.some(w=>w.id===selected&&w.class===cls)?selected:LH.defaultWeapon(cls).id;}
function openAdmin(){
 if(['dying','assembling','story','resetProgress','admin'].includes(G.state))return;
 G.adminReturn=G.state;showState('admin');renderAdmin();$('closeAdmin').focus();
}
function closeAdmin(){if(G.state!=='admin')return;showState(G.adminReturn||'menu');if(G.state==='menu')renderMenu();}
function renderAdmin(){
 const active=!!G.admin?.active,config=G.admin?.config||{},depth=config.depth??G.run?.depth??0;
 for(const id of['adminSetup','adminToggles','adminSkills','adminUpgrades','adminWeapon','adminItems','adminShortcuts'])$(id).replaceChildren();
 $('adminStatus').textContent=active?'ADMIN TEST ACTIVE / All rewards, research and victories stay in memory. Exit Admin restores your normal profile.':'Normal progress is safe. Launch a temporary test with any class, difficulty, equipment or skills.';
 adminSelect('adminSetup','Class','adminClass',LH.builds.map(b=>[b.id,b.name]),config.class||G.selected);
 adminSelect('adminSetup','Difficulty','adminDifficulty',LH.difficulties.map((d,i)=>[i,d.name]),config.difficulty??G.difficulty);
 adminSelect('adminSetup','Level','adminDepth',LH.stages.map((_,i)=>[i,'LEVEL '+(i+1)+(LH.bossAt(i)?' / GUARDIAN':'')]),depth);
 adminSelect('adminSetup','District','adminBiome',[],null);refreshAdminBiomes(config.biome||G.district?.biome);
 const row=document.createElement('label');row.className='admin-field';const text=document.createElement('span');text.textContent='Seed (blank = random)';row.append(text);const seed=document.createElement('input');seed.id='adminSeed';seed.type='number';seed.min='0';seed.max='4294967295';seed.placeholder='RANDOM';seed.value=config.seed===undefined?'':String(config.seed);row.append(seed);$('adminSetup').append(row);
 adminCheck('adminToggles','Invulnerable','adminInvulnerable',config.invulnerable??true);
 adminCheck('adminToggles','Freeze enemy AI and sentries','adminFreeze',config.freezeEnemies??false);
 adminCheck('adminToggles','Skip assembly','adminSkipAssembly',config.skipAssembly??true);
 for(const a of LH.abilities)adminSelect('adminSkills',a.name,'adminSkill-'+a.id,Array.from({length:a.max+1},(_,i)=>[i,i?'MASTERY '+i+' / '+a.max:'LOCKED']),config.skills?.[a.id]??abilityRank(a.id));
 for(const u of LH.systems)adminSelect('adminUpgrades',u.name,'adminUpgrade-'+u.id,Array.from({length:u.max+1},(_,i)=>[i,'RANK '+i+' / '+u.max]),config.upgrades?.[u.id]??rank(u.id));
 adminSelect('adminWeapon','Weapon receiver','adminReceiver',[],null);refreshAdminWeapons(config.weapon||LH.defaultWeapon(config.class||G.selected).id);
 for(const item of LH.items.filter(i=>!['heal','flask'].includes(i.kind)))adminCheck('adminItems',item.name,'adminItem-'+item.id,(config.items||[]).includes(item.id));
 $('adminClass').onchange=()=>refreshAdminWeapons();$('adminDepth').onchange=()=>refreshAdminBiomes();
 $('adminInvulnerable').onchange=()=>{if(active)G.admin.config.invulnerable=G.admin.invulnerable=$('adminInvulnerable').checked;};$('adminFreeze').onchange=()=>{if(active)G.admin.config.freezeEnemies=G.admin.freezeEnemies=$('adminFreeze').checked;};
 for(const [label,target]of[['BOSS ARENA','boss'],['STORY ROOM','story'],['LANDMARK','landmark'],['WALL GRIP SHAFT','wall'],['EXECUTION SENTRY','turret'],['DISTRICT OUTLET','exit'],['ACTIVATE BOTH RELAYS','relays'],['REPAIR & REFILL','heal']]){const button=document.createElement('button');button.className='outline';button.textContent=label;button.disabled=!active;button.onclick=()=>adminShortcut(target);$('adminShortcuts').append(button);}
 $('exitAdmin').classList.toggle('hidden',!active);$('resumeAdmin').textContent=active?'RETURN TO TEST':'CLOSE PANEL';
}
function setAdminRanks(kind,max){const catalog=kind==='skills'?LH.abilities:LH.systems,prefix=kind==='skills'?'adminSkill-':'adminUpgrade-';for(const item of catalog)$(prefix+item.id).value=String(max?item.max:0);}
function readAdminConfig(){
 const depth=clamp(Math.floor(Number($('adminDepth').value)||0),0,9),cls=LH.builds.some(b=>b.id===$('adminClass').value)?$('adminClass').value:'vanguard',skills={},upgrades={};
 for(const a of LH.abilities)skills[a.id]=clamp(Math.floor(Number($('adminSkill-'+a.id).value)||0),0,a.max);
 for(const u of LH.systems)upgrades[u.id]=clamp(Math.floor(Number($('adminUpgrade-'+u.id).value)||0),0,u.max);
 const biome=adminBiomes(depth).includes($('adminBiome').value)?$('adminBiome').value:LH.stages[depth][0],weapon=LH.weapons.find(w=>w.id===$('adminReceiver').value&&w.class===cls)||LH.defaultWeapon(cls),rawSeed=$('adminSeed').value;
 return{depth,class:cls,biome,weapon:weapon.id,difficulty:clamp(Math.floor(Number($('adminDifficulty').value)||0),0,4),seed:rawSeed!==''&&Number.isFinite(Number(rawSeed))?Number(rawSeed)>>>0:newSeed(),skills,upgrades,
  items:LH.items.filter(i=>!['heal','flask'].includes(i.kind)&&$('adminItem-'+i.id).checked).map(i=>i.id),invulnerable:$('adminInvulnerable').checked,freezeEnemies:$('adminFreeze').checked,skipAssembly:$('adminSkipAssembly').checked};
}
function launchAdmin(config=readAdminConfig()){
 if(G.state!=='admin')return false;
 if(!G.admin?.active)G.admin={active:true,normalSave:JSON.parse(JSON.stringify(save)),normalSelected:G.selected,normalDifficulty:G.difficulty};
 Object.assign(G.admin,{active:true,config,invulnerable:config.invulnerable,freezeEnemies:config.freezeEnemies});
 save=LH.cleanSave();save.wins=[0,1,2,3,4];save.unlockedBuilds=LH.builds.map(b=>b.id);save.bank=50000;save.spent=50000;save.storySeen=true;save.systems={...config.upgrades};save.abilities={...config.skills};
 G.selected=config.class;G.difficulty=config.difficulty;startRun(config.seed);G.run.route=[config.biome];loadDistrict(config.biome,config.depth);
 G.run.weaponId=config.weapon;G.run.items=config.items.slice();G.p.maxHp=stats().hp;G.p.hp=G.p.maxHp;G.p.flasks=stats().flasks;G.run.admin=true;G.debris=[];
 if(config.skipAssembly){G.assembly=null;showState('playing');G.p.inv=2;}else beginAssembly();
 G.adminReturn='playing';$('adminBadge').classList.remove('hidden');$('adminBtn').textContent='ADMIN / TESTING';updateHud();toast('ADMIN TEST / NORMAL SAVE IS NOT CHANGED');return true;
}
function adminShortcut(target){
 if(!G.admin?.active||!G.world||G.state!=='admin')return;
 if(target==='relays'){for(const f of G.world.features.filter(f=>f.kind==='relay')){f.activated=true;if(G.district.zones[f.id])G.district.zones[f.id].activated=true;}G.district.relays=2;updateHud();$('adminStatus').textContent='TEST RELAYS ONLINE / GUARDIANS STILL GUARD OUTLETS';return;}
 if(target==='heal'){G.p.hp=G.p.maxHp;G.p.flasks=stats().flasks;updateHud();$('adminStatus').textContent='TEST CHASSIS REPAIRED / INTEGRITY AND MEDKITS RESTORED';return;}
 let point=null;
 if(target==='boss'){const e=livingBoss();if(e)point={x:e.x-170,y:e.floor-56};}
 if(target==='story'){const f=G.world.features.find(f=>f.kind==='story');if(f)point={x:f.x-35,y:f.y-56};}
 if(target==='landmark'){const f=G.world.features.find(f=>f.kind==='landmark');if(f)point={x:f.x-35,y:f.y-56};}
 if(target==='wall'&&G.world.wallChallenge)point={x:G.world.wallChallenge.x+36,y:G.world.wallChallenge.floor-56};
 if(target==='turret'&&G.world.skillGates?.[0])point={x:G.world.skillGates[0].triggerX-80,y:G.world.skillGates[0].floor-56};
 if(target==='exit'){const f=G.world.features.find(f=>f.kind==='exit')||G.world.features.find(f=>f.kind==='boss');if(f)point={x:f.x-70,y:f.y-56};}
 if(!point){$('adminStatus').textContent='THIS DISTRICT HAS NO '+target.toUpperCase()+' TARGET';return;}
 const safe=[0,-32,32,-64,64,-128,128].map(dx=>({...point,x:point.x+dx})).find(p=>!LH.bodyBlocked(G.world,{...p,w:G.p.w,h:G.p.h}));
 if(!safe){$('adminStatus').textContent='NO SAFE TEST LANDING FOUND';return;}
 Object.assign(G.p,{...safe,vx:0,vy:0,jumps:0,ground:false,inv:2,stomp:false,death:null});G.keys={};G.mouse.down=false;G.bullets=[];G.world.awakened=true;
 G.camera.x=clamp(G.p.x-LHFlow.view().w*.46,0,G.world.width-LHFlow.view().w);G.camera.y=clamp(G.p.y-LHFlow.view().h*.54,0,G.world.height-LHFlow.view().h);G.enterDelay=.2;G.near=null;G.atlasKey=null;exploreWorld();updateHud();G.adminReturn='playing';closeAdmin();
}
function exitAdmin(){
 if(!G.admin?.active)return false;const original=G.admin;save=original.normalSave;
 Object.assign(G,{admin:null,selected:original.normalSelected,difficulty:original.normalDifficulty,run:null,world:null,district:null,room:null,p:null,zone:null,assembly:null,debris:[],bullets:[],effects:[],particles:[],texts:[],keys:{},near:null,atlasKey:null,atlasImage:null,pendingRoute:null,shake:0,flash:0,hitstop:0,menuTier:'all'});
 $('adminBadge').classList.add('hidden');$('adminBtn').textContent='ADMIN / F2';$('runReport').innerHTML='';$('runReport').classList.add('hidden');goMenu();toast('NORMAL PROFILE RESTORED');return true;
}
$('adminBtn').onclick=()=>G.state==='admin'?closeAdmin():openAdmin();$('closeAdmin').onclick=closeAdmin;$('resumeAdmin').onclick=closeAdmin;$('launchAdmin').onclick=()=>launchAdmin();$('exitAdmin').onclick=exitAdmin;
$('adminSkillsNone').onclick=()=>setAdminRanks('skills',false);$('adminSkillsMax').onclick=()=>setAdminRanks('skills',true);$('adminUpgradesNone').onclick=()=>setAdminRanks('upgrades',false);$('adminUpgradesMax').onclick=()=>setAdminRanks('upgrades',true);
document.addEventListener('keydown',e=>{if(G.state==='admin'&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeAdmin();}});

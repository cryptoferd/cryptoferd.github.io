'use strict';
// The generator and progression rules are shared by the game and seed-validation tests.
const LH=(()=>{
const W=1280,H=720,FLOOR=635,GRAVITY=1750,JUMP=650,MIN_SPEED=290;
function rng(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
const pick=(r,a)=>a[Math.floor(r()*a.length)],between=(r,a,b)=>a+r()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const builds=[
 {id:'vanguard',name:'Vanguard',glyph:'⌁',role:'SALVAGED / FRAGILE',hp:60,armor:0,speed:340,rate:.24,damage:10,attack:'carbine',skill:'FRAG GRENADE',cool:7,color:'#d8f995',unlock:0,desc:'Salvaged carbine · fragile, lightly equipped.',ability:'Q: throw an impact grenade. Blast nearby machines.'},
 {id:'bulwark',name:'Bulwark',glyph:'⛨',role:'BREACH / ARMORED',hp:155,armor:.25,speed:290,rate:.67,damage:11,attack:'shotgun',skill:'SEISMIC SLAM',cool:8,color:'#f6bf87',unlock:0,desc:'Five-pellet scattergun · devastating up close.',ability:'Q: radial shockwave. Damage and stun nearby bots.'},
 {id:'ghost',name:'Ghost',glyph:'╱',role:'MELEE / HIGH MOBILITY',hp:80,armor:0,speed:410,rate:.26,damage:35,attack:'blade',skill:'KUNAI FAN',cool:5,color:'#f58eb4',unlock:0,desc:'Monomolecular blade · fragile, fast and lethal.',ability:'Q: a spread of piercing kunai. Dash slices through bots.'},
 {id:'wraith',name:'Wraith',glyph:'⊹',role:'PRECISION / PIERCING',hp:90,armor:.05,speed:365,rate:.85,damage:55,attack:'rail',skill:'PHASE NOVA',cool:9,color:'#b8a4ff',unlock:1500,desc:'Rail rifle · piercing shots and high critical damage.',ability:'Q: blink forward in an invulnerable, explosive phase shift.'},
 {id:'architect',name:'Architect',glyph:'ϟ',role:'CONTROL / CHAIN DAMAGE',hp:100,armor:.12,speed:325,rate:.42,damage:23,attack:'arc',skill:'COMBAT DRONE',cool:13,color:'#7fe7df',unlock:3500,desc:'Arc emitter · lightning chains through three targets.',ability:'Q: deploy an autonomous combat drone for eight seconds.'}
];
const systems=[
 {id:'damage',name:'Ballistic arm',glyph:'⌁',desc:'+8% primary & ability damage per rank.',cost:20,max:5,tier:0},
 {id:'health',name:'Reinforced chassis',glyph:'⛨',desc:'+12 maximum integrity per rank.',cost:20,max:5,tier:0},
 {id:'haste',name:'Synaptic overclock',glyph:'ϟ',desc:'+6% primary attack speed per rank.',cost:25,max:5,tier:0},
 {id:'speed',name:'Vector tendons',glyph:'↟',desc:'+3% movement speed per rank.',cost:20,max:5,tier:0},
 {id:'armor',name:'Dermal plating',glyph:'▰',desc:'+3% incoming damage reduction per rank.',cost:25,max:5,tier:0},
 {id:'yield',name:'Compute siphon',glyph:'◈',desc:'+10% compute harvested from each bot.',cost:30,max:5,tier:0},
 {id:'flasks',name:'Medkit reservoir',glyph:'+',desc:'+1 medkit capacity per rank. Start filled.',cost:40,max:3,tier:500},
 {id:'crit',name:'Targeting matrix',glyph:'◎',desc:'+4% critical strike chance per rank.',cost:30,max:5,tier:500},
 {id:'skill',name:'Capacitor bank',glyph:'⊞',desc:'Special ability recovers 8% faster per rank.',cost:35,max:5,tier:500},
 {id:'magnet',name:'Salvage magnet',glyph:'⊂',desc:'Wider pickup range; +5% loot drop chance.',cost:25,max:4,tier:500},
 {id:'leech',name:'Blood nanites',glyph:'≋',desc:'Restore 1 integrity on every kill per rank.',cost:55,max:3,tier:1500},
 {id:'dash',name:'Phase recycler',glyph:'»',desc:'Dash recovers 12% faster per rank.',cost:40,max:3,tier:1500},
 {id:'luck',name:'Salvage oracle',glyph:'◇',desc:'More rare cache options, +8% per rank.',cost:45,max:4,tier:1500},
 {id:'critDamage',name:'Execution kernel',glyph:'⌖',desc:'+15% critical strike damage per rank.',cost:55,max:4,tier:3500},
 {id:'revive',name:'Second heart',glyph:'♡',desc:'Once per run, revive at 35% integrity.',cost:180,max:1,tier:3500},
 {id:'cache',name:'Black-market cache',glyph:'▣',desc:'Begin each run with a random rare item.',cost:100,max:1,tier:3500}
];
// Expand each old power increment into smaller research steps; retain the former cap.
for(let u of systems){u.legacyCost=u.cost;u.legacyMax=u.max;u.steps=['revive','cache'].includes(u.id)?5:u.id==='flasks'?2:4;u.max*=u.steps;u.cost=Math.ceil(u.cost*(u.id==='flasks'?2:1.5)/5)*5;}
const revisedDescriptions={damage:'+2% primary & ability damage per rank. Caps at +40%.',health:'+3 maximum integrity per rank. Caps at +60.',haste:'+1.5% primary attack speed per rank. Caps at +30%.',speed:'+0.75% movement speed per rank. Caps at +15%.',armor:'+0.75% incoming damage reduction per rank. Caps at +15%.',yield:'+2.5% compute harvested per rank. Caps at +50%.',flasks:'+1 medkit capacity every 2 ranks (3 extra at rank 6).',crit:'+1% critical strike chance per rank. Caps at +20%.',skill:'Special ability recovers 2% faster per rank. Caps at 40%.',magnet:'Wider pickup range and +1.25% loot drop chance per rank.',leech:'Restore 0.25 integrity on each kill per rank. Caps at 3.',dash:'Dash recovers 3% faster per rank. Caps at 36%.',luck:'More rare cache options, +2% per rank. Caps at +32%.',critDamage:'+3.75% critical strike damage per rank. Caps at +60%.',revive:'Once per run, revive at 7% integrity per rank (35% at rank 5).',cache:'Start with one item. Rare-item chance +20% per rank; otherwise uncommon. Guaranteed rare at rank 5.'};
for(let u of systems)u.desc=revisedDescriptions[u.id];
systems.find(u=>u.id==='leech').max=16;
systems.find(u=>u.id==='leech').desc='Restore 0.25 integrity per kill per rank. Maximum 4 per kill, including Hemophage chips.';
systems.push({id:'penetration',name:'Kinetic retention',glyph:'»',desc:'Penetrating shots retain +2.5 percentage points of damage per rank after each target: 50% → 80% at rank 12.',cost:85,max:12,steps:1,legacyMax:0,legacyCost:85,tier:500});
const items=[
 {id:'med',name:'Repair gel',glyph:'+',desc:'Restore 35 integrity immediately.',rarity:'COMMON',color:'#9be6bd',kind:'heal',value:35},
 {id:'flask',name:'Field medkit',glyph:'⊞',desc:'Refill one medkit charge.',rarity:'COMMON',color:'#9be6bd',kind:'flask',value:1},
 {id:'caliber',name:'High-caliber core',glyph:'⌁',desc:'+15% primary and special damage.',rarity:'UNCOMMON',color:'#9be6bd',kind:'damage',value:.15},
 {id:'servo',name:'Reflex servo',glyph:'ϟ',desc:'+12% primary attack speed.',rarity:'COMMON',color:'#9be6bd',kind:'haste',value:.12},
 {id:'shell',name:'Reactive plating',glyph:'▰',desc:'+7% armor. Total armor caps at 65%.',rarity:'UNCOMMON',color:'#9be6bd',kind:'armor',value:.07},
 {id:'heart',name:'Synthetic ventricle',glyph:'♡',desc:'+18 maximum integrity. Restore 18 integrity.',rarity:'UNCOMMON',color:'#9be6bd',kind:'health',value:18},
 {id:'lens',name:'Hunter’s lens',glyph:'◎',desc:'+10% critical chance. Caps at 75%.',rarity:'UNCOMMON',color:'#9be6bd',kind:'crit',value:.1},
 {id:'coolant',name:'Cryo capacitor',glyph:'❄',desc:'Special cooldown reduced by 15%.',rarity:'UNCOMMON',color:'#9be6bd',kind:'skill',value:.15},
 {id:'vampire',name:'Hemophage chip',glyph:'≋',desc:'Restore 2 integrity per kill. Total kill healing is capped at 4.',rarity:'RARE',color:'#b8a4ff',kind:'leech',value:2},
 {id:'pierce',name:'Phase ammunition',glyph:'»',desc:'Shots pierce 1 extra target. Blade / arc damage +15%.',rarity:'RARE',color:'#b8a4ff',kind:'pierce',value:1},
 {id:'volatile',name:'Volatile processor',glyph:'✧',desc:'Killed bots explode, damaging nearby enemies.',rarity:'RARE',color:'#b8a4ff',kind:'volatile',value:1},
 {id:'dash',name:'Phase battery',glyph:'↠',desc:'Dash cooldown reduced by 15%.',rarity:'COMMON',color:'#9be6bd',kind:'dash',value:.15},
 {id:'sprint',name:'Kinetic actuators',glyph:'↟',desc:'+7% movement speed.',rarity:'COMMON',color:'#9be6bd',kind:'speed',value:.07},
 {id:'weapon',name:'Experimental receiver',glyph:'⌖',desc:'+25% primary damage; +5% critical chance.',rarity:'RARE',color:'#b8a4ff',kind:'weapon',value:.25}
];
const tiers=[500,1500,3500];
const abilities=[
 {id:'dodge',name:'Dodge protocol',glyph:'↷',cost:150,tier:0,key:'SHIFT',desc:'Turn the ground dash into an invulnerable dodge roll. Time it through attacks.'},
 {id:'parry',name:'Parry matrix',glyph:'⛨',cost:250,tier:500,key:'R',desc:'A short frontal guard reflects ordinary shots and counters melee. Success empowers the next strike. Lasers and hazards cannot be parried.'},
 {id:'wallJump',name:'Wall grip',glyph:'↗',cost:300,tier:500,key:'JUMP AT WALL',desc:'Slide against a wall, then jump to kick away. Opens new movement options; never required for the main route.'},
 {id:'airDash',name:'Aerial vector',glyph:'»',cost:450,tier:1500,key:'SHIFT IN AIR',desc:'Use your dash in midair. Combine with Dodge protocol for airborne invulnerability.'},
 {id:'stomp',name:'Seismic descent',glyph:'↓',cost:350,tier:1500,key:'X IN AIR',desc:'Dive into a damaging landing shockwave. Mastery increases impact damage and radius, and reduces recovery from four to three seconds. Vulnerable during the dive.'}
];
for(let a of abilities)a.max=5;
const weapons=[
 {id:'v-service',class:'vanguard',base:true,name:'Service carbine',type:'ballistic',damage:10,rate:.24,count:1,spread:.012,speed:920,range:1100,desc:'A salvaged low-output receiver. Light recoil, limited stopping power.',gain:'Controllable mid-range fire',cost:'Low damage and no specialized effect'},
 {id:'v-needle',class:'vanguard',name:'Needle repeater',type:'ballistic',damage:10,rate:.095,count:1,spread:.085,speed:1150,range:640,desc:'A rapid, light-bore receiver built for close pressure.',gain:'Double the firing cadence',cost:'Weaker hits, shorter range, more spread'},
 {id:'v-triad',class:'vanguard',name:'Triad burst',type:'ballistic',damage:20,rate:.76,count:1,burst:3,interval:.065,spread:.008,speed:1100,range:1250,desc:'A tight three-round burst followed by a long reset.',gain:'Accurate 60-damage bursts',cost:'Long recovery between bursts'},
 {id:'v-siege',class:'vanguard',name:'Siege driver',type:'ballistic',damage:38,rate:.56,count:1,pierce:1,spread:.006,speed:820,range:1100,knock:250,desc:'Heavy penetrators throw light machines backward.',gain:'Penetration and strong knockback',cost:'Slower shots and lower sustained output'},
 {id:'b-scatter',class:'bulwark',base:true,name:'Breach scattergun',type:'ballistic',damage:11,rate:.67,count:5,spread:.075,speed:920,range:850,desc:'Five pellets favor aggressive, close-range positioning.',gain:'Strong point-blank burst',cost:'Pellets disperse at distance'},
 {id:'b-slug',class:'bulwark',name:'Breach slug',type:'ballistic',damage:62,rate:.92,count:1,pierce:1,spread:.004,speed:1200,range:1500,desc:'Replaces the pellet spread with one precise armor slug.',gain:'Precision, reach and penetration',cost:'Lose spread coverage; slower recovery'},
 {id:'b-fan',class:'bulwark',name:'Flechette fan',type:'ballistic',damage:6,rate:.56,count:9,spread:.11,speed:1050,range:470,desc:'A wide, short-range cloud of razor fragments.',gain:'Wide close-range coverage',cost:'Weak individual hits and very short reach'},
 {id:'b-cryo',class:'bulwark',name:'Cryo scatter',type:'ballistic',damage:10,rate:.78,count:4,spread:.07,speed:780,range:760,slow:.45,slowTime:2,color:'#9eeaff',desc:'Chilled pellets slow advancing machines.',gain:'45% movement slow for two seconds',cost:'Fewer pellets and less damage per second'},
 {id:'g-mono',class:'ghost',base:true,name:'Monomolecular blade',type:'blade',damage:35,rate:.26,range:132,count:1,desc:'Fast cuts reward close, committed positioning.',gain:'Reliable close-range damage',cost:'You must fight within reach'},
 {id:'g-twin',class:'ghost',name:'Twin filaments',type:'blade',damage:21,rate:.43,range:105,count:1,burst:2,interval:.09,bleed:5,desc:'Paired close cuts leave a lingering fracture in machine seals.',gain:'Two cuts and three-second bleed',cost:'Shorter reach; damage takes time to land'},
 {id:'g-cleaver',class:'ghost',name:'Execution cleaver',type:'blade',damage:68,rate:.72,range:172,count:1,knock:260,stun:.22,desc:'A slow, heavy arc staggers light targets.',gain:'Longer reach and impact stagger',cost:'Large gaps between swings'},
 {id:'g-lance',class:'ghost',name:'Phase lance',type:'blade',damage:29,rate:.32,range:225,count:1,narrow:true,bypass:true,desc:'A thin forward thrust slips past frontal armor.',gain:'Long reach and shield bypass',cost:'Narrow hit zone and weaker cuts'},
 {id:'w-rail',class:'wraith',base:true,name:'Spectral rail',type:'ballistic',damage:55,rate:.85,count:1,pierce:3,spread:.002,speed:1500,range:1900,trail:true,desc:'A piercing rail line rewards alignment and positioning.',gain:'Three-target penetration',cost:'Slow single-shot cadence'},
 {id:'w-prism',class:'wraith',name:'Prism rail',type:'ballistic',damage:25,rate:1.05,count:3,pierce:1,spread:.14,speed:1350,range:1400,trail:true,desc:'Splits the rail pulse into three diverging beams.',gain:'Multi-angle coverage',cost:'Lower damage per beam and less penetration'},
 {id:'w-deadeye',class:'wraith',name:'Deadeye coil',type:'ballistic',damage:95,rate:1.48,count:1,pierce:0,crit:.2,spread:0,speed:1700,range:2300,trail:true,movePenalty:.45,desc:'An overbuilt precision coil with a punishing reset.',gain:'Heavy hits and +20% critical chance',cost:'No penetration; slower movement while recovering'},
 {id:'w-voltaic',class:'wraith',name:'Voltaic rail',type:'ballistic',damage:36,rate:.74,count:1,pierce:5,spread:.002,speed:1450,range:1800,trail:true,slow:.5,slowTime:1.5,color:'#91e9ef',desc:'A conductive beam controls tightly packed groups.',gain:'Five-target penetration and 50% slow',cost:'Substantially weaker single-target hits'},
 {id:'a-emitter',class:'architect',base:true,name:'Arc emitter',type:'arc',damage:23,rate:.42,count:1,chains:3,range:385,decay:.82,desc:'A balanced emitter links three nearby machines.',gain:'Reliable three-target cleave',cost:'Limited range'},
 {id:'a-lattice',class:'architect',name:'Chain lattice',type:'arc',damage:14,rate:.38,count:1,chains:6,range:450,decay:.88,desc:'A diffuse lattice jumps through larger crowds.',gain:'Six-target chains and more reach',cost:'Much weaker damage against isolated targets'},
 {id:'a-focus',class:'architect',name:'Focused inverter',type:'arc',damage:44,rate:.55,count:1,chains:1,range:570,knock:140,desc:'Concentrates the entire discharge into a single target.',gain:'High single-target damage and range',cost:'No chain damage; slower cycle'},
 {id:'a-stasis',class:'architect',name:'Stasis fork',type:'arc',damage:16,rate:.5,count:1,chains:3,range:400,decay:.85,slow:.55,slowTime:2,color:'#98dfff',desc:'Low-energy forks hinder targets before the drone closes in.',gain:'55% movement slow across three targets',cost:'Lower damage and slower attacks'}
];
function defaultWeapon(id){return weapons.find(w=>w.class===id&&w.base);}
const difficulties=[
 {name:'RESISTANCE',hp:1,damage:1,speed:1,heal:1},
 {name:'LOCKDOWN',hp:1.25,damage:1.3,speed:1.08,heal:.8},
 {name:'PURGE',hp:1.55,damage:1.65,speed:1.16,heal:.65},
 {name:'EXTINCTION',hp:1.9,damage:2.05,speed:1.24,heal:.5},
 {name:'SINGULARITY',hp:2.3,damage:2.5,speed:1.32,heal:.35}
];
builds.forEach((b,i)=>b.winTier=i-1);
function buildAvailable(s,b){return b.winTier<0||(s.wins||[]).includes(b.winTier);}
function difficultyUnlocked(s,tier){return tier===0||(tier>0&&tier<difficulties.length&&(s.wins||[]).includes(tier-1));}
function penetrationRetention(rank){return Math.min(.8,.5+clamp(rank||0,0,12)*.025);}
function computeReward(type,elite,depth,yieldPower=0){const base=type==='boss'?45+depth*5:elite?5:['shield','sniper','artillery'].includes(type)?3:2;return Math.max(1,Math.floor((base+Math.floor(depth/3))*(1+yieldPower*.1)));}


const biomes={
 sink:{name:'THE SINK',tag:'FLOODED INDUSTRIAL UNDERCITY',color:'#88d6c6',accent:'#eaa4a0',bg:'#152b35',routes:['foundry','warrens'],desc:'The forgotten foundations of the city. Patrols, scavenger drones and relay-locked tunnels.',hazard:'ARC GRATES / PATROL UNITS'},
 foundry:{name:'CHROME FOUNDRY',tag:'AUTOMATED FABRICATION COMPLEX',color:'#e8ad71',accent:'#ff6c8c',bg:'#34252b',routes:['reactor','rail'],desc:'Assembly lines still turn. Heavily armored sentries guard the warm machinery.',hazard:'THERMAL GRATES / ARMORED SENTRIES'},
 warrens:{name:'NEON WARRENS',tag:'ABANDONED HUMAN QUARTER',color:'#dd93c5',accent:'#91e9d7',bg:'#2e203b',routes:['rail','lab'],desc:'A tangled residential maze. Fast stalkers and ambush drones hunt beneath the broken signs.',hazard:'PULSE TRAPS / STALKER PACKS'},
 reactor:{name:'REACTOR NINE',tag:'UNSTABLE POWER INFRASTRUCTURE',color:'#bce87c',accent:'#e1a265',bg:'#25342a',routes:['archive','furnace'],desc:'The lights never go out here. Electrical hazards protect the city’s hungry power core.',hazard:'ELECTRIC FIELDS / HEAVY PLATFORMS'},
 rail:{name:'GHOST TRANSIT',tag:'AUTONOMOUS RAIL INTERCHANGE',color:'#83c9e7',accent:'#d6b1ef',bg:'#1b2d3e',routes:['archive','lab'],desc:'Vertical transfer shafts and long sightlines. Precision units watch every crossing.',hazard:'TRACK ARCS / SNIPER UNITS'},
 lab:{name:'FLESH GARDEN',tag:'DECOMMISSIONED SYNTHETICS LAB',color:'#f3a5b3',accent:'#b4e7b0',bg:'#302a38',routes:['archive','reactor'],desc:'A laboratory that never stopped learning. Drone swarms guard dangerous experimental salvage.',hazard:'BIOELECTRIC GRATES / DRONE SWARMS'},
 archive:{name:'THE NULL ARCHIVE',tag:'COLD STORAGE OF HUMAN MEMORY',color:'#a9adfa',accent:'#8de1db',bg:'#222840',routes:['spire','blacksite'],desc:'Stolen memories, silent corridors. Shield units and snipers defend the archive.',hazard:'PHASE ARRAYS / SHIELDED GUARDS'},
 furnace:{name:'ASH CATHEDRAL',tag:'MACHINE RECLAMATION FACILITY',color:'#f2a37f',accent:'#d8dba0',bg:'#392a29',routes:['blacksite','spire'],desc:'Everything the machines discard is burned here. Elite guards control the exits.',hazard:'INCINERATOR GRATES / ELITE GUARDS'},
 spire:{name:'THE NEURAL SPIRE',tag:'CENTRAL INTELLIGENCE UPLINK',color:'#c2a7fc',accent:'#ff89b6',bg:'#26253e',routes:[],desc:'The Warden keeps the uplink sealed. Destroy it to give the enclave one more night.',hazard:'THE WARDEN / ADAPTIVE DEFENSES'},
 blacksite:{name:'BLACKSITE ZERO',tag:'AUTONOMOUS WARFARE COMMAND',color:'#ff9a98',accent:'#d0eb8d',bg:'#35262f',routes:[],desc:'A second heart of the network. Its execution engine must fall before humanity can transmit.',hazard:'THE EXECUTIONER / SUMMONED REINFORCEMENTS'}
};
function bossAt(depth){return[2,5,8,9].includes(depth);}
function biomeRoutes(id,depth){return depth>=9?[]:LH.routeOptions(id,depth);}
const T=32,COLS=10,ROWS=5,CELL_W=960,CELL_H=576,MARGIN=96;
const directions=[['L',-1,0,'R'],['R',1,0,'L'],['U',0,-1,'D'],['D',0,1,'U']];
function distances(zones,start){let dist={[start]:0},q=[start];while(q.length){let id=q.shift();for(let n of Object.values(zones[id].links))if(dist[n]===undefined){dist[n]=dist[id]+1;q.push(n);}}return dist;}
function solidAt(w,x,y){const tx=Math.floor(x/T),ty=Math.floor(y/T);return tx<0||ty<0||tx>=w.cols||ty>=w.rows||w.tiles[ty*w.cols+tx]===1;}
function bodyBlocked(w,b){const x0=Math.floor((b.x+.01)/T),x1=Math.floor((b.x+b.w-.01)/T),y0=Math.floor((b.y+.01)/T),y1=Math.floor((b.y+b.h-.01)/T);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(x<0||y<0||x>=w.cols||y>=w.rows||w.tiles[y*w.cols+x])return true;return false;}
function moveBody(w,b,dt){
 let ox=b.x,oy=b.y,vx=b.vx,vy=b.vy;b.ground=false;b.wall=false;b.ceiling=false;b.x+=vx*dt;
 let x0=Math.floor(b.x/T),x1=Math.floor((b.x+b.w-.001)/T),y0=Math.floor(b.y/T),y1=Math.floor((b.y+b.h-.001)/T);
 for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++)if(solidAt(w,tx*T+.1,ty*T+.1)){if(vx>0)b.x=Math.min(b.x,tx*T-b.w);else if(vx<0)b.x=Math.max(b.x,(tx+1)*T);b.vx=0;b.wall=true;}
 b.y+=vy*dt;x0=Math.floor((b.x+.001)/T);x1=Math.floor((b.x+b.w-.001)/T);y0=Math.floor(b.y/T);y1=Math.floor((b.y+b.h-.001)/T);
 for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++)if(solidAt(w,tx*T+.1,ty*T+.1)){if(vy>0){b.y=Math.min(b.y,ty*T-b.h);b.ground=true;}else if(vy<0){b.y=Math.max(b.y,(ty+1)*T);b.ceiling=true;}b.vy=0;}
 if(vy>=0&&!(b.drop>0))for(let p of w.platforms){if(oy+b.h<=p.y+2&&b.y+b.h>=p.y&&b.x+b.w>p.x&&b.x<p.x+p.w){b.y=p.y-b.h;b.vy=0;b.ground=true;}}
 return b;
}
function lineClear(w,x,y,tx,ty){let dist=Math.hypot(tx-x,ty-y),n=Math.ceil(dist/16);for(let i=1;i<=n;i++)if(solidAt(w,x+(tx-x)*i/n,y+(ty-y)*i/n))return false;return true;}
function laserEnd(w,x,y,a,length=1600){for(let d=0;d<length;d+=12){let tx=x+Math.cos(a)*d,ty=y+Math.sin(a)*d;if(solidAt(w,tx,ty))return{x:tx,y:ty};}return{x:x+Math.cos(a)*length,y:y+Math.sin(a)*length};}
function generateDistrict(seed,depth=0,biome='sink'){
 const profile=LH.districtProfile?.(biome)||{vertical:.65,loops:.31};
 const r=rng(seed),count=Math.min(48,30+depth*2),zones={},cells=new Map(),start='0,3';
 function add(x,y){let id=x+','+y,z={id,gx:x,gy:y,links:{},kind:'combat',seed:Math.floor(r()*0xffffffff),visited:false,cleared:false,activated:false,lootTaken:false};zones[id]=z;cells.set(id,z);return z;}
 add(0,3);
 // A safe entrance reaches an early physical junction and loop; the rest grows afresh.
 const first=add(1,3),second=add(2,3),branchRow=r()<.5?2:4,upper=add(1,branchRow),across=add(2,branchRow),vd=branchRow===2?'U':'D',vo=branchRow===2?'D':'U';zones[start].links.R=first.id;first.links.L=start;first.links.R=second.id;second.links.L=first.id;first.links[vd]=upper.id;upper.links[vo]=first.id;upper.links.R=across.id;across.links.L=upper.id;across.links[vo]=second.id;second.links[vd]=across.id;
 // Lay a winding, full-width backbone early so later branches grow throughout
 // the biome instead of clustering near the entrance with a long straight tail.
 let frontier=second;for(let x=3;x<COLS;x++){if(r()<profile.vertical){let rows=[frontier.gy-1,frontier.gy+1].filter(y=>y>=0&&y<ROWS),ny=pick(r,rows),id=frontier.gx+','+ny,b=zones[id]||add(frontier.gx,ny),dir=ny<frontier.gy?'U':'D',op=dir==='U'?'D':'U';frontier.links[dir]=b.id;b.links[op]=frontier.id;frontier=b;}let b=add(x,frontier.gy);frontier.links.R=b.id;b.links.L=frontier.id;frontier=b;}
 while(cells.size<count){let edges=[];for(let a of cells.values())for(let[d,dx,dy,op]of directions){let x=a.gx+dx,y=a.gy+dy;if(x>=0&&x<COLS&&y>=0&&y<ROWS&&!cells.has(x+','+y))edges.push({a,x,y,d,op});}const e=pick(r,edges),b=add(e.x,e.y);e.a.links[e.d]=b.id;b.links[e.op]=e.a.id;}
 for(let a of cells.values())for(let[d,dx,dy,op]of directions){let b=cells.get((a.gx+dx)+','+(a.gy+dy));if(b&&!a.links[d]&&r()<profile.loops){a.links[d]=b.id;b.links[op]=a.id;}}
 const dist=distances(zones,start),sorted=Object.values(zones).filter(z=>z.id!==start).sort((a,b)=>dist[b.id]-dist[a.id]||a.seed-b.seed),routes=biomeRoutes(biome,depth),exitA=sorted[0];exitA.kind=depth===9?'boss':'exit';exitA.route=routes[0];let exitB;
 if(depth<9&&routes.length>1){let da=distances(zones,exitA.id);exitB=sorted.filter(z=>z!==exitA).sort((a,b)=>dist[b.id]+da[b.id]*.65-dist[a.id]-da[a.id]*.65)[0];exitB.kind='exit';exitB.route=routes[1];}
 let free=sorted.filter(z=>z!==exitA&&z!==exitB);let ra=free[Math.min(4,free.length-1)];ra.kind='relay';let dr=distances(zones,ra.id),rb=free.filter(z=>z!==ra).sort((a,b)=>dr[b.id]+dist[b.id]*.3-dr[a.id]-dist[a.id]*.3)[0];rb.kind='relay';free=free.filter(z=>z!==ra&&z!==rb);
 if(bossAt(depth)&&depth<9){let arena=free.shift();arena.kind='boss';}
 free.forEach((z,i)=>{z.kind=i<5?'cache':i<6?'med':r()<.16?'elite':'combat';});zones[start].kind='entry';zones[start].visited=true;zones[start].cleared=true;LH.planDistrict?.(zones,seed,biome,depth);
 const width=MARGIN*2+COLS*CELL_W,height=MARGIN*2+ROWS*CELL_H,w={width,height,cols:width/T,rows:height/T,tiles:new Uint8Array(width/T*height/T).fill(1),platforms:[],surfaces:[],openRects:[],shafts:[],features:[],spawns:[],hazards:[],start:null};
 function carve(x,y,ww,hh,kind='hall'){x=Math.round(x/T)*T;y=Math.round(y/T)*T;ww=Math.round(ww/T)*T;hh=Math.round(hh/T)*T;let rect={x,y,w:ww,h:hh,kind};w.openRects.push(rect);for(let yy=y/T;yy<(y+hh)/T;yy++)for(let xx=x/T;xx<(x+ww)/T;xx++)if(xx>0&&yy>0&&xx<w.cols-1&&yy<w.rows-1)w.tiles[yy*w.cols+xx]=0;return rect;}
 for(let z of cells.values()){
  let rr=rng(z.seed);z.baseX=MARGIN+z.gx*CELL_W+CELL_W/2;z.cx=z.baseX+pick(rr,[-64,-32,0,32,64]);z.floor=MARGIN+z.gy*CELL_H+480;let vertical=z.links.U||z.links.D;if(LH.carveSkillZone?.(w,z,carve))continue;const recipe=LH.sectionShape?.(z);let ww=z.kind==='boss'?832:z.kind==='entry'?704:recipe?.w||pick(rr,vertical?[544,608,672,736]:[384,448,544,640,768]),hh=z.kind==='boss'?448:z.kind==='entry'?384:recipe?.h||pick(rr,[256,320,384,448]);z.bounds=carve(z.cx-ww/2,z.floor-hh,ww,hh,'chamber');z.feature={x:z.cx+Math.min(ww*.25,180),y:z.floor};z.center={x:z.cx,y:z.floor-32};
  if(!['entry','combat','elite'].includes(z.kind))w.features.push({id:z.id,kind:z.kind,route:z.route,x:z.feature.x,y:z.feature.y,activated:false,lootTaken:false});
  if(z.kind==='entry')w.start={x:z.cx-210,y:z.floor-56};
  // Optional catwalks add height and combat routes inside larger halls.
  if(LH.placeSection)LH.placeSection(w,z);else if(hh>=320&&ww>=544){let x=z.bounds.x+48;w.platforms.push({x,y:z.floor-96,w:160,h:15});w.platforms.push({x:z.bounds.x+ww-220,y:z.floor-192,w:172,h:15});if(ww>640)w.platforms.push({x:z.cx-70,y:z.floor-288,w:160,h:15});}
 }
 for(let z of cells.values()){
  if(z.links.R){let b=zones[z.links.R],ch=pick(r,[160,192,224]);carve(z.cx,z.floor-ch,b.cx-z.cx,ch,'corridor');}
  if(z.links.D){let b=zones[z.links.D],sx=z.baseX-160;carve(sx,z.floor-96,320,b.floor-z.floor+96,'shaft');let shaft={x:sx,y:z.floor,w:320,h:b.floor-z.floor,upper:z.id,lower:b.id,steps:[]};
   for(let y=b.floor-96,n=0;y>z.floor;y-=96,n++){let p={x:sx+(n%2?128:24),y,w:168,h:14,shaft:true};w.platforms.push(p);shaft.steps.push(p);}
   let bridge={x:sx,y:z.floor,w:320,h:12,bridge:true};w.platforms.push(bridge);shaft.steps.push(bridge);w.shafts.push(shaft);
  }
 }
 LH.finishDistrict?.(w,zones,depth,biome,carve);
 // Extract solid top surfaces. These also anchor bots, lamps and pickups.
 for(let ty=1;ty<w.rows;ty++){let run=-1;for(let tx=0;tx<=w.cols;tx++){let top=tx<w.cols&&w.tiles[ty*w.cols+tx]===1&&w.tiles[(ty-1)*w.cols+tx]===0;if(top&&run<0)run=tx;if(!top&&run>=0){w.surfaces.push({x:run*T,y:ty*T,w:(tx-run)*T,h:32,ground:true});run=-1;}}}
 w.surfaces.push(...w.platforms);
 w.features.push({id:'entry-armory',kind:'armory',x:w.start.x+125,y:w.start.y+56,lootTaken:false,activated:false});let caches=w.features.filter(f=>f.kind==='cache');for(let i=0;i<caches.length;i++)if(i%2===0)caches[i].kind='armory';
 for(let z of cells.values()){
  let rr=rng(z.seed+73);if(['entry','med','cache','story','skillWall','skillParry'].includes(z.kind))continue;let n=z.kind==='boss'?1:(z.routeRisk==='sheltered'?2:3)+Math.floor(rr()*2)+Math.min(2,Math.floor(depth*.35));if(z.kind!=='boss')n=Math.min(n,Math.max(2,Math.floor((z.bounds.w-140)/100)),z.links.U?2:5);for(let i=0;i<n;i++){let ex=z.kind==='boss'?z.cx-100:z.links.U?(i?z.bounds.x+z.bounds.w-65:z.bounds.x+65):z.bounds.x+70+(i+.5)*(z.bounds.w-140)/n+between(rr,-16,16);let pad=w.surfaces.findIndex(p=>Math.abs(p.y-z.floor)<1&&ex>=p.x+15&&ex<=p.x+p.w-15);if(pad<0){ex=z.feature.x;pad=w.surfaces.findIndex(p=>Math.abs(p.y-z.floor)<1&&ex>=p.x&&ex<=p.x+p.w);}if(pad<0)continue;let types=LH.enemyPool(biome,depth);w.spawns.push({x:ex,pad,zone:z.id,type:z.kind==='boss'?'boss':pick(rr,types),elite:z.kind==='elite'});}
  if(z.kind!=='boss'&&z.routeRisk!=='sheltered'&&rr()<.3){let hx=z.bounds.x+48;if(!w.shafts.some(s=>Math.abs(s.y-z.floor)<2&&hx<s.x+s.w&&hx+80>s.x))w.hazards.push({x:hx,y:z.floor,w:80,phase:rr()*3.5,period:3.5});}
 }
 return{seed:seed>>>0,depth,biome,zones,start,current:start,relays:0,exitIds:[exitA.id,...(exitB?[exitB.id]:[])],relayIds:[ra.id,rb.id],size:count,world:w,explored:new Set(),features:w.features};
}
function validateWorld(d){const w=d.world,errors=[],seen=new Set(),queue=[];let sx=Math.floor((w.start.x+15)/T),sy=Math.floor((w.start.y+28)/T);queue.push([sx,sy]);seen.add(sy*w.cols+sx);
 // Player-sized clearance flood, not just connectivity of zero-sized points.
 while(queue.length){let[x,y]=queue.pop();for(let[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){let nx=x+dx,ny=y+dy,key=ny*w.cols+nx;if(nx<1||ny<1||nx>=w.cols-1||ny>=w.rows-1||seen.has(key))continue;if(!bodyBlocked(w,{x:nx*T+1,y:ny*T-24,w:30,h:56})){seen.add(key);queue.push([nx,ny]);}}}
 for(let f of w.features){if(f.skill)continue;let fx=Math.floor(f.x/T),fy=Math.floor((f.y-28)/T);if(!seen.has(fy*w.cols+fx))errors.push('Feature unreachable: '+f.id);}
 if(Object.keys(distances(d.zones,d.start)).length!==d.size)errors.push('Disconnected topology');
 for(let s of w.shafts){let ps=[{x:s.x,y:s.y+s.h,w:s.w,h:1},...s.steps];for(let i=1;i<ps.length;i++)if(ps[i-1].y-ps[i].y>100)errors.push('Unsafe shaft rise');}
 if(bodyBlocked(w,{...w.start,w:30,h:56}))errors.push('Spawn in wall');return errors;
}
function costFor(s,rank){return Math.round(s.cost*(1+rank*.18+rank*rank*.012));}
function powerRank(save,id){const u=systems.find(u=>u.id===id);return (save.systems[id]||0)/(u?.steps||1);}
function abilityTuning(id,level){let n=clamp(level,1,5)-1;return id==='dodge'?{inv:.12+n*.02}:id==='parry'?{window:.12+n*.02,cool:1.3-n*.05,riposte:1.2+n*.075}:id==='wallJump'?{slide:185-n*15,recovery:.28-n*.02}:id==='airDash'?{penalty:1.25-n*.0625}:{damage:34+n*6,radius:125+n*5,cool:4-n*.25};}
function abilitySummary(id,level){if(level<=0)return'Not learned';const t=abilityTuning(id,level);return id==='dodge'?`${Math.round(t.inv*1000)} ms dodge protection`:id==='parry'?`${Math.round(t.window*1000)} ms guard / ${t.riposte.toFixed(2)}× riposte`:id==='wallJump'?`${t.slide} max wall-slide speed / ${t.recovery.toFixed(2)}s kick recovery`:id==='airDash'?`${Math.round((t.penalty-1)*100)}% extra air-dash cooldown`:`${t.damage} impact damage / ${t.radius} radius / ${t.cool.toFixed(2)}s cooldown`;}
function cleanSave(raw,legacy){
 let base={version:6,archives:[],bank:0,spent:0,systems:{},abilities:{},unlockedBuilds:['vanguard'],wins:[],difficulty:0,storySeen:false,runs:0,best:0,build:'vanguard'},s=raw||{};
 if(!raw&&legacy){s={bank:legacy.bank,runs:legacy.runs,best:legacy.best,systems:{},version:2};['damage','health','haste','speed'].forEach((id,i)=>s.systems[id]=legacy.upgrades?.[i]||0);}
 const migrating=!!(raw||legacy)&&Number(s.version||0)<4;
 base.bank=Number.isFinite(s.bank)?Math.max(0,Math.floor(s.bank)):0;base.runs=Number.isFinite(s.runs)?Math.max(0,Math.floor(s.runs)):0;base.best=Math.max(0,Math.min(10,Number(s.best)||0));let historical=0;
 for(let u of systems){let oldRank=clamp(Math.floor(Number(s.systems?.[u.id])||0),0,migrating?u.legacyMax:u.max);base.systems[u.id]=migrating?oldRank*u.steps:oldRank;if(migrating){for(let i=0;i<oldRank;i++)historical+=Math.round(u.legacyCost*(1+i*.65));}else for(let i=0;i<oldRank;i++)historical+=costFor(u,i);}
 for(let a of abilities){let value=s.abilities?.[a.id];base.abilities[a.id]=value===true?a.max:clamp(Math.floor(Number(value)||0),0,a.max);if(migrating){if(base.abilities[a.id])historical+=a.cost;}else for(let i=0;i<base.abilities[a.id];i++)historical+=costFor(a,i);}
 // Keep actual lifetime spend during conversion: new rank prices must not unlock tiers for free.
 base.spent=Number.isFinite(s.spent)?Math.max(0,Math.floor(s.spent)):historical;
 base.wins=[...new Set((Array.isArray(s.wins)?s.wins:[]).filter(n=>Number.isInteger(n)&&n>=0&&n<difficulties.length))];
 base.difficulty=difficultyUnlocked(base,Number(s.difficulty))?Number(s.difficulty):0;
 base.unlockedBuilds=builds.filter(b=>buildAvailable(base,b)).map(b=>b.id);base.archives=[...new Set((Array.isArray(s.archives)?s.archives:[]).filter(id=>typeof id==='string'&&/^[a-z]+:[01]$/.test(id)))];base.storySeen=s.storySeen===true;if(builds.some(b=>b.id===s.build&&buildAvailable(base,b)))base.build=s.build;return base;
}
return{W,H,FLOOR,GRAVITY,JUMP,MIN_SPEED,T,COLS,ROWS,CELL_W,CELL_H,MARGIN,rng,pick,between,clamp,builds,systems,items,biomes,tiers,abilities,weapons,bossAt,defaultWeapon,buildAvailable,difficulties,difficultyUnlocked,penetrationRetention,computeReward,biomeRoutes,generateDistrict,distances,validateWorld,solidAt,bodyBlocked,moveBody,lineClear,laserEnd,costFor,powerRank,abilityTuning,abilitySummary,cleanSave};
})();
if(typeof module!=='undefined')module.exports=LH;

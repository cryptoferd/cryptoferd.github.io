'use strict';
// All scenery is authored in canvas coordinates. No photographed/panoramic image is stretched into the playfield.
const LHStageArt=(()=>{
 const palettes={water:['#0a1728','#173448','#4a9eaa','#e3b26d'],forge:['#170f22','#3b263b','#d46b54','#ffc17b'],neon:['#110f29','#2e274b','#ba72a3','#61dbc4'],rail:['#0a1429','#263a52','#6aa1bd','#e4b976'],reactor:['#0b1925','#294345','#8bbc6b','#bfeaa3'],lab:['#10162c','#323a52','#b190b5','#92d6cd'],garden:['#101b29','#29434a','#659c80','#becc8a'],furnace:['#201226','#452a3c','#ca7d66','#ffc08b'],archive:['#0e132a','#2a354f','#787fb6','#72b8d2'],harbor:['#0d192b','#2a3c50','#608fa8','#d0b38b'],bunker:['#141826','#353b48','#8f827e','#d38471'],ice:['#101e35','#2f4b62','#7fb4c5','#b0deec'],space:['#0c1029','#252b4b','#626caa','#b7c9db'],crypt:['#141329','#2b3046','#728f91','#d0ad78'],citadel:['#16152d','#36334d','#a39d9a','#d6bf85'],storm:['#11182e','#293953','#7e9cac','#97dce2'],spire:['#17142e','#37324d','#96849c','#dfc898']};
 let cache=null;
 const paintings={};if(typeof Image!=='undefined')for(const name of ['industrial','neon','cathedral']){const img=new Image();img.onload=()=>{cache=null;};img.src='assets/'+name+'-v017.png';paintings[name]=img;}
 const artFamily=f=>['neon','rail','harbor'].includes(f)?'neon':['citadel','spire','space','archive','lab','reactor','storm'].includes(f)?'cathedral':'industrial';
 const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
 function palette(){return palettes[LH.biomes[G.district?.biome||'sink'].family]||palettes.water;}
 function layer(mid,p,seed){const cn=document.createElement('canvas');cn.width=1600;cn.height=720;const c=cn.getContext('2d');if(!c?.fillRect)return null;const fill=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h);},line=(x,y,tx,ty,col,width=1)=>{c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.stroke();};
 const family=LH.biomes[G.district?.biome||'sink'].family;
 if(!mid){const gr=c.createLinearGradient(0,0,0,720);gr.addColorStop(0,p[0]);gr.addColorStop(.62,p[1]);gr.addColorStop(1,p[0]);c.fillStyle=gr;c.fillRect(0,0,1600,720);}
 for(let i=-1;i<15;i++){const xx=i*128+hash(i+seed)*24,h=130+hash(i*3+seed)*290,yy=mid?600-h:470-h,col=mid?p[1]+'8c':p[0]+'b8';fill(xx,yy,mid?76:105,h+300,col);line(xx+3,yy+5,xx+3,710,p[2]+(mid?'20':'0c'),2);
  if(['citadel','spire','archive','crypt'].includes(family)){c.strokeStyle=p[2]+'20';c.lineWidth=mid?3:1;c.beginPath();c.moveTo(xx+9,yy+190);c.lineTo(xx+9,yy+70);c.quadraticCurveTo(xx+37,yy+12,xx+66,yy+70);c.lineTo(xx+66,yy+190);c.stroke();for(let k=0;k<5;k++)fill(xx+20,yy+95+k*17,mid?36:50,2,p[2]+'14');}
  else if(['lab','ice','reactor'].includes(family)){fill(xx+16,yy+42,42,180,p[2]+'13');fill(xx+20,yy+46,2,167,p[2]+'32');for(let k=0;k<4;k++)fill(xx+17,yy+50+k*43,40,3,p[0]);line(xx+34,yy+20,xx+34,yy+43,p[2]+'28',3);}
  else{for(let k=0;k<8;k++)if(hash(i*19+k+seed)>.48){fill(xx+14+(k%3)*21,yy+28+Math.floor(k/3)*36,5,mid?12:5,p[3]+(mid?'40':'22'));}for(let k=0;k<3;k++)line(xx+11+k*18,yy+15,xx+11+k*18,710,p[0]+'66',mid?3:1);}
  if(mid&&i%3===0){line(xx,yy+30,xx+110,yy+60,p[2]+'1c',3);line(xx+100,yy+60,xx+100,yy+150,p[2]+'1c',2);}
 }
 if(!mid){const img=paintings[artFamily(family)];if(img?.complete&&img.naturalWidth){const scale=Math.max(1600/img.naturalWidth,720/img.naturalHeight),sw=1600/scale,sh=720/scale;c.save();c.globalAlpha=.70;c.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)/2,sw,sh,0,0,1600,720);c.globalAlpha=1;fill(0,0,1600,720,p[0]+'30');c.restore();}}
 if(mid){for(let i=0;i<6;i++){const x=i*310+50,y=120+hash(i+seed)*260;line(x,y,x+300,y+18,p[0]+'b0',5);line(x,y+3,x+300,y+21,p[2]+'18',1);c.strokeStyle=p[2]+'16';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+140,y+160,x+300,y+18);c.stroke();}
  for(let i=0;i<9;i++){const x=50+i*190,y=180+hash(i+seed)*200;const fog=c.createRadialGradient(x,y,1,x,y,145);fog.addColorStop(0,p[2]+'14');fog.addColorStop(1,p[2]+'00');c.fillStyle=fog;c.fillRect(x-145,y-145,290,290);}
 }
 return cn;}
 function backdrop(){const b=LH.biomes[G.district?.biome||'sink'],seed=G.district?.seed||37,p=palette();if(!cache||cache.biome!==b||cache.seed!==seed){cache={biome:b,seed,far:layer(false,p,seed%997),mid:layer(true,p,seed%997)};}
 R.rect(0,0,W,H,p[0]);for(const [cn,speed,alpha]of[[cache.far,.035,1],[cache.mid,.09,.65]])if(cn){const x=cn===cache.far?Math.min(320,(G.camera?.x||0)*.025):((G.camera?.x||0)*speed)%1600,dy=-((G.camera?.y||0)*.018)%30;ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(cn,-x,dy);ctx.drawImage(cn,1600-x,dy);ctx.restore();}
 // Sparse drifting motes, always behind terrain and enemies.
 for(let i=0;i<18;i++){const x=(hash(i+seed%37)*W+Math.sin(G.clock*.14+i)*12+W)%W,y=(hash(i+137)*H-G.clock*(3+hash(i)*8)%H+H)%H;R.rect(x,y,1.5,1.5,p[2]+'36');}
 }
 let tiles=new Map(),tileBiome=null;
 function tile(b,mask,v){if(tileBiome!==b){tileBiome=b;tiles.clear();}let key=mask*4+v;if(tiles.has(key))return tiles.get(key);const cn=document.createElement('canvas');cn.width=cn.height=LH.T;const c=cn.getContext('2d');if(!c?.fillRect)return null;const p=palettes[b.family]||palettes.water,size=LH.T,fill=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 fill(0,0,size,size,'#101525');fill(0,0,size,size,p[0]+'66');
 // Mineral grit and occasional seams; avoid a checkerboard of brightly outlined blocks.
 for(let i=0;i<9;i++)fill(hash(i+v*27)*size,hash(i*11+v)*size,1+i%2,1,i%3?p[1]+'30':'#080e1c66');if(v===2){fill(0,17,13,1,'#25304433');fill(12,18,1,14,'#25304433');}
 if(mask&1){fill(0,0,size,3,'#626d74');fill(0,3,size,4,'#343e51');fill(0,7,size,3,'#070f20');for(let i=0;i<4;i++)fill(i*8+v,1,4,1,p[3]+'55');fill(3+v*5,4,3,2,'#0b1527');if(v===1){fill(8,13,17,1,'#3b435044');fill(8,14,1,6,'#3b435033');}}
 if(mask&2){fill(0,size-4,size,4,'#0b1020');fill(v*6,size-6,5,3,'#0b1020');}if(mask&4){fill(0,0,3,size,'#30364b');fill(3,0,3,size,'#131c2e');}if(mask&8){fill(size-3,0,3,size,'#30364b');fill(size-6,0,3,size,'#131c2e');}tiles.set(key,cn);return cn;}
 function platform(p){const b=LH.biomes[G.district?.biome||'sink'],pal=palette(),x=p.x,y=p.y;R.rect(x-1,y,p.w+2,3,'#8b9690');R.rect(x,y+3,p.w,4,'#4f5c63');R.rect(x,y+7,p.w,7,'#1c293d');R.rect(x,y+13,p.w,3,'#080f20');for(let i=12;i<p.w-8;i+=38){R.rect(x+i,y+5,10,1,pal[3]+'66');R.rect(x+i+3,y+11,3,2,'#485260');}
 // Hanging brackets are thin structural details, well below the walkable lip.
 if(!p.ground&&p.w>100){for(let sx of[x+12,x+p.w-30]){R.line(sx,y+16,sx+13,y+30,'#253246',3);R.line(sx+13,y+30,sx+26,y+16,'#253246',3);}}}
 function rooms(){const p=palette();for(const b of G.world.openRects){if(b.kind!=='chamber'||!inView(b))continue;const x=b.x,y=b.y,w=b.w,h=b.h;
 // Wall fixtures occupy the back plane; no huge props are painted over the player.
 for(let i=80;i<w-60;i+=200){R.rect(x+i,y+35,70,Math.min(130,h-100),p[1]+'38');R.line(x+i,y+35,x+i+70,y+35,p[2]+'24',1);for(let k=0;k<5;k++)R.line(x+i+10,y+48+k*12,x+i+59,y+48+k*12,p[0]+'99',2);R.line(x+i+35,y+20,x+i+35,y+35,p[2]+'25',2);}
 const cx=x+w*.5;R.rect(cx-24,y+12,48,5,'#303d50');R.line(cx-18,y+18,cx+18,y+18,p[3]+'aa',2);ctx.fillStyle=p[3]+'06';ctx.beginPath();ctx.moveTo(cx-18,y+22);ctx.lineTo(cx-95,y+h);ctx.lineTo(cx+95,y+h);ctx.lineTo(cx+18,y+22);ctx.fill();
 }}
 return{backdrop,tile,platform,rooms,artFamily,get tileCount(){return tiles.size;}};
})();
drawDistrictBackdrop=LHStageArt.backdrop;
SeraphArt.tile=LHStageArt.tile;
drawPlatform=LHStageArt.platform;

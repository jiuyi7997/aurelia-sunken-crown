// AURELIA — The Sunken Crown. A complete offline open-world adventure:
// walk or drive one hand-built continent (town, forest, lake, snow peak,
// desert, harbor, castle, windmill fields), follow a five-quest main story
// with a golden route guide and live minimap, meet NPCs, collect coins and
// Sun Shards, and watch day turn to night over the whole map.
// Canvas 2.5D, keyboard + mouse, synthesized audio, zero network requests.
'use strict';
const cvs = document.getElementById('game');
const ctx = cvs.getContext('2d');
const VW = 1280, VH = 800;
const WD = AURELIA_WORLD;
const params = new URLSearchParams(location.search);
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const lerp = (a,b,t)=>a+(b-a)*t;
const dist = (ax,ay,bx,by)=>Math.hypot(ax-bx,ay-by);

const S = {
  screen:'title',            // title | play | pause | help | win
  t:0, playTime:0,
  px:1020, py:1520, dir:1, face:Math.PI/2, walkPh:0, moving:false, sprinting:false,
  inVehicle:false, vx:1285, vy:1565, vAngle:-0.5, vSpeed:0,
  camX:1020, camY:1400, zoom:1,
  quest:0, shardsTaken:[false,false,false], coins:0, coinList:WD.coins.map(c=>({...c})),
  dayT:0.36,                 // 0 dawn .. 0.5 noon .. 1 midnight-ish cycle
  raining:false, beaconLit:false, crown:false,
  toast:'', toastT:0, banner:'', bannerT:0, region:'Emberfall Town',
  clickTarget:null, waypoint:null, particles:[], floaters:[], birds:[],
  npcs:WD.npcs.map(n=>({...n,ax:n.x,ay:n.y,ph:Math.random()*6.28,dir:1,bubble:0})),
  stats:{walked:0,driven:0,talked:0},
  muted:false, started:false,
};
const keys = {};
let mouse = {x:VW/2,y:VH/2,down:false};

function toast(msg){ S.toast=msg; S.toastT=4.2; }
function banner(msg){ S.banner=msg; S.bannerT=3.4; }
function floater(x,y,text,color){ S.floaters.push({x,y,text,color:color||'#ffd76a',t:0}); }
function burst(x,y,color,n,spread){
  for(let i=0;i<(n||18);i++){ const a=Math.random()*6.28, sp=(spread||90)*(0.3+Math.random());
    S.particles.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-40,t:0,life:0.7+Math.random()*0.7,color,r:2+Math.random()*3}); }
}

// ---------- terrain (pre-rendered once, then blitted) ----------
const terrain = document.createElement('canvas'); terrain.width=WD.W; terrain.height=WD.H;
(function paintTerrain(){
  const g = terrain.getContext('2d');
  const base = g.createLinearGradient(0,0,WD.W,WD.H);
  base.addColorStop(0,'#5da85c'); base.addColorStop(0.45,'#6fb45e'); base.addColorStop(0.75,'#8fbc5f'); base.addColorStop(1,'#c9b06a');
  g.fillStyle=base; g.fillRect(0,0,WD.W,WD.H);
  // meadow mottling
  let seed=99; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; };
  for(let i=0;i<2600;i++){ g.fillStyle=`rgba(${40+rnd()*60|0},${120+rnd()*70|0},${50+rnd()*40|0},0.16)`;
    g.beginPath(); g.ellipse(rnd()*WD.W,rnd()*WD.H,20+rnd()*90,12+rnd()*50,rnd()*3,0,6.29); g.fill(); }
  // forest floor
  let rg=g.createRadialGradient(620,640,60,620,640,600);
  rg.addColorStop(0,'rgba(24,84,44,0.85)'); rg.addColorStop(1,'rgba(24,84,44,0)');
  g.fillStyle=rg; g.fillRect(0,0,1400,1400);
  for(let i=0;i<900;i++){ const x=60+rnd()*1150,y=90+rnd()*1120;
    const dx=(x-620)/560, dy=(y-640)/480; if(dx*dx+dy*dy>1) continue;
    g.fillStyle=`rgba(${18+rnd()*30|0},${74+rnd()*46|0},${34+rnd()*26|0},0.5)`;
    g.beginPath(); g.arc(x,y,13+rnd()*26,0,6.29); g.fill(); }
  // snow north
  const snow=g.createLinearGradient(0,0,0,760);
  snow.addColorStop(0,'rgba(244,250,255,0.98)'); snow.addColorStop(0.75,'rgba(226,240,250,0.85)'); snow.addColorStop(1,'rgba(226,240,250,0)');
  g.fillStyle=snow; g.beginPath(); g.moveTo(0,0); g.lineTo(WD.W,0); g.lineTo(WD.W,300);
  for(let x=WD.W;x>=0;x-=170) g.lineTo(x, 560-Math.abs(x-1720)*0.12 + Math.sin(x*0.01)*36);
  g.closePath(); g.fill();
  // desert
  rg=g.createRadialGradient(2720,1860,80,2720,1860,700);
  rg.addColorStop(0,'rgba(242,205,120,0.98)'); rg.addColorStop(0.8,'rgba(232,186,102,0.9)'); rg.addColorStop(1,'rgba(232,186,102,0)');
  g.fillStyle=rg; g.fillRect(1950,1100,1450,1400);
  g.strokeStyle='rgba(198,150,70,0.35)'; g.lineWidth=5;
  for(let i=0;i<46;i++){ const x=2150+rnd()*1150,y=1300+rnd()*1050; if(!WD.inDesert(x,y))continue;
    g.beginPath(); g.arc(x,y,40+rnd()*90,Math.PI*1.05,Math.PI*1.75); g.stroke(); }
  // farmland stripes (windmill fields)
  g.save(); g.beginPath(); g.ellipse(1480,1920,470,330,-0.16,0,6.29); g.clip();
  g.translate(1480,1900); g.rotate(-0.16);
  const crops=['#d9b84a','#9cc24e','#c98f3d','#7fb84e','#e3c766'];
  for(let i=0;i<9;i++){ g.fillStyle=crops[i%5]; g.globalAlpha=0.75; g.fillRect(-430+i*96,-300,88,600); }
  g.restore(); g.globalAlpha=1;
  // coast + sea (south-west)
  const sea=g.createLinearGradient(0,1750,900,2500);
  sea.addColorStop(0,'rgba(64,164,214,0)'); sea.addColorStop(0.55,'rgba(46,140,205,0.85)'); sea.addColorStop(1,'rgba(24,96,170,0.98)');
  g.fillStyle=sea; g.beginPath(); g.moveTo(0,2500); g.lineTo(0,2050);
  g.bezierCurveTo(300,2150,520,2260,900,2500); g.closePath(); g.fill();
  g.strokeStyle='rgba(240,220,170,0.9)'; g.lineWidth=26;
  g.beginPath(); g.moveTo(0,2040); g.bezierCurveTo(300,2140,520,2250,900,2490); g.stroke();
  // Mirror Lake
  g.fillStyle='#e8d9a8'; g.beginPath(); g.ellipse(2480,640,492,322,0,0,6.29); g.fill();
  const lake=g.createRadialGradient(2380,540,60,2480,640,520);
  lake.addColorStop(0,'#8fe3ff'); lake.addColorStop(0.55,'#3fa9dd'); lake.addColorStop(1,'#1f6fb8');
  g.fillStyle=lake; g.beginPath(); g.ellipse(2480,640,468,298,0,0,6.29); g.fill();
  g.strokeStyle='rgba(255,255,255,0.35)'; g.lineWidth=3;
  for(let i=0;i<26;i++){ const x=2100+rnd()*760,y=400+rnd()*480; if(!WD.inLake(x,y))continue;
    g.beginPath(); g.arc(x,y,16+rnd()*36,0.2,2.4); g.stroke(); }
  // river from lake to fields
  g.strokeStyle='rgba(63,169,221,0.8)'; g.lineCap='round';
  g.lineWidth=34; g.beginPath(); g.moveTo(2320,900); g.bezierCurveTo(2150,1250,1980,1500,1850,1900); g.stroke();
  g.lineWidth=16; g.strokeStyle='rgba(143,227,255,0.7)';
  g.beginPath(); g.moveTo(2320,900); g.bezierCurveTo(2150,1250,1980,1500,1850,1900); g.stroke();
  // town + castle plazas
  for (const [x,y,r] of [[1020,1400,215],[1680,1140,190],[430,1980,150]]){
    g.fillStyle='#d9c49a'; g.beginPath(); g.ellipse(x,y,r,r*0.72,0,0,6.29); g.fill();
    g.strokeStyle='rgba(150,120,80,0.5)'; g.lineWidth=3;
    for(let k=1;k<4;k++){ g.beginPath(); g.ellipse(x,y,r*k/4,r*0.72*k/4,0,0,6.29); g.stroke(); }
  }
  // roads
  for (const pass of [[64,'rgba(120,92,58,0.55)'],[48,'#cbb083'],[38,'#dcc294']]){
    g.lineWidth=pass[0]; g.strokeStyle=pass[1]; g.lineJoin='round'; g.lineCap='round';
    for (const road of WD.roads){ g.beginPath(); road.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y)); g.stroke(); }
  }
  g.fillStyle='rgba(140,112,72,0.55)';
  for (const road of WD.roads) for(let i=0;i<road.length-1;i++){
    const [ax,ay]=road[i],[bx,by]=road[i+1],len=Math.hypot(bx-ax,by-ay);
    for(let d=24;d<len;d+=46){ const t=d/len; g.beginPath();
      g.ellipse(ax+(bx-ax)*t+(rnd()-0.5)*22, ay+(by-ay)*t+(rnd()-0.5)*22, 7+rnd()*6,5+rnd()*4,rnd()*3,0,6.29); g.fill(); }
  }
  // world edge vignette rocks border hint
  g.strokeStyle='rgba(30,50,40,0.35)'; g.lineWidth=90; g.strokeRect(0,0,WD.W,WD.H);
})();

// ---------- helpers ----------
function questTarget(){ return S.quest<WD.quests.length ? WD.quests[S.quest].target(S) : null; }
function playerPos(){ return S.inVehicle ? {x:S.vx,y:S.vy} : {x:S.px,y:S.py}; }
function regionAt(x,y){
  let best=null,bd=1e9;
  for (const lm of WD.landmarks){ const d=dist(x,y,lm.x,lm.y); if(d<bd){bd=d;best=lm;} }
  return bd<520 ? best.name : 'The Wilds of Aurelia';
}
function blocked(x,y){
  if (x<60||y<70||x>WD.W-60||y>WD.H-60) return true;
  const dx=(x-2480)/455, dy=(y-640)/285; if (dx*dx+dy*dy<1) return true;   // lake
  for (const h of WD.houses) if (Math.abs(x-h.x)<h.w*0.52 && y>h.y-h.h*0.9 && y<h.y+16) return true;
  if (Math.abs(x-1680)<150 && y>940 && y<1130) return true;                 // castle keep
  if (dist(x,y,2680,1800)<44) return true;                                   // obelisk
  if (dist(x,y,1720,360)<120) return true;                                   // peak
  return false;
}
function tryMove(nx,ny){
  const p=playerPos();
  if (!blocked(nx,p.y)) { if(S.inVehicle)S.vx=nx; else S.px=nx; }
  if (!blocked(playerPos().x,ny)) { if(S.inVehicle)S.vy=ny; else S.py=ny; }
}
function completeQuest(){
  const q=WD.quests[S.quest];
  S.coins+=q.reward; floater(playerPos().x,playerPos().y-70,'+'+q.reward+' coins','#ffd76a');
  burst(playerPos().x,playerPos().y-30,'#ffd76a',30,140);
  S.quest++;
  if (S.quest>=WD.quests.length){ S.screen='win'; S.crown=true; AureliaAudio.fanfare(); }
  else { banner('Quest complete — '+q.title); toast('New quest: '+WD.quests[S.quest].text); AureliaAudio.quest(); }
}

// ---------- simulation ----------
function update(dt){
  S.t+=dt;
  if (S.toastT>0)S.toastT-=dt;
  if (S.bannerT>0)S.bannerT-=dt;
  for (const p of S.particles){ p.t+=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=160*dt; }
  S.particles=S.particles.filter(p=>p.t<p.life);
  for (const f of S.floaters){ f.t+=dt; f.y-=34*dt; }
  S.floaters=S.floaters.filter(f=>f.t<2.2);
  // NPCs amble around their anchors
  for (const n of S.npcs){
    n.ph+=dt*0.35;
    const nx=n.ax+Math.sin(n.ph)*46, ny=n.ay+Math.cos(n.ph*0.8)*26;
    n.dir = nx>=n.x?1:-1; n.x=nx; n.y=ny;
    if (n.bubble>0)n.bubble-=dt;
  }
  if (S.screen!=='play') return;
  S.playTime+=dt;
  S.dayT=(S.dayT+dt/240)%1;                       // full day ≈ 4 minutes
  if (Math.random()<dt*0.06 && S.dayT>0.08 && S.dayT<0.62) AureliaAudio.bird();
  if (Math.random()<dt*0.25) S.birds.push({x:S.camX-760,y:S.camY-320+Math.random()*260,vx:60+Math.random()*50,ph:Math.random()*6});
  for (const b of S.birds){ b.x+=b.vx*dt; b.y+=Math.sin(S.t*2+b.ph)*14*dt; }
  S.birds=S.birds.filter(b=>b.x<S.camX+900);

  let mx=0,my=0;
  if (keys['arrowleft']||keys['a'])mx-=1;
  if (keys['arrowright']||keys['d'])mx+=1;
  if (keys['arrowup']||keys['w'])my-=1;
  if (keys['arrowdown']||keys['s'])my+=1;
  const p=playerPos();
  if (!mx&&!my&&S.clickTarget){
    const d=dist(p.x,p.y,S.clickTarget.x,S.clickTarget.y);
    if (d<16) S.clickTarget=null;
    else { mx=(S.clickTarget.x-p.x)/d; my=(S.clickTarget.y-p.y)/d; }
  } else if (mx||my) S.clickTarget=null;

  S.sprinting=!!keys['shift'];
  const onRoad=WD.distToRoads(p.x,p.y)<34;
  let speed=S.inVehicle?455:(S.sprinting?315:212);
  if (!onRoad&&!S.inVehicle) speed*=0.92;
  if (WD.inDesert(p.x,p.y)&&!S.inVehicle) speed*=0.85;
  S.moving=!!(mx||my);
  if (S.moving){
    const L=Math.hypot(mx,my); mx/=L; my/=L;
    S.face=Math.atan2(my,mx); if (mx)S.dir=mx>0?1:-1;
    S.walkPh+=dt*(S.inVehicle?2:(S.sprinting?13:9.5));
    const ox=p.x,oy=p.y;
    tryMove(p.x+mx*speed*dt,p.y+my*speed*dt);
    const q=playerPos(), moved=dist(ox,oy,q.x,q.y);
    if (S.inVehicle){ S.stats.driven+=moved; S.vAngle=S.face;
      if (Math.random()<dt*22) S.particles.push({x:q.x-Math.cos(S.face)*44,y:q.y-Math.sin(S.face)*20+14,vx:-mx*40,vy:-18,t:0,life:0.8,color:'rgba(220,200,160,0.8)',r:5+Math.random()*6});
    } else S.stats.walked+=moved;
    S.vSpeed=lerp(S.vSpeed,S.inVehicle?speed:0,dt*4);
  } else S.vSpeed=lerp(S.vSpeed,0,dt*5);
  AureliaAudio.setHum(S.inVehicle&&S.moving, clamp(S.vSpeed/455,0,1));
  if (!S.inVehicle){ /* rover stays parked where left */ }
  else { S.px=S.vx; S.py=S.vy; }

  // pickups
  const pp=playerPos();
  for (const c of S.coinList) if(!c.taken&&dist(pp.x,pp.y,c.x,c.y)<40){
    c.taken=true; S.coins+=5; floater(c.x,c.y-24,'+5','#ffe27a'); burst(c.x,c.y,'#ffd76a',10,70); AureliaAudio.coin();
  }
  if (S.quest===1) WD.shards.forEach((sh,i)=>{
    if(!S.shardsTaken[i]&&dist(pp.x,pp.y,sh.x,sh.y)<52){
      S.shardsTaken[i]=true; const got=S.shardsTaken.filter(Boolean).length;
      floater(sh.x,sh.y-40,'Sun Shard '+got+' / 3','#fff3b0'); burst(sh.x,sh.y,'#ffe98a',34,150); AureliaAudio.shard();
      toast(got<3?'Sun Shard collected — '+(3-got)+' still humming in the Whisperwood':'All three Sun Shards! Carry them to Mirror Lake.');
      if (got===3) completeQuest();
    }
  });
  const region=regionAt(pp.x,pp.y);
  if (region!==S.region){ S.region=region; if(region!=='The Wilds of Aurelia') banner(region); }
  // camera
  const tx=clamp(pp.x, VW/2/S.zoom, WD.W-VW/2/S.zoom), ty=clamp(pp.y, VH/2/S.zoom, WD.H-VH/2/S.zoom);
  S.camX=lerp(S.camX,tx,1-Math.pow(0.0015,dt)); S.camY=lerp(S.camY,ty,1-Math.pow(0.0015,dt));
}

function interact(){
  if (S.screen!=='play') return;
  const p=playerPos(), tgt=questTarget();
  // vehicle first (unless a quest target is closer and also in reach)
  if (!S.inVehicle && dist(p.x,p.y,S.vx,S.vy)<92 && !(tgt&&dist(p.x,p.y,tgt.x,tgt.y)<70)){
    S.inVehicle=true; S.px=S.vx; S.py=S.vy; toast('Driving the Sunrunner — WASD to drive, E to step out. Roads are fastest.');
    AureliaAudio.enter(); burst(S.vx,S.vy,'#ffd76a',14,80); return;
  }
  if (S.inVehicle){
    // quest targets can still be triggered from the driver seat when parked beside them
    if (!(tgt&&dist(p.x,p.y,tgt.x,tgt.y)<110)){
      S.inVehicle=false; S.px=S.vx+52; S.py=S.vy+30; toast('You step out of the Sunrunner.');
      AureliaAudio.setHum(false,0); return;
    }
  }
  if (tgt && dist(p.x,p.y,tgt.x,tgt.y)<120){
    if (S.quest===0){ const mira=S.npcs[0]; mira.bubble=5; S.stats.talked++; AureliaAudio.talk();
      toast('Mira: “Three Sun Shards sleep in the Whisperwood. Take the north road.”'); completeQuest(); return; }
    if (S.quest===2){ burst(2400,850,'#8fe3ff',44,170); toast('The shrine drinks the shard-light. Somewhere south, stone wakes.'); completeQuest(); return; }
    if (S.quest===3){ S.beaconLit=true; burst(2680,1720,'#ffb454',60,220); toast('The Sunscar Obelisk blazes! Castle Aurelia will see this light.'); completeQuest(); return; }
    if (S.quest===4){ burst(1680,1160,'#f2c14e',70,240); completeQuest(); return; }
  }
  // talk to nearest NPC
  let best=null,bd=110;
  for (const n of S.npcs){ const d=dist(p.x,p.y,n.x,n.y); if(d<bd){bd=d;best=n;} }
  if (best){ best.bubble=4.5; S.stats.talked++; AureliaAudio.talk(); toast(best.name+' ('+best.role+'): “'+best.line+'”'); return; }
  if (!S.inVehicle) toast('Nothing here — follow the golden route, or press M for the world map.');
}

function resetGame(){
  S.screen='play'; S.quest=0; S.shardsTaken=[false,false,false]; S.coins=0;
  S.coinList=WD.coins.map(c=>({...c})); S.px=1020; S.py=1520; S.vx=1140; S.vy=1560;
  S.inVehicle=false; S.vx=1285; S.vy=1565; S.beaconLit=false; S.crown=false; S.dayT=0.36; S.raining=false;
  S.playTime=0; S.stats={walked:0,driven:0,talked:0}; S.region='Emberfall Town';
  S.camX=1020; S.camY=1400; banner('Emberfall Town'); toast('Speak with Elder Mira — follow the golden route.');
  AureliaAudio.setRain(false);
}

// ---------- input ----------
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase(); keys[k]=true; AureliaAudio.unlock();
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
  if (S.screen==='title'&&(k==='enter'||k===' ')){ resetGame(); return; }
  if (S.screen==='win'&&(k==='r'||k==='enter')){ resetGame(); return; }
  if (k==='p'||k==='escape'){ if(S.screen==='play')S.screen='pause'; else if(S.screen==='pause'||S.screen==='help')S.screen='play'; return; }
  if (k==='h'){ S.screen=S.screen==='help'?'play':'help'; return; }
  if (k==='m'){ S.showMap=!S.showMap; return; }
  if (k==='e'||k===' ') interact();
  if (k==='t'){ S.dayT=(S.dayT+0.25)%1; toast('Time flows on — '+timeName()+'.'); }
  if (k==='r'&&S.screen==='play'){ S.raining=!S.raining; AureliaAudio.setRain(S.raining); toast(S.raining?'Rain sweeps over Aurelia.':'The rain clears.'); }
  if (k==='f'){ S.zoom=S.zoom>1.15?0.85:1.3; toast('Camera zoom '+(S.zoom>1?'close':'wide')+'.'); }
  if (k==='q'){ const tgt=questTarget(); if(tgt){S.waypoint={x:tgt.x,y:tgt.y}; toast('Waypoint set: '+tgt.label);} }
  if (k==='n'){ S.muted=AureliaAudio.toggleMute(); toast(S.muted?'Sound off.':'Sound on.'); }
});
addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });
function canvasPos(e){ const r=cvs.getBoundingClientRect(); return {x:(e.clientX-r.left)*VW/r.width, y:(e.clientY-r.top)*VH/r.height}; }
cvs.addEventListener('pointerdown',e=>{
  AureliaAudio.unlock(); const m=canvasPos(e); mouse={...m,down:true};
  if (S.screen==='title'){ if(m.x>90&&m.x<430&&m.y>560&&m.y<640) resetGame(); return; }
  if (S.screen==='win'){ resetGame(); return; }
  if (S.screen!=='play') return;
  // minimap click = waypoint
  const mm={x:VW-252,y:18,w:234,h:172};
  if (m.x>mm.x&&m.x<mm.x+mm.w&&m.y>mm.y&&m.y<mm.y+mm.h){
    S.waypoint={x:(m.x-mm.x)/mm.w*WD.W, y:(m.y-mm.y)/mm.h*WD.H};
    toast('Waypoint pinned on the map.'); return;
  }
  S.clickTarget={x:S.camX+(m.x-VW/2)/S.zoom, y:S.camY+(m.y-VH/2)/S.zoom};
});
cvs.addEventListener('pointermove',e=>{ mouse={...canvasPos(e),down:mouse.down}; });
addEventListener('pointerup',()=>mouse.down=false);
cvs.addEventListener('wheel',e=>{ e.preventDefault(); S.zoom=clamp(S.zoom+(e.deltaY<0?0.09:-0.09),0.72,1.45); },{passive:false});
function timeName(){ const d=S.dayT; return d<0.14?'dawn':d<0.42?'morning':d<0.58?'midday':d<0.74?'golden hour':d<0.86?'dusk':'night'; }

// ---------- drawing: world ----------
function shadow(x,y,rx,ry,a){ ctx.fillStyle=`rgba(20,40,25,${a||0.28})`; ctx.beginPath(); ctx.ellipse(x+10,y+6,rx,ry,0,0,6.29); ctx.fill(); }
function drawTree(tr){
  const s=tr.s, sway=Math.sin(S.t*1.1+tr.ph)*2.2;
  shadow(tr.x,tr.y,34*s,12*s,0.3);
  ctx.fillStyle='#6b4a2f'; ctx.fillRect(tr.x-5*s,tr.y-34*s,10*s,36*s);
  const greens=[`hsl(${128+tr.hue},46%,26%)`,`hsl(${132+tr.hue},50%,34%)`,`hsl(${138+tr.hue},55%,44%)`];
  const blobs=[[-24,-52,30],[24,-54,32],[0,-84,40],[-8,-64,34],[14,-70,30]];
  blobs.forEach(([dx,dy,r],i)=>{ ctx.fillStyle=greens[i%3]; ctx.beginPath();
    ctx.arc(tr.x+dx*s+sway,tr.y+dy*s,r*s,0,6.29); ctx.fill(); });
  ctx.fillStyle='rgba(255,255,200,0.20)'; ctx.beginPath();
  ctx.arc(tr.x-12*s+sway,tr.y-88*s,17*s,0,6.29); ctx.fill();
  if (tr.hue>8){ ctx.fillStyle='#ff8fb2'; for(let i=0;i<6;i++){ ctx.beginPath();
    ctx.arc(tr.x+Math.sin(i*2.4+tr.ph)*30*s+sway,tr.y-66*s+Math.cos(i*1.9)*22*s,4.4*s,0,6.29); ctx.fill(); } }
}
function drawPine(tr){
  const s=tr.s; shadow(tr.x,tr.y,28*s,10*s,0.3);
  ctx.fillStyle='#5a4030'; ctx.fillRect(tr.x-4*s,tr.y-22*s,8*s,24*s);
  for(let i=0;i<3;i++){ const w=(44-i*11)*s, y=tr.y-(18+i*30)*s;
    ctx.fillStyle=['#1e5c46','#256e52','#2f8260'][i];
    ctx.beginPath(); ctx.moveTo(tr.x-w/2,y); ctx.lineTo(tr.x+w/2,y); ctx.lineTo(tr.x,y-44*s); ctx.closePath(); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,0.75)'; ctx.beginPath();
    ctx.moveTo(tr.x-9*s,y-30*s); ctx.lineTo(tr.x+9*s,y-30*s); ctx.lineTo(tr.x,y-44*s); ctx.closePath(); ctx.fill(); }
}
function drawHouse(h){
  const {x,y,w}=h, hh=h.h;
  shadow(x,y+8,w*0.62,16,0.32);
  ctx.fillStyle='#f3e3c2'; ctx.fillRect(x-w/2,y-hh,w,hh);
  ctx.fillStyle='rgba(160,120,80,0.35)'; ctx.fillRect(x-w/2,y-14,w,14);
  ctx.fillStyle='#8a6a45'; for(const dx of [-w/2+6,w/2-12]) ctx.fillRect(x+dx,y-hh,6,hh);
  // roof (isometric-ish prism)
  ctx.fillStyle=h.roof; ctx.beginPath();
  ctx.moveTo(x-w/2-14,y-hh); ctx.lineTo(x,y-hh-52); ctx.lineTo(x+w/2+14,y-hh); ctx.lineTo(x+w/2-8,y-hh+16);
  ctx.lineTo(x-w/2+8,y-hh+16); ctx.closePath(); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,0.22)'; ctx.beginPath();
  ctx.moveTo(x-w/2-14,y-hh); ctx.lineTo(x,y-hh-52); ctx.lineTo(x,y-hh+16); ctx.lineTo(x-w/2+8,y-hh+16); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#7a4a2a'; ctx.fillRect(x+w*0.24,y-hh-58,14,30);           // chimney
  ctx.fillStyle='rgba(255,255,255,0.5)';
  for(let i=0;i<3;i++){ const yy=y-hh-66-((S.t*16+i*17)%46); ctx.beginPath();
    ctx.arc(x+w*0.24+7+Math.sin(S.t+i)*4,yy,6+i*2.4,0,6.29); ctx.fill(); }
  ctx.fillStyle='#6b4226'; ctx.beginPath(); ctx.roundRect(x-13,y-42,26,42,11); ctx.fill();
  ctx.fillStyle='#ffd76a'; ctx.beginPath(); ctx.arc(x+7,y-21,3,0,6.29); ctx.fill();
  for(const dx of [-w*0.32,w*0.32]){ ctx.fillStyle=isNight()?'#ffd76a':'#bfe6ff';
    ctx.fillRect(x+dx-11,y-hh+16,22,22); ctx.strokeStyle='#8a6a45'; ctx.lineWidth=3; ctx.strokeRect(x+dx-11,y-hh+16,22,22);
    ctx.beginPath(); ctx.moveTo(x+dx,y-hh+16); ctx.lineTo(x+dx,y-hh+38); ctx.stroke(); }
}
function drawCastle(){
  const x=1680,y=1120; shadow(x,y+16,210,34,0.34);
  ctx.fillStyle='#cfd6e4'; ctx.fillRect(x-150,y-190,300,200);
  ctx.fillStyle='#aeb9cf'; ctx.fillRect(x-150,y-60,300,70);
  ctx.strokeStyle='rgba(90,105,135,0.5)'; ctx.lineWidth=2;
  for(let i=0;i<6;i++){ ctx.beginPath(); ctx.moveTo(x-150,y-160+i*32); ctx.lineTo(x+150,y-160+i*32); ctx.stroke(); }
  for (const dx of [-168,168]){
    ctx.fillStyle='#dde5f2'; ctx.fillRect(x+dx-42,y-300,84,310);
    ctx.fillStyle='#3e5f9e'; ctx.beginPath(); ctx.moveTo(x+dx-56,y-298); ctx.lineTo(x+dx+56,y-298); ctx.lineTo(x+dx,y-392); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#f2c14e'; ctx.beginPath(); ctx.arc(x+dx,y-396,7,0,6.29); ctx.fill();
    ctx.strokeStyle='#f2c14e'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(x+dx,y-396); ctx.lineTo(x+dx,y-436); ctx.stroke();
    const wav=Math.sin(S.t*5+dx)*5;
    ctx.fillStyle='#c0392b'; ctx.beginPath(); ctx.moveTo(x+dx,y-436); ctx.lineTo(x+dx+38,y-428+wav); ctx.lineTo(x+dx,y-418); ctx.closePath(); ctx.fill();
    ctx.fillStyle=isNight()?'#ffd76a':'#2c4a73'; ctx.beginPath(); ctx.roundRect(x+dx-11,y-262,22,36,10); ctx.fill();
  }
  ctx.fillStyle='#e8eef8'; ctx.fillRect(x-74,y-268,148,278);
  ctx.fillStyle='#3e5f9e'; ctx.beginPath(); ctx.moveTo(x-92,y-266); ctx.lineTo(x+92,y-266); ctx.lineTo(x,y-372); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#f2c14e'; ctx.beginPath(); ctx.arc(x,y-378,9,0,6.29); ctx.fill();
  ctx.fillStyle=isNight()?'#ffd76a':'#2c4a73';
  for(const dx of [-44,0,44]){ ctx.beginPath(); ctx.roundRect(x+dx-12,y-226,24,42,11); ctx.fill(); }
  // gate + banners
  ctx.fillStyle='#4a3320'; ctx.beginPath(); ctx.roundRect(x-38,y-96,76,106,34); ctx.fill();
  ctx.strokeStyle='#2c1e12'; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(x,y-96); ctx.lineTo(x,y+10); ctx.stroke();
  for(const dx of [-104,104]){ ctx.fillStyle='#7a1f2b'; ctx.fillRect(x+dx-17,y-190,34,92);
    ctx.fillStyle='#f2c14e'; ctx.font='26px Georgia'; ctx.textAlign='center'; ctx.fillText('♜',x+dx,y-140); }
  if (S.crown){ ctx.font='54px Georgia'; ctx.fillStyle='#f2c14e'; ctx.fillText('♛',x,y-420+Math.sin(S.t*2)*6); }
}
function drawLighthouse(){
  const x=330,y=2040; shadow(x,y+8,52,15,0.3);
  for(let i=0;i<5;i++){ ctx.fillStyle=i%2?'#e8eef8':'#c0392b';
    const w=54-i*6; ctx.fillRect(x-w/2,y-46-i*44,w,46); }
  ctx.fillStyle='#2c3e50'; ctx.fillRect(x-26,y-292,52,34);
  ctx.fillStyle='#ffd76a'; ctx.beginPath(); ctx.arc(x,y-275,13,0,6.29); ctx.fill();
  ctx.fillStyle='#2c3e50'; ctx.beginPath(); ctx.moveTo(x-34,y-292); ctx.lineTo(x+34,y-292); ctx.lineTo(x,y-332); ctx.closePath(); ctx.fill();
  if (isNight()||S.dayT>0.7){ const a=S.t*0.7;
    const grd=ctx.createRadialGradient(x,y-275,10,x+Math.cos(a)*420,y-275+Math.sin(a)*130,430);
    grd.addColorStop(0,'rgba(255,230,150,0.5)'); grd.addColorStop(1,'rgba(255,230,150,0)');
    ctx.fillStyle=grd; ctx.beginPath(); ctx.moveTo(x,y-275);
    ctx.lineTo(x+Math.cos(a-0.13)*450,y-275+Math.sin(a-0.13)*150);
    ctx.lineTo(x+Math.cos(a+0.13)*450,y-275+Math.sin(a+0.13)*150); ctx.closePath(); ctx.fill(); }
  // boats
  for (const [bx,by,c] of [[210,2240,'#c9553e'],[430,2320,'#3e7fc9'],[150,2380,'#e0a33e']]){
    const bob=Math.sin(S.t*1.6+bx)*4;
    ctx.fillStyle=c; ctx.beginPath(); ctx.moveTo(bx-46,by+bob); ctx.lineTo(bx+46,by+bob); ctx.lineTo(bx+28,by+22+bob); ctx.lineTo(bx-28,by+22+bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#6b4a2f'; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(bx,by+bob); ctx.lineTo(bx,by-72+bob); ctx.stroke();
    ctx.fillStyle='#fff8ea'; ctx.beginPath(); ctx.moveTo(bx,by-72+bob); ctx.lineTo(bx,by-6+bob); ctx.lineTo(bx+38,by-8+bob); ctx.closePath(); ctx.fill();
  }
}
function drawWindmill(){
  const x=1560,y=1990; shadow(x,y+10,66,17,0.3);
  ctx.fillStyle='#f0e2c4'; ctx.beginPath(); ctx.moveTo(x-44,y); ctx.lineTo(x+44,y); ctx.lineTo(x+24,y-190); ctx.lineTo(x-24,y-190); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#c9553e'; ctx.beginPath(); ctx.moveTo(x-36,y-188); ctx.lineTo(x+36,y-188); ctx.lineTo(x,y-244); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#6b4226'; ctx.beginPath(); ctx.roundRect(x-14,y-52,28,52,12); ctx.fill();
  ctx.save(); ctx.translate(x,y-196); ctx.rotate(S.t*0.55);
  for(let i=0;i<4;i++){ ctx.rotate(Math.PI/2);
    ctx.fillStyle='rgba(255,248,234,0.94)'; ctx.beginPath();
    ctx.moveTo(0,0); ctx.lineTo(16,-118); ctx.lineTo(40,-118); ctx.lineTo(12,0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#8a6a45'; ctx.lineWidth=3; ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle='#6b4226'; ctx.beginPath(); ctx.arc(x,y-196,10,0,6.29); ctx.fill();
}
function drawMountains(){
  const peaks=[[1500,470,190],[1720,360,260],[1960,480,180],[1280,540,140]];
  for (const [x,y,s] of peaks){
    shadow(x,y+14,s*0.75,20,0.3);
    ctx.fillStyle='#7d8aa5'; ctx.beginPath(); ctx.moveTo(x-s,y); ctx.lineTo(x,y-s*1.25); ctx.lineTo(x+s,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#5f6f8c'; ctx.beginPath(); ctx.moveTo(x,y-s*1.25); ctx.lineTo(x+s,y); ctx.lineTo(x,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffffff'; ctx.beginPath();
    ctx.moveTo(x-s*0.34,y-s*0.82); ctx.lineTo(x,y-s*1.25); ctx.lineTo(x+s*0.34,y-s*0.82);
    ctx.lineTo(x+s*0.16,y-s*0.92); ctx.lineTo(x,y-s*0.8); ctx.lineTo(x-s*0.18,y-s*0.94); ctx.closePath(); ctx.fill();
  }
}
function drawObelisk(){
  const x=2680,y=1800; shadow(x,y+12,74,18,0.34);
  ctx.fillStyle='#8a6a45'; ctx.beginPath(); ctx.ellipse(x,y+8,86,26,0,0,6.29); ctx.fill();
  ctx.fillStyle='#d9b878'; ctx.beginPath(); ctx.moveTo(x-34,y); ctx.lineTo(x+34,y); ctx.lineTo(x+16,y-300); ctx.lineTo(x-16,y-300); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#b8934f'; ctx.beginPath(); ctx.moveTo(x,y-300); ctx.lineTo(x+16,y-300); ctx.lineTo(x+34,y); ctx.lineTo(x,y); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#f2c14e'; ctx.beginPath(); ctx.moveTo(x-20,y-300); ctx.lineTo(x+20,y-300); ctx.lineTo(x,y-352); ctx.closePath(); ctx.fill();
  ctx.fillStyle='rgba(90,60,20,0.75)'; ctx.font='26px Georgia'; ctx.textAlign='center';
  '☀ ✦ ☾ ✦ ♜'.split(' ').forEach((ch,i)=>ctx.fillText(ch,x,y-70-i*48));
  if (S.beaconLit){
    const grd=ctx.createLinearGradient(x,y-352,x,y-980);
    grd.addColorStop(0,'rgba(255,200,90,0.85)'); grd.addColorStop(1,'rgba(255,200,90,0)');
    ctx.fillStyle=grd; ctx.beginPath(); ctx.moveTo(x-16,y-352); ctx.lineTo(x+16,y-352); ctx.lineTo(x+70,y-980); ctx.lineTo(x-70,y-980); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffe9a3'; ctx.beginPath(); ctx.arc(x,y-360,26+Math.sin(S.t*6)*5,0,6.29); ctx.fill();
  }
  // palm oasis
  for (const [px,py] of [[2540,1920],[2820,1930]]){
    ctx.strokeStyle='#7a5a35'; ctx.lineWidth=9; ctx.beginPath(); ctx.moveTo(px,py);
    ctx.quadraticCurveTo(px+14,py-70,px+30,py-118); ctx.stroke();
    ctx.strokeStyle='#2e9e5b'; ctx.lineWidth=7;
    for(let i=0;i<6;i++){ const a=-0.4-i*0.5; ctx.beginPath(); ctx.moveTo(px+30,py-118);
      ctx.quadraticCurveTo(px+30+Math.cos(a)*56,py-118+Math.sin(a)*40-22,px+30+Math.cos(a)*92,py-118+Math.sin(a)*52+18); ctx.stroke(); }
  }
  ctx.fillStyle='rgba(63,169,221,0.85)'; ctx.beginPath(); ctx.ellipse(2680,1985,130,36,0,0,6.29); ctx.fill();
}
function drawShrine(){
  const x=2400,y=880; shadow(x,y+8,84,20,0.3);
  ctx.fillStyle='#e8eef8';
  for (const dx of [-62,62]){ ctx.fillRect(x+dx-13,y-150,26,150);
    ctx.fillStyle='#c9d4e8'; ctx.fillRect(x+dx-19,y-166,38,18); ctx.fillStyle='#e8eef8'; }
  ctx.fillStyle='#c9d4e8'; ctx.fillRect(x-92,y-196,184,32);
  ctx.fillStyle='#3fa9dd'; ctx.beginPath(); ctx.moveTo(x-104,y-194); ctx.lineTo(x+104,y-194); ctx.lineTo(x,y-258); ctx.closePath(); ctx.fill();
  const glow=S.quest>=3;
  ctx.fillStyle=glow?'#ffe98a':'#8fe3ff';
  ctx.save(); ctx.translate(x,y-96+Math.sin(S.t*2)*6); ctx.rotate(S.t*0.8);
  ctx.beginPath(); ctx.moveTo(0,-34); ctx.lineTo(20,0); ctx.lineTo(0,34); ctx.lineTo(-20,0); ctx.closePath(); ctx.fill(); ctx.restore();
  if (glow){ ctx.strokeStyle='rgba(255,233,138,0.6)'; ctx.lineWidth=4;
    ctx.beginPath(); ctx.arc(x,y-96,52+Math.sin(S.t*3)*8,0,6.29); ctx.stroke(); }
}
function drawCactus(c){
  shadow(c.x,c.y,24*c.s,9*c.s,0.3); ctx.fillStyle='#2e8b57';
  ctx.beginPath(); ctx.roundRect(c.x-11*c.s,c.y-78*c.s,22*c.s,80*c.s,11*c.s); ctx.fill();
  ctx.beginPath(); ctx.roundRect(c.x-34*c.s,c.y-58*c.s,15*c.s,36*c.s,7*c.s); ctx.fill();
  ctx.beginPath(); ctx.roundRect(c.x+19*c.s,c.y-68*c.s,15*c.s,42*c.s,7*c.s); ctx.fill();
  ctx.fillStyle='#ff8fb2'; ctx.beginPath(); ctx.arc(c.x,c.y-84*c.s,7*c.s,0,6.29); ctx.fill();
}
function isNight(){ return S.dayT>0.82||S.dayT<0.05; }
function drawCharacter(x,y,color,dir,ph,moving,isPlayer){
  const bob=moving?Math.abs(Math.sin(ph))*5:Math.sin(S.t*2+x)*1.6;
  const leg=moving?Math.sin(ph)*13:0;
  shadow(x,y+4,24,9,0.36);
  ctx.strokeStyle='#3a2c22'; ctx.lineWidth=9; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(x-6,y-26-bob); ctx.lineTo(x-7+leg,y-2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x+6,y-26-bob); ctx.lineTo(x+7-leg,y-2); ctx.stroke();
  // cloak / tunic
  ctx.fillStyle=color; ctx.beginPath();
  ctx.moveTo(x-19,y-24-bob); ctx.quadraticCurveTo(x-24,y-66-bob,x-11,y-80-bob);
  ctx.lineTo(x+11,y-80-bob); ctx.quadraticCurveTo(x+24,y-66-bob,x+19,y-24-bob);
  ctx.quadraticCurveTo(x,y-14-bob,x-19,y-24-bob); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,0.18)'; ctx.beginPath();
  ctx.moveTo(x-11,y-80-bob); ctx.lineTo(x,y-80-bob); ctx.lineTo(x-4,y-22-bob); ctx.lineTo(x-19,y-24-bob);
  ctx.quadraticCurveTo(x-24,y-66-bob,x-11,y-80-bob); ctx.fill();
  ctx.fillStyle='#8a5a2a'; ctx.fillRect(x-15,y-46-bob,30,8);                 // belt
  ctx.fillStyle='#ffd76a'; ctx.fillRect(x-5,y-46-bob,10,8);
  // arms
  ctx.strokeStyle=color; ctx.lineWidth=10;
  ctx.beginPath(); ctx.moveTo(x-14,y-72-bob); ctx.lineTo(x-22*dir,y-44-bob+(moving?-leg*0.7:0)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x+14,y-72-bob); ctx.lineTo(x+22*dir,y-44-bob+(moving?leg*0.7:0)); ctx.stroke();
  ctx.fillStyle='#f2c49b';
  ctx.beginPath(); ctx.arc(x-22*dir,y-42-bob+(moving?-leg*0.7:0),6,0,6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x+22*dir,y-42-bob+(moving?leg*0.7:0),6,0,6.29); ctx.fill();
  // head + hair/hood
  ctx.fillStyle='#f6cfa5'; ctx.beginPath(); ctx.arc(x,y-94-bob,16,0,6.29); ctx.fill();
  ctx.fillStyle=isPlayer?'#5a3a1e':'#3a2c22';
  ctx.beginPath(); ctx.arc(x,y-100-bob,16.5,Math.PI*0.95,Math.PI*2.05); ctx.fill();
  ctx.fillRect(x-16.5,y-102-bob,6,20); ctx.fillRect(x+10.5,y-102-bob,6,20);
  ctx.fillStyle='#2c2118';
  ctx.beginPath(); ctx.arc(x+5*dir-4,y-93-bob,2.2,0,6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x+5*dir+5,y-93-bob,2.2,0,6.29); ctx.fill();
  ctx.strokeStyle='#b5764a'; ctx.lineWidth=2; ctx.beginPath();
  ctx.arc(x+3*dir,y-86-bob,5,0.15*Math.PI,0.85*Math.PI); ctx.stroke();
  if (isPlayer){
    // golden circlet + scarf + sword on back
    ctx.strokeStyle='#f2c14e'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(x,y-101-bob,15,Math.PI*1.05,Math.PI*1.95); ctx.stroke();
    ctx.fillStyle='#e74c3c'; ctx.beginPath(); ctx.arc(x,y-114-bob,4.5,0,6.29); ctx.fill();
    ctx.fillStyle='#c0392b'; ctx.beginPath();
    ctx.moveTo(x-13,y-80-bob); ctx.lineTo(x+13,y-80-bob); ctx.lineTo(x+8,y-68-bob); ctx.lineTo(x-8,y-68-bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#dfe6f2'; ctx.lineWidth=5; ctx.beginPath();
    ctx.moveTo(x-20*dir,y-96-bob); ctx.lineTo(x-6*dir,y-58-bob); ctx.stroke();
    ctx.strokeStyle='#8a5a2a'; ctx.lineWidth=6; ctx.beginPath();
    ctx.moveTo(x-22*dir,y-100-bob); ctx.lineTo(x-18*dir,y-90-bob); ctx.stroke();
  }
}
function drawVehicle(){
  const x=S.vx,y=S.vy,a=S.vAngle;
  ctx.save(); ctx.translate(x,y); ctx.rotate(a);
  ctx.fillStyle='rgba(20,40,25,0.35)'; ctx.beginPath(); ctx.ellipse(8,20,74,30,0,0,6.29); ctx.fill();
  // wheels
  ctx.fillStyle='#22262e';
  for (const [wx,wy] of [[-44,-34],[44,-34],[-44,26],[44,26]]){
    ctx.beginPath(); ctx.roundRect(wx-17,wy,34,17,8); ctx.fill();
    ctx.fillStyle='#f2c14e'; ctx.beginPath(); ctx.arc(wx,wy+8,6,0,6.29); ctx.fill(); ctx.fillStyle='#22262e';
  }
  // body
  const body=ctx.createLinearGradient(0,-40,0,40);
  body.addColorStop(0,'#e67e22'); body.addColorStop(0.5,'#d35400'); body.addColorStop(1,'#a04000');
  ctx.fillStyle=body; ctx.beginPath(); ctx.roundRect(-68,-38,136,76,24); ctx.fill();
  ctx.fillStyle='#f39c4a'; ctx.beginPath(); ctx.roundRect(-68,-38,136,30,20); ctx.fill();
  ctx.fillStyle='#2c3e50'; ctx.beginPath(); ctx.roundRect(-30,-30,64,60,16); ctx.fill();   // cabin glass
  ctx.fillStyle='rgba(160,220,255,0.75)'; ctx.beginPath(); ctx.roundRect(-24,-26,34,52,12); ctx.fill();
  if (S.inVehicle){ ctx.fillStyle='#f6cfa5'; ctx.beginPath(); ctx.arc(2,0,13,0,6.29); ctx.fill();
    ctx.fillStyle='#5a3a1e'; ctx.beginPath(); ctx.arc(2,-3,13,Math.PI,6.29); ctx.fill(); }
  ctx.fillStyle='#7a2e00'; ctx.beginPath(); ctx.roundRect(40,-30,26,60,10); ctx.fill();     // nose
  ctx.fillStyle='#ffe9a3';
  ctx.beginPath(); ctx.arc(64,-22,8,0,6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(64,22,8,0,6.29); ctx.fill();
  if (isNight()&&S.inVehicle){ const grd=ctx.createLinearGradient(66,0,330,0);
    grd.addColorStop(0,'rgba(255,233,163,0.55)'); grd.addColorStop(1,'rgba(255,233,163,0)');
    ctx.fillStyle=grd; ctx.beginPath(); ctx.moveTo(66,-26); ctx.lineTo(340,-86); ctx.lineTo(340,86); ctx.lineTo(66,26); ctx.closePath(); ctx.fill(); }
  // cargo: crates + spare shard-crystal
  ctx.fillStyle='#8a5a2a'; ctx.fillRect(-64,-28,24,24); ctx.fillRect(-64,4,24,24);
  ctx.strokeStyle='#5f3d1a'; ctx.lineWidth=3; ctx.strokeRect(-64,-28,24,24); ctx.strokeRect(-64,4,24,24);
  ctx.fillStyle='#ffe98a'; ctx.save(); ctx.translate(-52,0); ctx.rotate(S.t*1.4);
  ctx.beginPath(); ctx.moveTo(0,-11); ctx.lineTo(8,0); ctx.lineTo(0,11); ctx.lineTo(-8,0); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.restore();
  if (!S.inVehicle && S.screen==='play' && dist(S.px,S.py,x,y)<150){
    label(x,y-86,'E — Drive the Sunrunner','#ffd76a');
  }
}
function label(x,y,text,color){
  ctx.font='bold 17px Georgia'; const w=ctx.measureText(text).width+26;
  ctx.fillStyle='rgba(16,22,38,0.82)'; ctx.beginPath(); ctx.roundRect(x-w/2,y-19,w,34,17); ctx.fill();
  ctx.strokeStyle=color||'#ffd76a'; ctx.lineWidth=2; ctx.stroke();
  ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.fillText(text,x,y+5);
}

// ---------- drawing: scene ----------
function drawWorld(){
  ctx.save();
  ctx.translate(VW/2,VH/2); ctx.scale(S.zoom,S.zoom); ctx.translate(-S.camX,-S.camY);
  ctx.drawImage(terrain,0,0);
  const vx0=S.camX-VW/2/S.zoom-160, vx1=S.camX+VW/2/S.zoom+160;
  const vy0=S.camY-VH/2/S.zoom-220, vy1=S.camY+VH/2/S.zoom+160;
  const vis=(x,y)=>x>vx0&&x<vx1&&y>vy0&&y<vy1;
  // animated lake sparkle + river flow
  ctx.strokeStyle='rgba(255,255,255,0.5)'; ctx.lineWidth=3; ctx.lineCap='round';
  for(let i=0;i<16;i++){ const x=2120+((i*173)%720), y=420+((i*211)%440);
    if(!WD.inLake(x,y)||!vis(x,y))continue;
    const w=26+Math.sin(S.t*2+i)*10;
    ctx.beginPath(); ctx.moveTo(x-w,y); ctx.quadraticCurveTo(x,y-7,x+w,y); ctx.stroke(); }
  // flowers + rocks (ground layer)
  for (const f of WD.flowers){ if(!vis(f.x,f.y))continue;
    ctx.fillStyle=f.c; ctx.beginPath(); ctx.arc(f.x,f.y+Math.sin(S.t*2+f.ph)*1.4,3.6,0,6.29); ctx.fill();
    ctx.fillStyle='#fff7cc'; ctx.beginPath(); ctx.arc(f.x,f.y+Math.sin(S.t*2+f.ph)*1.4,1.5,0,6.29); ctx.fill(); }
  for (const r of WD.rocks){ if(!vis(r.x,r.y))continue; shadow(r.x,r.y,20*r.s,8*r.s,0.25);
    ctx.fillStyle='#98a2b3'; ctx.beginPath(); ctx.ellipse(r.x,r.y-8*r.s,20*r.s,15*r.s,r.a,0,6.29); ctx.fill();
    ctx.fillStyle='#c3ccd9'; ctx.beginPath(); ctx.ellipse(r.x-6*r.s,r.y-14*r.s,11*r.s,8*r.s,r.a,0,6.29); ctx.fill(); }
  // coins
  for (const c of S.coinList){ if(c.taken||!vis(c.x,c.y))continue;
    const bob=Math.sin(S.t*3+c.ph)*4, sq=Math.abs(Math.cos(S.t*3+c.ph))*0.75+0.25;
    ctx.fillStyle='rgba(255,215,106,0.3)'; ctx.beginPath(); ctx.arc(c.x,c.y+bob,17,0,6.29); ctx.fill();
    ctx.fillStyle='#ffd76a'; ctx.beginPath(); ctx.ellipse(c.x,c.y+bob,11*sq,13,0,0,6.29); ctx.fill();
    ctx.fillStyle='#b8860b'; ctx.font='bold 13px Georgia'; ctx.textAlign='center'; ctx.fillText('✦',c.x,c.y+bob+5); }
  // sun shards
  if (S.quest<=1) WD.shards.forEach((sh,i)=>{ if(S.shardsTaken[i])return;
    const bob=Math.sin(S.t*2.4+i)*7;
    ctx.strokeStyle='rgba(255,233,138,0.65)'; ctx.lineWidth=4;
    ctx.beginPath(); ctx.arc(sh.x,sh.y-30+bob,42+Math.sin(S.t*3+i)*7,0,6.29); ctx.stroke();
    ctx.fillStyle='#ffe98a'; ctx.save(); ctx.translate(sh.x,sh.y-30+bob); ctx.rotate(Math.sin(S.t*1.6+i)*0.35);
    ctx.beginPath(); ctx.moveTo(0,-36); ctx.lineTo(19,0); ctx.lineTo(0,36); ctx.lineTo(-19,0); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#fff7cc'; ctx.beginPath(); ctx.moveTo(0,-36); ctx.lineTo(19,0); ctx.lineTo(0,0); ctx.closePath(); ctx.fill(); ctx.restore();
    label(sh.x,sh.y-96+bob,'✦ Sun Shard','#ffe98a'); });
  // golden quest route (dotted, animated)
  const tgt=questTarget(), pp=playerPos();
  if (tgt&&S.screen!=='title'){
    ctx.strokeStyle='rgba(255,205,80,0.95)'; ctx.lineWidth=9; ctx.setLineDash([1,27]);
    ctx.lineDashOffset=-S.t*70; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(pp.x,pp.y-10);
    const mx=(pp.x+tgt.x)/2, my=(pp.y+tgt.y)/2-90;
    ctx.quadraticCurveTo(mx,my,tgt.x,tgt.y-16); ctx.stroke(); ctx.setLineDash([]);
    // beacon pillar at target
    const grd=ctx.createLinearGradient(tgt.x,tgt.y,tgt.x,tgt.y-340);
    grd.addColorStop(0,'rgba(255,215,106,0.75)'); grd.addColorStop(1,'rgba(255,215,106,0)');
    ctx.fillStyle=grd; ctx.beginPath();
    ctx.moveTo(tgt.x-15,tgt.y); ctx.lineTo(tgt.x+15,tgt.y); ctx.lineTo(tgt.x+42,tgt.y-340); ctx.lineTo(tgt.x-42,tgt.y-340);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffd76a'; ctx.beginPath(); ctx.arc(tgt.x,tgt.y-150+Math.sin(S.t*3)*10,17,0,6.29); ctx.fill();
    ctx.fillStyle='#7a4a00'; ctx.font='bold 22px Georgia'; ctx.textAlign='center';
    ctx.fillText('!',tgt.x,tgt.y-142+Math.sin(S.t*3)*10);
    label(tgt.x,tgt.y-196,tgt.label+'  ·  '+Math.round(dist(pp.x,pp.y,tgt.x,tgt.y)/10)+'m','#ffd76a');
    if (dist(pp.x,pp.y,tgt.x,tgt.y)<120&&S.quest!==1) label(pp.x,pp.y-150,'Press E','#7fe08a');
  }
  if (S.waypoint){ ctx.strokeStyle='#6fd3ff'; ctx.lineWidth=4;
    ctx.beginPath(); ctx.arc(S.waypoint.x,S.waypoint.y,24+Math.sin(S.t*4)*5,0,6.29); ctx.stroke();
    label(S.waypoint.x,S.waypoint.y-48,'⚑ Waypoint','#6fd3ff'); }
  if (S.clickTarget){ ctx.strokeStyle='rgba(255,255,255,0.85)'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(S.clickTarget.x,S.clickTarget.y,15+Math.sin(S.t*6)*4,0,6.29); ctx.stroke(); }

  // y-sorted actors & scenery
  const drawables=[];
  for (const tr of WD.trees) if(vis(tr.x,tr.y)) drawables.push({y:tr.y,f:()=>drawTree(tr)});
  for (const tr of WD.pines) if(vis(tr.x,tr.y)) drawables.push({y:tr.y,f:()=>drawPine(tr)});
  for (const c of WD.cacti) if(vis(c.x,c.y)) drawables.push({y:c.y,f:()=>drawCactus(c)});
  for (const h of WD.houses) if(vis(h.x,h.y)) drawables.push({y:h.y,f:()=>drawHouse(h)});
  for (const l of WD.lamps) if(vis(l.x,l.y)) drawables.push({y:l.y,f:()=>{
    ctx.strokeStyle='#4a3a28'; ctx.lineWidth=6; ctx.beginPath(); ctx.moveTo(l.x,l.y); ctx.lineTo(l.x,l.y-66); ctx.stroke();
    ctx.fillStyle=isNight()||S.dayT>0.68?'#ffd76a':'#fff3cf';
    ctx.beginPath(); ctx.arc(l.x,l.y-76,10,0,6.29); ctx.fill();
    ctx.strokeStyle='#4a3a28'; ctx.lineWidth=3; ctx.stroke();
    if (isNight()||S.dayT>0.68){ const g2=ctx.createRadialGradient(l.x,l.y-76,4,l.x,l.y-76,86);
      g2.addColorStop(0,'rgba(255,205,100,0.5)'); g2.addColorStop(1,'rgba(255,205,100,0)');
      ctx.fillStyle=g2; ctx.beginPath(); ctx.arc(l.x,l.y-76,86,0,6.29); ctx.fill(); }
  }});
  if (vis(1680,1120)) drawables.push({y:1130,f:drawCastle});
  if (vis(330,2040)) drawables.push({y:2050,f:drawLighthouse});
  if (vis(1560,1990)) drawables.push({y:2000,f:drawWindmill});
  if (vis(1720,360)) drawables.push({y:520,f:drawMountains});
  if (vis(2680,1800)) drawables.push({y:1810,f:drawObelisk});
  if (vis(2400,880)) drawables.push({y:890,f:drawShrine});
  // town fountain + market stalls
  if (vis(1020,1400)) drawables.push({y:1420,f:()=>{
    ctx.fillStyle='#c9d4e8'; ctx.beginPath(); ctx.ellipse(1020,1408,74,30,0,0,6.29); ctx.fill();
    ctx.fillStyle='#3fa9dd'; ctx.beginPath(); ctx.ellipse(1020,1404,62,24,0,0,6.29); ctx.fill();
    ctx.fillStyle='#e8eef8'; ctx.fillRect(1012,1346,16,58);
    ctx.strokeStyle='rgba(180,230,255,0.9)'; ctx.lineWidth=4;
    for(let i=0;i<5;i++){ const a=-2.6+i*0.55; ctx.beginPath(); ctx.moveTo(1020,1348);
      ctx.quadraticCurveTo(1020+Math.cos(a)*44,1318,1020+Math.cos(a)*60,1400); ctx.stroke(); }
    for (const [sx,c] of [[880,'#c0392b'],[1160,'#2471a3']]){
      ctx.fillStyle='#8a5a2a'; ctx.fillRect(sx-52,1506,104,16);
      ctx.fillStyle=c; for(let i=0;i<5;i++){ ctx.fillStyle=i%2?'#fff3e0':c;
        ctx.beginPath(); ctx.moveTo(sx-58+i*24,1468); ctx.lineTo(sx-34+i*24,1468); ctx.lineTo(sx-40+i*24,1506); ctx.lineTo(sx-52+i*24,1506); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle='#e67e22'; for(let i=0;i<6;i++){ ctx.beginPath(); ctx.arc(sx-38+i*16,1496,8,0,6.29); ctx.fill(); }
    }
  }});
  for (const n of S.npcs) if(vis(n.x,n.y)) drawables.push({y:n.y,f:()=>{
    drawCharacter(n.x,n.y,n.color,n.dir,n.ph*7,true,false);
    label(n.x,n.y-138,n.name,n.color);
    if (n.bubble>0){ ctx.font='16px Georgia'; const w=Math.min(430,ctx.measureText(n.line).width+34);
      ctx.fillStyle='rgba(255,252,240,0.96)'; ctx.beginPath(); ctx.roundRect(n.x-w/2,n.y-208,w,44,14); ctx.fill();
      ctx.beginPath(); ctx.moveTo(n.x-9,n.y-164); ctx.lineTo(n.x+9,n.y-164); ctx.lineTo(n.x,n.y-148); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#333'; ctx.textAlign='center'; ctx.fillText(n.line,n.x,n.y-180); }
  }});
  drawables.push({y:S.vy+20,f:drawVehicle});
  if (!S.inVehicle) drawables.push({y:S.py+2,f:()=>{ ctx.strokeStyle='rgba(255,215,106,0.9)'; ctx.lineWidth=4; ctx.beginPath(); ctx.ellipse(S.px,S.py+4,34+Math.sin(S.t*4)*4,13,0,0,6.29); ctx.stroke(); drawCharacter(S.px,S.py,'#2456a6',S.dir,S.walkPh,S.moving,true); ctx.fillStyle='#ffd76a'; const my=S.py-142+Math.sin(S.t*3.4)*5; ctx.beginPath(); ctx.moveTo(S.px,my+14); ctx.lineTo(S.px-10,my); ctx.lineTo(S.px+10,my); ctx.closePath(); ctx.fill(); }});
  drawables.sort((a,b)=>a.y-b.y).forEach(d=>d.f());

  // particles + floaters
  for (const p of S.particles){ ctx.globalAlpha=1-p.t/p.life; ctx.fillStyle=p.color;
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,6.29); ctx.fill(); }
  ctx.globalAlpha=1;
  ctx.font='bold 24px Georgia'; ctx.textAlign='center';
  for (const f of S.floaters){ ctx.globalAlpha=1-f.t/2.2;
    ctx.fillStyle='rgba(0,0,0,0.55)'; ctx.fillText(f.text,f.x+2,f.y+2);
    ctx.fillStyle=f.color; ctx.fillText(f.text,f.x,f.y); }
  ctx.globalAlpha=1;
  // fireflies in the forest at dusk/night
  if (S.dayT>0.66){ for(let i=0;i<36;i++){ const x=620+Math.sin(i*37.7+S.t*0.4)*430, y=640+Math.cos(i*23.3+S.t*0.3)*340;
    if(!vis(x,y))continue; ctx.fillStyle=`rgba(255,240,150,${0.35+0.6*Math.abs(Math.sin(S.t*2+i))})`;
    ctx.beginPath(); ctx.arc(x,y,3.4,0,6.29); ctx.fill(); } }
  // birds
  ctx.strokeStyle='rgba(30,40,60,0.8)'; ctx.lineWidth=3; ctx.lineCap='round';
  for (const b of S.birds){ const flap=Math.sin(S.t*10+b.ph)*7;
    ctx.beginPath(); ctx.moveTo(b.x-15,b.y-flap); ctx.quadraticCurveTo(b.x,b.y+5,b.x,b.y);
    ctx.quadraticCurveTo(b.x,b.y+5,b.x+15,b.y-flap); ctx.stroke(); }
  ctx.restore();
  drawSky();
}
function drawSky(){
  // drifting cloud shadows
  ctx.fillStyle='rgba(255,255,255,0.13)';
  for(let i=0;i<5;i++){ const x=((i*430+S.t*16)%(VW+420))-210, y=70+i*150+Math.sin(i*2+S.t*0.2)*24;
    ctx.beginPath(); ctx.ellipse(x,y,150,40,0,0,6.29); ctx.ellipse(x+90,y+16,105,32,0,0,6.29); ctx.fill(); }
  // day / night grading
  const d=S.dayT; let tint=null;
  if (d>0.62&&d<=0.8) tint=`rgba(255,140,60,${(d-0.62)/0.18*0.20})`;          // golden hour
  else if (d>0.8&&d<=0.9) tint=`rgba(70,50,120,${0.20+(d-0.8)/0.1*0.22})`;    // dusk
  else if (d>0.9||d<0.05) tint='rgba(10,16,52,0.42)';                          // night
  else if (d<0.16) tint=`rgba(255,170,110,${(0.16-d)/0.16*0.16})`;             // dawn
  if (tint){ ctx.fillStyle=tint; ctx.fillRect(0,0,VW,VH); }
  if (isNight()){ ctx.fillStyle='rgba(255,255,255,0.85)';
    for(let i=0;i<90;i++){ const x=(i*167)%VW,y=(i*89)%330;
      ctx.globalAlpha=0.3+0.7*Math.abs(Math.sin(S.t*1.5+i)); ctx.fillRect(x,y,2.2,2.2); }
    ctx.globalAlpha=1; }
  if (S.raining){
    ctx.fillStyle='rgba(40,60,90,0.22)'; ctx.fillRect(0,0,VW,VH);
    ctx.strokeStyle='rgba(190,220,255,0.65)'; ctx.lineWidth=2; ctx.lineCap='round';
    ctx.beginPath();
    for(let i=0;i<150;i++){ const x=(i*97+S.t*620)%(VW+80)-40, y=(i*61+S.t*880)%(VH+60)-30;
      ctx.moveTo(x,y); ctx.lineTo(x-7,y+24); }
    ctx.stroke();
  }
  const vg=ctx.createRadialGradient(VW/2,VH/2,VH*0.42,VW/2,VH/2,VH*0.95);
  vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(8,12,26,0.34)');
  ctx.fillStyle=vg; ctx.fillRect(0,0,VW,VH);
}

// ---------- drawing: HUD ----------
function panel(x,y,w,h,r){ ctx.fillStyle='rgba(13,20,38,0.78)'; ctx.beginPath(); ctx.roundRect(x,y,w,h,r||16); ctx.fill();
  ctx.strokeStyle='rgba(242,193,78,0.55)'; ctx.lineWidth=2; ctx.stroke(); }
function drawMinimap(){
  const mm={x:VW-252,y:18,w:234,h:172};
  panel(mm.x-6,mm.y-6,mm.w+12,mm.h+34,16);
  ctx.save(); ctx.beginPath(); ctx.roundRect(mm.x,mm.y,mm.w,mm.h,10); ctx.clip();
  ctx.drawImage(terrain,mm.x,mm.y,mm.w,mm.h);
  ctx.strokeStyle='rgba(255,255,255,0.75)'; ctx.lineWidth=1.6;
  for (const road of WD.roads){ ctx.beginPath();
    road.forEach(([x,y],i)=>{ const px=mm.x+x/WD.W*mm.w, py=mm.y+y/WD.H*mm.h; i?ctx.lineTo(px,py):ctx.moveTo(px,py); }); ctx.stroke(); }
  for (const lm of WD.landmarks){ const px=mm.x+lm.x/WD.W*mm.w, py=mm.y+lm.y/WD.H*mm.h;
    ctx.fillStyle=lm.color; ctx.beginPath(); ctx.arc(px,py,4.5,0,6.29); ctx.fill();
    ctx.strokeStyle='rgba(0,0,0,0.6)'; ctx.lineWidth=1.4; ctx.stroke(); }
  const tgt=questTarget(), pp=playerPos();
  if (tgt){ const px=mm.x+tgt.x/WD.W*mm.w, py=mm.y+tgt.y/WD.H*mm.h;
    ctx.strokeStyle='#ffd76a'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(px,py,8+Math.sin(S.t*4)*2.5,0,6.29); ctx.stroke();
    ctx.fillStyle='#ffd76a'; ctx.font='bold 13px Georgia'; ctx.textAlign='center'; ctx.fillText('!',px,py+4.5); }
  if (S.waypoint){ ctx.fillStyle='#6fd3ff'; ctx.font='14px Georgia'; ctx.textAlign='center';
    ctx.fillText('⚑',mm.x+S.waypoint.x/WD.W*mm.w,mm.y+S.waypoint.y/WD.H*mm.h+5); }
  const px=mm.x+pp.x/WD.W*mm.w, py=mm.y+pp.y/WD.H*mm.h;
  ctx.save(); ctx.translate(px,py); ctx.rotate(S.face);
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.moveTo(10,0); ctx.lineTo(-7,-6); ctx.lineTo(-3,0); ctx.lineTo(-7,6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='#c0392b'; ctx.lineWidth=2; ctx.stroke(); ctx.restore();
  ctx.restore();
  ctx.fillStyle='#ffe9a3'; ctx.font='bold 14px Georgia'; ctx.textAlign='left';
  ctx.fillText('✦ AURELIA',mm.x+2,mm.y+mm.h+21);
  ctx.fillStyle='#cfe3ff'; ctx.font='13px Georgia'; ctx.textAlign='right';
  ctx.fillText(S.region,mm.x+mm.w-2,mm.y+mm.h+21);
}
function drawHUD(){
  if (S.screen==='title') return;
  // quest panel
  panel(18,18,392,118,16);
  ctx.textAlign='left';
  ctx.fillStyle='#f2c14e'; ctx.font='bold 14px Georgia';
  ctx.fillText('✦ MAIN QUEST  '+(Math.min(S.quest+1,5))+' / 5',38,48);
  const q=WD.quests[Math.min(S.quest,4)], tgt=questTarget(), pp=playerPos();
  ctx.fillStyle='#fff'; ctx.font='bold 23px Georgia'; ctx.fillText(q.title,38,80);
  ctx.fillStyle='#d7e6ff'; ctx.font='16px Georgia';
  const extra=S.quest===1?'  ('+S.shardsTaken.filter(Boolean).length+'/3)':'';
  ctx.fillText(q.text+extra,38,106);
  if (tgt){ ctx.fillStyle='#ffd76a'; ctx.font='bold 15px Georgia';
    ctx.fillText('➤ '+tgt.label+' · '+Math.round(dist(pp.x,pp.y,tgt.x,tgt.y)/10)+'m · reward '+q.reward+' coins',38,128); }
  // quest progress pips
  for(let i=0;i<5;i++){ ctx.fillStyle=i<S.quest?'#7fe08a':i===S.quest?'#ffd76a':'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(352+i*16,42,5.5,0,6.29); ctx.fill(); }
  drawMinimap();
  // status pills (bottom-left)
  panel(18,VH-104,430,86,16);
  ctx.fillStyle='#ffd76a'; ctx.font='bold 21px Georgia'; ctx.textAlign='left';
  ctx.fillText('● '+S.coins+' coins',38,VH-66);
  ctx.fillStyle='#ffe98a'; ctx.fillText('✦ '+S.shardsTaken.filter(Boolean).length+'/3 shards',196,VH-66);
  ctx.fillStyle='#cfe3ff'; ctx.font='16px Georgia';
  const clockIcon=S.dayT>0.8||S.dayT<0.08?'☾':S.dayT>0.62?'◐':'☀';
  ctx.fillText(clockIcon+' '+timeName()+(S.raining?'  ·  rain':'')+(S.inVehicle?'  ·  driving Sunrunner':'  ·  on foot'),38,VH-34);
  // compass (top-centre)
  panel(VW/2-150,18,300,42,21);
  ctx.font='bold 16px Georgia'; ctx.textAlign='center';
  const dirs=['E','SE','S','SW','W','NW','N','NE'];
  const di=((Math.round(S.face/(Math.PI/4))%8)+8)%8;
  ctx.fillStyle='#8fb8e8'; ctx.fillText(dirs[(di+6)%8]+'      '+dirs[(di+7)%8],VW/2-88,46);
  ctx.fillStyle='#ffd76a'; ctx.font='bold 20px Georgia'; ctx.fillText('◆ '+dirs[di]+' ◆',VW/2,47);
  ctx.fillStyle='#8fb8e8'; ctx.font='bold 16px Georgia'; ctx.fillText(dirs[(di+1)%8]+'      '+dirs[(di+2)%8],VW/2+88,46);
  // off-screen quest arrow at screen edge
  if (tgt){
    const sx=VW/2+(tgt.x-S.camX)*S.zoom, sy=VH/2+(tgt.y-S.camY)*S.zoom;
    if (sx<40||sx>VW-40||sy<90||sy>VH-130){
      const a=Math.atan2(sy-VH/2,sx-VW/2);
      let ex=clamp(sx,54,VW-54), ey=clamp(sy,104,VH-144); if(ey<168&&(ex<460||ex>VW-300))ey=168; if(ey>VH-170&&ex<500)ey=VH-170;
      ctx.save(); ctx.translate(ex,ey); ctx.rotate(a);
      ctx.fillStyle='#ffd76a'; ctx.beginPath(); ctx.moveTo(26,0); ctx.lineTo(-14,-15); ctx.lineTo(-6,0); ctx.lineTo(-14,15); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='rgba(0,0,0,0.5)'; ctx.lineWidth=2; ctx.stroke(); ctx.restore();
      ctx.fillStyle='#fff'; ctx.font='bold 14px Georgia'; ctx.textAlign='center';
      ctx.fillText(Math.round(dist(pp.x,pp.y,tgt.x,tgt.y)/10)+'m',ex,ey+36);
    }
  }
  // controls bar
  ctx.fillStyle='rgba(13,20,38,0.66)'; ctx.beginPath(); ctx.roundRect(VW/2-408,VH-46,816,34,17); ctx.fill();
  ctx.fillStyle='#e8f1ff'; ctx.font='15px Georgia'; ctx.textAlign='center';
  ctx.fillText('WASD / arrows move · Shift sprint · E interact / drive · Click travel · M map · T time · R rain · F zoom · H help · P pause',VW/2,VH-24);
  if (S.bannerT>0){ const a=clamp(S.bannerT,0,1);
    ctx.globalAlpha=a; ctx.textAlign='center';
    ctx.font='bold 40px Georgia';
    ctx.fillStyle='rgba(0,0,0,0.45)'; ctx.fillText(S.banner,VW/2+3,107);
    ctx.fillStyle='#fff3cf'; ctx.fillText(S.banner,VW/2,104);
    ctx.strokeStyle='rgba(242,193,78,0.9)'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(VW/2-170,120); ctx.lineTo(VW/2+170,120); ctx.stroke();
    ctx.globalAlpha=1; }
  if (S.toastT>0){ ctx.font='17px Georgia';
    const w=Math.min(980,ctx.measureText(S.toast).width+48);
    ctx.fillStyle='rgba(13,20,38,0.88)'; ctx.beginPath(); ctx.roundRect(VW/2-w/2,VH-150,w,42,21); ctx.fill();
    ctx.strokeStyle='rgba(242,193,78,0.6)'; ctx.lineWidth=2; ctx.stroke();
    ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.fillText(S.toast,VW/2,VH-123); }
  if (S.showMap) drawFullMap();
}
function drawFullMap(){
  ctx.fillStyle='rgba(8,12,26,0.72)'; ctx.fillRect(0,0,VW,VH);
  panel(120,54,VW-240,VH-108,20);
  const mx=150,my=104,mw=VW-300,mh=VH-220;
  ctx.save(); ctx.beginPath(); ctx.roundRect(mx,my,mw,mh,14); ctx.clip();
  ctx.drawImage(terrain,mx,my,mw,mh);
  ctx.strokeStyle='rgba(255,255,255,0.8)'; ctx.lineWidth=2.4;
  for (const road of WD.roads){ ctx.beginPath();
    road.forEach(([x,y],i)=>{ const px=mx+x/WD.W*mw, py=my+y/WD.H*mh; i?ctx.lineTo(px,py):ctx.moveTo(px,py); }); ctx.stroke(); }
  const tgt=questTarget(), pp=playerPos();
  if (tgt){ ctx.strokeStyle='rgba(120,70,0,0.85)'; ctx.lineWidth=11; ctx.setLineDash([16,11]); ctx.lineDashOffset=-S.t*46;
    ctx.beginPath(); ctx.moveTo(mx+pp.x/WD.W*mw,my+pp.y/WD.H*mh);
    ctx.lineTo(mx+tgt.x/WD.W*mw,my+tgt.y/WD.H*mh); ctx.stroke();
    ctx.strokeStyle='#ffd76a'; ctx.lineWidth=7; ctx.beginPath();
    ctx.moveTo(mx+pp.x/WD.W*mw,my+pp.y/WD.H*mh);
    ctx.lineTo(mx+tgt.x/WD.W*mw,my+tgt.y/WD.H*mh); ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
  ctx.textAlign='center';
  for (const lm of WD.landmarks){ const px=mx+lm.x/WD.W*mw, py=my+lm.y/WD.H*mh;
    ctx.fillStyle=lm.color; ctx.beginPath(); ctx.arc(px,py,7,0,6.29); ctx.fill();
    ctx.strokeStyle='rgba(0,0,0,0.65)'; ctx.lineWidth=2; ctx.stroke();
    ctx.font='bold 17px Georgia';
    ctx.fillStyle='rgba(0,0,0,0.6)'; ctx.fillText(lm.icon+' '+lm.name,px+1.5,py-13.5);
    ctx.fillStyle='#fff'; ctx.fillText(lm.icon+' '+lm.name,px,py-15); }
  if (tgt){ const px=mx+tgt.x/WD.W*mw, py=my+tgt.y/WD.H*mh;
    ctx.strokeStyle='#ffd76a'; ctx.lineWidth=4;
    ctx.beginPath(); ctx.arc(px,py,15+Math.sin(S.t*4)*3,0,6.29); ctx.stroke(); }
  const pp2=playerPos(), px=mx+pp2.x/WD.W*mw, py=my+pp2.y/WD.H*mh;
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(px,py,8,0,6.29); ctx.fill();
  ctx.strokeStyle='#c0392b'; ctx.lineWidth=3.4; ctx.stroke();
  ctx.fillStyle='#ffe9a3'; ctx.font='bold 30px Georgia'; ctx.textAlign='left';
  ctx.fillText('✦ The Continent of Aurelia',150,92);
  ctx.fillStyle='#cfe3ff'; ctx.font='16px Georgia'; ctx.textAlign='right';
  ctx.fillText('Golden dashes = quest route · white dot = you · M to close',VW-150,92);
}

// ---------- drawing: screens ----------
function drawTitle(){
  const grd=ctx.createLinearGradient(0,0,720,0);
  grd.addColorStop(0,'rgba(10,16,36,0.88)'); grd.addColorStop(0.75,'rgba(10,16,36,0.62)'); grd.addColorStop(1,'rgba(10,16,36,0)');
  ctx.fillStyle=grd; ctx.fillRect(0,0,760,VH);
  ctx.textAlign='left';
  ctx.fillStyle='#f2c14e'; ctx.font='bold 19px Georgia';
  ctx.fillText('✦  AN  OPEN-WORLD  ADVENTURE  ✦',92,120);
  ctx.font='bold 104px Georgia';
  ctx.fillStyle='rgba(0,0,0,0.5)'; ctx.fillText('AURELIA',94,224);
  const tg=ctx.createLinearGradient(0,140,0,230);
  tg.addColorStop(0,'#fff3cf'); tg.addColorStop(0.55,'#f2c14e'); tg.addColorStop(1,'#c98a1e');
  ctx.fillStyle=tg; ctx.fillText('AURELIA',90,220);
  ctx.fillStyle='#fff'; ctx.font='italic 34px Georgia'; ctx.fillText('— The Sunken Crown —',96,272);
  ctx.fillStyle='#d7e6ff'; ctx.font='19px Georgia';
  const lines=[
    'One continent, seven regions: a lantern-lit town,',
    'a whispering forest, a mirror lake, a snow peak,',
    'a burning desert, a gull harbor and a castle.',
    'Walk it. Drive it. Follow the golden route through',
    'five quests and raise the Sunken Crown.',
  ];
  lines.forEach((l,i)=>ctx.fillText(l,96,326+i*30));
  // feature chips
  const chips=['✦ Living minimap','✦ Drivable Sunrunner','☾ Day & night','≈ Weather','♜ 5-quest story'];
  let cx=96, cy=492; ctx.font='bold 15px Georgia';
  for (const chip of chips){ const w=ctx.measureText(chip).width+28;
    if (cx+w>660){ cx=96; cy+=44; }
    ctx.fillStyle='rgba(255,255,255,0.13)'; ctx.beginPath(); ctx.roundRect(cx,cy-24,w,36,18); ctx.fill();
    ctx.strokeStyle='rgba(242,193,78,0.6)'; ctx.lineWidth=1.6; ctx.stroke();
    ctx.fillStyle='#ffe9a3'; ctx.fillText(chip,cx+14,cy); cx+=w+12; }
  // play button
  const hover=mouse.x>90&&mouse.x<430&&mouse.y>560&&mouse.y<640;
  const bg=ctx.createLinearGradient(0,560,0,640);
  bg.addColorStop(0,hover?'#ffd76a':'#f2c14e'); bg.addColorStop(1,'#c98a1e');
  ctx.fillStyle=bg; ctx.beginPath(); ctx.roundRect(90,560,340,80,20); ctx.fill();
  ctx.strokeStyle='#fff3cf'; ctx.lineWidth=3; ctx.stroke();
  ctx.fillStyle='#3a2600'; ctx.font='bold 34px Georgia'; ctx.textAlign='center';
  ctx.fillText('▶  Begin the Journey',260,612);
  ctx.textAlign='left'; ctx.fillStyle='#bcd2f2'; ctx.font='16px Georgia';
  ctx.fillText('Enter to start · WASD move · E interact / drive · M world map',96,682);
  ctx.fillText('Offline · keyboard & mouse · sound on for birdsong',96,710);
}
function drawOverlay(title,lines,foot){
  ctx.fillStyle='rgba(8,12,26,0.66)'; ctx.fillRect(0,0,VW,VH);
  panel(VW/2-360,150,720,470,24);
  ctx.textAlign='center'; ctx.fillStyle='#ffe9a3'; ctx.font='bold 52px Georgia';
  ctx.fillText(title,VW/2,238);
  ctx.strokeStyle='rgba(242,193,78,0.8)'; ctx.lineWidth=3;
  ctx.beginPath(); ctx.moveTo(VW/2-200,266); ctx.lineTo(VW/2+200,266); ctx.stroke();
  ctx.fillStyle='#e8f1ff'; ctx.font='20px Georgia';
  lines.forEach((l,i)=>ctx.fillText(l,VW/2,322+i*40));
  ctx.fillStyle='#ffd76a'; ctx.font='bold 19px Georgia'; ctx.fillText(foot,VW/2,578);
}
function drawWin(){
  ctx.fillStyle='rgba(20,14,40,0.45)'; ctx.fillRect(0,0,VW,VH);
  if (Math.random()<0.3) burst(S.camX+(Math.random()-0.5)*900,S.camY-260+Math.random()*180,
    ['#ffd76a','#ff8fb2','#6fd3ff','#7fe08a'][Math.random()*4|0],16,150);
  panel(VW/2-390,110,780,560,26);
  ctx.textAlign='center';
  ctx.font='84px Georgia'; ctx.fillStyle='#f2c14e'; ctx.fillText('♛',VW/2,232+Math.sin(S.t*2)*7);
  ctx.fillStyle='#ffe9a3'; ctx.font='bold 56px Georgia';
  ctx.fillText('The Crown Rises Again!',VW/2,312);
  ctx.fillStyle='#d7e6ff'; ctx.font='21px Georgia';
  ctx.fillText('From Emberfall to the Sunscar beacon, Aurelia is whole —',VW/2,360);
  ctx.fillText('and its roads remember your name.',VW/2,392);
  const mins=Math.floor(S.playTime/60), secs=Math.floor(S.playTime%60);
  const rows=[
    ['● Coins gathered',S.coins],['✦ Sun Shards',S.shardsTaken.filter(Boolean).length+' / 3'],
    ['➤ Walked',Math.round(S.stats.walked/10)+' m'],['➤ Driven',Math.round(S.stats.driven/10)+' m'],
    ['✦ People met',S.stats.talked],['◐ Journey time',mins+':'+String(secs).padStart(2,'0')],
  ];
  ctx.font='20px Georgia';
  rows.forEach(([k,v],i)=>{ const x=VW/2-300+(i%2)*320, y=452+Math.floor(i/2)*46;
    ctx.textAlign='left'; ctx.fillStyle='#bcd2f2'; ctx.fillText(k,x,y);
    ctx.textAlign='right'; ctx.fillStyle='#fff'; ctx.font='bold 20px Georgia'; ctx.fillText(String(v),x+280,y); ctx.font='20px Georgia'; });
  ctx.textAlign='center'; ctx.fillStyle='#ffd76a'; ctx.font='bold 22px Georgia';
  ctx.fillText('Press R or click to journey again — the continent stays open.',VW/2,624);
}
function render(){
  ctx.clearRect(0,0,VW,VH);
  drawWorld();
  if (S.screen==='title') drawTitle();
  else {
    drawHUD();
    if (S.screen==='pause') drawOverlay('❚❚  Paused',
      ['The road waits for you.','','Quest '+(S.quest+1)+' of 5 — '+(WD.quests[S.quest]?WD.quests[S.quest].title:''),
       'Coins: '+S.coins+'   ·   Region: '+S.region],'P or Esc to resume · H for help');
    if (S.screen==='help') drawOverlay('✦  How to Play',[
      'WASD / arrows — walk        Shift — sprint',
      'E — talk, use, enter / leave the Sunrunner',
      'Click — travel there · click minimap — pin waypoint',
      'Golden dashes + beacon = your quest route',
      'M world map · T time of day · R rain · F zoom',
      'Q waypoint to quest · N sound · P pause',
      'Finish 5 quests to raise the Sunken Crown ♛'],'H or Esc to return to the road');
    if (S.screen==='win') drawWin();
  }
}

// ---------- screenshot staging (?shot=…) — real game states, no mockups ----------
(function stageShot(){
  const shot=params.get('shot'); if(!shot) return;
  S.started=true;
  if (shot==='town'){                       // on foot in Emberfall, quest 1 route to Mira
    S.screen='play'; S.quest=0; S.px=905; S.py=1585; S.dir=1; S.face=-0.6;
    S.vx=1285; S.vy=1565; S.vAngle=-0.35; S.dayT=0.68; S.coins=35;
    S.camX=1040; S.camY=1395; S.region='Emberfall Town';
    S.banner='Emberfall Town'; S.bannerT=99; S.toast='Speak with Elder Mira — follow the golden route.'; S.toastT=99;
  } else if (shot==='lake'){                // driving the Sunrunner to the Mirror shrine
    S.screen='play'; S.quest=2; S.shardsTaken=[true,true,true]; S.coins=120;
    S.inVehicle=true; S.vx=2320; S.vy=980; S.px=2320; S.py=980; S.vAngle=-0.32; S.face=-0.32;
    S.dayT=0.4; S.camX=2480; S.camY=800; S.region='Mirror Lake';
    S.banner='Mirror Lake'; S.bannerT=99; S.toast='Driving the Sunrunner — the Mirror Shrine is just ahead.'; S.toastT=99;
  } else if (shot==='desert'){              // dusk at the lit Sunscar Obelisk
    S.screen='play'; S.quest=4; S.shardsTaken=[true,true,true]; S.coins=265; S.beaconLit=true;
    S.px=2565; S.py=1895; S.dir=1; S.face=-0.9; S.vx=2435; S.vy=1955; S.vAngle=0.45; S.zoom=0.84;
    S.dayT=0.8; S.camX=2620; S.camY=1835; S.zoom=0.8; S.region='Sunscar Desert';
    S.banner='Sunscar Desert'; S.bannerT=99; S.toast='The Obelisk blazes — return to Castle Aurelia and claim the Crown.'; S.toastT=99;
  } else if (shot==='map'){                 // full continent map over Castle Aurelia
    S.screen='play'; S.quest=3; S.shardsTaken=[true,true,true]; S.coins=180;
    S.inVehicle=true; S.vx=2050; S.vy=920; S.px=2050; S.py=920; S.vAngle=0.7; S.face=0.7;
    S.dayT=0.45; S.camX=1900; S.camY=980; S.region='Castle Aurelia'; S.showMap=true;
  } else if (shot==='title'){
    S.screen='title'; S.px=1010; S.py=1505; S.vx=1165; S.vy=1545; S.vAngle=-0.45;
    S.dayT=0.66; S.camX=1130; S.camY=1380;
  }
})();

let last=performance.now();
function frame(now){
  const dt=clamp((now-last)/1000,0,0.05); last=now;
  if (!params.get('shot')) update(dt); else S.t+=dt;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__aurelia={state:S,world:WD,resetGame,interact,questTarget};

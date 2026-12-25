// AURELIA — world data: one hand-built continent, seven named regions,
// a road network that really connects them, and the five-quest main story.
// Pure data + seeded scatter. Rendering and simulation live in main.js.
'use strict';
const AURELIA_WORLD = (() => {
  const W = 3400, H = 2500;

  // Deterministic RNG so every visit (and every screenshot) sees the same world.
  function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const rng = mulberry(20261225);
  const rr = (a, b) => a + rng() * (b - a);

  const landmarks = [
    { id: 'town',    name: 'Emberfall Town',   x: 1020, y: 1400, icon: '⌂', color: '#ffb454' },
    { id: 'forest',  name: 'Whisperwood',      x: 620,  y: 640,  icon: '♣', color: '#7fe08a' },
    { id: 'lake',    name: 'Mirror Lake',      x: 2480, y: 640,  icon: '≈', color: '#6fd3ff' },
    { id: 'peak',    name: 'Frostpeak',        x: 1720, y: 360,  icon: '▲', color: '#eaf6ff' },
    { id: 'desert',  name: 'Sunscar Desert',   x: 2680, y: 1800, icon: '☀', color: '#ffd76a' },
    { id: 'harbor',  name: 'Gull Harbor',      x: 430,  y: 1980, icon: '⚓', color: '#8ad8ff' },
    { id: 'castle',  name: 'Castle Aurelia',   x: 1680, y: 1120, icon: '♜', color: '#f2c14e' },
    { id: 'mill',    name: 'Windmill Fields',  x: 1480, y: 1900, icon: '✿', color: '#ffe9a3' },
  ];

  // Roads: polylines the player can actually follow across the continent.
  const roads = [
    [[430,1980],[700,1760],[1020,1500],[1020,1400]],                    // harbor -> town
    [[1020,1400],[860,1080],[700,820],[620,640]],                       // town -> forest
    [[1020,1400],[1320,1260],[1680,1160]],                              // town -> castle
    [[1680,1120],[1720,760],[1720,430]],                                // castle -> frostpeak
    [[1680,1120],[2050,920],[2380,760],[2480,700]],                     // castle -> lake
    [[2480,760],[2560,1200],[2640,1560],[2680,1800]],                   // lake -> desert
    [[1020,1500],[1240,1740],[1480,1900],[1960,1980],[2400,1920],[2680,1820]], // town -> fields -> desert
    [[620,640],[1050,520],[1450,430],[1720,400]],                       // forest -> frostpeak
    [[1720,430],[2100,470],[2400,560]],                                 // frostpeak -> lake
  ];

  const houses = [];
  const houseSpots = [
    [900,1280,'#c9553e'],[1120,1270,'#3e7fc9'],[880,1460,'#e0a33e'],[1160,1470,'#7a4fc9'],
    [960,1180,'#3fae7a'],[1100,1620,'#c9553e'],[820,1620,'#3e7fc9'],[1240,1340,'#e0a33e'],
    [380,1880,'#3e7fc9'],[520,2060,'#c9553e'],[330,2100,'#e0a33e'],
    [1420,1820,'#c9553e'],[1580,1980,'#3fae7a'],
  ];
  houseSpots.forEach(([x,y,roof],i)=>houses.push({x,y,roof,w:rr(86,118),h:rr(64,84),seed:i*7+3}));

  const npcs = [
    { name:'Elder Mira',  role:'Quest giver', x:1020, y:1330, color:'#8e44ad', line:'The Sunken Crown sleeps no more. Bring me its light, child.' },
    { name:'Bram',        role:'Blacksmith',  x:1130, y:1400, color:'#c0392b', line:'Your rover? Fastest wheels this side of Frostpeak.' },
    { name:'Wren',        role:'Herbalist',   x:660,  y:720,  color:'#27ae60', line:'Sun Shards hum when the Whisperwood is quiet. Listen.' },
    { name:'Captain Lio', role:'Harbor master',x:470, y:1930, color:'#2471a3', line:'Gulls say a storm is coming. I say bring an umbrella.' },
    { name:'Sable',       role:'Lake keeper', x:2275, y:935,  color:'#148f77', line:'Mirror Lake shows you the sky twice. Lucky sky.' },
    { name:'Old Tam',     role:'Miller',      x:1480, y:1830, color:'#b7950b', line:'Wind from the west means bread by Sunday.' },
    { name:'Zara',        role:'Desert guide',x:2790, y:1690, color:'#ca6f1e', line:'The Obelisk only wakes for someone who crossed the sand.' },
    { name:'Pip',         role:'Child',       x:980,  y:1520, color:'#e67e22', line:'I hid coins all over Aurelia. Bet you can\'t find them all!' },
  ];

  const shards = [ {x:520,y:560},{x:760,y:520},{x:640,y:800} ];
  const coins = [];
  for (let i=0;i<48;i++) coins.push({ x: rr(180,3220), y: rr(180,2320), taken:false, ph: rr(0,6.28) });

  // Scatter helpers: keep decoration off roads, water and plazas.
  function distToRoads(x,y){
    let best=1e9;
    for (const road of roads) for (let i=0;i<road.length-1;i++){
      const [ax,ay]=road[i],[bx,by]=road[i+1];
      const dx=bx-ax, dy=by-ay, L2=dx*dx+dy*dy;
      let t=L2?((x-ax)*dx+(y-ay)*dy)/L2:0; t=Math.max(0,Math.min(1,t));
      const px=ax+dx*t, py=ay+dy*t; best=Math.min(best,Math.hypot(x-px,y-py));
    }
    return best;
  }
  const inLake = (x,y)=>{ const dx=(x-2480)/470, dy=(y-640)/300; return dx*dx+dy*dy<1; };
  const inDesert = (x,y)=>{ const dx=(x-2720)/640, dy=(y-1860)/520; return dx*dx+dy*dy<1; };
  const inSnow = (x,y)=> y < 560 - Math.abs(x-1720)*0.12;
  const inForest = (x,y)=>{ const dx=(x-620)/560, dy=(y-640)/480; return dx*dx+dy*dy<1; };
  const nearTown = (x,y)=> Math.hypot(x-1020,y-1400)<300 || Math.hypot(x-1680,y-1120)<260;

  const trees=[], pines=[], cacti=[], rocks=[], flowers=[], lamps=[];
  let guard=0;
  while (trees.length<300 && guard++<6000){
    const x=rr(90,W-90), y=rr(120,H-90);
    if (inLake(x,y)||inDesert(x,y)||inSnow(x,y)||nearTown(x,y)||distToRoads(x,y)<62) continue;
    const density = inForest(x,y)?0.95:0.34;
    if (rng()>density) continue;
    trees.push({x,y,s:rr(0.75,1.5),hue:rr(-14,18),ph:rr(0,6.28)});
  }
  guard=0;
  while (pines.length<150 && guard++<4000){
    const x=rr(200,W-200), y=rr(90,760);
    if (inLake(x,y)||distToRoads(x,y)<58||Math.hypot(x-1720,y-360)<190) continue;
    if (!inSnow(x,y) && rng()>0.25) continue;
    pines.push({x,y,s:rr(0.8,1.6),ph:rr(0,6.28)});
  }
  guard=0;
  while (cacti.length<36 && guard++<3000){
    const x=rr(2050,3300), y=rr(1250,2400);
    if (!inDesert(x,y)||distToRoads(x,y)<78||Math.hypot(x-2680,y-1800)<210) continue;
    cacti.push({x,y,s:rr(0.5,0.95)});
  }
  for (let i=0;i<130;i++){ const x=rr(80,W-80),y=rr(90,H-80); if(!inLake(x,y)&&distToRoads(x,y)>44) rocks.push({x,y,s:rr(0.5,1.6),a:rr(0,6.28)}); }
  for (let i=0;i<420;i++){ const x=rr(70,W-70),y=rr(90,H-70); if(!inLake(x,y)&&!inDesert(x,y)&&!inSnow(x,y)) flowers.push({x,y,c:['#ff8fb2','#ffd76a','#c39bff','#ffffff','#ff9d6a'][i%5],ph:rr(0,6.28)}); }
  for (const road of roads) for (let i=0;i<road.length-1;i++){
    const [ax,ay]=road[i],[bx,by]=road[i+1], len=Math.hypot(bx-ax,by-ay), n=Math.floor(len/330);
    for (let k=1;k<=n;k++){ const t=k/(n+1); lamps.push({x:ax+(bx-ax)*t+26,y:ay+(by-ay)*t-10}); }
  }

  const quests = [
    { title:'The Elder\'s Request', text:'Speak with Elder Mira in Emberfall Town', target:()=>({x:1020,y:1330,label:'Elder Mira'}), reward:20 },
    { title:'Shards of the Whisperwood', text:'Collect 3 Sun Shards in the Whisperwood', target:(s)=>{ const n=shards.find((sh,i)=>!s.shardsTaken[i]); return n?{x:n.x,y:n.y,label:'Sun Shard'}:{x:620,y:640,label:'Whisperwood'}; }, reward:40 },
    { title:'The Mirror Shrine', text:'Carry the shards to the Mirror Lake shrine', target:()=>({x:2400,y:880,label:'Mirror Shrine'}), reward:60 },
    { title:'Beacon of the Sunscar', text:'Cross the desert and light the Sunscar Obelisk', target:()=>({x:2680,y:1800,label:'Sunscar Obelisk'}), reward:90 },
    { title:'The Sunken Crown', text:'Return to Castle Aurelia and claim the Crown', target:()=>({x:1680,y:1210,label:'Castle Gate'}), reward:150 },
  ];

  return { W,H,landmarks,roads,houses,npcs,shards,coins,trees,pines,cacti,rocks,flowers,lamps,quests,
           distToRoads,inLake,inDesert,inSnow,inForest };
})();

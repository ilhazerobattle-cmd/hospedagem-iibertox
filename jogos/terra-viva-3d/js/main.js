// TERRA VIVA 3D — motor do jogo: loop, controles, combate, IA, clima, veículos,
// construção, mapa, multiplayer (cliente) e ligação com todos os sistemas.
import * as THREE from 'three';
import { VERSION, ITEMS, itemOf, rarityOf, REGIONS, RECIPES, BUILD_PIECES, SKILLS } from './data.js';
import { GameState } from './state.js';
import { buildWorld, heightAt, biomeAt, regionAt, mulberry32 } from './world.js';
import { makeHuman, animateHuman, makeWeaponMesh, makeAnimal, animateAnimal, makeVehicle } from './models.js';
import * as Sys from './systems.js';
import { toast, openPanel, closePanel, isPanelOpen, refreshPanel } from './ui.js';

const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const dist2D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const rnd=mulberry32(777);
const state=new GameState();
const d=state.d;

// ---------- render ----------
const canvas=$('#game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=d.settings.quality!=='baixa';
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false; // sombra atualiza a cada 3 quadros (leve p/ celular)
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.08;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x87c5ee);
const camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,1600);
function applyQuality(){
  const q=d.settings.quality;
  const pr={baixa:1,media:Math.min(devicePixelRatio,1.25),alta:Math.min(devicePixelRatio,1.75),ultra:Math.min(devicePixelRatio,2)}[q];
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
  scene.fog.far=d.settings.renderDistance*2.1;
  scene.fog.near=d.settings.renderDistance*.32;
}
addEventListener('resize',applyQuality);

const world=buildWorld(scene,d.settings.quality);
applyQuality();

// ---------- áudio simples (sintetizado, sem arquivos) ----------
let audioCtx=null;
function tone(freq,dur=.12,type='sine',vol=.12,slide=0){
  if(!d.settings.sound) return;
  try{
    audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
    const o=audioCtx.createOscillator(), g=audioCtx.createGain();
    o.type=type; o.frequency.value=freq;
    if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide),audioCtx.currentTime+dur);
    g.gain.setValueAtTime(vol,audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+dur);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime+dur);
  }catch(e){}
}
const sfx={
  hit:()=>tone(160,.09,'square',.10,-70), hurt:()=>tone(220,.16,'sawtooth',.10,-120),
  pickup:()=>{tone(660,.09);setTimeout(()=>tone(990,.12),70);},
  levelup:()=>[523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,.22,'triangle',.14),i*110)),
  quest:()=>[784,988].forEach((f,i)=>setTimeout(()=>tone(f,.18,'triangle',.13),i*120)),
  coin:()=>tone(1320,.08,'square',.07),
  thunder:()=>tone(55,.7,'sawtooth',.16,-25),
  splash:()=>tone(320,.18,'sine',.08,-180),
};

// ---------- jogador ----------
let playerHuman=null, weaponMesh=null, hatMesh=null, backpackMesh=null;
const player={
  group:new THREE.Group(), velY:0, heading:d.heading||Math.PI, phase:0, speed:0,
  attackT:0, attackKind:null, attackCd:0, dodgeT:0, blocking:false, crouch:false,
  runToggle:false, inVehicle:null, climb:null, dead:false, specialCd:0, hurtCd:0,
};
scene.add(player.group);
function buildPlayerMesh(){
  if(playerHuman) player.group.remove(playerHuman.group);
  playerHuman=makeHuman(d.character);
  player.group.add(playerHuman.group);
  refreshEquipment();
}
function refreshEquipment(){
  if(!playerHuman) return;
  if(weaponMesh) playerHuman.armR.hand.remove(weaponMesh);
  weaponMesh=makeWeaponMesh(d.equipped.weapon);
  playerHuman.armR.hand.add(weaponMesh);
  if(hatMesh) playerHuman.headG.remove(hatMesh);
  hatMesh=null;
  if(d.inventory.chapeu){
    hatMesh=new THREE.Group();
    const brim=new THREE.Mesh(new THREE.CylinderGeometry(.34,.36,.035,16),
      new THREE.MeshStandardMaterial({color:0xe8cf8a,roughness:.9}));
    brim.position.y=.27; hatMesh.add(brim);
    const top=new THREE.Mesh(new THREE.CylinderGeometry(.17,.19,.16,14),
      new THREE.MeshStandardMaterial({color:0xe8cf8a,roughness:.9}));
    top.position.y=.35; hatMesh.add(top);
    playerHuman.headG.add(hatMesh);
  }
  if(backpackMesh) playerHuman.torso.remove(backpackMesh);
  backpackMesh=null;
  if(d.inventory.mochila){
    backpackMesh=new THREE.Mesh(new THREE.BoxGeometry(.42,.55,.24),
      new THREE.MeshStandardMaterial({color:0x2e7d4f,roughness:.85}));
    backpackMesh.position.set(0,.32,-.27); backpackMesh.castShadow=true;
    playerHuman.torso.add(backpackMesh);
  }
  if(d.equipped.armor && itemOf(d.equipped.armor)?.color)
    playerHuman.setShirt(itemOf(d.equipped.armor).color);
  else playerHuman.setShirt(d.character.shirt);
}
player.group.position.set(d.pos.x||0,0,d.pos.z??150);
player.group.position.y=heightAt(player.group.position.x,player.group.position.z);
buildPlayerMesh();

// ---------- entidades ----------
const npcs=[], enemies=[], animals=[], vehicles=[], drops=[], builtMeshes=[];
const NPC_DEFS=[
  ['Dona Marta','missao',6,64,0xd94f7a,'feminino'],['Capitão Rui','missao',-12,104,0x3a5a8a,'masculino'],
  ['Lojista Beto','loja',-22,96,0x2e9a5a,'masculino'],['Farmacêutica Lia','loja',22,96,0xf2f2f2,'feminino'],
  ['Caçador Zé','missao',-38,132,0x5a7a3a,'masculino'],['Pedreiro Tom','missao',34,168,0xb58a4a,'masculino'],
  ['Curandeira Ana','missao',-18,176,0x8a6ad9,'feminino'],['Ferreira Bia','missao',40,120,0x8a3a2e,'feminino'],
  ['Cozinheiro Pedro','missao',24,142,0xf2e2c4,'masculino'],['Carpinteiro Leo','missao',-10,140,0xa87a48,'masculino'],
  ['Sábia Lina','missao',492,548,0x6a4ad9,'feminino'],['Mercador Omar','loja',474,526,0xd9a03a,'masculino'],
  ['Vendedora Nina','loja',558,526,0x3ab8d9,'feminino'],['Mecânico Rafa','garagem',520,606,0x444c56,'masculino'],
  ['Pescador João','loja',84,900,0x2e8a8a,'masculino'],['Guia do Sertão','missao',676,-64,0xd98a3a,'masculino'],
  ['Lojista do Sertão','loja',652,-102,0xb5502e,'feminino'],['Turista Maya','conversa',512,584,0xff7a9c,'feminino'],
  ['Morador Carlos','conversa',-6,148,0x7a8a9a,'masculino'],['Moradora Júlia','conversa',12,104,0x57b8a2,'feminino'],
];
const DIALOGUES=[
  'Ouvi dizer que há um tesouro enterrado no Deserto Dourado…',
  'O Guardião da Montanha guarda algo mítico. Cuidado!',
  'Colete ervas na floresta, a curandeira paga bem.',
  'De noite os lobos ficam mais bravos. Leve uma arma!',
  'A Cidade Porto Sol tem garagem e mercado grande.',
  'Se construir uma base, ela fica salva no seu mundo.',
  'Pesque no lago com uma vara de pesca, rende um bom dinheiro.',
];
function nameSprite(text,color='#ffffff'){
  const c=document.createElement('canvas'); c.width=384; c.height=80;
  const ctx=c.getContext('2d');
  ctx.font='bold 40px sans-serif'; ctx.textAlign='center';
  ctx.shadowColor='#000'; ctx.shadowBlur=8; ctx.fillStyle=color;
  ctx.fillText(text,192,52);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false}));
  sp.scale.set(2.6,.54,1); sp.position.y=2.25;
  return sp;
}
function hpBar(){
  const g=new THREE.Group();
  const bg=new THREE.Mesh(new THREE.PlaneGeometry(1.15,.15),
    new THREE.MeshBasicMaterial({color:0x220000,transparent:true,opacity:.75,depthTest:false}));
  const fg=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.11),
    new THREE.MeshBasicMaterial({color:0xff4d5e,depthTest:false}));
  fg.position.z=.005; g.add(bg,fg); g.position.y=2.05;
  g.userData.fg=fg; return g;
}
for(const [name,role,x,z,shirt,gender] of NPC_DEFS){
  const human=makeHuman({gender,shirt,skin:[0xf2c9a0,0xc68863,0x8a5a3b,0x6a4230][Math.floor(rnd()*4)],
    hairColor:[0x201510,0x4a3220,0x111111,0x8a8a8a,0xb56a2e][Math.floor(rnd()*5)],
    hairStyle:Math.floor(rnd()*4),body:Math.floor(rnd()*3),scale:.94+rnd()*.12,
    pants:[0x2b3440,0x4a3a2a,0x2e4a3a,0x5a2e3a,0xd9d2c2][Math.floor(rnd()*5)]});
  human.group.position.set(x,heightAt(x,z),z);
  human.group.add(nameSprite(name,role==='loja'?'#a8ffc9':role==='missao'?'#ffe9a8':'#ffffff'));
  scene.add(human.group);
  npcs.push({name,role,human,home:{x,z},target:null,phase:rnd()*9,speed:0,wait:rnd()*3,heading:rnd()*6.28});
}
function spawnEnemy(kind,x,z,boss=false){
  let group,human=null,animal=null;
  if(kind==='bandido'||kind==='guardiao'){
    human=makeHuman({gender:'masculino',shirt:boss?0x2a2a36:0x6a2e2e,pants:0x222228,
      skin:0xc68863,hairColor:0x111111,scale:boss?1.85:1.02});
    group=human.group;
    const w=makeWeaponMesh(boss?'espada_cristal':'facao'); human.armR.hand.add(w);
    if(boss) group.add(nameSprite('👑 Guardião da Montanha','#ffb3c0'));
  } else {
    animal=makeAnimal(kind); group=animal.group;
  }
  group.position.set(x,heightAt(x,z),z); scene.add(group);
  const conf={bandido:{hp:70,dmg:11,xp:45,speed:4.6,aggro:26},
    guardiao:{hp:1500,dmg:34,xp:1800,speed:4.2,aggro:44},
    lobo:{hp:48,dmg:9,xp:32,speed:6.2,aggro:30},
    urso:{hp:220,dmg:20,xp:120,speed:5.0,aggro:24}}[kind];
  const lvlScale=1+Math.max(0,d.level-1)*.04;
  const e={kind,boss,group,human,animal,home:{x,z},hp:conf.hp*lvlScale,maxHp:conf.hp*lvlScale,
    dmg:conf.dmg,speed:conf.speed,aggro:conf.aggro,xp:conf.xp,phase:rnd()*9,heading:rnd()*6.28,
    attackCd:0,state:'idle',wait:rnd()*2,bar:hpBar(),respawn:0,dead:false,attackAnim:0};
  group.add(e.bar); enemies.push(e); return e;
}
const ENEMY_SPOTS=[
  ['bandido',-180,40],['bandido',-150,90],['bandido',190,240],['bandido',420,430],
  ['bandido',640,-200],['bandido',760,-320],['bandido',300,760],['bandido',-360,300],
  ['lobo',-480,-120],['lobo',-560,-240],['lobo',-420,-40],['lobo',-620,-60],
  ['lobo',-300,-320],['urso',-640,-560],['urso',-820,-680],
];
for(const [k,x,z] of ENEMY_SPOTS) spawnEnemy(k,x,z);
spawnEnemy('guardiao',-700,-720,true);

function spawnAnimal(kind,x,z){
  const animal=makeAnimal(kind);
  animal.group.position.set(x,heightAt(x,z),z); scene.add(animal.group);
  const conf={veado:{hp:40,xp:22,speed:6.8},cavalo:{hp:90,xp:18,speed:7.6},
    javali:{hp:65,xp:28,speed:5.4},galinha:{hp:12,xp:6,speed:3.2},
    cachorro:{hp:35,xp:14,speed:6.4},gato:{hp:22,xp:12,speed:5.8},
    vaca:{hp:110,xp:24,speed:3.4},porco:{hp:55,xp:20,speed:4.4},
    passaro:{hp:14,xp:16,speed:11},peixe:{hp:16,xp:14,speed:4.2}}[kind];
  const a={kind,animal,group:animal.group,home:{x,z},hp:conf.hp,maxHp:conf.hp,xp:conf.xp,
    speed:conf.speed,phase:rnd()*9,heading:rnd()*6.28,state:'idle',wait:rnd()*3,respawn:0,dead:false};
  animals.push(a); return a;
}
for(let i=0;i<9;i++) spawnAnimal('veado',-560+(rnd()-.5)*420,-160+(rnd()-.5)*420);
for(let i=0;i<5;i++) spawnAnimal('cavalo',-120+(rnd()-.5)*360,300+(rnd()-.5)*300);
for(let i=0;i<6;i++) spawnAnimal('javali',-480+(rnd()-.5)*380,-80+(rnd()-.5)*380);
for(let i=0;i<7;i++) spawnAnimal('galinha',(rnd()-.5)*90,120+(rnd()-.5)*90);
for(let i=0;i<5;i++) spawnAnimal('cachorro',(rnd()-.5)*110,125+(rnd()-.5)*110);
for(let i=0;i<4;i++) spawnAnimal('gato',520+(rnd()-.5)*170,560+(rnd()-.5)*170);
for(let i=0;i<5;i++) spawnAnimal('vaca',-188+(rnd()-.5)*26,341+(rnd()-.5)*20);
for(let i=0;i<5;i++) spawnAnimal('porco',-160+(rnd()-.5)*30,318+(rnd()-.5)*26);
for(let i=0;i<8;i++) spawnAnimal('passaro',(rnd()-.5)*700,120+(rnd()-.5)*700);
for(let i=0;i<7;i++) spawnAnimal('peixe',-240+(rnd()-.5)*220,520+(rnd()-.5)*220);
for(let i=0;i<5;i++) spawnAnimal('peixe',120+(rnd()-.5)*300,1010+(rnd()-.5)*120);

const VEHICLE_DEFS=[
  ['carro-vila','carro',14,96,0xd63a2e],['carro-cidade','carro',500,592,0x2277dd],
  ['moto-cidade','moto',542,592,0x222228],['caminhao-cidade','caminhao',560,640,0xe07a2e],
  ['carro-sertao','carro',664,-58,0xd9c9a8],['barco-praia','barco',126,958,0x2e8a8a],
  ['esportivo-cidade','esportivo',488,576,0xffb02e],['suv-vila','suv',-18,92,0x2e7d4f],
  ['picape-fazenda','picape',-158,352,0x8a3a2e],['onibus-cidade','onibus',520,512,0x2e9ad9],
  ['bicicleta-vila','bicicleta',7,138,0xe03a6a],['moto-sertao','moto',694,-66,0x7a4ad9],
];
for(const [id,kind,x,z,color] of VEHICLE_DEFS){
  const saved=d.vehicles[id]||{};
  const mesh=makeVehicle(kind,saved.color??color);
  const vx=saved.x??x, vz=saved.z??z;
  mesh.position.set(vx,Math.max(heightAt(vx,vz),kind==='barco'?.1:-99),vz);
  mesh.rotation.y=saved.rot??rnd()*6.28;
  scene.add(mesh);
  vehicles.push({id,kind,mesh,speed:0,steer:0,fuel:kind==='bicicleta'?100:(saved.fuel??72),hp:saved.hp??100,
    color:saved.color??color,maxSpeed:{carro:34,esportivo:46,suv:32,picape:30,caminhao:24,onibus:26,moto:38,bicicleta:11,barco:17}[kind]});
}
function saveVehicles(){
  for(const v of vehicles) d.vehicles[v.id]={fuel:Math.round(v.fuel),hp:Math.round(v.hp),
    color:v.color,x:Math.round(v.mesh.position.x),z:Math.round(v.mesh.position.z),rot:v.mesh.rotation.y};
}
function spawnDrop(itemId,x,z){
  const it=itemOf(itemId); if(!it) return;
  const r=rarityOf(it.rarity);
  const mesh=new THREE.Mesh(new THREE.OctahedronGeometry(.34,0),
    new THREE.MeshStandardMaterial({color:new THREE.Color(r.color),emissive:new THREE.Color(r.color),
      emissiveIntensity:.65,roughness:.3}));
  mesh.position.set(x,heightAt(x,z)+.65,z); scene.add(mesh);
  drops.push({itemId,mesh,x,z,t:0});
}

// ---------- entrada (teclado, mouse, toque) ----------
const keys={};
let camYaw=Math.PI, camPitch=.34, camDist=8.5, started=false;
const joy={x:0,y:0,active:false};
addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.target.tagName==='TEXTAREA') return;
  keys[e.code]=true;
  if(!started) return;
  if(e.code==='Escape') closePanel();
  if(isPanelOpen()) return;
  const panelKeys={KeyI:'inventario',KeyM:'missoes',KeyK:'habilidades',KeyC:'fabricacao',
    KeyB:'construir',Tab:'mapa',Enter:'online'};
  if(panelKeys[e.code]){ e.preventDefault(); openGamePanel(panelKeys[e.code]); }
  if(e.code==='KeyE') interact();
  if(e.code==='KeyF') placeBuild();
  if(e.code==='KeyR') buildRot+=Math.PI/4;
  if(e.code==='KeyX') removeBuild();
  if(e.code==='Space'){ e.preventDefault(); jump(); }
  if(e.code==='KeyJ') attack('leve');
  if(e.code==='KeyL') attack('pesado');
  if(e.code==='KeyQ') player.blocking=true;
  if(e.code==='ShiftLeft') player.runToggle=false;
});
addEventListener('keyup',e=>{ keys[e.code]=false; if(e.code==='KeyQ') player.blocking=false; });

let dragLook=null, downPos=null, downTime=0;
canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse' && e.button===2){ player.blocking=true; return; }
  dragLook={id:e.pointerId,x:e.clientX,y:e.clientY};
  downPos={x:e.clientX,y:e.clientY}; downTime=performance.now();
});
canvas.addEventListener('pointermove',e=>{
  if(!dragLook||e.pointerId!==dragLook.id) return;
  const dx=e.clientX-dragLook.x, dy=e.clientY-dragLook.y;
  dragLook.x=e.clientX; dragLook.y=e.clientY;
  camYaw-=dx*.0052; camPitch=clamp(camPitch+dy*.004,-.15,1.15);
});
canvas.addEventListener('pointerup',e=>{
  if(e.pointerType==='mouse' && e.button===2){ player.blocking=false; return; }
  if(downPos && Math.hypot(e.clientX-downPos.x,e.clientY-downPos.y)<7 &&
     performance.now()-downTime<350 && started && !isPanelOpen() && !player.inVehicle)
    attack('leve');
  dragLook=null; downPos=null;
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('wheel',e=>{ camDist=clamp(camDist+e.deltaY*.01,4.5,15); },{passive:true});

// analógico
const joyEl=$('#joystick'), knob=$('#joyKnob');
function joyMove(e){
  const r=joyEl.getBoundingClientRect();
  let dx=(e.clientX-(r.left+r.width/2))/(r.width/2);
  let dy=(e.clientY-(r.top+r.height/2))/(r.height/2);
  const len=Math.hypot(dx,dy);
  if(len>1){dx/=len;dy/=len;}
  joy.x=dx; joy.y=dy;
  knob.style.transform=`translate(calc(-50% + ${dx*38}px),calc(-50% + ${dy*38}px))`;
}
joyEl.addEventListener('pointerdown',e=>{joy.active=true;joyEl.setPointerCapture(e.pointerId);joyMove(e);});
joyEl.addEventListener('pointermove',e=>{if(joy.active)joyMove(e);});
const joyEnd=()=>{joy.active=false;joy.x=joy.y=0;knob.style.transform='translate(-50%,-50%)';};
joyEl.addEventListener('pointerup',joyEnd); joyEl.addEventListener('pointercancel',joyEnd);

function bindBtn(id,down,up){
  const el=$(id);
  el.addEventListener('pointerdown',e=>{e.preventDefault();down&&down();});
  if(up){ el.addEventListener('pointerup',up); el.addEventListener('pointercancel',up); el.addEventListener('pointerleave',up); }
}
bindBtn('#btnAttack',()=>attack('leve'));
bindBtn('#btnHeavy',()=>attack('pesado'));
bindBtn('#btnSpecial',()=>specialAttack());
bindBtn('#btnJump',()=>jump());
bindBtn('#btnInteract',()=>{ if(buildSelected) placeBuild(); else interact(); });
bindBtn('#btnRun',()=>{ player.runToggle=!player.runToggle;
  $('#btnRun').classList.toggle('toggled',player.runToggle); });
bindBtn('#btnCrouch',()=>{ player.crouch=!player.crouch;
  $('#btnCrouch').classList.toggle('toggled',player.crouch); });
let dodgeTimer=null;
bindBtn('#btnDodge',()=>{
  dodgeTimer=setTimeout(()=>{ player.blocking=true; toast('🛡️ Defendendo'); },260);
  dodge();
},()=>{ clearTimeout(dodgeTimer); player.blocking=false; });
document.querySelectorAll('#panelButtons button').forEach(b=>
  b.addEventListener('click',()=>openGamePanel(b.dataset.panel)));

// ---------- HUD ----------
function refreshHUD(){
  $('#playerName').textContent=d.character.name;
  $('#playerTitle').textContent=`Nv ${d.level} · ${state.title}`;
  $('#hpFill').style.width=clamp(d.hp/state.maxHp()*100,0,100)+'%';
  $('#hpText').textContent=`❤️ ${Math.ceil(d.hp)}/${state.maxHp()}`;
  $('#xpFill').style.width=clamp(d.xp/state.xpNeed*100,0,100)+'%';
  $('#xpText').textContent=`XP ${d.xp}/${state.xpNeed}`;
  $('#hungerFill').style.width=clamp(d.hunger,0,100)+'%';
  $('#thirstFill').style.width=clamp(d.thirst,0,100)+'%';
  $('#energyFill').style.width=clamp(d.energy/state.maxEnergy()*100,0,100)+'%';
  $('#moneyText').textContent=d.money;
  const hours=Math.floor(d.dayTime*24), mins=Math.floor((d.dayTime*24-hours)*60);
  $('#clockText').textContent=`${String(hours).padStart(2,'0')}:${String(mins).padStart(2,'0')}`;
  $('#weatherText').textContent={sol:'☀️',nublado:'☁️',chuva:'🌧️',tempestade:'⛈️',neblina:'🌫️'}[d.weather]||'☀️';
  const p=player.group.position;
  const region=regionAt(p.x,p.z);
  $('#regionText').textContent=region?region.name:({floresta:'Floresta',deserto:'Deserto',
    montanha:'Montanhas',praia:'Praia',cidade:'Cidade',lago:'Lago',agua:'Água',campo:'Campos'}[biomeAt(p.x,p.z)]||'Terra Viva');
  $('#coordsText').textContent=`${Math.round(p.x)}, ${Math.round(p.z)}`;
  updateObjective();
}
let trackedMission=null, gpsMarker=null;
function missionTargetPos(m){
  const p=player.group.position;
  if(!m) return null;
  if(m.type==='visit'){ const r=REGIONS.find(r=>r.id===m.target); return r?{x:r.x,z:r.z}:null; }
  if(m.type==='deliver'){ const n=npcs.find(n=>n.name===m.giver); return n?{x:n.home.x,z:n.home.z}:null; }
  if(m.type==='kill'){ const list=enemies.filter(e=>!e.dead&&e.kind===m.target);
    return list.sort((a,b)=>dist2D(p,a.group.position)-dist2D(p,b.group.position))[0]?.group.position||null; }
  if(m.type==='hunt'){ const list=animals.filter(a=>!a.dead&&a.kind===m.target);
    return list.sort((a,b)=>dist2D(p,a.group.position)-dist2D(p,b.group.position))[0]?.group.position||null; }
  if(m.type==='gather'){ const list=world.nodes.filter(n=>n.item===m.target&&n.respawn<=0);
    return list.sort((a,b)=>dist2D(p,a)-dist2D(p,b))[0]||null; }
  return null;
}
function updateObjective(){
  const el=$('#objective');
  const m=trackedMission?Sys.missionById(trackedMission):null;
  if(m && m.id in d.missions.active){
    const t=missionTargetPos(m);
    const dist=t?` · ${Math.round(dist2D(player.group.position,t))}m`:'';
    el.textContent=`📜 ${m.name}: ${Math.min(d.missions.active[m.id],m.count)}/${m.count}${dist}`;
    el.classList.remove('hidden');
  } else if(gpsMarker){
    el.textContent=`🧭 GPS: ${Math.round(dist2D(player.group.position,gpsMarker))}m`;
    el.classList.remove('hidden');
  } else el.classList.add('hidden');
}
function gainXp(amount,skillId=null,skillAmount=0){
  const events=state.addXp(amount);
  for(const ev of events){
    toast(`🌟 NÍVEL ${ev.level}! ${ev.title} (+${ev.reward} moedas)`,true);
    sfx.levelup();
  }
  if(skillId){
    const up=state.addSkillXp(skillId,skillAmount||Math.max(2,amount*.5));
    if(up) toast(`🌟 ${SKILLS.find(s=>s.id===up.skill).name} subiu para o nível ${up.lvl}! (+1 ponto)`,true);
  }
  refreshHUD();
}
function missionEvent(type,target,amount=1){
  const completed=Sys.missionProgress(state,type,target,amount);
  for(const m of completed){
    const res=Sys.completeMission(state,m);
    if(res.ok){ toast('📜 '+res.msg,true); sfx.quest();
      for(const ev of res.events||[]) toast(`🌟 NÍVEL ${ev.level}! ${ev.title}`,true);
      if(trackedMission===m.id) trackedMission=null;
    }
  }
  refreshHUD();
}

// ---------- construção ----------
let buildSelected=null, buildRot=0, buildGhost=null;
const PIECE_MAT=new THREE.MeshStandardMaterial({color:0xa87a48,roughness:.9});
function makePieceMesh(id,ghost=false){
  const g=new THREE.Group();
  const mat=ghost?new THREE.MeshStandardMaterial({color:0x7be495,transparent:true,opacity:.45})
    :PIECE_MAT;
  const add=(w,h,dep,x,y,z,c)=>{
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,dep),
      ghost?mat:new THREE.MeshStandardMaterial({color:c??0xa87a48,roughness:.9}));
    m.position.set(x,y,z); m.castShadow=!ghost; g.add(m); return m;
  };
  if(id==='fundacao') add(4,.35,4,0,.17,0,0x9a8a72);
  else if(id==='parede'){ add(4,3,.25,0,1.5,0); add(1.1,1.1,.3,0,1.9,0,0xffe9a8); }
  else if(id==='porta'){
    add(1.3,3,.25,-1.35,1.5,0); add(1.3,3,.25,1.35,1.5,0); add(1.4,.7,.25,0,2.65,0);
    const door=add(1.25,2.3,.09,0,1.15,0,0x6a4423); door.name='doorLeaf';
  }
  else if(id==='telhado'){ const r1=add(4.6,.16,2.6,0,3.6,-1.05,0xb5502e); r1.rotation.x=.6;
    const r2=add(4.6,.16,2.6,0,3.6,1.05,0xb5502e); r2.rotation.x=-.6; }
  else if(id==='cerca'){ for(let i=-1;i<=1;i++) add(.16,1.25,.16,i*1.8,.62,0);
    add(4,.14,.08,0,.95,0); add(4,.14,.08,0,.45,0); }
  else if(id==='escada'){ for(let i=0;i<8;i++) add(1.4,.12,.42,0,.4+i*.42,-1.4+i*.4); }
  else if(id==='cadeira'){ add(.62,.09,.62,0,.48,0); add(.62,.75,.09,0,.9,-.28);
    for(const [x,z] of [[-.26,-.26],[.26,-.26],[-.26,.26],[.26,.26]]) add(.08,.48,.08,x,.24,z); }
  else if(id==='mesa'){ add(1.9,.12,1.1,0,.82,0);
    for(const [x,z] of [[-.85,-.45],[.85,-.45],[-.85,.45],[.85,.45]]) add(.11,.82,.11,x,.41,z); }
  else if(id==='cama'){ add(1.3,.4,2.5,0,.35,0,0x7a5230); add(1.24,.22,2.4,0,.62,0,0x3a7bd5);
    add(1.0,.16,.55,0,.78,-.85,0xffffff); }
  else if(id==='fogueira'){
    for(let i=0;i<6;i++){ const log=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,1.1,6),
      ghost?mat:new THREE.MeshStandardMaterial({color:0x6a4423,roughness:.95}));
      log.rotation.z=Math.PI/2.4; log.rotation.y=i/6*6.28; log.position.y=.18; g.add(log); }
    if(!ghost){ const fire=new THREE.Mesh(new THREE.ConeGeometry(.42,1.05,8),
      new THREE.MeshStandardMaterial({color:0xff8a2e,emissive:0xff6a00,emissiveIntensity:1.6,transparent:true,opacity:.9}));
      fire.position.y=.62; fire.name='fire'; g.add(fire);
      const light=new THREE.PointLight(0xff9a3a,14,16,1.8); light.position.y=1.2; g.add(light); }
  }
  else if(id==='bau'){ add(1.3,.85,.9,0,.43,0,0x7a4a22); add(1.36,.22,.96,0,.95,0,0x9a6230); }
  else if(id==='bancada'){ add(2.2,.16,1.1,0,.95,0);
    for(const [x,z] of [[-1,-.45],[1,-.45],[-1,.45],[1,.45]]) add(.14,.95,.14,x,.47,z); }
  return g;
}
function buildPos(){
  const p=player.group.position;
  const fx=Math.sin(player.heading), fz=Math.cos(player.heading);
  const x=Math.round((p.x+fx*4.2)/2)*2, z=Math.round((p.z+fz*4.2)/2)*2;
  return {x,z,y:heightAt(x,z)};
}
function updateGhost(){
  if(buildGhost){ scene.remove(buildGhost); buildGhost=null; }
  if(!buildSelected||!started) return;
  buildGhost=makePieceMesh(buildSelected,true);
  const bp=buildPos();
  buildGhost.position.set(bp.x,bp.y,bp.z);
  buildGhost.rotation.y=buildRot;
  scene.add(buildGhost);
}
function placeBuild(){
  if(!buildSelected){ toast('Escolha uma peça no painel Construir (🏠).'); return; }
  const piece=BUILD_PIECES.find(p=>p.id===buildSelected);
  if(piece.item){
    if(!Sys.removeItem(state,piece.item,1)){ toast(`Você não tem ${itemOf(piece.item).name}. Fabrique antes.`); return; }
  } else {
    for(const [id,q] of Object.entries(piece.needs))
      if(Sys.invCount(state,id)<q){ toast(`Falta ${itemOf(id).name} (${Sys.invCount(state,id)}/${q}).`); return; }
    for(const [id,q] of Object.entries(piece.needs)) Sys.removeItem(state,id,q);
  }
  const bp=buildPos();
  const entry={piece:piece.id,x:bp.x,z:bp.z,rot:buildRot,open:false};
  d.buildings.push(entry);
  addBuiltMesh(entry);
  state.save(); sfx.pickup();
  toast(`🏠 ${piece.name} construído(a)!`);
  gainXp(6,'fabricacao',4);
}
function addBuiltMesh(entry){
  const mesh=makePieceMesh(entry.piece);
  mesh.position.set(entry.x,heightAt(entry.x,entry.z),entry.z);
  mesh.rotation.y=entry.rot;
  scene.add(mesh);
  builtMeshes.push({entry,mesh});
  if(['parede','cerca','bau','bancada','mesa'].includes(entry.piece))
    world.colliders.push({x:entry.x,z:entry.z,r:entry.piece==='parede'?1.9:.9,built:entry});
  if(entry.piece==='porta' && entry.open){
    const leaf=mesh.getObjectByName('doorLeaf');
    if(leaf){ leaf.rotation.y=-1.9; leaf.position.x=.6; }
  }
}
function removeBuild(){
  const p=player.group.position;
  let best=null,bestD=6;
  for(const b of builtMeshes){ const dd=dist2D(p,b.entry); if(dd<bestD){bestD=dd;best=b;} }
  if(!best){ toast('Nenhuma construção sua por perto para remover.'); return; }
  scene.remove(best.mesh);
  builtMeshes.splice(builtMeshes.indexOf(best),1);
  d.buildings.splice(d.buildings.indexOf(best.entry),1);
  for(let i=world.colliders.length-1;i>=0;i--)
    if(world.colliders[i].built===best.entry) world.colliders.splice(i,1);
  const piece=BUILD_PIECES.find(x=>x.id===best.entry.piece);
  if(piece?.needs) for(const [id,q] of Object.entries(piece.needs))
    Sys.addItem(state,id,Math.ceil(q/2));
  if(piece?.item) Sys.addItem(state,piece.item,1);
  state.save(); toast('Construção removida (parte dos materiais devolvida).');
}
for(const entry of d.buildings) addBuiltMesh(entry);

// ---------- ações dos painéis ----------
let currentShop='Loja';
function nearKind(kind,range=7){
  const p=player.group.position;
  if(world.stations.some(s=>s.kind===kind&&dist2D(p,s)<range)) return true;
  if(builtMeshes.some(b=>b.entry.piece===kind&&dist2D(p,b.entry)<range)) return true;
  return false;
}
const panelCtx={
  state,
  env:{},
  drawBigMap,
  actions:{
    useItem(id){
      const it=itemOf(id);
      if(id==='combustivel'){
        const v=nearestVehicle(9);
        if(!v){ toast('Nenhum veículo por perto para abastecer.'); return; }
        if(Sys.removeItem(state,id,1)){ v.fuel=100; saveVehicles(); state.save();
          toast('⛽ Tanque cheio!'); refreshPanel(); }
        return;
      }
      if(!Sys.removeItem(state,id,1)) return;
      if(it.food) d.hunger=clamp(d.hunger+it.food,0,100);
      if(it.drink) d.thirst=clamp(d.thirst+it.drink,0,100);
      if(it.energy) d.energy=clamp(d.energy+it.energy,0,state.maxEnergy());
      if(it.hp) d.hp=clamp(d.hp+it.hp,1,state.maxHp());
      toast(`${it.icon} Usou ${it.name}.`); sfx.pickup();
      state.save(); refreshHUD(); refreshPanel();
    },
    equip(id){
      const it=itemOf(id);
      if(it.cat==='arma'||it.cat==='ferramenta') d.equipped.weapon=id;
      else d.equipped.armor=id;
      refreshEquipment(); state.save();
      toast(`Equipou ${it.name}.`); refreshPanel();
    },
    drop(id){
      if(Sys.removeItem(state,id,1)){
        const p=player.group.position;
        spawnDrop(id,p.x+Math.sin(player.heading)*1.6,p.z+Math.cos(player.heading)*1.6);
        state.save(); refreshPanel();
      }
    },
    buy(id){ const r=Sys.buy(state,id); toast(r.msg); if(r.ok)sfx.coin(); refreshHUD(); refreshPanel(); },
    sell(id){ const r=Sys.sell(state,id); toast(r.msg); if(r.ok)sfx.coin(); refreshHUD(); refreshPanel(); },
    craft(recipeId){
      const recipe=RECIPES.find(r=>r.id===recipeId);
      const r=Sys.craft(state,recipe,nearKind('fogueira'),nearKind('bancada'));
      toast(r.msg);
      if(r.ok){ sfx.pickup(); gainXp(10,'fabricacao',12); missionEvent('craft','any'); }
      refreshPanel();
    },
    acceptMission(id){
      const m=Sys.missionById(id);
      d.missions.active[id]=0; trackedMission=id; state.save();
      toast(`📜 Missão aceita: ${m.name}`,true); sfx.quest();
      refreshPanel(); refreshHUD();
    },
    deliverMission(id){
      const m=Sys.missionById(id);
      const r=Sys.completeMission(state,m);
      toast(r.msg,r.ok);
      if(r.ok){ sfx.quest(); if(trackedMission===id)trackedMission=null; }
      refreshPanel(); refreshHUD();
    },
    trackMission(id){ trackedMission=id; gpsMarker=null; refreshHUD(); toast('🧭 Rastreando missão no mapa.'); },
    upgradeSkill(id){
      const st=d.skills[id];
      if(st.points<1||st.perks>=3) return;
      st.points--; st.perks++; state.save();
      const sk=SKILLS.find(s=>s.id===id);
      toast(`🌟 Melhoria desbloqueada: ${sk.perks[st.perks-1]} (${sk.name})`,true);
      sfx.levelup(); refreshPanel();
    },
    selectBuild(id){
      buildSelected=id; updateGhost();
      toast(`🏠 ${BUILD_PIECES.find(p=>p.id===id).name}: toque em ✋ Colocar (F) · R gira · B troca`);
      $('#btnInteract').classList.remove('hidden');
      $('#btnInteract').textContent='🏠';
    },
    setMarker(x,z){ gpsMarker={x,z}; trackedMission=null; refreshHUD(); toast('🧭 Destino marcado no GPS.'); },
    markRegion(id){ const r=REGIONS.find(r=>r.id===id); if(r) panelCtx.actions.setMarker(r.x,r.z); },
    fastTravel(id){
      const r=REGIONS.find(r=>r.id===id);
      if(!r||!d.discovered.includes(id)) return;
      if(d.money<30){ toast('Viagem rápida custa 30 moedas.'); return; }
      d.money-=30;
      player.group.position.set(r.x,heightAt(r.x,r.z+14),r.z+14);
      if(player.inVehicle) exitVehicle();
      state.save(); refreshHUD();
      toast(`✈️ Você viajou para ${r.name}.`,true); sfx.quest();
    },
    storageMove(id,dir){
      if(dir>0){ if(Sys.removeItem(state,id,1)) d.storage[id]=(d.storage[id]||0)+1; }
      else if((d.storage[id]||0)>=1){
        if(Sys.addItem(state,id,1)){ d.storage[id]--; if(d.storage[id]<=0)delete d.storage[id]; }
        else toast('Inventário cheio (peso).');
      }
      state.save(); refreshPanel();
    },
    garage(kind,colorHex){
      const v=nearestVehicle(16);
      if(!v){ toast('Nenhum veículo por perto da garagem.'); return; }
      const cost={fuel:80,repair:120,paint:150}[kind];
      if(d.money<cost){ toast(`Precisa de ${cost} moedas.`); return; }
      d.money-=cost;
      if(kind==='fuel') v.fuel=100;
      if(kind==='repair') v.hp=100;
      if(kind==='paint'&&colorHex){ v.color=parseInt(colorHex.slice(1),16); v.mesh.userData.setColor(v.color); }
      saveVehicles(); state.save(); refreshHUD();
      toast('🔧 Serviço feito no veículo!'); sfx.coin();
    },
    prestige(){
      if(state.doPrestige()){ toast(`★ PRESTÍGIO ${d.prestige}! Você renasceu como lenda.`,true);
        sfx.levelup(); refreshHUD(); refreshPanel(); }
    },
    setQuality(q){
      d.settings.quality=q; state.save();
      toast('Qualidade salva. Recarregando o mundo…');
      setTimeout(()=>location.reload(),700);
    },
    setDistance(v){ d.settings.renderDistance=v; state.save(); applyQuality(); refreshPanel(); },
    toggleSound(){ d.settings.sound=!d.settings.sound; state.save(); refreshPanel(); },
    exportBackup(){ state.exportBackup(); toast('💾 Backup exportado.'); },
    async importBackup(file){
      try{ await state.importBackup(file); toast('💾 Backup importado! Recarregando…');
        setTimeout(()=>location.reload(),700); }
      catch(e){ toast('Arquivo de backup inválido.'); }
    },
    resetGame(){
      if(confirm('Apagar todo o progresso e recomeçar do zero?')){
        state.reset(); location.reload();
      }
    },
    connectOnline(url){ connectOnline(url); },
    disconnectOnline(){ disconnectOnline(); refreshPanel(); },
    sendChat(text){ sendChat(text); },
    addFriend(name){
      if(!name) return;
      if(!d.friends.includes(name)) d.friends.push(name);
      state.save(); toast(`👤 ${name} adicionado(a) aos amigos.`); refreshPanel();
    },
  },
};
function openGamePanel(name,shopName=null){
  if(shopName) currentShop=shopName;
  const p=player.group.position;
  panelCtx.env={
    shopName:currentShop,
    nearFire:nearKind('fogueira'), nearBench:nearKind('bancada'),
    coords:`${Math.round(p.x)}, ${Math.round(p.z)}`,
    online:!!ws&&ws.readyState===1,
    onlineStatus:ws&&ws.readyState===1?'🟢 Conectado ao servidor':'⚪ Offline (NPCs locais)',
    chatHtml:chatLog.map(c=>`<div><b>${escapeHtml(c.from)}:</b> ${escapeHtml(c.text)}</div>`).join(''),
  };
  openPanel(name,panelCtx);
}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

// ---------- mapas ----------
const mapBase=document.createElement('canvas'); mapBase.width=mapBase.height=240;
(function paintMapBase(){
  const ctx=mapBase.getContext('2d');
  const colors={campo:'#5da24a',floresta:'#2e6b34',deserto:'#dfb96e',montanha:'#8a8578',
    praia:'#e6cf96',cidade:'#9a968c',lago:'#3a9ad9',agua:'#2e7fc7'};
  for(let y=0;y<240;y++) for(let x=0;x<240;x++){
    const wx=(x/240-.5)*2400, wz=(y/240-.5)*2400;
    ctx.fillStyle=colors[biomeAt(wx,wz)]||'#5da24a';
    ctx.fillRect(x,y,1,1);
  }
})();
function drawMinimap(){
  const cv=$('#minimap'), ctx=cv.getContext('2d');
  const p=player.group.position, scale=.55; // px por metro
  ctx.clearRect(0,0,132,132);
  const srcSize=132/scale/10; // px no mapBase (10m por px)
  const sx=(p.x/2400+.5)*240-srcSize/2, sy=(p.z/2400+.5)*240-srcSize/2;
  ctx.imageSmoothingEnabled=true;
  ctx.drawImage(mapBase,sx,sy,srcSize,srcSize,0,0,132,132);
  const dot=(x,z,color,r=3)=>{
    const dx=66+(x-p.x)*scale, dy=66+(z-p.z)*scale;
    if(dx<2||dx>130||dy<2||dy>130) return;
    ctx.fillStyle=color; ctx.beginPath(); ctx.arc(dx,dy,r,0,6.29); ctx.fill();
  };
  for(const n of npcs) dot(n.human.group.position.x,n.human.group.position.z,'#ffe9a8',2.4);
  for(const e of enemies) if(!e.dead) dot(e.group.position.x,e.group.position.z,'#ff4d5e',2.6);
  for(const v of vehicles) dot(v.mesh.position.x,v.mesh.position.z,'#7ad9ff',2.6);
  const m=trackedMission?Sys.missionById(trackedMission):null;
  const t=m?missionTargetPos(m):gpsMarker;
  if(t) dot(t.x,t.z,'#ffd76a',4.5);
  // jogador (seta)
  ctx.save(); ctx.translate(66,66); ctx.rotate(Math.atan2(Math.sin(player.heading),-Math.cos(player.heading))+Math.PI);
  ctx.fillStyle='#fff'; ctx.strokeStyle='#222'; ctx.lineWidth=1.4;
  ctx.beginPath(); ctx.moveTo(0,-8); ctx.lineTo(5.5,6); ctx.lineTo(-5.5,6); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
}
function drawBigMap(canvas){
  const ctx=canvas.getContext('2d'), S=canvas.width;
  ctx.drawImage(mapBase,0,0,S,S);
  const px=x=>(x/2400+.5)*S, pz=z=>(z/2400+.5)*S;
  ctx.font='bold 17px sans-serif'; ctx.textAlign='center';
  for(const r of REGIONS){
    const known=d.discovered.includes(r.id);
    ctx.fillStyle=known?'#ffd76a':'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(px(r.x),pz(r.z),known?7:5,0,6.29); ctx.fill();
    ctx.shadowColor='#000'; ctx.shadowBlur=5; ctx.fillStyle='#fff';
    ctx.fillText(known?r.name:'???',px(r.x),pz(r.z)-13);
    ctx.shadowBlur=0;
  }
  const m=trackedMission?Sys.missionById(trackedMission):null;
  const t=m?missionTargetPos(m):gpsMarker;
  const p=player.group.position;
  if(t){
    ctx.strokeStyle='#ffd76a'; ctx.lineWidth=3; ctx.setLineDash([8,7]);
    ctx.beginPath(); ctx.moveTo(px(p.x),pz(p.z)); ctx.lineTo(px(t.x),pz(t.z)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle='#ffd76a'; ctx.font='24px sans-serif';
    ctx.fillText('⭐',px(t.x),pz(t.z)+8);
  }
  ctx.fillStyle='#fff'; ctx.strokeStyle='#222'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(px(p.x),pz(p.z),8,0,6.29); ctx.fill(); ctx.stroke();
}

// ---------- combate ----------
function playerDamage(kind){
  const weapon=d.equipped.weapon?itemOf(d.equipped.weapon):null;
  let dmg=(weapon?.dmg||7)*(kind==='pesado'?1.75:1);
  dmg*=1+(d.skills.forca.lvl-1)*.05+(d.skills.forca.perks*.08);
  dmg*=1+(d.level-1)*.012;
  const critChance=.06+(d.skills.combate.lvl-1)*.008+d.skills.combate.perks*.03;
  const crit=Math.random()<critChance;
  if(crit) dmg*=1.9;
  return {dmg:Math.round(dmg*(0.88+Math.random()*.24)),crit};
}
function attack(kind){
  if(!started||isPanelOpen()||player.inVehicle||player.dead) return;
  if(player.attackCd>0) return;
  const cost=kind==='pesado'?16:7;
  if(d.energy<cost){ toast('⚡ Sem energia! Descanse ou coma algo.'); return; }
  d.energy-=cost;
  player.attackKind=kind; player.attackT=.0001;
  player.attackCd=kind==='pesado'?.78:.42;
  tone(kind==='pesado'?300:420,.1,'sine',.05,-160);
  const p=player.group.position;
  const range=kind==='pesado'?3.4:3.0;
  const fx=Math.sin(player.heading), fz=Math.cos(player.heading);
  const inFront=(x,z)=>{ const dx=x-p.x,dz=z-p.z,dd=Math.hypot(dx,dz);
    return dd<range && (dd<1.1 || (dx*fx+dz*fz)/dd>.25); };
  let hitSomething=false;
  for(const e of enemies){
    if(e.dead) continue;
    const ep=e.group.position;
    if(inFront(ep.x,ep.z)){ hitEnemy(e,kind); hitSomething=true; }
  }
  for(const a of animals){
    if(a.dead) continue;
    const ap=a.group.position;
    if(inFront(ap.x,ap.z)){ hitAnimal(a,kind); hitSomething=true; }
  }
  if(!hitSomething){
    const node=nearestNode(3.2);
    if(node && inFront(node.x,node.z)) gatherNode(node);
  }
  refreshHUD();
}
function specialAttack(){
  if(!started||isPanelOpen()||player.inVehicle) return;
  if(player.specialCd>0){ toast(`✨ Habilidade especial em ${Math.ceil(player.specialCd)}s.`); return; }
  if(d.energy<35){ toast('⚡ Precisa de 35 de energia.'); return; }
  d.energy-=35; player.specialCd=Math.max(6,16-d.skills.combate.perks*3);
  player.attackKind='pesado'; player.attackT=.0001;
  const p=player.group.position;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.16,8,32),
    new THREE.MeshBasicMaterial({color:0xc86bff,transparent:true,opacity:.9}));
  ring.rotation.x=Math.PI/2; ring.position.set(p.x,p.y+1,p.z);
  scene.add(ring); shockwaves.push({mesh:ring,t:0});
  tone(180,.5,'sawtooth',.14,520);
  for(const e of enemies) if(!e.dead&&dist2D(p,e.group.position)<7.5) hitEnemy(e,'especial');
  for(const a of animals) if(!a.dead&&dist2D(p,a.group.position)<7.5) hitAnimal(a,'especial');
  refreshHUD();
}
const shockwaves=[];
function hitEnemy(e,kind){
  const {dmg,crit}=playerDamage(kind==='especial'?'pesado':kind);
  const final=kind==='especial'?Math.round(dmg*1.5):dmg;
  e.hp-=final; e.state='chase'; sfx.hit();
  toast(`${crit?'💥 CRÍTICO! ':''}-${final} no ${e.kind==='guardiao'?'Guardião':e.kind}`);
  knockback(e.group,2.2);
  if(e.hp<=0) killEnemy(e);
}
function hitAnimal(a,kind){
  let {dmg,crit}=playerDamage(kind==='especial'?'pesado':kind);
  dmg=Math.round(dmg*(1+(d.skills.caca.lvl-1)*.06+d.skills.caca.perks*.1));
  a.hp-=dmg; a.state='flee'; sfx.hit();
  toast(`${crit?'💥 CRÍTICO! ':''}-${dmg} no ${a.kind}`);
  if(a.hp<=0){
    a.dead=true; a.respawn=45; a.group.visible=false;
    d.stats.kills++;
    for(const loot of Sys.lootFor(a.kind,state)){
      const ap=a.group.position; spawnDrop(loot,ap.x+(rnd()-.5)*2,ap.z+(rnd()-.5)*2);
    }
    gainXp(a.xp,'caca',14);
    missionEvent('hunt',a.kind);
  }
}
function killEnemy(e){
  e.dead=true; e.respawn=e.boss?600:75; e.group.visible=false;
  d.stats.kills++;
  const ep=e.group.position;
  for(const loot of Sys.lootFor(e.kind,state))
    spawnDrop(loot,ep.x+(rnd()-.5)*2.4,ep.z+(rnd()-.5)*2.4);
  const moneyGain=e.boss?2500:25+Math.floor(rnd()*55);
  d.money+=moneyGain;
  toast(`⚔️ ${e.boss?'GUARDIÃO DERROTADO!':e.kind+' derrotado'} +${moneyGain} moedas`,e.boss);
  gainXp(e.xp,'combate',18);
  missionEvent('kill',e.kind);
  if(e.boss) $('#bossBar').classList.add('hidden');
  state.save();
}
function knockback(group,force){
  const p=player.group.position, gp=group.position;
  const dx=gp.x-p.x, dz=gp.z-p.z, len=Math.hypot(dx,dz)||1;
  gp.x+=dx/len*force; gp.z+=dz/len*force;
  gp.y=heightAt(gp.x,gp.z);
}
function damagePlayer(amount,source=''){
  if(player.dead||player.dodgeT>0) return;
  let dmg=amount;
  const armor=d.equipped.armor?itemOf(d.equipped.armor):null;
  dmg*=1-clamp(((armor?.def||0)+(d.skills.defesa.lvl-1)*1.2+d.skills.defesa.perks*4)/120,0,.72);
  if(player.blocking){ dmg*=.28; toast('🛡️ Bloqueou!'); tone(500,.08,'square',.08); }
  dmg=Math.max(1,Math.round(dmg));
  d.hp-=dmg; sfx.hurt();
  $('#damageVignette').style.opacity='1';
  setTimeout(()=>$('#damageVignette').style.opacity='0',220);
  if(source) toast(`❤️ -${dmg} (${source})`);
  if(d.hp<=0) die();
  refreshHUD();
}
function die(){
  player.dead=true; d.stats.deaths++;
  const lost=Math.floor(d.money*.05); d.money-=lost;
  toast(`💀 Você desmaiou e acordou na Vila Aurora. Perdeu ${lost} moedas.`,true);
  setTimeout(()=>{
    player.dead=false; d.hp=state.maxHp()*.7; d.hunger=Math.max(d.hunger,45); d.thirst=Math.max(d.thirst,45);
    if(player.inVehicle) exitVehicle();
    player.group.position.set(0,heightAt(0,134),134);
    player.group.rotation.x=0;
    state.save(); refreshHUD();
  },1400);
}
function jump(){
  if(!started||isPanelOpen()||player.inVehicle) return;
  const p=player.group.position;
  const ground=groundHeightAt(p.x,p.z);
  if(Math.abs(p.y-ground)<.25 && !inWater()){ player.velY=7.6; tone(380,.1,'sine',.05,120); }
}
function dodge(){
  if(!started||isPanelOpen()||player.inVehicle||player.dodgeT>0) return;
  if(d.energy<14){ toast('⚡ Sem energia para esquivar.'); return; }
  d.energy-=14; player.dodgeT=.42;
  tone(520,.14,'sine',.06,-260);
}
function inWater(){
  const p=player.group.position;
  return heightAt(p.x,p.z)<.15;
}
function groundHeightAt(x,z){
  let g=heightAt(x,z);
  for(const st of world.stations)
    if(st.kind==='escada'&&st.topY&&Math.hypot(x-st.topX,z-st.topZ)<3.4) g=Math.max(g,st.topY);
  for(const b of builtMeshes){
    if(b.entry.piece==='fundacao'&&dist2D({x,z},b.entry)<2.6) g=Math.max(g,heightAt(b.entry.x,b.entry.z)+.35);
    if(b.entry.piece==='telhado'&&dist2D({x,z},b.entry)<2.4) g=Math.max(g,heightAt(b.entry.x,b.entry.z)+3.9);
  }
  return g;
}

// ---------- interação e coleta ----------
function nearestVehicle(range=6){
  const p=player.inVehicle?player.inVehicle.mesh.position:player.group.position;
  let best=null,bd=range;
  for(const v of vehicles){ const dd=dist2D(p,v.mesh.position); if(dd<bd){bd=dd;best=v;} }
  return best;
}
function nearestNode(range=3.4){
  const p=player.group.position;
  let best=null,bd=range;
  for(const n of world.nodes){
    if(n.respawn>0) continue;
    const dd=dist2D(p,n); if(dd<bd){bd=dd;best=n;}
  }
  return best;
}
function gatherNode(node){
  const tool=d.equipped.weapon?itemOf(d.equipped.weapon):null;
  const rightTool=(node.kind==='arvore'&&d.equipped.weapon==='machado')||
                  ((node.kind==='pedra'||node.kind==='minerio')&&d.equipped.weapon==='picareta');
  node.hp-=rightTool?2:1;
  player.attackKind='leve'; player.attackT=.0001;
  sfx.hit();
  if(node.hp>0){ toast(`${node.label}: continue coletando…`); return; }
  node.respawn=node.kind==='erva'||node.kind==='fruta'?50:95;
  node.hp=node.maxHp;
  if(node.mesh) node.mesh.visible=false;
  let qty=1+Math.floor(rnd()*2);
  if(rightTool) qty+=1;
  if(Math.random()<(d.skills.coleta.lvl-1)*.04+d.skills.coleta.perks*.12) qty+=1;
  const it=itemOf(node.item);
  if(Sys.addItem(state,node.item,qty)){
    toast(`${it.icon} +${qty} ${it.name}`);
    d.stats.gathered+=qty;
    missionEvent('gather',node.item,qty);
  } else {
    spawnDrop(node.item,node.x+1,node.z+1);
    toast('🎒 Inventário cheio! O recurso caiu no chão.');
  }
  if(node.kind==='cacto') d.thirst=clamp(d.thirst+22,0,100);
  gainXp(node.kind==='minerio'?16:8,'coleta',10);
  state.save(); refreshHUD();
}
function currentInteract(){
  if(!started||isPanelOpen()) return null;
  const p=player.group.position;
  if(player.inVehicle) return {label:`Sair do veículo`,run:()=>exitVehicle()};
  const cands=[];
  for(const n of npcs){
    const dd=dist2D(p,n.human.group.position);
    if(dd<3.6) cands.push({dd,label:`Falar com ${n.name}`,run:()=>talkNpc(n)});
  }
  for(const st of world.stations){
    const dd=dist2D(p,st);
    if(dd<4.2) cands.push({dd,label:stationLabel(st),run:()=>useStation(st)});
  }
  for(const b of builtMeshes){
    const dd=dist2D(p,b.entry);
    if(dd<4 && ['cama','fogueira','bancada','bau','porta','escada'].includes(b.entry.piece))
      cands.push({dd,label:builtLabel(b.entry.piece),run:()=>useBuilt(b)});
  }
  const v=nearestVehicle(5.2);
  if(v) cands.push({dd:dist2D(p,v.mesh.position),
    label:`Dirigir ${{carro:'carro',moto:'moto',caminhao:'caminhão',barco:'barco'}[v.kind]} (⛽${Math.round(v.fuel)}%)`,
    run:()=>enterVehicle(v)});
  for(const c of world.chests){
    if(c.opened) continue;
    const dd=dist2D(p,c);
    if(dd<3.4) cands.push({dd,label:'Abrir baú secreto',run:()=>openChest(c)});
  }
  const node=nearestNode(3.4);
  if(node) cands.push({dd:dist2D(p,node),label:`Coletar: ${node.label}`,run:()=>gatherNode(node)});
  if(inWater()||biomeAt(p.x,p.z)==='lago'||biomeAt(p.x,p.z)==='praia'){
    if(d.inventory.vara_pesca)
      cands.push({dd:2.5,label:'Pescar 🎣',run:fish});
    else if(inWater())
      cands.push({dd:2.6,label:'Beber água 💧',run:()=>{ d.thirst=clamp(d.thirst+35,0,100);
        toast('💧 Você bebeu água.'); sfx.splash(); refreshHUD(); }});
  }
  cands.sort((a,b)=>a.dd-b.dd);
  return cands[0]||null;
}
function stationLabel(st){
  return {loja:`Abrir ${st.name}`,fogueira:'Cozinhar na fogueira',bancada:'Usar bancada',
    cama:'Dormir (recupera vida/energia)',bau:'Abrir baú',garagem:'Abrir garagem',
    escada:'Escalar a torre'}[st.kind]||st.name;
}
function builtLabel(piece){
  return {cama:'Dormir na sua cama',fogueira:'Cozinhar na sua fogueira',
    bancada:'Usar sua bancada',bau:'Abrir seu baú',porta:'Abrir/fechar porta',
    escada:'Subir sua escada'}[piece]||piece;
}
function useStation(st){
  if(st.kind==='loja') openGamePanel('loja',st.name);
  else if(st.kind==='garagem') openGamePanel('garagem');
  else if(st.kind==='bau') openGamePanel('bau');
  else if(st.kind==='fogueira'||st.kind==='bancada') openGamePanel('fabricacao');
  else if(st.kind==='cama') sleep();
  else if(st.kind==='escada')
    player.climb={from:player.group.position.clone(),
      to:new THREE.Vector3(st.topX,st.topY,st.topZ),t:0};
}
function useBuilt(b){
  const piece=b.entry.piece;
  if(piece==='cama') sleep();
  else if(piece==='fogueira'||piece==='bancada') openGamePanel('fabricacao');
  else if(piece==='bau') openGamePanel('bau');
  else if(piece==='porta'){
    b.entry.open=!b.entry.open;
    const leaf=b.mesh.getObjectByName('doorLeaf');
    if(leaf){ leaf.rotation.y=b.entry.open?-1.9:0; leaf.position.x=b.entry.open?.6:0; }
    state.save(); tone(240,.12,'square',.06);
  }
  else if(piece==='escada'){
    const y=heightAt(b.entry.x,b.entry.z);
    player.climb={from:player.group.position.clone(),
      to:new THREE.Vector3(b.entry.x,y+3.6,b.entry.z),t:0};
  }
}
function sleep(){
  d.hp=state.maxHp(); d.energy=state.maxEnergy();
  d.hunger=clamp(d.hunger-18,5,100); d.thirst=clamp(d.thirst-22,5,100);
  d.dayTime=.30; // amanhecer
  toast('😴 Você dormiu e acordou renovado(a) ao amanhecer.',true);
  sfx.quest(); state.save(); refreshHUD();
}
function talkNpc(n){
  player.heading=Math.atan2(n.human.group.position.x-player.group.position.x,
    n.human.group.position.z-player.group.position.z);
  if(n.role==='loja'){ openGamePanel('loja','Loja de '+n.name); return; }
  if(n.role==='garagem'){ openGamePanel('garagem'); return; }
  if(n.role==='missao'){
    toast(`💬 ${n.name}: “Tenho missões para você!”`,true);
    openGamePanel('missoes');
    return;
  }
  toast(`💬 ${n.name}: “${DIALOGUES[Math.floor(rnd()*DIALOGUES.length)]}”`);
  gainXp(3,'exploracao',3);
}
function openChest(c){
  c.opened=true;
  c.lid.rotation.x=-1.15; c.lid.position.z=-.4;
  const loot=c.loot;
  if(Sys.addItem(state,loot,1)) toast(`🎁 Tesouro secreto: ${itemOf(loot).icon} ${itemOf(loot).name}!`,true);
  else { spawnDrop(loot,c.x+1,c.z); toast('🎁 Tesouro caiu no chão (inventário cheio).',true); }
  if(Math.random()<.6) spawnDrop('moeda_antiga',c.x-1,c.z+1);
  d.money+=150;
  gainXp(120,'exploracao',25);
  missionEvent('gather',loot,1);
  sfx.levelup(); state.save(); refreshHUD();
}
function fish(){
  player.attackKind='leve'; player.attackT=.0001;
  toast('🎣 Pescando…');
  setTimeout(()=>{
    if(Math.random()<.72){
      if(Sys.addItem(state,'peixe',1)) toast('🐟 Você pescou um peixe!');
      else spawnDrop('peixe',player.group.position.x+1,player.group.position.z);
      gainXp(14,'caca',10); sfx.splash();
    } else toast('🎣 O peixe escapou… tente de novo.');
    state.save();
  },1100);
}
function interact(){
  const cur=currentInteract();
  if(cur){ player.interactT=.55; cur.run(); }
}

// ---------- veículos ----------
function enterVehicle(v){
  if(v.fuel<=0&&v.kind!=='bicicleta'){ toast('⛽ Sem combustível! Use um galão ou vá à garagem.'); }
  player.inVehicle=v;
  player.doorT=1;
  v.mesh.userData.setDoor?.(1);
  setTimeout(()=>{ if(player.inVehicle===v) v.mesh.userData.setDoor?.(0); },650);
  toast(`🚗 Dirigindo ${v.kind}. Analógico/WASD dirige · ✋/E sai.`);
  $('#vehicleHud').classList.remove('hidden');
}
function exitVehicle(){
  const v=player.inVehicle; if(!v) return;
  player.inVehicle=null; v.speed=0;
  v.mesh.userData.setDoor?.(1);
  setTimeout(()=>v.mesh.userData.setDoor?.(0),650);
  v.mesh.userData.headlight.intensity=0;
  playerHuman.group.visible=true;
  const mp=v.mesh.position;
  player.group.position.set(mp.x+2.6,heightAt(mp.x+2.6,mp.z),mp.z);
  $('#vehicleHud').classList.add('hidden');
  saveVehicles(); state.save();
}
function updateVehicle(dt,input){
  const v=player.inVehicle; if(!v) return;
  const throttle=input.y; // -1..1 (frente positivo)
  const steer=input.x;
  const accel=v.kind==='barco'?9:15;
  if(v.fuel>0) v.speed+=throttle*accel*dt;
  v.speed-=v.speed*(v.kind==='barco'?.55:.85)*dt;
  if(Math.abs(throttle)<.05) v.speed-=v.speed*1.6*dt;
  v.speed=clamp(v.speed,-v.maxSpeed*.35,v.maxSpeed);
  if(Math.abs(v.speed)>.4){
    v.mesh.rotation.y-=steer*dt*(v.kind==='moto'?1.5:1.05)*Math.sign(v.speed)*clamp(Math.abs(v.speed)/9,0,1);
    v.fuel=Math.max(0,v.fuel-Math.abs(v.speed)*dt*.055);
  }
  const fx=Math.sin(v.mesh.rotation.y), fz=Math.cos(v.mesh.rotation.y);
  v.mesh.position.x+=fx*v.speed*dt;
  v.mesh.position.z+=fz*v.speed*dt;
  v.mesh.position.x=clamp(v.mesh.position.x,-1160,1160);
  v.mesh.position.z=clamp(v.mesh.position.z,-1160,1160);
  const ground=heightAt(v.mesh.position.x,v.mesh.position.z);
  if(v.kind==='barco'){
    v.mesh.position.y=lerp(v.mesh.position.y,Math.max(ground,.05),dt*4);
    v.mesh.rotation.z=Math.sin(performance.now()*.0012)*.03;
    if(ground>1.2){ v.speed*=.4; }
  } else {
    v.mesh.position.y=lerp(v.mesh.position.y,ground,dt*7);
    if(ground<.1){ v.speed*=.55; if(Math.abs(v.speed)>3) toast('💧 Veículo na água! Saia daí.'); }
  }
  for(const w of v.mesh.userData.wheels){
    if(w.userData.spin) w.userData.spin.rotation.x+=v.speed*dt*2.4;
    else w.rotation.x+=v.speed*dt*2.4;
    if(w.userData.steerable) w.rotation.y=-steer*.42;
  }
  const bounce=Math.sin(performance.now()*.018)*Math.min(1,Math.abs(v.speed)/22)*.035;
  if(v.mesh.userData.bodyGroup){
    v.mesh.userData.bodyGroup.position.y=bounce;
    v.mesh.userData.bodyGroup.rotation.z=steer*Math.min(1,Math.abs(v.speed)/26)*.045;
    v.mesh.userData.bodyGroup.rotation.x=clamp(-throttle*.02,-.03,.03);
  }
  const night=d.dayTime<.24||d.dayTime>.76;
  v.mesh.userData.headlight.intensity=night?260:0;
  v.mesh.userData.headlightMat.emissiveIntensity=night?2.6:.25;
  v.mesh.userData.setDamage?.(v.hp);
  // colisão simples
  for(const c of world.colliders){
    const dd=dist2D(v.mesh.position,c);
    if(dd<c.r+1.4&&dd>0){
      const push=(c.r+1.4-dd);
      v.mesh.position.x+=(v.mesh.position.x-c.x)/dd*push;
      v.mesh.position.z+=(v.mesh.position.z-c.z)/dd*push;
      if(Math.abs(v.speed)>9){ v.hp=Math.max(0,v.hp-8); v.mesh.userData.setDamage?.(v.hp); toast('💥 Bateu! Veículo danificado.'); sfx.hit(); }
      v.speed*=.45;
    }
  }
  // personagem sentado no banco do motorista, visível dirigindo
  const seatOff={carro:[-.45,.42,-.15],esportivo:[-.48,.30,-.15],suv:[-.5,.55,-.05],
    picape:[-.5,.5,.55],caminhao:[-.55,.75,2.05],onibus:[-.55,.75,3.4],
    moto:[0,.62,-.35],bicicleta:[0,.72,-.22],barco:[-.35,.75,.55]}[v.kind]||[0,.5,0];
  const cosY=Math.cos(v.mesh.rotation.y), sinY=Math.sin(v.mesh.rotation.y);
  player.group.position.set(
    v.mesh.position.x+seatOff[0]*cosY+seatOff[2]*sinY,
    v.mesh.position.y+seatOff[1],
    v.mesh.position.z-seatOff[0]*sinY+seatOff[2]*cosY);
  player.heading=v.mesh.rotation.y;
  player.group.rotation.y=player.heading;
  player.phase+=dt*2;
  animateHuman(playerHuman,player.phase,0,{sit:true,interact:v.kind!=='bicicleta'});
  $('#vehicleHud').textContent=
    `${{carro:'🚗',esportivo:'🏎️',suv:'🚙',picape:'🛻',moto:'🏍️',caminhao:'🚚',onibus:'🚌',bicicleta:'🚲',barco:'⛵'}[v.kind]} ${Math.abs(Math.round(v.speed*3.6))} km/h · ⛽ ${Math.round(v.fuel)}% · 🔧 ${Math.round(v.hp)}%`;
}

// ---------- multiplayer (cliente WebSocket) ----------
let ws=null; const remotePlayers=new Map(); const chatLog=[];
function connectOnline(url){
  if(!url){ toast('Cole o endereço do servidor (ex.: ws://localhost:8080).'); return; }
  d.settings.serverUrl=url; state.save();
  disconnectOnline(true);
  toast('🌐 Conectando ao servidor…');
  try{ ws=new WebSocket(url); }catch(e){ toast('Endereço inválido.'); return; }
  ws.onopen=()=>{
    ws.send(JSON.stringify({type:'hello',name:d.character.name,
      character:d.character,level:d.level}));
    toast('🟢 Conectado! Outros jogadores aparecem no mundo.',true);
    refreshPanel();
  };
  ws.onmessage=ev=>{
    let msg; try{ msg=JSON.parse(ev.data); }catch(e){ return; }
    if(msg.type==='chat'){
      chatLog.push({from:msg.from,text:msg.text});
      if(chatLog.length>60) chatLog.shift();
      toast(`💬 ${msg.from}: ${msg.text}`);
      if(isPanelOpen()) openGamePanel('online');
    } else if(msg.type==='players'){
      const seen=new Set();
      for(const rp of msg.players){
        if(rp.id===msg.you) continue;
        seen.add(rp.id);
        let entry=remotePlayers.get(rp.id);
        if(!entry){
          const human=makeHuman(rp.character||{});
          human.group.add(nameSprite(`${rp.name} · Nv ${rp.level||1}`,'#a8d8ff'));
          scene.add(human.group);
          entry={human,phase:0,lastPos:null};
          remotePlayers.set(rp.id,entry);
        }
        const g=entry.human.group;
        const moved=entry.lastPos?Math.hypot(rp.x-entry.lastPos.x,rp.z-entry.lastPos.z):0;
        entry.phase+=moved*1.6; entry.lastPos={x:rp.x,z:rp.z};
        g.position.set(rp.x,rp.y,rp.z); g.rotation.y=rp.heading||0;
        animateHuman(entry.human,entry.phase,moved*8,{});
      }
      for(const [id,entry] of remotePlayers)
        if(!seen.has(id)){ scene.remove(entry.human.group); remotePlayers.delete(id); }
    } else if(msg.type==='system'){
      toast('🌐 '+msg.text);
    }
  };
  ws.onclose=()=>{ if(ws){ toast('⚪ Desconectado do servidor.'); ws=null; refreshPanel(); } };
  ws.onerror=()=>toast('Não foi possível conectar. O servidor está ligado?');
}
function disconnectOnline(silent=false){
  if(ws){ const old=ws; ws=null; old.onclose=null; old.close(); }
  for(const [,entry] of remotePlayers) scene.remove(entry.human.group);
  remotePlayers.clear();
  if(!silent) toast('⚪ Você saiu do online.');
}
function sendChat(text){
  chatLog.push({from:d.character.name,text});
  if(ws&&ws.readyState===1) ws.send(JSON.stringify({type:'chat',text}));
  else toast('💬 Mensagem local (conecte ao servidor para outros verem).');
  if(isPanelOpen()) openGamePanel('online');
}
setInterval(()=>{
  if(ws&&ws.readyState===1&&started){
    const p=player.group.position;
    ws.send(JSON.stringify({type:'pos',x:p.x,y:p.y,z:p.z,heading:player.heading,level:d.level}));
  }
},120);

// ---------- clima, dia/noite, eventos ----------
const rainCount=d.settings.quality==='baixa'?500:1300;
const rainGeo=new THREE.BufferGeometry();
const rainPos=new Float32Array(rainCount*3);
for(let i=0;i<rainCount;i++){
  rainPos[i*3]=(rnd()-.5)*90; rainPos[i*3+1]=rnd()*42; rainPos[i*3+2]=(rnd()-.5)*90;
}
rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
const rain=new THREE.Points(rainGeo,new THREE.PointsMaterial({
  color:0xaed8ff,size:.16,transparent:true,opacity:.75}));
rain.visible=false; scene.add(rain);
let weatherTimer=70, eventTimer=110, lightningT=0;
const WEATHER_NAMES={sol:'☀️ Sol',nublado:'☁️ Nublado',chuva:'🌧️ Chuva',tempestade:'⛈️ Tempestade',neblina:'🌫️ Neblina'};
function setWeather(w,announce=true){
  d.weather=w;
  rain.visible=(w==='chuva'||w==='tempestade');
  if(announce&&started) toast(`Clima: ${WEATHER_NAMES[w]}`);
  refreshHUD();
}
function randomWeather(){
  const r=Math.random();
  setWeather(r<.45?'sol':r<.65?'nublado':r<.82?'chuva':r<.92?'neblina':'tempestade');
  weatherTimer=80+Math.random()*110;
}
function randomEvent(){
  const p=player.group.position;
  const roll=Math.random();
  if(roll<.4){
    const x=clamp(p.x+(rnd()-.5)*500,-1050,1050), z=clamp(p.z+(rnd()-.5)*500,-1050,1050);
    spawnDrop(rnd()<.5?'cristal':'moeda_antiga',x,z);
    gpsMarker={x,z}; trackedMission=null;
    toast('🎁 Evento: um tesouro caiu do céu! Marcado no GPS.',true);
  } else if(roll<.7){
    for(let i=0;i<4;i++) spawnAnimal('veado',p.x+(rnd()-.5)*160,p.z+(rnd()-.5)*160);
    toast('🦌 Evento: migração de veados por perto!',true);
  } else {
    toast('⚠️ Evento: bandidos foram vistos nas redondezas…',true);
    for(let i=0;i<3;i++) spawnEnemy('bandido',p.x+(rnd()-.5)*220,p.z+(rnd()-.5)*220);
  }
  sfx.quest();
}
function temperature(){
  const p=player.group.position, biome=biomeAt(p.x,p.z);
  let t=24;
  if(biome==='deserto') t=38;
  if(biome==='montanha') t=6-heightAt(p.x,p.z)*.12;
  if(biome==='floresta') t=21;
  if(biome==='praia'||biome==='lago'||biome==='agua') t=27;
  const nightFactor=Math.cos((d.dayTime-.5)*Math.PI*2); // -1 meia-noite .. 1 meio-dia
  t+=nightFactor*4.5;
  if(d.weather==='chuva') t-=4;
  if(d.weather==='tempestade') t-=6;
  if(nearKind('fogueira',6)) t=Math.max(t,22);
  if(world.colliders.some(c=>c.house&&dist2D(p,c)<7)) t=lerp(t,23,.6); // abrigo
  return Math.round(t);
}
const skyDay=new THREE.Color(0x87c5ee), skyNight=new THREE.Color(0x0b1626),
      skyDusk=new THREE.Color(0xf2a56b), skyStorm=new THREE.Color(0x5a6a7a);
function updateSky(dt){
  d.dayTime=(d.dayTime+dt/720)%1; // dia completo = 12 min
  const ang=(d.dayTime-.25)*Math.PI*2; // 0.25 amanhecer, 0.5 meio-dia
  const sunH=Math.sin(ang);
  const p=player.group.position;
  world.sun.position.set(p.x+Math.cos(ang)*260,Math.max(sunH,0)*300+18,p.z+120);
  world.sun.target.position.copy(p);
  world.sun.intensity=clamp(sunH,0,1)*2.7;
  world.sun.color.setHSL(.1,clamp(1-sunH,0,1)*.65,.72);
  world.hemi.intensity=.22+clamp(sunH,0,1)*.68;
  const dayF=clamp(sunH*1.6+.25,0,1);
  const sky=skyNight.clone().lerp(skyDay,dayF);
  const duskF=clamp(1-Math.abs(sunH)*3.2,0,1);
  sky.lerp(skyDusk,duskF*.55);
  if(d.weather==='tempestade'||d.weather==='chuva') sky.lerp(skyStorm,.55);
  if(d.weather==='neblina') sky.lerp(new THREE.Color(0xc8d4dc),.7);
  scene.background.copy(sky);
  scene.fog.color.copy(sky);
  if(world.skyDome){
    world.skyDome.position.set(p.x,0,p.z);
    world.skyDome.material.uniforms.bottom.value.copy(sky);
    world.skyDome.material.uniforms.top.value.copy(sky).lerp(new THREE.Color(0x2e7fc7),dayF*.55);
  }
  if(world.cullables&&(fpsCount%24===0)){ // occlusion/distance culling
    for(const c of world.cullables)
      c.group.visible=Math.hypot(c.x-p.x,c.z-p.z)<c.dist;
  }
  if(world.trafficLights){
    const phase=Math.floor(performance.now()/2600)%3;
    for(const lights of world.trafficLights)
      lights.forEach((lamp,i)=>{ lamp.material.emissiveIntensity=i===phase?2.0:.12; });
  }
  const fogFar=d.settings.renderDistance*2.1;
  scene.fog.far=d.weather==='neblina'?fogFar*.32:d.weather==='tempestade'?fogFar*.55:fogFar;
  world.stars.material.opacity=clamp(-sunH*1.6,0,1)*.95;
  world.stars.position.set(p.x,0,p.z);
  world.sunBall.position.set(p.x+Math.cos(ang)*1400,Math.sin(ang)*1050+30,p.z-500);
  world.moonBall.position.set(p.x-Math.cos(ang)*1400,-Math.sin(ang)*950+80,p.z-500);
  const lampOn=clamp(.35-sunH,0,1);
  for(const m of world.lampMats) m.emissiveIntensity=lampOn*2.2;
  world.clouds.position.x+=dt*2.2;
  if(world.clouds.position.x>260) world.clouds.position.x=-260;
  world.clouds.children.forEach(c=>{
    c.material&&(c.children.forEach(s=>s.material.opacity=
      d.weather==='sol'?.55:.9));
  });
  // água e cachoeira animadas
  world.water.material.map.offset.x+=dt*.012;
  world.water.material.map.offset.y+=dt*.007;
  world.water.position.y=.35+Math.sin(performance.now()*.0009)*.05;
  world.falls.material.opacity=.42+Math.sin(performance.now()*.006)*.13;
  // chuva segue o jogador
  if(rain.visible){
    rain.position.set(p.x,p.y,p.z);
    const arr=rainGeo.attributes.position.array;
    const speed=d.weather==='tempestade'?46:34;
    for(let i=0;i<rainCount;i++){
      arr[i*3+1]-=speed*dt;
      arr[i*3]+=dt*(d.weather==='tempestade'?7:2);
      if(arr[i*3+1]<0){ arr[i*3+1]=42; arr[i*3]=(rnd()-.5)*90; arr[i*3+2]=(rnd()-.5)*90; }
    }
    rainGeo.attributes.position.needsUpdate=true;
    if(d.weather==='tempestade'&&Math.random()<dt*.14){
      lightningT=.16; sfx.thunder();
    }
  }
  if(lightningT>0){
    lightningT-=dt;
    scene.background.lerp(new THREE.Color(0xffffff),.65);
    world.hemi.intensity=2.4;
  }
}

// ---------- IA ----------
function wanderStep(ent,dt,speed,homeRadius=46){
  ent.wait-=dt;
  if(ent.wait>0){ ent.speedNow=0; return; }
  if(!ent.target||dist2D(ent.group?ent.group.position:ent.human.group.position,ent.target)<2){
    ent.target={x:ent.home.x+(rnd()-.5)*homeRadius*2,z:ent.home.z+(rnd()-.5)*homeRadius*2};
    ent.wait=1+rnd()*3.5;
  }
  moveToward(ent,ent.target,dt,speed);
}
function moveToward(ent,target,dt,speed){
  const g=ent.group||ent.human.group;
  const dx=target.x-g.position.x, dz=target.z-g.position.z;
  const dd=Math.hypot(dx,dz)||1;
  ent.heading=Math.atan2(dx,dz);
  g.position.x+=dx/dd*speed*dt;
  g.position.z+=dz/dd*speed*dt;
  g.position.y=heightAt(g.position.x,g.position.z);
  g.rotation.y=ent.heading;
  ent.phase+=dt*speed*1.75;
  ent.speedNow=speed;
}
function updateNpcs(dt){
  const p=player.group.position;
  for(const n of npcs){
    const g=n.human.group, dd=dist2D(p,g.position);
    g.visible=dd<300;
    if(dd>190){ continue; }
    if(dd<4.2){ // olha para o jogador
      g.rotation.y=Math.atan2(p.x-g.position.x,p.z-g.position.z);
      animateHuman(n.human,performance.now()*.001,0,{blink:(performance.now()%3600)<130,talk:true});
      n.speedNow=0;
    } else {
      wanderStep(n,dt,1.7,30);
      animateHuman(n.human,n.phase,n.speedNow||0,{});
    }
  }
}
function updateEnemies(dt){
  const p=player.group.position;
  let bossNear=null;
  for(const e of enemies){
    if(e.dead){
      e.respawn-=dt;
      if(e.respawn<=0&&!e.boss){
        e.dead=false; e.hp=e.maxHp; e.group.visible=true;
        e.group.position.set(e.home.x,heightAt(e.home.x,e.home.z),e.home.z);
      }
      continue;
    }
    const g=e.group, dd=dist2D(p,g.position);
    g.visible=dd<380;
    e.bar.visible=dd<60&&e.hp<e.maxHp;
    if(e.bar.visible){
      e.bar.quaternion.copy(camera.quaternion);
      const f=clamp(e.hp/e.maxHp,0,1);
      e.bar.userData.fg.scale.x=f;
      e.bar.userData.fg.position.x=-(1-f)*.55;
    }
    if(e.boss&&dd<85) bossNear=e;
    if(dd>210) continue;
    e.attackCd-=dt; e.attackAnim=Math.max(0,e.attackAnim-dt*2.6);
    const nightBonus=(d.dayTime<.22||d.dayTime>.78)?1.25:1;
    if(dd<e.aggro*nightBonus&&started&&!player.dead) e.state='chase';
    else if(dd>e.aggro*2.1) e.state='idle';
    const reach=e.boss?4.4:2.15;
    if(e.state==='chase'&&dd>reach){
      moveToward(e,p,dt,e.speed*(dd>40?1.25:1));
    } else if(e.state==='chase'&&dd<=reach){
      g.rotation.y=Math.atan2(p.x-g.position.x,p.z-g.position.z);
      e.speedNow=0;
      if(e.attackCd<=0){
        e.attackCd=e.boss?1.5:1.15; e.attackAnim=1;
        setTimeout(()=>{ if(!e.dead&&dist2D(player.group.position,g.position)<reach+1.1)
          damagePlayer(e.dmg*(0.85+Math.random()*.4),e.kind); },280);
      }
    } else {
      wanderStep(e,dt,e.speed*.32,e.boss?16:38);
    }
    if(e.human) animateHuman(e.human,e.phase,e.speedNow||0,
      {attack:e.attackAnim>0?1-e.attackAnim:0});
    else if(e.animal) animateAnimal(e.animal,e.phase,e.speedNow||0);
  }
  if(bossNear){
    $('#bossBar').classList.remove('hidden');
    $('#bossName').textContent='👑 Guardião da Montanha';
    $('#bossFill').style.width=clamp(bossNear.hp/bossNear.maxHp*100,0,100)+'%';
  } else $('#bossBar').classList.add('hidden');
}
function updateAnimals(dt){
  const p=player.group.position;
  for(const a of animals){
    if(a.dead){
      a.respawn-=dt;
      if(a.respawn<=0){ a.dead=false;a.hp=a.maxHp;a.group.visible=true;
        a.group.position.set(a.home.x,heightAt(a.home.x,a.home.z),a.home.z); }
      continue;
    }
    const g=a.group, dd=dist2D(p,g.position);
    g.visible=dd<300;
    if(a.kind==='passaro'){
      a.orbit=(a.orbit||rnd()*6.28)+dt*.22;
      const ox=a.home.x+Math.cos(a.orbit)*46, oz=a.home.z+Math.sin(a.orbit)*46;
      g.position.set(ox,heightAt(ox,oz)+26+Math.sin(performance.now()*.001+a.phase)*3,oz);
      g.rotation.y=-a.orbit;
      a.phase+=dt*9;
      animateAnimal(a.animal,a.phase,8);
      continue;
    }
    if(a.kind==='peixe'){
      a.orbit=(a.orbit||rnd()*6.28)+dt*.35;
      const ox=a.home.x+Math.cos(a.orbit)*26, oz=a.home.z+Math.sin(a.orbit)*26;
      g.position.set(ox,.02+Math.sin(performance.now()*.002+a.phase)*.12,oz);
      g.rotation.y=-a.orbit+Math.PI/2;
      a.phase+=dt*6;
      animateAnimal(a.animal,a.phase,4);
      continue;
    }
    if(dd>150) continue;
    if(a.state==='flee'||(dd<9&&!['galinha','cavalo','cachorro','vaca'].includes(a.kind))){
      const away={x:g.position.x+(g.position.x-p.x)*3,z:g.position.z+(g.position.z-p.z)*3};
      moveToward(a,away,dt,a.speed);
      if(dd>42) a.state='idle';
    } else {
      wanderStep(a,dt,a.speed*.3,60);
    }
    animateAnimal(a.animal,a.phase,a.speedNow||0);
  }
}

// ---------- sobrevivência / exploração ----------
let survivalT=0, autosaveT=0, promptT=0, minimapT=0, fpsCount=0, fpsT=performance.now();
function updateSurvival(dt){
  survivalT+=dt;
  if(survivalT<1) return;
  const step=survivalT; survivalT=0;
  const drain=1-(d.skills.sobrevivencia.lvl-1)*.03-d.skills.sobrevivencia.perks*.1;
  d.hunger=clamp(d.hunger-.11*step*Math.max(.35,drain),0,100);
  d.thirst=clamp(d.thirst-.15*step*Math.max(.35,drain),0,100);
  const temp=temperature();
  $('#tempText').textContent=temp+'°';
  if(d.hunger>35&&d.thirst>35&&temp>2&&temp<42)
    d.hp=clamp(d.hp+.55*step,0,state.maxHp());
  if(d.hunger<=0) damagePlayer(1.6,'fome');
  if(d.thirst<=0) damagePlayer(2.1,'sede');
  if(temp<=-2) damagePlayer(1.8,'frio');
  if(temp>=43) damagePlayer(1.8,'calor extremo');
  if(d.hunger<22) toast('🍗 Você está com fome! Coma algo (🎒).');
  if(d.thirst<22) toast('💧 Você está com sede! Beba água (🎒).');
  // descoberta de regiões
  const p=player.group.position;
  for(const r of REGIONS){
    if(!d.discovered.includes(r.id)&&Math.hypot(p.x-r.x,p.z-r.z)<r.r){
      d.discovered.push(r.id);
      if(!d.fastTravel.includes(r.id)) d.fastTravel.push(r.id);
      toast(`🧭 Nova região descoberta: ${r.name}! Viagem rápida liberada.`,true);
      gainXp(60+(d.skills.exploracao.perks*30),'exploracao',30);
      missionEvent('visit',r.id);
      state.save();
    }
  }
  refreshHUD();
}

// ---------- movimento do jogador e câmera ----------
function readInput(){
  let x=0,y=0;
  if(keys.KeyW||keys.ArrowUp) y+=1;
  if(keys.KeyS||keys.ArrowDown) y-=1;
  if(keys.KeyA||keys.ArrowLeft) x-=1;
  if(keys.KeyD||keys.ArrowRight) x+=1;
  if(joy.active){ x+=joy.x; y+=-joy.y; }
  const len=Math.hypot(x,y);
  if(len>1){x/=len;y/=len;}
  return {x,y};
}
function updatePlayer(dt){
  const p=player.group.position;
  player.attackCd-=dt; player.specialCd-=dt; player.hurtCd-=dt;
  if(player.attackT>0){
    player.attackT+=dt/(player.attackKind==='pesado'?.5:.34);
    if(player.attackT>=1) player.attackT=0;
  }
  if(player.climb){
    player.climb.t+=dt*.55;
    const t=clamp(player.climb.t,0,1);
    p.lerpVectors(player.climb.from,player.climb.to,t);
    player.phase+=dt*7;
    animateHuman(playerHuman,player.phase,3,{climb:true});
    if(t>=1) player.climb=null;
    return;
  }
  const input=isPanelOpen()?{x:0,y:0}:readInput();
  if(player.inVehicle){
    updateVehicle(dt,input);
    player.speed=Math.abs(player.inVehicle.speed);
    return;
  }
  const swimming=inWater()&&p.y<.75;
  const wantRun=(keys.ShiftLeft||keys.ShiftRight||player.runToggle)&&!player.crouch;
  const moving=Math.hypot(input.x,input.y)>.12;
  let speed=0;
  if(moving&&!player.dead){
    const base=player.crouch?2.3:5.4;
    const runBonus=wantRun&&d.energy>1?3.4:0;
    speed=(base+runBonus)*(1+(d.skills.velocidade.lvl-1)*.025+d.skills.velocidade.perks*.06);
    if(swimming) speed=3.1;
    if(player.blocking) speed*=.45;
    if(wantRun&&!swimming) d.energy=Math.max(0,d.energy-dt*7.5);
    // direção relativa à câmera
    const sin=Math.sin(camYaw), cos=Math.cos(camYaw);
    const mx=(input.x*cos-input.y*sin), mz=(-input.x*sin-input.y*cos);
    // nota: camYaw aponta do jogador p/ câmera; frente = -direção da câmera
    const fx=-Math.sin(camYaw), fz=-Math.cos(camYaw);
    const rx=-fz, rz=fx;
    const wx=fx*input.y+rx*input.x, wz=fz*input.y+rz*input.x;
    const wl=Math.hypot(wx,wz)||1;
    const targetHeading=Math.atan2(wx/wl,wz/wl);
    let dh=targetHeading-player.heading;
    while(dh>Math.PI)dh-=Math.PI*2; while(dh<-Math.PI)dh+=Math.PI*2;
    player.heading+=dh*Math.min(1,dt*11);
    let dodgeBoost=1;
    if(player.dodgeT>0){ dodgeBoost=2.5; player.dodgeT-=dt; }
    p.x+=Math.sin(player.heading)*speed*dodgeBoost*dt;
    p.z+=Math.cos(player.heading)*speed*dodgeBoost*dt;
    p.x=clamp(p.x,-1170,1170); p.z=clamp(p.z,-1170,1170);
    player.phase+=dt*speed*1.72;
  } else {
    player.dodgeT=Math.max(0,player.dodgeT-dt);
    if(player.dodgeT>0){
      p.x+=Math.sin(player.heading)*11*dt;
      p.z+=Math.cos(player.heading)*11*dt;
    }
  }
  player.speed=moving?speed:0;
  if(!wantRun||!moving)
    d.energy=clamp(d.energy+dt*(5+(d.skills.resistencia.lvl-1)*.5),0,state.maxEnergy());
  // colisão com construções/árvores grandes
  for(const c of world.colliders){
    const dd=dist2D(p,c);
    if(dd<c.r&&dd>0){
      p.x+=(p.x-c.x)/dd*(c.r-dd);
      p.z+=(p.z-c.z)/dd*(c.r-dd);
    }
  }
  // gravidade / chão / natação
  const ground=groundHeightAt(p.x,p.z);
  if(swimming){
    p.y=lerp(p.y,.18,dt*5);
    player.velY=0;
    d.energy=Math.max(0,d.energy-dt*2.2);
  } else {
    player.velY-=21*dt;
    p.y+=player.velY*dt;
    if(p.y<=ground){ p.y=ground; player.velY=0; }
  }
  player.group.rotation.y=player.heading;
  const airborne=!swimming&&p.y>ground+.28;
  animateHuman(playerHuman,player.phase,player.speed,{
    crouch:player.crouch||keys.ControlLeft,
    attack:player.attackT>0?player.attackT:0,
    block:player.blocking,
    swim:swimming,
    jump:airborne,
    interact:player.interactT>0,
    blink:(performance.now()%3400)<130,
    dead:player.dead,
  });
  player.interactT=Math.max(0,(player.interactT||0)-dt);
  if(player.dodgeT>0) playerHuman.group.rotation.x=-Math.sin((.42-player.dodgeT)/.42*Math.PI)*.9;
  else if(!player.dead) playerHuman.group.rotation.x=0;
  // coleta automática de drops ao passar por cima
  for(let i=drops.length-1;i>=0;i--){
    const drop=drops[i];
    if(dist2D(p,drop)<1.7){
      if(Sys.addItem(state,drop.itemId,1)){
        toast(`${itemOf(drop.itemId).icon} Pegou ${itemOf(drop.itemId).name}`);
        sfx.pickup(); missionEvent('gather',drop.itemId,1);
        scene.remove(drop.mesh); drops.splice(i,1);
        state.save(); refreshHUD();
      }
    }
  }
}
function updateCamera(dt){
  const p=player.group.position;
  if(!started){ // menu: câmera girando ao redor do personagem na vila
    const t=performance.now()*.00016;
    camera.position.set(p.x+Math.sin(t)*9.5,p.y+3.4,p.z+Math.cos(t)*9.5);
    camera.lookAt(p.x,p.y+1.35,p.z);
    player.group.rotation.y=t+Math.PI;
    animateHuman(playerHuman,0,0,{});
    return;
  }
  const dist=player.inVehicle?camDist+4.5:camDist;
  const cx=p.x+Math.sin(camYaw)*Math.cos(camPitch)*dist;
  const cz=p.z+Math.cos(camYaw)*Math.cos(camPitch)*dist;
  let cy=p.y+1.7+Math.sin(camPitch)*dist;
  cy=Math.max(cy,heightAt(cx,cz)+.7);
  camera.position.lerp(new THREE.Vector3(cx,cy,cz),Math.min(1,dt*9));
  camera.lookAt(p.x,p.y+1.65,p.z);
}

// ---------- loop principal ----------
const clock=new THREE.Clock();
function loop(){
  requestAnimationFrame(loop);
  const dt=Math.min(clock.getDelta(),.05);
  fpsCount++;
  const nowMs=performance.now();
  if(nowMs-fpsT>=1000){ $('#fpsText').textContent=Math.round(fpsCount*1000/(nowMs-fpsT))+' FPS';
    fpsCount=0; fpsT=nowMs; }
  if(fpsCount%3===0) renderer.shadowMap.needsUpdate=true;
  updateSky(dt);
  if(started){
    updatePlayer(dt);
    updateNpcs(dt);
    updateEnemies(dt);
    updateAnimals(dt);
    updateSurvival(dt);
    weatherTimer-=dt; if(weatherTimer<=0) randomWeather();
    eventTimer-=dt; if(eventTimer<=0){ randomEvent(); eventTimer=140+Math.random()*120; }
    // nós de coleta renascem + culling por distância (performance)
    for(const n of world.nodes){
      if(n.respawn>0) n.respawn-=dt;
      if(n.mesh&&(fpsCount%20===0))
        n.mesh.visible=n.respawn<=0&&Math.hypot(n.x-player.group.position.x,n.z-player.group.position.z)<270;
    }
    if(fpsCount%20===0) for(const c of world.chests)
      c.group.visible=Math.hypot(c.x-player.group.position.x,c.z-player.group.position.z)<300;
    for(const c of world.chests) if(!c.opened) c.group.rotation.y+=dt*.25;
    for(const drop of drops){
      drop.t+=dt; drop.mesh.rotation.y+=dt*2.4;
      drop.mesh.position.y=heightAt(drop.x,drop.z)+.65+Math.sin(drop.t*3)*.14;
    }
    for(let i=shockwaves.length-1;i>=0;i--){
      const s=shockwaves[i]; s.t+=dt*2.6;
      s.mesh.scale.setScalar(1+s.t*6.5);
      s.mesh.material.opacity=.9*(1-s.t);
      if(s.t>=1){ scene.remove(s.mesh); shockwaves.splice(i,1); }
    }
    for(const st of world.stations)
      if(st.fireMesh) st.fireMesh.scale.set(1,1+Math.sin(performance.now()*.012)*.16,1);
    for(const b of builtMeshes){
      const fire=b.mesh.getObjectByName('fire');
      if(fire) fire.scale.set(1,1+Math.sin(performance.now()*.012+b.entry.x)*.16,1);
    }
    updateGhost();
    promptT-=dt;
    if(promptT<=0){
      promptT=.16;
      const cur=currentInteract();
      const prompt=$('#interactPrompt'), btn=$('#btnInteract');
      if(buildSelected){
        prompt.textContent='🏠 Toque em Colocar (F) · R gira a peça';
        prompt.classList.remove('hidden');
        btn.classList.remove('hidden'); btn.textContent='🏠';
      } else if(cur){
        prompt.textContent=`✋ ${cur.label}`;
        prompt.classList.remove('hidden');
        btn.classList.remove('hidden'); btn.textContent='✋';
      } else {
        prompt.classList.add('hidden');
        btn.classList.add('hidden');
      }
      refreshHUD();
    }
    minimapT-=dt;
    if(minimapT<=0){ minimapT=.12; drawMinimap(); }
    autosaveT+=dt;
    if(autosaveT>8){
      autosaveT=0;
      d.pos={x:Math.round(player.group.position.x),z:Math.round(player.group.position.z)};
      d.heading=player.heading;
      d.stats.playSeconds+=8;
      saveVehicles(); state.save();
    }
  }
  updateCamera(dt);
  renderer.render(scene,camera);
}

// ---------- menu / início ----------
$('#versionMark').textContent=VERSION+' · mapa 2400×2400m · nível até 500';
const hasSave=d.level>1||d.stats.kills>0||d.missions.done.length>0||d.buildings.length>0;
if(hasSave) $('#btnContinue').classList.remove('hidden');
$('#charName').value=d.character.name;
$('#charGender').value=d.character.gender;
$('#charHair').value=String(d.character.hairStyle);
const hex=n=>'#'+n.toString(16).padStart(6,'0');
$('#charSkin').value=hex(d.character.skin);
$('#charHairColor').value=hex(d.character.hairColor);
$('#charShirt').value=hex(d.character.shirt);
$('#charPants').value=hex(d.character.pants);
$('#qualitySel').value=d.settings.quality;
function readCreation(){
  const num=id=>parseInt($(id).value.slice(1),16);
  d.character={
    name:($('#charName').value.trim()||'IIBERTOX').slice(0,16),
    gender:$('#charGender').value,
    hairStyle:+$('#charHair').value,
    skin:num('#charSkin'), hairColor:num('#charHairColor'),
    shirt:num('#charShirt'), pants:num('#charPants'),
  };
  const q=$('#qualitySel').value;
  if(q!==d.settings.quality){ d.settings.quality=q; state.save(); location.reload(); return false; }
  buildPlayerMesh();
  state.save();
  return true;
}
for(const id of ['#charGender','#charHair','#charSkin','#charHairColor','#charShirt','#charPants'])
  $(id).addEventListener('input',readCreation);
function startGame(){
  if(!readCreation()) return;
  started=true;
  $('#menu').classList.add('hidden');
  $('#hud').classList.remove('hidden');
  player.group.rotation.y=player.heading;
  camYaw=player.heading+Math.PI;
  if(!d.discovered.includes('vila')){ /* descoberta acontece no updateSurvival */ }
  setWeather(d.weather||'sol',false);
  refreshHUD(); drawMinimap();
  toast(`🌍 Bem-vindo à Terra Viva, ${d.character.name}!`,true);
  if(Object.keys(d.missions.active).length===0&&d.missions.done.length===0)
    toast('📜 Fale com a Dona Marta na vila para sua primeira missão.');
  else {
    const firstActive=Object.keys(d.missions.active)[0];
    if(firstActive) trackedMission=firstActive;
  }
  tone(523,.2,'triangle',.12); setTimeout(()=>tone(784,.25,'triangle',.12),140);
}
$('#btnPlay').addEventListener('click',startGame);
$('#btnContinue').addEventListener('click',startGame);
addEventListener('beforeunload',()=>{
  d.pos={x:Math.round(player.group.position.x),z:Math.round(player.group.position.z)};
  d.heading=player.heading; saveVehicles(); state.save();
});
refreshHUD();
loop();

// gancho de teste (usado nos testes automatizados do projeto)
window.__terra={state,player,scene,camera,startGame,attack,interact,openGamePanel,
  enemies,animals,npcs,vehicles,world,gainXp,spawnDrop,VERSION,keys,readInput,renderer};

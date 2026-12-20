// Modelos 3D detalhados e procedurais (sem arquivos externos, design próprio):
// humano articulado com rosto/mãos/cabelo/roupas, animais, veículos com interior
// e portas, e objetos do mundo. Materiais PBR de js/textures.js.
import * as THREE from 'three';
import { pbr, plain } from './textures.js';

function mesh(geo,material,x=0,y=0,z=0){
  const m=new THREE.Mesh(geo,material);
  m.position.set(x,y,z); m.castShadow=false; m.receiveShadow=true; return m;
}
const box=(w,h,d,mat,x,y,z)=>mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z);
const sph=(r,mat,x,y,z,sx=1,sy=1,sz=1)=>{
  const m=mesh(new THREE.SphereGeometry(r,18,14),mat,x,y,z); m.scale.set(sx,sy,sz); return m; };
const cyl=(rt,rb,h,mat,x,y,z,seg=14)=>mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat,x,y,z);
const capsule=(r,len,mat,x,y,z)=>mesh(new THREE.CapsuleGeometry(r,len,5,12),mat,x,y,z);
const cone=(r,h,mat,x,y,z,seg=14)=>mesh(new THREE.ConeGeometry(r,h,seg),mat,x,y,z);

// ================= PERSONAGEM HUMANO =================
export function makeHuman(opts={}){
  const { gender='masculino', skin=0xc68863, hairColor=0x201510, hairStyle=0,
          shirt=0x2277dd, pants=0x2b3440, scale=1, body=1 } = opts;
  const female=gender==='feminino';
  const width=[.88,1,1.16][body]??1;         // magro / normal / forte
  const shoulderW=(female?.40:.48)*width;
  const hipW=(female?.36:.34)*width;
  const skinMat=plain(skin,.62);
  const shirtMat=pbr('fabric',shirt,{repeat:2});
  const pantsMat=pbr('fabric',pants,{repeat:2});
  const hairMat=pbr('fur',hairColor,{repeat:2,rough:.82});
  const shoeMat=pbr('leather',0x2a2d33,{repeat:1});
  const g=new THREE.Group();

  const hips=new THREE.Group(); hips.position.y=.98; g.add(hips);
  hips.add(sph(.20,pantsMat,0,-.04,0,hipW/.34,.78,.82));            // quadril arredondado
  const belt=cyl(.205,.215,.09,pbr('leather',0x4a3220),0,.10,0,18);
  belt.scale.set(hipW/.34,1,.8); hips.add(belt);
  hips.add(box(.09,.06,.02,plain(0xd9b84a,.3,.85),0,.10,.175));      // fivela

  const torso=new THREE.Group(); torso.position.y=.12; hips.add(torso);
  // tronco afunilado (lathe) com tecido
  const profile=[[0.001,-.06],[.175,-.04],[.19,.14],[.215,.34],[.20,.52],[.13,.62],[.001,.64]]
    .map(([r,y])=>new THREE.Vector2(r*width,y));
  const chest=mesh(new THREE.LatheGeometry(profile,20),shirtMat,0,0,0);
  chest.scale.set(shoulderW/.40,1,.76); torso.add(chest);
  if(female){ // busto
    torso.add(sph(.085,shirtMat,-.095,.40,.125,1,1.05,.8));
    torso.add(sph(.085,shirtMat,.095,.40,.125,1,1.05,.8));
  }
  const collar=mesh(new THREE.TorusGeometry(.105,.032,10,20),shirtMat,0,.615,0);
  collar.rotation.x=Math.PI/2; collar.scale.set(1,.82,1); torso.add(collar);
  torso.add(box(.022,.46,.012,plain(0x22262c,.5,.4),0,.30,.163));    // zíper
  torso.add(box(.11,.10,.015,shirtMat,-.115,.16,.155));              // bolsos
  torso.add(box(.11,.10,.015,shirtMat,.115,.16,.155));
  torso.add(box(.30,.035,.02,plain(0xffffff,.6),0,.545,.15));        // faixa do peito

  // ---- cabeça e rosto ----
  const headG=new THREE.Group(); headG.position.y=.70; torso.add(headG);
  headG.add(cyl(.062,.075,.14,skinMat,0,-.03,0));                    // pescoço
  const head=sph(.155,skinMat,0,.145,0,.92,1.09,.98); headG.add(head);
  headG.add(sph(.105,skinMat,0,.035,.035,.88,.82,.9));               // mandíbula/queixo
  headG.add(sph(.045,skinMat,-.145,.14,0,.45,.8,.65));               // orelhas
  headG.add(sph(.045,skinMat,.145,.14,0,.45,.8,.65));
  const eyes=[];
  for(const side of [-1,1]){
    const eye=new THREE.Group(); eye.position.set(side*.056,.175,.138); headG.add(eye);
    eye.add(sph(.026,plain(0xffffff,.25),0,0,0,1,1.15,.55));        // branco do olho
    eye.add(sph(.0145,plain(0x3a2a1a,.2),0,0,.012,1,1,.5));         // íris
    eye.add(sph(.007,plain(0x0a0a0a,.15),0,0,.02,1,1,.5));          // pupila
    eye.add(sph(.004,plain(0xffffff,.1),.005,.007,.026,1,1,.5));     // brilho
    const brow=box(.052,.011,.012,hairMat,side*.058,.222,.145);      // sobrancelha
    brow.rotation.z=-side*.14; headG.add(brow);
    const lid=sph(.028,skinMat,side*.056,.19,.136,1,.45,.5);         // pálpebra
    headG.add(lid);
    eyes.push(eye);
  }
  const nose=cone(.026,.085,skinMat,0,.115,.16,10);                  // nariz
  nose.rotation.x=Math.PI/2.25; headG.add(nose);
  headG.add(sph(.02,skinMat,0,.082,.158,1.25,.6,.7));                // base do nariz
  const mouth=new THREE.Group(); mouth.position.set(0,.038,.148); headG.add(mouth);
  const lipMat=plain(female?0xc25a6a:0xa85a4e,.55);
  mouth.add(sph(.032,lipMat,0,.008,0,1.25,.42,.5));                  // lábio superior
  mouth.add(sph(.03,lipMat,0,-.012,.002,1.15,.5,.55));               // lábio inferior
  headG.add(sph(.035,plain(0xe89a8a,.7),-.095,.085,.115,1,.7,.45));  // bochechas
  headG.add(sph(.035,plain(0xe89a8a,.7),.095,.085,.115,1,.7,.45));

  // ---- cabelo em mechas 3D ----
  const hair=new THREE.Group(); headG.add(hair);
  const cap=sph(.162,hairMat,0,.215,-.025,.97,.88,1.0); hair.add(cap);
  for(let i=0;i<9;i++){ // mechas da franja/topete
    const a=(i/8-.5)*1.9;
    const tuft=sph(.052,hairMat,Math.sin(a)*.125,.315-Math.abs(a)*.028,Math.cos(a)*.105-.01,
      1,.72,1.25);
    tuft.rotation.x=-.5; hair.add(tuft);
  }
  for(const side of [-1,1]){ // laterais
    const sideHair=sph(.085,hairMat,side*.145,.17,-.03,.55,1.15,.95); hair.add(sideHair);
  }
  if(hairStyle===1||(female&&hairStyle===0)){ // longo nas costas
    const long=sph(.16,hairMat,0,-.06,-.145,1.02,2.1,.62); hair.add(long);
    for(const side of [-1,1])
      hair.add(sph(.06,hairMat,side*.15,-.12,-.02,.6,2.2,.8));
  }
  if(hairStyle===2){ hair.add(sph(.085,hairMat,0,.40,-.06)); }       // coque
  if(hairStyle===3){ cap.scale.y=.62; cap.position.y=.245;          // curto
    hair.children.forEach((c,i)=>{ if(i>0) c.visible=false; }); }

  // ---- braços com mãos e dedos ----
  function hand(side){
    const h=new THREE.Group();
    h.add(sph(.052,skinMat,0,-.035,0,.92,1.25,.55));                 // palma
    for(let f=0;f<4;f++){                                            // dedos
      const len=.052-(f===0||f===3?.012:0);
      const finger=capsule(.0105,len,skinMat,(f-1.5)*.023,-.105-Math.abs(f-1.5)*.004,.004);
      finger.rotation.x=.22; h.add(finger);
    }
    const thumb=capsule(.012,.042,skinMat,side*-.052,-.055,.018);    // polegar
    thumb.rotation.z=side*.75; thumb.rotation.x=.3; h.add(thumb);
    return h;
  }
  function arm(side){
    const sh=new THREE.Group(); sh.position.set(side*(shoulderW/2+.055),.53,0); torso.add(sh);
    sh.add(sph(.088*width,shirtMat,0,.01,0));                        // ombro
    const upper=capsule(.056*width,.20,shirtMat,0,-.17,0); sh.add(upper); // manga
    sh.add(cyl(.06*width,.058*width,.07,shirtMat,0,-.315,0));        // punho da manga
    const el=new THREE.Group(); el.position.y=-.36; sh.add(el);
    el.add(sph(.048,skinMat,0,0,0));                                 // cotovelo
    el.add(capsule(.043,.19,skinMat,0,-.155,0));                     // antebraço
    const handG=hand(side); handG.position.set(0,-.335,.005); el.add(handG);
    const grip=new THREE.Group(); grip.position.set(0,-.40,.03); el.add(grip);
    return {sh,el,hand:grip};
  }
  // ---- pernas com calçado detalhado ----
  function leg(side){
    const hip=new THREE.Group(); hip.position.set(side*.105,-.15,0); hips.add(hip);
    hip.add(capsule(.082*width,.26,pantsMat,0,-.21,0));              // coxa
    const knee=new THREE.Group(); knee.position.y=-.45; hip.add(knee);
    knee.add(sph(.062,pantsMat,0,0,.01));                            // joelho
    knee.add(capsule(.055,.24,pantsMat,0,-.19,0));                   // canela
    knee.add(cyl(.058,.062,.08,pantsMat,0,-.375,0));                 // barra da calça
    const shoe=new THREE.Group(); shoe.position.set(0,-.455,.035); knee.add(shoe);
    shoe.add(box(.115,.035,.30,plain(0xf2f2f2,.7),0,-.028,.015));    // sola
    shoe.add(sph(.075,shoeMat,0,.015,.01,.78,.72,1.85));             // cabedal
    shoe.add(sph(.062,plain(0xe8e8e8,.6),0,.005,.135,.85,.62,.9));   // biqueira
    shoe.add(box(.10,.09,.05,shoeMat,0,.035,-.115));                 // calcanhar
    for(let i=0;i<4;i++){                                            // cadarços
      const lace=cyl(.006,.006,.085,plain(0xffffff,.8),0,.062,-.045+i*.045,6);
      lace.rotation.z=Math.PI/2; shoe.add(lace);
    }
    shoe.add(box(.118,.022,.05,plain(0xff5a3a,.6),0,-.012,-.10));    // detalhe do tênis
    return {hip,knee};
  }
  const armL=arm(-1), armR=arm(1), legL=leg(-1), legR=leg(1);
  g.scale.setScalar(scale);
  shadowize(g,.16);
  const human={group:g,hips,torso,headG,chest,armL,armR,legL,legR,hair,eyes,mouth,
    _w:{crouch:0,sit:0,climb:0,swim:0,block:0},
    setShirt(c){ chest.material=pbr('fabric',c,{repeat:2}); }};
  return human;
}

// Animação procedural com transições suaves (pesos interpolados entre poses).
export function animateHuman(h,phase,speed,opts={}){
  const w=h._w, lerpW=(k,target)=>{ w[k]+=(target-w[k])*.16; return w[k]; };
  const crouch=lerpW('crouch',opts.crouch?1:0);
  const sit=lerpW('sit',opts.sit?1:0);
  const climb=lerpW('climb',opts.climb?1:0);
  const swim=lerpW('swim',opts.swim?1:0);
  const block=lerpW('block',opts.block?1:0);
  const run=Math.min(1,speed/7);
  const moving=speed>.25?1:0;
  const swing=Math.sin(phase)*(.35+run*.55)*moving;
  const idle=Math.sin(phase*.9)*.035*(1-moving);                    // respiração parado
  h.hips.position.y=.98-crouch*.36-sit*.46+Math.abs(Math.sin(phase))*.05*moving+idle*.4;
  h.torso.rotation.x=crouch*.68+run*.17+swim*1.22+sit*.08+(opts.lean||0);
  h.torso.rotation.y=Math.sin(phase)*.07*moving;
  h.headG.rotation.x=-crouch*.35-swim*.85+Math.sin(phase*.7)*.04;
  h.headG.rotation.y=Math.sin(phase*.45)*.10*(1-moving);
  // pernas
  h.legL.hip.rotation.x=swing-crouch*.9-sit*1.5+climb*Math.sin(phase)*.8;
  h.legR.hip.rotation.x=-swing-crouch*.4-sit*1.5-climb*Math.sin(phase)*.8;
  h.legL.knee.rotation.x=Math.max(0,-Math.cos(phase))*(.5+run*.85)*moving+crouch*1.1+sit*1.45;
  h.legR.knee.rotation.x=Math.max(0,Math.cos(phase))*(.5+run*.85)*moving+crouch*.7+sit*1.45;
  if(opts.jump){
    h.legL.hip.rotation.x=-.55; h.legR.hip.rotation.x=.35;
    h.legL.knee.rotation.x=1.15; h.legR.knee.rotation.x=.8;
    h.armL.sh.rotation.x=-2.5; h.armR.sh.rotation.x=-2.2;
    h.armL.sh.rotation.z=.5; h.armR.sh.rotation.z=-.5;
  } else if(opts.attack){
    const t=opts.attack, s=Math.sin(t*Math.PI);
    h.armR.sh.rotation.x=-2.45*s; h.armR.el.rotation.x=-.45*s;
    h.armL.sh.rotation.x=.55*s; h.armL.el.rotation.x=-.9*s;
    h.torso.rotation.y=.55*s; h.hips.rotation.y=-.25*s;
  } else if(block>.03){
    h.armR.sh.rotation.x=lerp(-swing*.8,-1.15,block);
    h.armR.el.rotation.x=lerp(-.3,-1.25,block);
    h.armL.sh.rotation.x=lerp(swing*.8,-1.05,block);
    h.armL.el.rotation.x=lerp(-.3,-1.35,block);
  } else if(swim>.03){
    h.armL.sh.rotation.x=phase*1.15; h.armR.sh.rotation.x=phase*1.15+Math.PI;
    h.armL.el.rotation.x=-.5; h.armR.el.rotation.x=-.5;
    h.legL.hip.rotation.x=Math.sin(phase*2.1)*.55;
    h.legR.hip.rotation.x=-Math.sin(phase*2.1)*.55;
    h.legL.knee.rotation.x=.5; h.legR.knee.rotation.x=.5;
  } else if(climb>.03){
    h.armL.sh.rotation.x=-2.7+Math.sin(phase)*.75;
    h.armR.sh.rotation.x=-2.7-Math.sin(phase)*.75;
    h.armL.el.rotation.x=-.7+Math.cos(phase)*.5;
    h.armR.el.rotation.x=-.7-Math.cos(phase)*.5;
  } else if(opts.interact){
    h.armR.sh.rotation.x=-1.25; h.armR.el.rotation.x=-.25;
    h.armL.sh.rotation.x=idle; h.armL.el.rotation.x=-.3;
  } else if(sit>.03){
    h.armL.sh.rotation.x=-.28; h.armR.sh.rotation.x=-.28;
    h.armL.el.rotation.x=-.55; h.armR.el.rotation.x=-.55;
  } else {
    h.armL.sh.rotation.x=-swing*.85+idle;
    h.armR.sh.rotation.x=swing*.85-idle;
    h.armL.el.rotation.x=-.28-run*.75;
    h.armR.el.rotation.x=-.28-run*.75;
    h.armL.sh.rotation.z=.09; h.armR.sh.rotation.z=-.09;
    h.hips.rotation.y=Math.sin(phase)*.05*moving;
  }
  // rosto: piscar e falar
  const blink=opts.blink?0.12:1;
  for(const eye of h.eyes) eye.scale.y+=(blink-eye.scale.y)*.55;
  if(h.mouth) h.mouth.scale.y=opts.talk?1+Math.abs(Math.sin(phase*6))*.9:1;
  if(opts.dead){ h.group.rotation.x=-Math.PI/2; h.hips.position.y=.24; }
}
const lerp=(a,b,t)=>a+(b-a)*t;
// só peças grandes projetam sombra (menos custo no celular fraco)
export function shadowize(root,minR=.20){
  root.traverse(o=>{ if(o.isMesh){
    if(!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const r=(o.geometry.boundingSphere?.radius||0)*Math.max(o.scale.x,o.scale.y,o.scale.z);
    o.castShadow=r>=minR;
  }});
}

export function makeWeaponMesh(itemId){
  const g=new THREE.Group();
  if(!itemId) return g;
  const steel=pbr('metal',0xc9d2dc,{rough:.28,metal:.85});
  const wood=pbr('wood',0x7a5230,{repeat:1});
  if(itemId.includes('espada')||itemId==='lamina_sol'||itemId==='coracao_montanha'){
    const bladeColor=itemId==='espada_cristal'?0x9fe8ff:itemId==='lamina_sol'?0xffd27a:
      itemId==='coracao_montanha'?0xff7a9c:0xc9d2dc;
    const bladeMat=itemId==='espada_ferro'?steel:
      plain(bladeColor,.22,.75,{emissive:bladeColor,emissiveIntensity:.4});
    const blade=box(.018,.80,.085,bladeMat,0,.50,0); g.add(blade);
    const tip=cone(.045,.16,bladeMat,0,.97,0,4); tip.scale.z=1.9; tip.scale.x=.35; g.add(tip);
    g.add(box(.008,.74,.02,plain(0x8a95a5,.35,.8),0,.50,.045));     // fio central
    g.add(box(.22,.035,.055,pbr('metal',0xb58a3a,{metal:.85,rough:.3}),0,.10,0)); // guarda
    g.add(cyl(.026,.03,.19,pbr('leather',0x4a3220),0,0,0));         // cabo
    g.add(sph(.04,pbr('metal',0xb58a3a,{metal:.85,rough:.3}),0,-.11,0)); // pomo
  } else if(itemId==='facao'){
    g.add(box(.014,.46,.10,steel,0,.31,0));
    g.add(cyl(.027,.03,.17,pbr('leather',0x3a2a1a),0,0,0));
  } else if(itemId==='machado'){
    g.add(cyl(.028,.034,.66,wood,0,.26,0));
    const head=box(.045,.24,.34,steel,0,.52,.09); g.add(head);
    g.add(box(.05,.26,.06,plain(0xe8eef4,.25,.85),0,.52,.26));
  } else if(itemId==='picareta'){
    g.add(cyl(.028,.034,.66,wood,0,.26,0));
    for(const s of [-1,1]){
      const prong=cone(.045,.34,steel,0,.56,s*.20,8);
      prong.rotation.x=s*1.95; g.add(prong);
    }
  } else if(itemId==='arco'){
    const curve=mesh(new THREE.TorusGeometry(.44,.024,8,24,Math.PI*1.08),wood,0,.25,0);
    curve.rotation.z=Math.PI*.96; g.add(curve);
    const string=cyl(.004,.004,.82,plain(0xf2ead8,.8),-.30,.25,0,5); g.add(string);
    const arrow=cyl(.008,.008,.72,wood,0,.25,0,6);
    arrow.rotation.z=Math.PI/2; g.add(arrow);
  } else if(itemId==='lanca'){
    g.add(cyl(.024,.028,1.55,wood,0,.62,0));
    const tip=cone(.06,.34,steel,0,1.55,0,10); g.add(tip);
    g.add(cyl(.035,.035,.09,pbr('leather',0x8a3a2e),0,1.32,0));
  } else if(itemId==='vara_pesca'){
    const rod=cyl(.008,.02,1.7,pbr('wood',0x5a7a3a),0,.72,0,8);
    rod.rotation.x=.5; g.add(rod);
    g.add(cyl(.045,.045,.05,plain(0x333a44,.4,.6),0,.08,.12));      // molinete
  }
  g.rotation.x=Math.PI/2.3;
  return g;
}

// ================= ANIMAIS =================
export function makeAnimal(kind){
  const conf={
    lobo:{body:0x6b6f78,belly:0x9aa0a8,s:1},veado:{body:0xa8743c,belly:0xd9b98a,s:1.15},
    cavalo:{body:0x7a4a28,belly:0x9a6a42,s:1.5},javali:{body:0x5a4632,belly:0x7a6248,s:.88},
    galinha:{body:0xf2ead8,belly:0xffffff,s:.45},urso:{body:0x4a3520,belly:0x6a4f30,s:1.6},
    cachorro:{body:0xc98a4a,belly:0xe8c9a0,s:.62},gato:{body:0x8a8f98,belly:0xd8dce2,s:.42},
    vaca:{body:0xf0ece2,belly:0xffffff,s:1.45},porco:{body:0xe8a8b8,belly:0xf4c9d4,s:.85},
    passaro:{body:0x3a9ad9,belly:0xbfe8ff,s:.4},peixe:{body:0x3ab8a8,belly:0xbff2e8,s:.55},
  }[kind]||{body:0x888888,belly:0xaaaaaa,s:1};
  const s=conf.s, g=new THREE.Group();
  const fur=pbr('fur',conf.body,{repeat:2});
  const bellyM=pbr('fur',conf.belly,{repeat:2});
  const dark=plain(0x1c1c20,.5);
  const legs=[]; let wings=null, fin=null;

  if(kind==='peixe'){
    const body=sph(.30,pbr('metal',conf.body,{rough:.35,metal:.45}),0,0,0,.55,.85,1.9);
    g.add(body);
    g.add(sph(.24,bellyM,0,-.09,.05,.5,.7,1.7));
    fin=cone(.20,.34,plain(0x2e8a7a,.5),0,0,-.62,4);
    fin.rotation.x=-Math.PI/2; fin.scale.x=.16; g.add(fin);
    const dorsal=cone(.13,.22,plain(0x2e8a7a,.5),0,.27,-.05,4);
    dorsal.scale.x=.16; g.add(dorsal);
    for(const side of [-1,1]){
      g.add(sph(.035,dark,side*.13,.07,.38));
      const pfin=cone(.09,.2,plain(0x2e8a7a,.5),side*.20,-.08,.12,4);
      pfin.rotation.z=side*1.9; pfin.scale.z=.25; g.add(pfin);
    }
    g.scale.setScalar(s*1.6);
    return {group:g,legs,headG:g,tail:fin,wings:null,fin};
  }
  if(kind==='passaro'){
    const body=sph(.26,fur,0,0,0,.85,.9,1.35); g.add(body);
    g.add(sph(.20,bellyM,0,-.08,.08,.8,.8,1.2));
    const headG=new THREE.Group(); headG.position.set(0,.20,.30); g.add(headG);
    headG.add(sph(.15,fur,0,0,0));
    const beak=cone(.05,.20,plain(0xffb02e,.55),0,-.02,.20,10);
    beak.rotation.x=Math.PI/2; headG.add(beak);
    headG.add(sph(.028,dark,-.085,.05,.09)); headG.add(sph(.028,dark,.085,.05,.09));
    headG.add(sph(.07,plain(0xff5a3a,.7),0,.15,-.02,1,.7,1));       // topete
    wings=[];
    for(const side of [-1,1]){
      const wing=new THREE.Group(); wing.position.set(side*.16,.10,0); g.add(wing);
      const w=sph(.30,pbr('fur',0x2e7fc7,{repeat:1}),side*.34,0,-.03,1.35,.16,.75);
      wing.add(w); wings.push(wing);
    }
    const tail=box(.20,.03,.34,pbr('fur',0x2e7fc7),0,.02,-.46);
    tail.rotation.x=.25; g.add(tail);
    g.scale.setScalar(s*1.7);
    return {group:g,legs,headG,tail,wings,fin:null};
  }

  // quadrúpedes / galinha
  const bodyLen=kind==='galinha'?.62:1.18;
  const body=capsule(.30*s,bodyLen*s*.62,fur,0,.74*s,0);
  body.rotation.x=Math.PI/2; body.scale.set(.92,1,1); g.add(body);
  const belly=sph(.27*s,bellyM,0,.60*s,.02*s,.88,.82,1.75); g.add(belly);
  if(kind==='vaca'){ // manchas
    for(const [x,y,z] of [[.24,.86,.2],[-.25,.78,-.3],[.22,.70,-.45],[-.2,.92,.42]])
      g.add(sph(.17*s,plain(0x3a3230,.9),x*s,y*s,z*s,.5,.9,1.1));
    g.add(sph(.17*s,plain(0xe8a8b8,.7),0,.42*s,-.42*s,1,.8,1));     // úbere
  }
  if(kind==='veado') for(let i=0;i<7;i++)                            // pintas
    g.add(sph(.045*s,bellyM,(i%2?.26:-.26)*s,(.78+((i*37)%20)/100)*s,(-.45+i*.15)*s,.4,.8,.8));
  if(kind==='cavalo'){ // crina
    for(let i=0;i<6;i++)
      g.add(sph(.11*s,pbr('fur',0x2e1c10,{repeat:1}),0,(1.02+i*.045)*s,(.34+i*.085)*s,.45,1.1,.9));
  }

  const headG=new THREE.Group();
  headG.position.set(0,(kind==='galinha'?1.05:.98)*s,(bodyLen/2+.18)*s); g.add(headG);
  const neck=capsule(.15*s,.22*s,fur,0,-.10*s,-.10*s);
  neck.rotation.x=.7; headG.add(neck);
  headG.add(sph(.20*s,fur,0,.06*s,.04*s,.88,.95,1.02));              // crânio
  const muzzleLen={cavalo:.34,vaca:.26,porco:.18,cachorro:.22,gato:.12,galinha:.05}[kind]||.24;
  const muzzle=sph(.13*s,bellyM,0,-.015*s,(.16+muzzleLen/2)*s,.82,.78,1+muzzleLen*2.2);
  headG.add(muzzle);
  if(kind==='porco'){
    const snout=cyl(.085*s,.085*s,.05*s,plain(0xd97a92,.65),0,-.01*s,.34*s,16);
    snout.rotation.x=Math.PI/2; headG.add(snout);
    headG.add(sph(.018*s,dark,-.035*s,-.01*s,.375*s));
    headG.add(sph(.018*s,dark,.035*s,-.01*s,.375*s));
  } else if(kind==='galinha'){
    const beak=cone(.055*s,.20*s,plain(0xffb02e,.55),0,.02*s,.26*s,10);
    beak.rotation.x=Math.PI/2; headG.add(beak);
    headG.add(sph(.075*s,plain(0xe03a3a,.65),0,.25*s,.02*s,.55,1,1.1)); // crista
    headG.add(sph(.05*s,plain(0xe03a3a,.65),0,-.14*s,.14*s,.6,1.2,.8)); // barbela
  } else {
    headG.add(sph(.045*s,dark,0,.015*s,(.20+muzzleLen)*s,1.15,.8,.7)); // nariz/focinho
    if(kind==='cachorro')
      headG.add(sph(.05*s,plain(0xe87a92,.6),0,-.10*s,.30*s,.8,.35,1.3)); // língua
    if(kind==='lobo'||kind==='urso')                                 // presas
      for(const side of [-1,1]){
        const fang=cone(.018*s,.085*s,plain(0xffffff,.4),side*.055*s,-.10*s,.34*s,6);
        fang.rotation.x=Math.PI; headG.add(fang);
      }
  }
  for(const side of [-1,1]){                                         // olhos
    headG.add(sph(.032*s,plain(0xffffff,.25),side*.105*s,.115*s,.155*s,1,1,.6));
    headG.add(sph(.019*s,dark,side*.11*s,.115*s,.175*s,1,1,.55));
  }
  // orelhas por espécie
  for(const side of [-1,1]){
    let ear;
    if(kind==='gato'||kind==='lobo'){
      ear=cone(.07*s,.17*s,fur,side*.115*s,.27*s,-.02*s,8);
      ear.rotation.z=-side*.25;
    } else if(kind==='cachorro'){
      ear=sph(.085*s,pbr('fur',0x8a5a2e,{repeat:1}),side*.17*s,.10*s,0,.5,1.5,.85);
      ear.rotation.z=side*.35;
    } else if(kind==='vaca'||kind==='porco'){
      ear=sph(.09*s,fur,side*.21*s,.16*s,-.02*s,1.25,.55,.8);
      ear.rotation.z=side*.5;
    } else {
      ear=sph(.07*s,fur,side*.14*s,.24*s,-.02*s,.6,1.25,.8);
      ear.rotation.z=-side*.3;
    }
    headG.add(ear);
    headG.add(sph(.04*s,plain(0xe8a8b8,.7),side*.14*s,.20*s,.03*s,.5,.9,.5)); // parte interna
  }
  if(kind==='veado') for(const side of [-1,1]){                      // chifres ramificados
    const base=cyl(.022*s,.034*s,.55*s,plain(0xd9c9a8,.8),side*.15*s,.48*s,-.05*s,7);
    base.rotation.z=side*.48; headG.add(base);
    for(let i=0;i<3;i++){
      const tine=cyl(.012*s,.02*s,.30*s,plain(0xd9c9a8,.8),
        side*(.24+i*.07)*s,(.52+i*.14)*s,-.05*s,6);
      tine.rotation.z=side*(.9-i*.22); headG.add(tine);
    }
  }
  if(kind==='vaca') for(const side of [-1,1]){                       // chifres
    const horn=cone(.045*s,.34*s,plain(0xe8dcc2,.7),side*.24*s,.30*s,0,9);
    horn.rotation.z=-side*1.05; headG.add(horn);
  }
  if(kind==='javali') for(const side of [-1,1]){                     // presas curvadas
    const tusk=cone(.03*s,.24*s,plain(0xf2ead8,.55),side*.11*s,-.06*s,.36*s,8);
    tusk.rotation.x=-.5; headG.add(tusk);
  }
  if(kind==='gato') for(const side of [-1,1]) for(let i=0;i<3;i++){  // bigodes
    const whisker=cyl(.0035,.0035,.24*s,plain(0xffffff,.7),side*.17*s,-.02*s,.20*s,4);
    whisker.rotation.z=Math.PI/2+(i-1)*.22; whisker.rotation.y=side*.35;
    headG.add(whisker);
  }

  for(const [x,z] of [[-.19,.40],[.19,.40],[-.19,-.40],[.19,-.40]]){
    const leg=new THREE.Group(); leg.position.set(x*s,.56*s,z*s); g.add(leg);
    leg.add(capsule(.075*s,.30*s,fur,0,-.24*s,0));
    const pawMat=(kind==='cavalo'||kind==='vaca'||kind==='veado'||kind==='porco')
      ? plain(0x3a3230,.6) : bellyM;
    leg.add(sph(.075*s,pawMat,0,-.50*s,.035*s,.95,.62,1.35));        // pata/casco
    if(kind==='urso'||kind==='lobo') for(let cI=-1;cI<=1;cI++){      // garras
      const claw=cone(.014*s,.07*s,plain(0xe8e2d2,.5),cI*.04*s,-.52*s,.13*s,6);
      claw.rotation.x=Math.PI/2.3; leg.add(claw);
    }
    legs.push(leg);
  }
  if(kind==='galinha'){                                              // asas e rabo de penas
    wings=[];
    for(const side of [-1,1]){
      const wing=new THREE.Group(); wing.position.set(side*.24*s,.82*s,0); g.add(wing);
      wing.add(sph(.20*s,fur,side*.10*s,-.05*s,-.04*s,.45,.95,1.35));
      wings.push(wing);
    }
    for(let i=-2;i<=2;i++){
      const feather=box(.07*s,.34*s,.03*s,pbr('fur',0xd9c9a8),i*.07*s,1.02*s,-.42*s);
      feather.rotation.x=-.75; feather.rotation.z=i*.16; g.add(feather);
    }
  }
  const tail=new THREE.Group(); tail.position.set(0,.88*s,-(bodyLen/2+.05)*s); g.add(tail);
  if(kind==='porco'){
    const curl=mesh(new THREE.TorusGeometry(.09*s,.022*s,8,18,Math.PI*1.6),
      plain(0xe8a8b8,.65),0,.06*s,-.06*s);
    tail.add(curl);
  } else if(kind==='cavalo'){
    for(let i=0;i<5;i++)
      tail.add(sph(.085*s,pbr('fur',0x2e1c10),0,-i*.14*s,-.05*s-i*.015*s,.8,1.25,.8));
  } else if(kind==='gato'||kind==='cachorro'){
    const t=capsule(.04*s,.34*s,fur,0,.16*s,-.10*s);
    t.rotation.x=kind==='gato'?.35:.85; tail.add(t);
    tail.add(sph(.055*s,bellyM,0,kind==='gato'?.42*s:.30*s,kind==='gato'?-.18*s:-.30*s));
  } else if(kind!=='galinha'){
    const t=capsule(.05*s,.30*s,fur,0,-.14*s,-.08*s);
    t.rotation.x=.55; tail.add(t);
  }
  shadowize(g,.18);
  return {group:g,legs,headG,tail,wings,fin:null};
}
export function animateAnimal(a,phase,speed){
  const sw=Math.sin(phase)*Math.min(1,speed/4)*.72;
  if(a.legs.length===4){
    a.legs[0].rotation.x=sw; a.legs[3].rotation.x=sw;
    a.legs[1].rotation.x=-sw; a.legs[2].rotation.x=-sw;
  }
  if(a.headG&&a.headG!==a.group) a.headG.rotation.x=Math.sin(phase*.5)*.09;
  if(a.tail&&a.tail.rotation) a.tail.rotation.z=Math.sin(phase*1.5)*.42;
  if(a.wings) for(let i=0;i<a.wings.length;i++)
    a.wings[i].rotation.z=(i===0?-1:1)*Math.sin(phase*2.6)*.75;
  if(a.fin) a.fin.rotation.y=Math.sin(phase*2.4)*.65;
}

// ================= VEÍCULOS =================
export function makeVehicle(kind,color=0xd63a2e){
  const g=new THREE.Group();
  const bodyG=new THREE.Group(); g.add(bodyG);      // suspensão balança este grupo
  const wheels=[], paintMats=[], doors=[];
  const paint=()=>{ const m=pbr('metal',color,{rough:.32,metal:.55,repeat:2});
    paintMats.push(m); return m; };
  const glass=plain(0x9fd4e8,.1,.45,{transparent:true,opacity:.62});
  const chrome=pbr('metal',0xd8dee6,{rough:.22,metal:.9});
  const blackPlastic=plain(0x22262c,.72);
  const interiorM=pbr('leather',0x3a3f47,{repeat:2});
  const headlightMat=plain(0xfff2b0,.25,.2,{emissive:0xffe9a0,emissiveIntensity:.25});
  const taillightMat=plain(0xff3a3a,.3,.2,{emissive:0xff2e2e,emissiveIntensity:.5});

  function wheel(x,z,r=.36,w=.26,steerable=false){
    const wg=new THREE.Group(); wg.position.set(x,r,z);
    const spin=new THREE.Group(); wg.add(spin);
    const tire=mesh(new THREE.TorusGeometry(r*.78,r*.30,12,26),
      pbr('leather',0x181818,{rough:.95}),0,0,0);
    tire.rotation.y=Math.PI/2; spin.add(tire);
    const rim=cyl(r*.52,r*.52,w*.72,chrome,0,0,0,18);
    rim.rotation.z=Math.PI/2; spin.add(rim);
    for(let i=0;i<5;i++){ // raios
      const spoke=box(w*.8,r*.92,.07,chrome,0,0,0);
      spoke.rotation.x=i/5*Math.PI; spin.add(spoke);
    }
    spin.add(sph(r*.20,blackPlastic,0,0,0));
    wg.userData.spin=spin; wg.userData.steerable=steerable;
    g.add(wg); wheels.push(wg); return wg;
  }
  function seat(x,z,mat=interiorM){
    const s=new THREE.Group(); s.position.set(x,0,z);
    s.add(box(.52,.13,.52,mat,0,.62,0));
    const back=box(.52,.68,.13,mat,0,.98,-.26); back.rotation.x=-.16; s.add(back);
    s.add(box(.30,.20,.11,mat,0,1.42,-.33));                          // encosto de cabeça
    return s;
  }
  function carLike(L,W,cabinZ,cabinLen,height=.62,opts={}){
    const lower=box(W,height,L,paint(),0,.58,0); bodyG.add(lower);
    bodyG.add(sph(.5,paint(),0,.60,L/2-.12,W*.92,height*.86,.55));    // frente arredondada
    bodyG.add(sph(.5,paint(),0,.60,-L/2+.12,W*.92,height*.86,.55));   // traseira
    bodyG.add(box(W+.04,.20,L*.96,blackPlastic,0,.30,0));             // saias
    // interior visível pelo vidro
    bodyG.add(box(W-.24,.10,cabinLen,interiorM,0,.66,cabinZ));        // assoalho
    bodyG.add(seat(-W/4,cabinZ+.28)); bodyG.add(seat(W/4,cabinZ+.28));
    if(opts.bench) bodyG.add(box(W-.3,.5,.55,interiorM,0,.78,cabinZ-cabinLen/2+.45));
    const dash=box(W-.28,.30,.42,blackPlastic,0,1.02,cabinZ+cabinLen/2-.18);
    bodyG.add(dash);
    bodyG.add(box(.42,.26,.03,plain(0x1a2a3a,.2,.4,{emissive:0x2e7fc7,emissiveIntensity:.8}),
      .12,1.10,cabinZ+cabinLen/2-.40));                                // tela do painel
    const steering=mesh(new THREE.TorusGeometry(.21,.028,10,24),blackPlastic,
      -W/4,1.06,cabinZ+cabinLen/2-.48);
    steering.rotation.x=-.5; bodyG.add(steering);                      // volante
    bodyG.add(cyl(.025,.025,.30,blackPlastic,-W/4,.94,cabinZ+cabinLen/2-.36,8));
    // cabine com vidros e teto
    const cabinH=opts.cabinH||.58;
    const roofY=.88+cabinH;
    const roof=box(W-.16,.09,cabinLen*.82,paint(),0,roofY,cabinZ-.04);
    bodyG.add(roof);
    const windshield=box(W-.30,cabinH+.16,.035,glass,0,.88+cabinH/2,cabinZ+cabinLen/2-.12);
    windshield.rotation.x=.42; bodyG.add(windshield);
    const rearGlass=box(W-.30,cabinH+.10,.035,glass,0,.88+cabinH/2,cabinZ-cabinLen/2+.10);
    rearGlass.rotation.x=-.38; bodyG.add(rearGlass);
    for(const side of [-1,1]){
      const sideGlass=box(.035,cabinH-.06,cabinLen*.80,glass,side*(W/2-.10),.90+cabinH/2,cabinZ-.04);
      bodyG.add(sideGlass);
      for(const pz of [cabinZ+cabinLen*.36,cabinZ-cabinLen*.40]){      // colunas
        const pillar=box(.07,cabinH+.08,.09,paint(),side*(W/2-.10),.88+cabinH/2,pz);
        bodyG.add(pillar);
      }
      // porta animada (abre girando na dobradiça dianteira)
      const door=new THREE.Group();
      door.position.set(side*(W/2+.01),.34,cabinZ+cabinLen*.34);
      const panel=box(.045,.62,cabinLen*.62,paint(),0,.30,-cabinLen*.31);
      door.add(panel);
      door.add(box(.05,.07,.30,chrome,0,.52,-cabinLen*.52));           // maçaneta
      door.add(box(.05,.05,cabinLen*.58,blackPlastic,0,.08,-cabinLen*.31));
      bodyG.add(door); doors.push({group:door,side});
      // retrovisor
      bodyG.add(box(.16,.035,.035,blackPlastic,side*(W/2+.10),1.24,cabinZ+cabinLen*.36));
      bodyG.add(box(.05,.17,.24,paint(),side*(W/2+.20),1.22,cabinZ+cabinLen*.36));
      bodyG.add(box(.02,.14,.20,chrome,side*(W/2+.23),1.22,cabinZ+cabinLen*.36));
    }
    // faróis, lanternas, grade, placas, para-choques
    for(const side of [-1,1]){
      const hl=cyl(.115,.13,.07,headlightMat,side*(W/2-.30),.70,L/2+.02,16);
      hl.rotation.x=Math.PI/2; bodyG.add(hl);
      bodyG.add(sph(.05,plain(0xffb02e,.4,0,{emissive:0xff9a2e,emissiveIntensity:.6}),
        side*(W/2-.08),.68,L/2-.02));
      bodyG.add(box(.34,.13,.05,taillightMat,side*(W/2-.32),.72,-L/2-.02));
    }
    bodyG.add(box(W*.52,.20,.05,blackPlastic,0,.58,L/2+.03));         // grade
    for(let i=0;i<4;i++) bodyG.add(box(W*.50,.025,.02,chrome,0,.50+i*.055,L/2+.065));
    bodyG.add(box(.52,.15,.03,plain(0xf2f2f2,.5),0,.40,L/2+.06));     // placa
    bodyG.add(box(.52,.15,.03,plain(0xf2f2f2,.5),0,.42,-L/2-.05));
    bodyG.add(box(W+.06,.20,.18,blackPlastic,0,.34,L/2-.02));
    bodyG.add(box(W+.06,.20,.18,blackPlastic,0,.34,-L/2+.02));
    const exhaust=cyl(.045,.05,.22,chrome,W/2-.28,.26,-L/2-.06,10);
    exhaust.rotation.x=Math.PI/2; bodyG.add(exhaust);
    return {roofY};
  }

  if(kind==='carro'||kind==='esportivo'||kind==='suv'||kind==='picape'){
    const dims={carro:[4.3,1.85],esportivo:[4.5,1.95],suv:[4.7,2.0],picape:[5.0,2.0]}[kind];
    const [L,W]=dims;
    const cabinZ=kind==='picape'?.55:kind==='suv'?-.05:-.15;
    const cabinLen=kind==='suv'?2.7:kind==='picape'?1.9:2.15;
    carLike(L,W,cabinZ,cabinLen,kind==='esportivo'?.50:.62,
      {cabinH:kind==='suv'?.78:kind==='esportivo'?.46:.58,bench:kind!=='esportivo'});
    if(kind==='esportivo'){ // aerofólio e entradas de ar
      bodyG.add(box(W*.9,.06,.42,blackPlastic,0,1.12,-L/2+.28));
      for(const side of [-1,1]){
        bodyG.add(box(.08,.34,.30,blackPlastic,side*W*.34,.92,-L/2+.30));
        bodyG.add(box(.05,.26,.85,blackPlastic,side*(W/2+.01),.55,-.7));
      }
    }
    if(kind==='suv'){ // rack de teto e estepe
      for(const side of [-1,1]) bodyG.add(box(.06,.06,2.0,blackPlastic,side*.62,1.78,-.05));
      const spare=mesh(new THREE.TorusGeometry(.30,.12,10,22),plain(0x181818,.95),0,.86,-L/2-.16);
      bodyG.add(spare);
    }
    if(kind==='picape'){ // caçamba aberta
      bodyG.add(box(W-.14,.10,1.95,blackPlastic,0,.66,-1.42));
      for(const side of [-1,1]) bodyG.add(box(.09,.52,1.95,paint(),side*(W/2-.05),.92,-1.42));
      bodyG.add(box(W-.14,.52,.09,paint(),0,.92,-2.36));
      bodyG.add(box(W-.2,.09,.06,chrome,0,1.16,-2.42));
    }
    const wr=kind==='suv'||kind==='picape'?.42:.36;
    wheel(-W/2+.02,L/2-.88,wr,.28,true); wheel(W/2-.02,L/2-.88,wr,.28,true);
    wheel(-W/2+.02,-L/2+.88,wr,.28); wheel(W/2-.02,-L/2+.88,wr,.28);
  }
  else if(kind==='caminhao'||kind==='onibus'){
    const L=kind==='onibus'?8.6:6.6, W=2.35;
    if(kind==='caminhao'){
      carLike(2.5,W,0,1.9,.78,{cabinH:.85});
      bodyG.children.forEach(c=>{ c.position.z+=2.05; });
      const cargo=box(W,2.05,3.9,pbr('metal',0xe8e4da,{repeat:3,rough:.55}),0,1.62,-1.15);
      bodyG.add(cargo);
      for(let i=0;i<7;i++) bodyG.add(box(W+.03,.05,.05,chrome,0,.78+i*.28,-3.12));
      bodyG.add(box(W*.7,.5,.04,plain(0x2e7fc7,.6),0,1.9,-3.13));     // letreiro da carga
    } else {
      bodyG.add(box(W,1.55,L,paint(),0,1.28,0));
      bodyG.add(sph(.5,paint(),0,1.28,L/2-.1,W*.94,1.5,.5));
      bodyG.add(box(W-.2,.95,.05,glass,0,1.62,L/2+.10));               // para-brisa
      for(const side of [-1,1]){
        for(let i=0;i<7;i++)
          bodyG.add(box(.04,.72,.92,glass,side*(W/2+.01),1.66,L/2-1.25-i*1.12));
        bodyG.add(box(.05,.22,L*.94,plain(0xffffff,.5),side*(W/2+.01),.92,0)); // faixa
      }
      bodyG.add(box(W*.72,.34,.05,plain(0x1a2a3a,.3,.3,{emissive:0xffb02e,emissiveIntensity:.7}),
        0,2.18,L/2+.08));                                              // letreiro do destino
      for(let i=0;i<6;i++){ bodyG.add(seat(-.55,L/2-1.5-i*1.15)); bodyG.add(seat(.55,L/2-1.5-i*1.15)); }
      const door=new THREE.Group(); door.position.set(W/2+.01,.45,L/2-.75);
      door.add(box(.05,1.85,.95,paint(),0,.92,-.47));
      door.add(box(.055,.8,.8,glass,0,1.35,-.47));
      bodyG.add(door); doors.push({group:door,side:1});
      for(const side of [-1,1]){
        const hl=cyl(.13,.15,.07,headlightMat,side*(W/2-.34),.78,L/2+.16,16);
        hl.rotation.x=Math.PI/2; bodyG.add(hl);
        bodyG.add(box(.36,.15,.05,taillightMat,side*(W/2-.36),.82,-L/2-.03));
      }
    }
    wheel(-W/2+.02,L/2-1.05,.48,.32,true); wheel(W/2-.02,L/2-1.05,.48,.32,true);
    wheel(-W/2+.02,-L/2+1.05,.48,.32); wheel(W/2-.02,-L/2+1.05,.48,.32);
    if(kind==='caminhao'){ wheel(-W/2+.02,-L/2+2.25,.48,.32); wheel(W/2-.02,-L/2+2.25,.48,.32); }
  }
  else if(kind==='moto'){
    const tank=sph(.30,paint(),0,.82,.18,.72,.78,1.55); bodyG.add(tank);
    bodyG.add(box(.30,.16,.95,pbr('leather',0x222228),0,.86,-.48));   // banco
    bodyG.add(box(.20,.34,.75,blackPlastic,0,.52,-.05));              // motor
    bodyG.add(cyl(.09,.09,.34,chrome,0,.50,-.05,12));
    const fork=cyl(.035,.045,1.05,chrome,0,.72,.82,10);
    fork.rotation.x=.42; bodyG.add(fork);
    bodyG.add(box(.66,.05,.05,chrome,0,1.16,.66));                    // guidão
    for(const side of [-1,1]){
      bodyG.add(box(.16,.035,.035,blackPlastic,side*.36,1.28,.62));
      bodyG.add(box(.05,.13,.19,paint(),side*.46,1.30,.62));          // retrovisores
      const peg=cyl(.025,.025,.24,blackPlastic,side*.26,.38,-.12,8);
      peg.rotation.z=Math.PI/2; bodyG.add(peg);
    }
    const hl=cyl(.11,.13,.10,headlightMat,0,.98,.92,16);
    hl.rotation.x=Math.PI/2; bodyG.add(hl);
    bodyG.add(box(.20,.09,.05,taillightMat,0,.82,-1.02));
    const exhaust=cyl(.05,.065,.95,chrome,.20,.42,-.55,12);
    exhaust.rotation.x=Math.PI/2-.1; bodyG.add(exhaust);
    bodyG.add(box(.34,.05,.62,paint(),0,.98,-.92));                   // para-lama traseiro
    wheel(0,.98,.35,.15,true); wheel(0,-.98,.35,.17);
  }
  else if(kind==='bicicleta'){
    const frameMat=paint();
    const tube=(x1,y1,z1,x2,y2,z2)=>{
      const len=Math.hypot(x2-x1,y2-y1,z2-z1);
      const t=cyl(.028,.028,len,frameMat,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,8);
      t.lookAt(new THREE.Vector3(x2,y2,z2).add(g.position));
      t.rotateX(Math.PI/2); bodyG.add(t); return t;
    };
    tube(0,.42,-.62,0,.92,-.18); tube(0,.92,-.18,0,.95,.52);
    tube(0,.95,.52,0,.42,-.05); tube(0,.42,-.05,0,.42,-.62);
    tube(0,.42,-.05,0,.92,-.18); tube(0,.95,.52,0,.38,.72);
    bodyG.add(box(.24,.07,.34,pbr('leather',0x4a3220),0,.98,-.22));   // selim
    bodyG.add(box(.56,.04,.04,chrome,0,1.06,.56));                    // guidão
    const ring=mesh(new THREE.TorusGeometry(.13,.02,8,20),chrome,.05,.42,-.05);
    ring.rotation.y=Math.PI/2; bodyG.add(ring);                       // coroa
    for(const side of [-1,1]) bodyG.add(box(.20,.035,.11,blackPlastic,side*.16,.30,-.05));
    bodyG.add(box(.42,.30,.34,pbr('wood',0xa87a48),0,.82,.78));       // cestinha
    wheel(0,.72,.38,.05,true); wheel(0,-.62,.38,.05);
  }
  else if(kind==='barco'){
    const hullMat=paint();
    const hull=mesh(new THREE.CylinderGeometry(1.08,.42,4.8,10),hullMat,0,.38,0);
    hull.rotation.x=Math.PI/2; hull.scale.set(1,.60,1); bodyG.add(hull);
    const bow=cone(.62,1.25,hullMat,0,.42,2.85,10);
    bow.rotation.x=Math.PI/2; bow.scale.set(1.55,.62,1); bodyG.add(bow);
    bodyG.add(box(1.78,.14,4.15,pbr('wood',0xd9c9a8,{repeat:3}),0,.66,-.15)); // convés
    const cabin=box(1.34,.92,1.35,plain(0xf2f2f2,.55),0,1.18,-.85); bodyG.add(cabin);
    bodyG.add(box(1.38,.44,1.10,glass,0,1.34,-.85));
    bodyG.add(box(1.5,.09,1.55,paint(),0,1.70,-.85));
    bodyG.add(seat(-.35,.55)); bodyG.add(seat(.35,.55));
    const wheelHelm=mesh(new THREE.TorusGeometry(.24,.03,10,24),pbr('wood',0x7a5230),-.35,1.05,.95);
    wheelHelm.rotation.x=-.45; bodyG.add(wheelHelm);                  // leme
    const mast=cyl(.04,.055,3.4,pbr('wood',0x7a5230),0,2.35,.75,10); bodyG.add(mast);
    const sail=mesh(new THREE.PlaneGeometry(1.85,2.55),
      plain(0xffffff,.92,0,{side:THREE.DoubleSide}),0,2.45,.58);
    sail.rotation.y=Math.PI/2; bodyG.add(sail);
    bodyG.add(box(.04,1.1,1.7,plain(0xff5a3a,.8,0,{side:THREE.DoubleSide}),0,3.55,.75)); // bandeira
    for(const side of [-1,1]){                                        // guarda-corpo
      bodyG.add(cyl(.022,.022,3.6,chrome,side*.86,1.02,-.1,8)).children;
      const rail=bodyG.children[bodyG.children.length-1];
      rail.rotation.x=Math.PI/2;
      for(let i=0;i<4;i++) bodyG.add(cyl(.02,.02,.42,chrome,side*.86,.82,-1.7+i*1.05,8));
    }
    const motor=box(.42,.72,.34,blackPlastic,0,.55,-2.62); bodyG.add(motor);
    bodyG.add(box(.30,.16,.05,taillightMat,0,.92,-2.80));
    const hl=sph(.09,headlightMat,0,.78,3.25); bodyG.add(hl);
  }

  // farol de verdade (ligado à noite pelo jogo, só no veículo do jogador)
  const headlight=new THREE.SpotLight(0xffe9b0,0,42,.62,.45,1.4);
  headlight.position.set(0,.85,1.6);
  const hlTarget=new THREE.Object3D(); hlTarget.position.set(0,.1,16);
  g.add(hlTarget); headlight.target=hlTarget; g.add(headlight);
  // fumaça de dano
  const smoke=new THREE.Group(); smoke.position.set(0,1.15,1.4); smoke.visible=false; g.add(smoke);
  for(let i=0;i<6;i++)
    smoke.add(sph(.16+i*.05,plain(0x555c66,.95,0,{transparent:true,opacity:.42}),
      (i%3-1)*.12,i*.24,(i%2)*.1));

  shadowize(g,.30);
  g.userData={kind,wheels,doors,bodyGroup:bodyG,headlight,headlightMat,smoke,
    setColor(c){ for(const m of paintMats) m.color.set(c); },
    setDoor(open){ for(const d of doors) d.group.rotation.y=-d.side*open*1.05; },
    setDamage(hp){
      smoke.visible=hp<42;
      const dark=hp<65?.72:1;
      for(const m of paintMats) m.roughness=dark<1?.62:.32;
    }};
  return g;
}

// ================= OBJETOS DO MUNDO =================
export function makeProp(kind){
  const g=new THREE.Group();
  const wood=pbr('wood',0xa87a48,{repeat:2});
  const darkWood=pbr('wood',0x7a5230,{repeat:2});
  const metal=pbr('metal',0x9aa5b1,{rough:.4,metal:.75});
  if(kind==='mesa'){
    g.add(box(1.9,.11,1.1,wood,0,.82,0));
    for(const [x,z] of [[-.85,-.45],[.85,-.45],[-.85,.45],[.85,.45]])
      g.add(box(.11,.82,.11,darkWood,x,.41,z));
    g.add(box(.5,.04,.36,plain(0xd94f4f,.7),-.4,.90,0));              // livro
    g.add(cyl(.07,.055,.13,plain(0x3a9ad9,.5),.45,.94,.18,12));       // xícara
  } else if(kind==='cadeira'){
    g.add(box(.62,.09,.62,wood,0,.48,0));
    g.add(box(.62,.78,.09,wood,0,.92,-.28));
    g.add(box(.5,.16,.04,darkWood,0,1.05,-.30));
    for(const [x,z] of [[-.26,-.26],[.26,-.26],[-.26,.26],[.26,.26]])
      g.add(box(.08,.48,.08,darkWood,x,.24,z));
  } else if(kind==='sofa'){
    const fabric=pbr('fabric',0x3a6a8a,{repeat:3});
    g.add(box(2.2,.55,.95,fabric,0,.48,0));
    g.add(box(2.2,.85,.26,fabric,0,.92,-.40));
    for(const side of [-1,1]){
      g.add(box(.30,.72,.95,fabric,side*1.02,.72,0));
      g.add(box(.92,.18,.78,pbr('fabric',0x4a7fa5,{repeat:2}),side*.48,.80,.04));
    }
    g.add(box(.44,.44,.16,pbr('fabric',0xffb02e,{repeat:2}),-.62,1.0,-.22));
  } else if(kind==='cama'){
    g.add(box(1.35,.38,2.55,darkWood,0,.34,0));
    g.add(box(1.28,.24,2.42,plain(0xf2f2f2,.85),0,.64,0));
    g.add(box(1.30,.16,1.55,pbr('fabric',0x3a7bd5,{repeat:3}),0,.74,.38));
    g.add(box(.95,.17,.55,plain(0xffffff,.9),0,.82,-.82));
    g.add(box(1.35,.95,.12,darkWood,0,.72,-1.28));
  } else if(kind==='armario'){
    g.add(box(1.5,2.25,.62,wood,0,1.13,0));
    for(const side of [-1,1]){
      g.add(box(.68,2.05,.045,darkWood,side*.37,1.13,.33));
      g.add(sph(.04,metal,side*.08,1.13,.38));
    }
    g.add(box(1.58,.09,.68,darkWood,0,2.30,0));
  } else if(kind==='geladeira'){
    g.add(box(.92,1.95,.78,pbr('metal',0xe8ecef,{rough:.35,metal:.35}),0,.98,0));
    g.add(box(.94,.035,.80,metal,0,1.42,0));
    g.add(cyl(.022,.022,.62,metal,.36,1.05,.42,8));
    g.add(box(.30,.42,.02,plain(0x1a2a3a,.25,.4),-.18,1.68,.40));    // dispenser
  } else if(kind==='tv'){
    g.add(box(1.65,.98,.07,plain(0x14181e,.4,.5),0,1.05,0));
    g.add(box(1.52,.86,.02,plain(0x2e7fc7,.2,.3,{emissive:0x3a9ad9,emissiveIntensity:.75}),0,1.05,.045));
    g.add(box(.7,.06,.42,plain(0x22262c,.6),0,.50,0));
    g.add(box(.12,.14,.08,plain(0x22262c,.6),0,.58,0));
  } else if(kind==='computador'){
    g.add(box(1.7,.09,.8,wood,0,.76,0));
    for(const [x,z] of [[-.78,-.32],[.78,-.32],[-.78,.32],[.78,.32]])
      g.add(box(.08,.76,.08,darkWood,x,.38,z));
    g.add(box(.92,.58,.05,plain(0x14181e,.4,.5),0,1.18,-.14));
    g.add(box(.84,.50,.02,plain(0x1a3a2e,.25,.3,{emissive:0x35d977,emissiveIntensity:.55}),0,1.18,-.11));
    g.add(box(.78,.035,.28,plain(0x2a2f36,.6),0,.83,.16));           // teclado
    g.add(box(.42,.72,.72,plain(0x22262c,.55),.58,.40,-.02));         // gabinete
    g.add(cyl(.11,.11,.03,plain(0x3a9ad9,.4,0,{emissive:0x3a9ad9,emissiveIntensity:.9}),.58,.48,.35,16));
  } else if(kind==='lampada'){
    g.add(cyl(.20,.26,.06,metal,0,.03,0,16));
    g.add(cyl(.028,.028,1.45,metal,0,.78,0,10));
    const shade=cone(.34,.42,pbr('fabric',0xffe9b0,{repeat:2}),0,1.66,0,18);
    shade.material=plain(0xffe9b0,.85,0,{emissive:0xffd98a,emissiveIntensity:.55,side:THREE.DoubleSide});
    g.add(shade);
    g.add(sph(.09,plain(0xfff6d8,.3,0,{emissive:0xffe9a0,emissiveIntensity:1.6}),0,1.56,0));
  } else if(kind==='caixa'){
    g.add(box(.85,.85,.85,pbr('wood',0xb58a5a,{repeat:2}),0,.43,0));
    for(const y of [.08,.78]) g.add(box(.90,.10,.90,darkWood,0,y,0));
    const diag=box(1.05,.13,.04,darkWood,0,.43,.44); diag.rotation.z=.72; g.add(diag);
  } else if(kind==='barril'){
    const barrel=cyl(.36,.36,.95,pbr('metal',0x3a6a8a,{repeat:2,rough:.5,metal:.55}),0,.48,0,18);
    g.add(barrel);
    for(const y of [.16,.48,.80]){
      const ring=mesh(new THREE.TorusGeometry(.365,.022,8,24),metal,0,y,0);
      ring.rotation.x=Math.PI/2; g.add(ring);
    }
  } else if(kind==='lixeira'){
    g.add(cyl(.34,.28,.85,pbr('metal',0x3f7d4f,{repeat:2,rough:.55,metal:.4}),0,.43,0,16));
    g.add(cyl(.37,.37,.09,plain(0x2c5f3a,.6),0,.90,0,16));
    g.add(box(.30,.22,.02,plain(0xffffff,.7),0,.52,.335));
  } else if(kind==='banco'){
    for(let i=0;i<3;i++) g.add(box(2.0,.07,.17,wood,0,.52,-.20+i*.20));
    for(let i=0;i<2;i++){ const back=box(2.0,.15,.06,wood,0,.82+i*.26,-.34-i*.05);
      back.rotation.x=-.18; g.add(back); }
    for(const side of [-1,1]) g.add(box(.09,.52,.55,metal,side*.88,.26,0));
  } else if(kind==='semaforo'){
    g.add(cyl(.07,.09,3.6,plain(0x333a44,.55,.5),0,1.8,0,12));
    g.add(box(.42,1.05,.34,plain(0x1c2026,.6),0,3.75,0));
    const colors=[[0xff3a3a,4.08],[0xffb02e,3.75],[0x35d977,3.42]];
    g.userData.lights=colors.map(([c,y],i)=>{
      const lamp=sph(.115,plain(c,.3,0,{emissive:c,emissiveIntensity:i===2?1.8:.12}),0,y,.19,1,1,.55);
      g.add(lamp); return lamp;
    });
  } else if(kind==='poste'){
    g.add(cyl(.09,.12,5.6,plain(0x3a4048,.55,.5),0,2.8,0,12));
    const arm=cyl(.05,.05,1.5,plain(0x3a4048,.55,.5),.68,5.55,0,10);
    arm.rotation.z=Math.PI/2; g.add(arm);
    g.add(box(.62,.13,.30,plain(0x2a2f36,.5,.5),1.38,5.48,0));
    g.userData.bulb=sph(.13,plain(0xfff2c0,.3,0,{emissive:0xffd98a,emissiveIntensity:0}),1.38,5.38,0);
    g.add(g.userData.bulb);
  }
  shadowize(g,.22);
  return g;
}

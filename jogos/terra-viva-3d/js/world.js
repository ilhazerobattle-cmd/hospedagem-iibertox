// Mundo: terreno com biomas, cidade/vilas, vegetação instanciada, estradas, água.
import * as THREE from 'three';
import { REGIONS, WORLD_SIZE } from './data.js';
import { pbr, plain, pbrTexture } from './textures.js';
import { makeProp } from './models.js';

export function mulberry32(seed){
  return function(){ seed|=0; seed = seed+0x6D2B79F5|0;
    let t = Math.imul(seed^seed>>>15,1|seed);
    t = t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296; };
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const gauss=(x,z,cx,cz,r)=>Math.exp(-(((x-cx)**2)+((z-cz)**2))/(r*r));

const FLATTEN = [ // assentamentos nivelados
  {x:0,z:120,r:150,h:2.2},{x:520,z:560,r:230,h:3.0},{x:680,z:-80,r:150,h:6.0},
  {x:120,z:900,r:170,h:1.2},
];
export function riverX(z){ return -80 + 130*Math.sin(z/320); }

export function heightAt(x,z){
  let h = 5 + Math.sin(x/210)*1.4 + Math.cos(z/180)*1.3 + Math.sin((x+z)/90)*.5;
  h += 88*gauss(x,z,-740,-780,430) + 58*gauss(x,z,-980,-430,300) + 52*gauss(x,z,-430,-980,320);
  h += 16*gauss(x,z,-560,-160,380); // colinas da floresta
  if(x>380 && z<220) h += Math.sin(x/55+z/70)*2.4*smooth(380,650,x); // dunas
  // rio
  const rd = Math.abs(x-riverX(z));
  if(z>-950 && z<760) h -= 5.4*Math.exp(-(rd*rd)/(20*20));
  // lago
  h -= 7*gauss(x,z,-240,520,190);
  // oceano ao sul
  h = h*(1-smooth(800,1120,z)) + (-9)*smooth(800,1120,z);
  // bordas do mapa sobem (montanhas naturais de limite)
  const edge = Math.max(Math.abs(x),Math.abs(z));
  if(z<1000) h += 55*smooth(1080,1200,edge);
  for(const f of FLATTEN){
    const d = Math.hypot(x-f.x,z-f.z);
    const t = 1-smooth(f.r*.55,f.r,d);
    h = h*(1-t) + f.h*t;
  }
  return h;
}
export function biomeAt(x,z){
  const h = heightAt(x,z);
  if(h < .4) return 'agua';
  if(z+Math.sin(x/180)*70>790) return 'praia';
  if(Math.hypot(x+240,z-520)<230) return 'lago';
  if(h>34) return 'montanha';
  if(x+z*.32>450 && z<300) return 'deserto';
  if(Math.hypot(x+560,z+160)<450) return 'floresta';
  if(Math.hypot(x-520,z-560)<260) return 'cidade';
  return 'campo';
}
export function regionAt(x,z){
  for(const r of REGIONS) if(Math.hypot(x-r.x,z-r.z)<r.r) return r;
  return null;
}

function noiseTexture(base='#ffffff', speck='#00000022', size=256, n=2600){
  const c=document.createElement('canvas'); c.width=c.height=size;
  const ctx=c.getContext('2d'); ctx.fillStyle=base; ctx.fillRect(0,0,size,size);
  const rnd=mulberry32(42);
  for(let i=0;i<n;i++){ ctx.fillStyle=speck; ctx.fillRect(rnd()*size,rnd()*size,2,2); }
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; return t;
}
function signTexture(text, bg='#5a3a1a', fg='#ffe9b0'){
  const c=document.createElement('canvas'); c.width=512; c.height=128;
  const ctx=c.getContext('2d');
  ctx.fillStyle=bg; ctx.fillRect(0,0,512,128);
  ctx.strokeStyle=fg; ctx.lineWidth=8; ctx.strokeRect(10,10,492,108);
  ctx.fillStyle=fg; ctx.font='bold 54px sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(text,256,68);
  return new THREE.CanvasTexture(c);
}
function windowsTexture(base){
  const c=document.createElement('canvas'); c.width=256; c.height=512;
  const ctx=c.getContext('2d'); ctx.fillStyle=base; ctx.fillRect(0,0,256,512);
  const rnd=mulberry32(base.length*977);
  for(let y=18;y<490;y+=42) for(let x=16;x<230;x+=40){
    ctx.fillStyle = rnd()>.45? '#ffe9a8' : '#33475e';
    ctx.fillRect(x,y,26,30);
  }
  const t=new THREE.CanvasTexture(c); return t;
}

export function buildWorld(scene, quality='media'){
  const rnd = mulberry32(20261219);
  const colliders=[], nodes=[], chests=[], stations=[], lampMats=[], cullables=[];
  const vegFactor = {baixa:.35, media:.65, alta:1, ultra:1.35}[quality] ?? .65;

  // ---- céu / luzes (controlados no main pelo ciclo dia/noite) ----
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.castShadow = quality!=='baixa';
  sun.shadow.mapSize.set(quality==='ultra'?2048:1024, quality==='ultra'?2048:1024);
  sun.shadow.camera.left=-90; sun.shadow.camera.right=90;
  sun.shadow.camera.top=90; sun.shadow.camera.bottom=-90;
  sun.shadow.camera.far=500; sun.shadow.bias=-0.0006;
  scene.add(sun); scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(0xbfe3ff,0x5a7a4a,.85); scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xffffff,.18); scene.add(ambient);
  scene.fog = new THREE.Fog(0xa8d4f0, 120, 900);
  const skyDome=new THREE.Mesh(new THREE.SphereGeometry(1500,24,14),
    new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
      uniforms:{top:{value:new THREE.Color(0x3a8ad9)},bottom:{value:new THREE.Color(0xcfe8f8)}},
      vertexShader:'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader:'uniform vec3 top; uniform vec3 bottom; varying vec3 vP;'+
        'void main(){ float h=clamp(normalize(vP).y*1.6+.18,0.0,1.0);'+
        ' gl_FragColor=vec4(mix(bottom,top,pow(h,.75)),1.0); }'}));
  scene.add(skyDome);

  // estrelas
  const starGeo=new THREE.BufferGeometry(); const sp=[];
  for(let i=0;i<900;i++){ const a=rnd()*Math.PI*2,e=rnd()*Math.PI*.48;
    sp.push(Math.cos(a)*Math.cos(e)*1600,Math.sin(e)*1600+40,Math.sin(a)*Math.cos(e)*1600); }
  starGeo.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
  const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xffffff,size:2.2,transparent:true,opacity:0,fog:false}));
  scene.add(stars);
  const sunBall=new THREE.Mesh(new THREE.SphereGeometry(38,16,12),
    new THREE.MeshBasicMaterial({color:0xffe9a0,fog:false}));
  scene.add(sunBall);
  const moonBall=new THREE.Mesh(new THREE.SphereGeometry(24,16,12),
    new THREE.MeshBasicMaterial({color:0xe8eef8,fog:false}));
  scene.add(moonBall);
  // nuvens
  const clouds=new THREE.Group();
  const cloudMat=new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.82,roughness:1});
  for(let i=0;i<Math.round(26*vegFactor)+8;i++){
    const cl=new THREE.Group();
    for(let j=0;j<4;j++){
      const s=new THREE.Mesh(new THREE.SphereGeometry(16+rnd()*20,10,8),cloudMat);
      s.position.set(j*22-33,rnd()*6,rnd()*14-7); s.scale.y=.42; cl.add(s);
    }
    cl.position.set(rnd()*2200-1100,190+rnd()*70,rnd()*2200-1100);
    clouds.add(cl);
  }
  scene.add(clouds);

  // ---- terreno ----
  const seg = quality==='baixa'?100:quality==='media'?140:170;
  const tGeo=new THREE.PlaneGeometry(WORLD_SIZE,WORLD_SIZE,seg,seg);
  tGeo.rotateX(-Math.PI/2);
  const pos=tGeo.attributes.position; const colors=[];
  const cGrass=new THREE.Color(0x5da24a), cForest=new THREE.Color(0x3f7d3a),
        cSand=new THREE.Color(0xe6cf96), cDesert=new THREE.Color(0xdfb96e),
        cRock=new THREE.Color(0x8a8578), cSnow=new THREE.Color(0xf4f8fc),
        cCity=new THREE.Color(0x9a968c), cBed=new THREE.Color(0xcbb98a), tmp=new THREE.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i), h=heightAt(x,z);
    pos.setY(i,h);
    const b=biomeAt(x,z);
    if(h<.5) tmp.copy(cBed);
    else if(b==='praia') tmp.copy(cSand);
    else if(b==='deserto') tmp.copy(cDesert);
    else if(b==='floresta') tmp.copy(cForest);
    else if(b==='cidade') tmp.copy(cCity);
    else if(h>62) tmp.copy(cSnow);
    else if(h>30) tmp.copy(cRock).lerp(cGrass,.25);
    else tmp.copy(cGrass);
    const v=.92+rnd()*.16;
    colors.push(tmp.r*v,tmp.g*v,tmp.b*v);
  }
  tGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  tGeo.computeVertexNormals();
  const terrain=new THREE.Mesh(tGeo,new THREE.MeshStandardMaterial({
    vertexColors:true,map:pbrTexture('grass',540),roughness:.96,metalness:0}));
  terrain.receiveShadow=true; scene.add(terrain);

  // ---- água (oceano, lago, rio) ----
  const waterTex=pbrTexture('water',70);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE,WORLD_SIZE),
    new THREE.MeshStandardMaterial({color:0x2e8fc7,map:waterTex,bumpMap:pbrTexture('water',70),
      bumpScale:.8,transparent:true,opacity:.76,roughness:.12,metalness:.55}));
  water.rotation.x=-Math.PI/2; water.position.y=.35; scene.add(water);

  // cachoeira na montanha
  const falls=new THREE.Mesh(new THREE.PlaneGeometry(14,46),
    new THREE.MeshStandardMaterial({color:0xbfe8ff,transparent:true,opacity:.55,side:THREE.DoubleSide,roughness:.1}));
  falls.position.set(-505,heightAt(-505,-640)+16,-640); falls.rotation.y=.6; scene.add(falls);

  // ---- estradas (fitas seguindo o terreno) ----
  function road(points,width=7,color=0x6b6257){
    const verts=[],idx=[];
    points.forEach(([x,z],i)=>{
      const [nx,nz]=points[Math.min(i+1,points.length-1)];
      const [px,pz]=points[Math.max(i-1,0)];
      let dx=nx-px,dz=nz-pz; const len=Math.hypot(dx,dz)||1; dx/=len; dz/=len;
      for(const s of [-1,1]){
        const vx=x-dz*width/2*s, vz=z+dx*width/2*s;
        verts.push(vx,heightAt(vx,vz)+.09,vz);
      }
      if(i>0){ const a=(i-1)*2; idx.push(a,a+1,a+2,a+1,a+3,a+2); }
    });
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    g.setIndex(idx); g.computeVertexNormals();
    const m=new THREE.Mesh(g,pbr(color===0x6b6257?'asphalt':'sand',color,{repeat:18,rough:.97}));
    m.receiveShadow=true; scene.add(m);
  }
  const path=(a,b,steps=26)=>Array.from({length:steps+1},(_,i)=>
    [a[0]+(b[0]-a[0])*i/steps + Math.sin(i/steps*Math.PI)*36,
     a[1]+(b[1]-a[1])*i/steps]);
  road(path([0,120],[520,560]));            // vila -> cidade
  road(path([0,120],[680,-80]));            // vila -> sertão
  road(path([520,560],[120,900]));          // cidade -> praia
  road(path([0,120],[-420,-120]),6,0x7a6a52); // trilha floresta
  road(path([-420,-120],[-680,-640]),5,0x7a6a52); // trilha montanha

  // ponte sobre o rio
  const bridge=new THREE.Group();
  const bx=riverX(300);
  for(let i=0;i<9;i++){
    const plank=new THREE.Mesh(new THREE.BoxGeometry(4.4,.22,2.2),
      new THREE.MeshStandardMaterial({color:0x8a6238,roughness:.9}));
    plank.position.set(bx-16+i*4,heightAt(bx,300)+2.6,300); plank.castShadow=true; bridge.add(plank);
  }
  scene.add(bridge);

  // ---- construções ----
  const wallMats={};
  const wallMat=c=>wallMats[c]||(wallMats[c]=new THREE.MeshStandardMaterial({color:c,roughness:.9}));
  function sign(text,x,y,z,rotY,w=5){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),
      new THREE.MeshStandardMaterial({map:signTexture(text),roughness:.8}));
    m.position.set(x,y,z); m.rotation.y=rotY; scene.add(m); return m;
  }
  function house(x,z,rot,color=0xf2e2c4,roof=0xb5502e,label=null,enterable=true){
    const g=new THREE.Group(); const y=heightAt(x,z);
    g.position.set(x,y,z); g.rotation.y=rot;
    const W=8,D=7,H=3.4,T=.28;
    const wallKind=['plaster','brick','wood','concrete'][Math.abs(color)%4];
    const wallMaterial=pbr(wallKind,color,{repeat:2});
    const roofMaterial=pbr('roof',roof,{repeat:3});
    const add=(w,h,d,px,py,pz,c)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),
      typeof c==='number'?(c===color?wallMaterial:c===roof?roofMaterial:wallMat(c)):c);
      m.position.set(px,py,pz);
      m.castShadow=true;m.receiveShadow=true; g.add(m); return m; };
    add(W+.6,.3,D+.6,0,.15,0,pbr('stone',0x9a8a72,{repeat:2})); // fundação de pedra
    add(W,H,T,0,H/2+.3,-D/2,color); // fundo
    add(T,H,D,-W/2,H/2+.3,0,color); add(T,H,D,W/2,H/2+.3,0,color);
    if(enterable){ // frente com vão de porta
      add(W/2-.7,H,T,-(W/4+.35),H/2+.3,D/2,color);
      add(W/2-.7,H,T,(W/4+.35),H/2+.3,D/2,color);
      add(1.4,H-2.3,T,0,2.3+(H-2.3)/2+.3,D/2,color);
      const door=add(1.25,2.25,.09,.62,1.42,D/2-.05,0x6a4423);
      door.rotation.y=-.9;
    } else add(W,H,T,0,H/2+.3,D/2,color);
    // janelas acesas
    const winMat=new THREE.MeshStandardMaterial({color:0xffe9a8,emissive:0xffc860,emissiveIntensity:.55});
    add(1.1,1.1,.06,-2.2,2.1,D/2+.16,winMat); add(1.1,1.1,.06,2.2,2.1,D/2+.16,winMat);
    add(.06,1.1,1.1,-W/2-.16,2.1,0,winMat);
    // telhado inclinado (duas águas)
    for(const s of [-1,1]){
      const r=add(W+1.1,.18,D/2+1.0,0,H+.95,s*(D/4+.1),roof);
      r.rotation.x=s*.62;
    }
    add(W+1.1,.22,.3,0,H+1.75,0,roof);
    // varanda com pilares e toldo
    add(4.6,.16,1.7,0,.38,D/2+.85,pbr('wood',0xa87a48,{repeat:2}));
    for(const px of [-2.05,2.05]) add(.14,2.15,.14,px,1.45,D/2+1.55,0x7a5230);
    const awning=add(4.8,.09,1.95,0,2.62,D/2+.85,roof); awning.rotation.x=.30;
    add(.62,1.25,.62,2.7,H+1.55,-1.2,pbr('brick',0xb56a52,{repeat:1})); // chaminé
    add(.78,.14,.78,0x8a8578,2.7,H+2.22,-1.2);
    add(.9,.62,.34,0xd8dee6,-3.1,1.15,-D/2-.2);                    // ar-condicionado
    const antenna=add(.045,1.7,.045,-2.8,H+2.2,1.4,0x555c66);
    add(1.15,.045,.045,-2.8,H+2.85,1.4,0x555c66);
    // molduras das janelas
    for(const wx of [-2.2,2.2]){
      add(1.3,.09,.10,wx,2.70,D/2+.17,0xf2f2f2);
      add(1.3,.09,.10,wx,1.50,D/2+.17,0xf2f2f2);
      add(.07,1.1,.05,wx,2.1,D/2+.20,0xf2f2f2);
    }
    // interior mobiliado
    const sofa=makeProp('sofa'); sofa.position.set(-2.1,.3,-1.9); sofa.rotation.y=.25; g.add(sofa);
    const table=makeProp('mesa'); table.position.set(1.7,.3,-1.5); g.add(table);
    const tv=makeProp('tv'); tv.position.set(-2.1,.3,.9); tv.rotation.y=Math.PI; g.add(tv);
    const fridge=makeProp('geladeira'); fridge.position.set(3.2,.3,-2.7); g.add(fridge);
    const lampProp=makeProp('lampada'); lampProp.position.set(3.3,.3,1.9); g.add(lampProp);
    // jardim com flores e cerca baixa
    for(let i=0;i<9;i++){
      const fx=-3.6+i*.9;
      const bush=new THREE.Mesh(new THREE.SphereGeometry(.30,10,8),
        pbr('leaf',0x3e8a3a,{repeat:1,flat:true}));
      bush.position.set(fx,.55,D/2+2.15); bush.castShadow=true; g.add(bush);
      const flower=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),
        plain([0xff5a7a,0xffb02e,0xff7ad9,0xffffff][i%4],.7));
      flower.position.set(fx+.14,.82,D/2+2.3); g.add(flower);
    }
    scene.add(g);
    cullables.push({group:g,x,z,dist:430});
    // colisão nas paredes, com vão livre na porta (frente) p/ entrar na casa
    const rotPt=(lx,lz)=>[x+lx*Math.cos(rot)+lz*Math.sin(rot), z-lx*Math.sin(rot)+lz*Math.cos(rot)];
    const wallPts=[[-3,-3.5],[0,-3.5],[3,-3.5],[-4,-1.8],[-4,1.8],[4,-1.8],[4,1.8],[-2.8,3.5],[2.8,3.5]];
    for(const [lx,lz] of wallPts){ const [wx,wz]=rotPt(lx,lz); colliders.push({x:wx,z:wz,r:1.15,house:true}); }
    if(label){
      const sx=x+Math.sin(rot)*(D/2+.4), sz=z+Math.cos(rot)*(D/2+.4);
      sign(label,sx,y+3.1,sz,rot,5.4);
    }
    return g;
  }
  function tower(x,z,h,color){
    const y=heightAt(x,z);
    const tex=windowsTexture('#'+color.toString(16).padStart(6,'0'));
    const m=new THREE.Mesh(new THREE.BoxGeometry(16,h,16),
      new THREE.MeshStandardMaterial({map:tex,bumpMap:pbrTexture('concrete',3),bumpScale:.4,roughness:.88}));
    m.position.set(x,y+h/2,z); m.castShadow=true;m.receiveShadow=true; scene.add(m);
    const top=new THREE.Mesh(new THREE.BoxGeometry(17,.8,17),wallMat(0x555c66));
    top.position.set(x,y+h+.4,z); scene.add(top);
    colliders.push({x,z,r:11.5});
  }
  function lamp(x,z){
    const y=heightAt(x,z);
    const post=makeProp('poste');
    post.position.set(x,y,z); post.rotation.y=rnd()*6.28;
    scene.add(post);
    if(post.userData.bulb) lampMats.push(post.userData.bulb.material);
  }

  // Vila Aurora
  const vilaHouses=[[ -26,86,.4,0xf2e2c4,'LOJA DA VILA'],[26,86,-.4,0xd9ecff,'FARMÁCIA'],
    [-30,150,1.2,0xffe3d9,null],[30,152,-1.1,0xe6ffd9,'PADARIA'],[-14,196,3.0,0xf2e2c4,null],
    [16,198,3.3,0xfff3c9,'POUSADA'],[0,52,0,0xe8d9ff,'CASA DA MARTA']];
  for(const [x,z,r,c,l] of vilaHouses) house(x,z,r,c,0xb5502e,l);
  for(let i=0;i<8;i++) lamp(Math.sin(i/8*6.28+.39)*34,120+Math.cos(i/8*6.28+.39)*34);
  // praça + fonte
  const plaza=new THREE.Mesh(new THREE.CylinderGeometry(13,13,.25,24),wallMat(0xb8ac94));
  plaza.position.set(0,heightAt(0,120)+.12,120); plaza.receiveShadow=true; scene.add(plaza);
  const fountain=new THREE.Mesh(new THREE.CylinderGeometry(3,3.4,1,16),wallMat(0x9aa5b1));
  fountain.position.set(0,heightAt(0,120)+.6,120); scene.add(fountain);
  colliders.push({x:0,z:120,r:3.8});
  // estações da vila
  stations.push({kind:'loja',name:'Loja da Vila',x:-26,z:96});
  stations.push({kind:'loja',name:'Farmácia',x:26,z:96});
  stations.push({kind:'fogueira',name:'Fogueira da Praça',x:9,z:112});
  stations.push({kind:'bancada',name:'Bancada do Carpinteiro',x:-10,z:132});
  stations.push({kind:'cama',name:'Cama da Pousada',x:16,z:190});
  stations.push({kind:'bau',name:'Baú da Vila',x:6,z:132});

  // Cidade Porto Sol
  const cityColors=[0xc9d4e0,0xe0d2b8,0xb8c9d9,0xd9b8a8,0xc2d9c2];
  for(let i=0;i<26;i++){
    const a=rnd()*Math.PI*2, d=55+rnd()*150;
    const x=520+Math.cos(a)*d, z=560+Math.sin(a)*d;
    if(Math.hypot(x-520,z-560)<42) continue;
    tower(x,z,22+rnd()*46,cityColors[i%cityColors.length]);
  }
  house(478,516,.8,0xfff3c9,0x2e6db5,'MERCADO CENTRAL');
  house(562,516,-.8,0xd9ecff,0x2e6db5,'LOJA DA CIDADE');
  house(520,624,3.14,0xffe3d9,0x8a3a6a,'GARAGEM');
  house(462,600,1.5,0xe6ffd9,0xb5502e,'HOTEL PORTO SOL');
  for(let i=0;i<12;i++) lamp(520+Math.sin(i/12*6.28)*46,560+Math.cos(i/12*6.28)*46);
  stations.push({kind:'loja',name:'Mercado Central',x:478,z:526});
  stations.push({kind:'loja',name:'Loja da Cidade',x:562,z:526});
  stations.push({kind:'garagem',name:'Garagem Porto Sol',x:520,z:614});
  stations.push({kind:'cama',name:'Quarto do Hotel',x:462,z:592});

  // Vila do Sertão
  for(const [x,z,r,l] of [[648,-112,.5,'LOJA DO SERTÃO'],[712,-112,-.5,null],[648,-44,2.6,null],[712,-44,-2.6,'POUSADA DO SOL']])
    house(x,z,r,0xf0d9ae,0x9a5a2e,l);
  stations.push({kind:'loja',name:'Loja do Sertão',x:648,z:-102});
  stations.push({kind:'cama',name:'Cama da Pousada do Sol',x:712,z:-52});
  for(let i=0;i<6;i++) lamp(680+Math.sin(i/6*6.28)*30,-80+Math.cos(i/6*6.28)*30);

  // Praia: casas de pescador + píer
  house(84,884,.2,0xd9f2ff,0x2e8a8a,'PEIXARIA'); house(158,888,-.2,0xfff3c9,0xe07a3a,null);
  stations.push({kind:'loja',name:'Peixaria',x:84,z:894});
  const pier=new THREE.Mesh(new THREE.BoxGeometry(5,.4,42),wallMat(0x8a6238));
  pier.position.set(120,.9,952); pier.castShadow=true; scene.add(pier);

  // torre de vigia escalável (floresta)
  (function watchtower(x,z){
    const y=heightAt(x,z); const g=new THREE.Group(); g.position.set(x,y,z);
    for(const [px,pz] of [[-2,-2],[2,-2],[-2,2],[2,2]]){
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(.22,.26,11,8),wallMat(0x7a5230));
      leg.position.set(px,5.5,pz); leg.castShadow=true; g.add(leg);
    }
    const plat=new THREE.Mesh(new THREE.BoxGeometry(6,.35,6),wallMat(0x8a6238));
    plat.position.y=11; plat.castShadow=true; g.add(plat);
    const roof=new THREE.Mesh(new THREE.ConeGeometry(4.6,2.4,4),wallMat(0xb5502e));
    roof.position.y=14.4; roof.rotation.y=Math.PI/4; g.add(roof);
    for(let i=0;i<10;i++){ // escada
      const rung=new THREE.Mesh(new THREE.BoxGeometry(1.1,.09,.3),wallMat(0xa87a48));
      rung.position.set(0,.8+i*1.05,2.45); g.add(rung);
    }
    scene.add(g);
    colliders.push({x,z,r:2.6});
    stations.push({kind:'escada',name:'Escada da Torre',x,z:z+3.4,topY:y+11.2,topX:x,topZ:z});
  })(-430,-60);

  // ---- vegetação / recursos (instanciado) ----
  function scatter(count, accept){
    const pts=[]; let guard=count*30;
    while(pts.length<count && guard-->0){
      const x=rnd()*2250-1125, z=rnd()*2250-1125;
      if(accept(x,z)) pts.push([x,z]);
    }
    return pts;
  }
  const dummy=new THREE.Object3D();
  function instanced(geo,material,pts,place){
    const im=new THREE.InstancedMesh(geo,material,pts.length);
    pts.forEach(([x,z],i)=>{ place(dummy,x,z,i); dummy.updateMatrix(); im.setMatrixAt(i,dummy.matrix); });
    im.castShadow=quality!=='baixa'; im.receiveShadow=true;
    scene.add(im); return im;
  }
  const nearSettlement=(x,z,d=55)=>FLATTEN.some(f=>Math.hypot(x-f.x,z-f.z)<f.r*.62+d*.2);
  const treePts=scatter(Math.round(950*vegFactor),(x,z)=>{
    const b=biomeAt(x,z);
    return (b==='floresta'||b==='campo') && heightAt(x,z)>1 && !nearSettlement(x,z) && rnd()< (b==='floresta'?.95:.4);
  });
  instanced(new THREE.CylinderGeometry(.22,.34,2.6,7),
    pbr('wood',0x6a4423,{repeat:2}),treePts,(d,x,z)=>{
      const s=.8+rnd()*.9; d.position.set(x,heightAt(x,z)+1.3*s,z);
      d.scale.set(s,s,s); d.rotation.set(0,rnd()*6.28,0); });
  const canopy=instanced(new THREE.IcosahedronGeometry(1.9,1),
    pbr('leaf',0x3e8a3a,{repeat:2,flat:true}),treePts,(d,x,z)=>{
      const s=.8+rnd()*.9; d.position.set(x,heightAt(x,z)+(2.6+1.5)*s,z);
      d.scale.set(s,s*1.15,s); d.rotation.set(0,rnd()*6.28,0); });
  canopy.userData.baseCount=treePts.length;
  // pinheiros da montanha
  const pinePts=scatter(Math.round(320*vegFactor),(x,z)=>{
    const h=heightAt(x,z); return h>14&&h<58&&!nearSettlement(x,z);
  });
  instanced(new THREE.CylinderGeometry(.18,.3,3,7),
    new THREE.MeshStandardMaterial({color:0x54381e,roughness:.95}),pinePts,(d,x,z)=>{
      d.position.set(x,heightAt(x,z)+1.5,z); d.scale.setScalar(.9+rnd()*.8); d.rotation.set(0,rnd()*6.28,0); });
  instanced(new THREE.ConeGeometry(1.7,5.4,8),
    pbr('leaf',0x2c5f46,{repeat:2,flat:true}),pinePts,(d,x,z)=>{
      const s=.9+rnd()*.8; d.position.set(x,heightAt(x,z)+5.4*s,z);
      d.scale.set(s,s,s); d.rotation.set(0,rnd()*6.28,0); });
  // palmeiras da praia
  const palmPts=scatter(Math.round(90*vegFactor),(x,z)=>biomeAt(x,z)==='praia'&&heightAt(x,z)>.6&&!nearSettlement(x,z,10));
  instanced(new THREE.CylinderGeometry(.16,.24,5.4,7),
    new THREE.MeshStandardMaterial({color:0x9a7a52,roughness:.95}),palmPts,(d,x,z)=>{
      d.position.set(x,heightAt(x,z)+2.7,z); d.scale.setScalar(1);
      d.rotation.set((rnd()-.5)*.35,rnd()*6.28,(rnd()-.5)*.35); });
  instanced(new THREE.IcosahedronGeometry(1.9,0),
    pbr('leaf',0x35a05a,{repeat:2,flat:true}),palmPts,(d,x,z)=>{
      d.position.set(x,heightAt(x,z)+5.7,z); d.scale.set(1.25,.45,1.25); d.rotation.set(0,rnd()*6.28,0); });
  // cactos
  const cactusPts=scatter(Math.round(180*vegFactor),(x,z)=>biomeAt(x,z)==='deserto'&&!nearSettlement(x,z));
  instanced(new THREE.CylinderGeometry(.34,.42,2.6,9),
    new THREE.MeshStandardMaterial({color:0x3f9a52,roughness:.85}),cactusPts,(d,x,z)=>{
      const s=.7+rnd()*1.1; d.position.set(x,heightAt(x,z)+1.3*s,z);
      d.scale.set(s,s,s); d.rotation.set(0,rnd()*6.28,0); });
  // pedras
  const rockPts=scatter(Math.round(420*vegFactor),(x,z)=>heightAt(x,z)>.8&&!nearSettlement(x,z));
  instanced(new THREE.DodecahedronGeometry(.9,0),
    pbr('stone',0x8d8d94,{repeat:2,flat:true}),rockPts,(d,x,z)=>{
      const s=.5+rnd()*1.8; d.position.set(x,heightAt(x,z)+.3*s,z);
      d.scale.set(s,s*.75,s); d.rotation.set(rnd(),rnd()*6.28,rnd()); });
  // grama / flores
  const grassPts=scatter(Math.round(1600*vegFactor),(x,z)=>{
    const b=biomeAt(x,z); return (b==='campo'||b==='floresta')&&heightAt(x,z)>1; });
  instanced(new THREE.ConeGeometry(.32,.85,5),
    pbr('grass',0x63b84e,{repeat:1,flat:true}),grassPts,(d,x,z)=>{
      d.position.set(x,heightAt(x,z)+.4,z); d.scale.setScalar(.7+rnd());
      d.rotation.set((rnd()-.5)*.3,rnd()*6.28,(rnd()-.5)*.3); });

  // nós de coleta (interagíveis): árvores, pedras, minérios, ervas, frutas
  treePts.filter((_,i)=>i%7===0).forEach(([x,z],i)=>
    nodes.push({kind:'arvore',item:'madeira',x,z,hp:3,maxHp:3,respawn:0,label:'Árvore'}));
  rockPts.filter((_,i)=>i%6===0).forEach(([x,z])=>
    nodes.push({kind:'pedra',item:'pedra',x,z,hp:3,maxHp:3,respawn:0,label:'Pedra'}));
  const oreDefs=[
    ['ferro',0xb87333,46,(x,z)=>heightAt(x,z)>16],
    ['ouro',0xffc93a,20,(x,z)=>heightAt(x,z)>30],
    ['cristal',0x7fe8ff,12,(x,z)=>heightAt(x,z)>42],
  ];
  for(const [item,color,count,accept] of oreDefs){
    for(const [x,z] of scatter(count,accept)){
      const m=new THREE.Mesh(new THREE.OctahedronGeometry(.85,0),
        new THREE.MeshStandardMaterial({color,roughness:.35,metalness:.5,
          emissive:color,emissiveIntensity:item==='cristal'?.5:.12,flatShading:true}));
      m.position.set(x,heightAt(x,z)+.7,z); m.castShadow=true; scene.add(m);
      nodes.push({kind:'minerio',item,x,z,hp:4,maxHp:4,respawn:0,mesh:m,
        label:item==='ferro'?'Minério de Ferro':item==='ouro'?'Minério de Ouro':'Cristal Vivo'});
    }
  }
  for(const [x,z] of scatter(70,(x,z)=>biomeAt(x,z)==='floresta'||biomeAt(x,z)==='campo')){
    const m=new THREE.Mesh(new THREE.SphereGeometry(.42,8,6),
      new THREE.MeshStandardMaterial({color:0x51d977,roughness:.8,emissive:0x1d7a3a,emissiveIntensity:.35}));
    m.position.set(x,heightAt(x,z)+.35,z); scene.add(m);
    nodes.push({kind:'erva',item:'erva',x,z,hp:1,maxHp:1,respawn:0,mesh:m,label:'Erva Medicinal'});
  }
  for(const [x,z] of treePts.filter((_,i)=>i%23===0)){
    nodes.push({kind:'fruta',item:'fruta',x,z,hp:1,maxHp:1,respawn:0,label:'Árvore Frutífera'});
  }
  cactusPts.filter((_,i)=>i%9===0).forEach(([x,z])=>
    nodes.push({kind:'cacto',item:'fruta',x,z,hp:2,maxHp:2,respawn:0,label:'Cacto (fruta/água)'}));

  // baús secretos / tesouros
  const chestSpots=[[-640,-700,'reliquia'],[860,-560,'ovo_dourado'],[-520,-300,'moeda_antiga'],
    [300,1010,'moeda_antiga'],[-260,430,'cristal'],[980,-180,'ouro'],[-900,-820,'cristal'],
    [640,760,'moeda_antiga'],[-120,-420,'ouro'],[420,-640,'reliquia']];
  for(const [x,z,loot] of chestSpots){
    const g=new THREE.Group(); g.position.set(x,heightAt(x,z),z); g.rotation.y=rnd()*6.28;
    const base=new THREE.Mesh(new THREE.BoxGeometry(1.3,.75,.9),
      new THREE.MeshStandardMaterial({color:0x7a4a22,roughness:.85}));
    base.position.y=.38; base.castShadow=true; g.add(base);
    const lid=new THREE.Mesh(new THREE.BoxGeometry(1.36,.3,.96),
      new THREE.MeshStandardMaterial({color:0x9a6230,roughness:.8}));
    lid.position.y=.9; g.add(lid);
    const lock=new THREE.Mesh(new THREE.BoxGeometry(.22,.3,.1),
      new THREE.MeshStandardMaterial({color:0xffc93a,metalness:.85,roughness:.3}));
    lock.position.set(0,.72,.48); g.add(lock);
    scene.add(g);
    chests.push({x,z,loot,opened:false,group:g,lid});
  }

  // fogueiras/bancadas visuais das estações
  for(const st of stations){
    const y=heightAt(st.x,st.z);
    if(st.kind==='fogueira'){
      const g=new THREE.Group(); g.position.set(st.x,y,st.z);
      for(let i=0;i<6;i++){ const log=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,1.1,6),wallMat(0x6a4423));
        log.rotation.z=Math.PI/2.4; log.rotation.y=i/6*6.28; log.position.y=.18; g.add(log); }
      const fire=new THREE.Mesh(new THREE.ConeGeometry(.42,1.05,8),
        new THREE.MeshStandardMaterial({color:0xff8a2e,emissive:0xff6a00,emissiveIntensity:1.6,transparent:true,opacity:.9}));
      fire.position.y=.62; g.add(fire); st.fireMesh=fire;
      const light=new THREE.PointLight(0xff9a3a,14,16,1.8); light.position.y=1.2; g.add(light);
      scene.add(g);
    } else if(st.kind==='bancada'){
      const g=new THREE.Group(); g.position.set(st.x,y,st.z);
      const top=new THREE.Mesh(new THREE.BoxGeometry(2.2,.16,1.1),wallMat(0xa87a48));
      top.position.y=.95; top.castShadow=true; g.add(top);
      for(const [px,pz] of [[-1,-.45],[1,-.45],[-1,.45],[1,.45]]){
        const leg=new THREE.Mesh(new THREE.BoxGeometry(.14,.95,.14),wallMat(0x7a5230));
        leg.position.set(px,.47,pz); g.add(leg);
      }
      scene.add(g);
    } else if(st.kind==='bau'){
      const m=new THREE.Mesh(new THREE.BoxGeometry(1.3,.85,.9),wallMat(0x7a4a22));
      m.position.set(st.x,y+.43,st.z); m.castShadow=true; scene.add(m);
    }
  }


  // ===== UPGRADE VISUAL: estruturas novas e objetos do mundo =====
  const trafficLights=[];
  function bigBuilding(x,z,rot,W,D,H,color,label,opts={}){
    const g=new THREE.Group(); const y=heightAt(x,z);
    g.position.set(x,y,z); g.rotation.y=rot;
    const wall=pbr(opts.kind||'concrete',color,{repeat:3});
    const add=(w,h,d,px,py,pz,mat)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
      m.position.set(px,py,pz); m.castShadow=true; m.receiveShadow=true; g.add(m); return m; };
    add(W+.8,.35,D+.8,0,.17,0,pbr('stone',0x9a8a72,{repeat:3}));
    add(W,H,D,0,H/2+.35,0,wall);
    add(W+.7,.4,D+.7,0,H+.55,0,pbr('concrete',0x8a929c,{repeat:3}));      // laje
    add(W*.4,.9,D*.4,0,H+1.15,-D*.18,pbr('metal',0xb8c0c8,{repeat:2})); // caixa d'água/ar
    const glassMat=plain(0x9fd4e8,.12,.45,{transparent:true,opacity:.7,
      emissive:0xffd98a,emissiveIntensity:.18});
    const rows=Math.max(1,Math.floor(H/2.6)), cols=Math.max(2,Math.floor(W/2.4));
    for(let rI=0;rI<rows;rI++) for(let cI=0;cI<cols;cI++){
      const wx=-W/2+(cI+.5)*(W/cols), wy=1.9+rI*2.6;
      if(wy>H-.6) continue;
      add(1.25,1.45,.08,wx,wy,D/2+.05,glassMat);
      add(1.4,.09,.12,wx,wy+.78,D/2+.06,plain(0xf2f2f2,.6));
      add(1.25,1.45,.08,wx,wy,-D/2-.05,glassMat);
    }
    // entrada com porta de vidro e marquise
    add(2.6,2.7,.12,0,1.68,D/2+.06,glassMat);
    add(.08,2.7,.14,0,1.68,D/2+.07,plain(0x333a44,.5,.5));
    const canopy=add(4.6,.16,2.0,0,3.25,D/2+.95,pbr('metal',opts.accent||0x2e7fc7,{repeat:2}));
    canopy.rotation.x=.12;
    for(const px of [-2.05,2.05]){
      const post=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,3.1,10),plain(0x555c66,.5,.6));
      post.position.set(px,1.55,D/2+1.8); post.castShadow=true; g.add(post);
    }
    if(opts.cross){ // cruz de hospital
      add(.55,1.7,.18,0,H-1.1,D/2+.14,plain(0xe03a3a,.5,0,{emissive:0xe03a3a,emissiveIntensity:.5}));
      add(1.45,.55,.18,0,H-1.1,D/2+.14,plain(0xe03a3a,.5,0,{emissive:0xe03a3a,emissiveIntensity:.5}));
    }
    if(opts.interior){
      const sofa=makeProp('sofa'); sofa.position.set(-W/4,.35,0); g.add(sofa);
      const desk=makeProp('computador'); desk.position.set(W/4,.35,-1); desk.rotation.y=Math.PI; g.add(desk);
      const shelf=makeProp('armario'); shelf.position.set(W/2-1,.35,-D/2+1); g.add(shelf);
    }
    scene.add(g);
    cullables.push({group:g,x,z,dist:520});
    colliders.push({x,z,r:Math.max(W,D)*.62});
    if(label) sign(label,x+Math.sin(rot)*(D/2+1.2),y+H-.4,z+Math.cos(rot)*(D/2+1.2),rot,Math.min(11,W*.92));
    return g;
  }
  // Cidade: hospital, delegacia, posto, oficina/galpão
  bigBuilding(428,652,.5,17,13,11,0xf2f4f6,'HOSPITAL',{cross:true,accent:0xe03a3a,interior:true});
  stations.push({kind:'cama',name:'Leito do Hospital',x:428,z:664});
  bigBuilding(614,468,-.6,15,12,8,0x3a5a8a,'DELEGACIA',{accent:0xffb02e,interior:true});
  bigBuilding(566,656,-.3,16,12,6.5,0xd9d2c2,'OFICINA',{kind:'metal',accent:0xe07a2e});
  stations.push({kind:'garagem',name:'Oficina da Cidade',x:566,z:646});
  (function gasStation(x,z,rot){
    const g=new THREE.Group(); const y=heightAt(x,z);
    g.position.set(x,y,z); g.rotation.y=rot;
    const shop=new THREE.Mesh(new THREE.BoxGeometry(11,4.2,7),pbr('plaster',0xf2e8d8,{repeat:2}));
    shop.position.set(0,2.1,-5.5); shop.castShadow=true; g.add(shop);
    const shopGlass=new THREE.Mesh(new THREE.BoxGeometry(9.5,2.4,.1),
      plain(0x9fd4e8,.12,.45,{transparent:true,opacity:.7,emissive:0xffd98a,emissiveIntensity:.25}));
    shopGlass.position.set(0,1.9,-1.95); g.add(shopGlass);
    const canopy=new THREE.Mesh(new THREE.BoxGeometry(15,.35,10),
      pbr('metal',0x2e9a5a,{repeat:3,rough:.45,metal:.4}));
    canopy.position.set(0,5.4,1.5); canopy.castShadow=true; g.add(canopy);
    for(const [px,pz] of [[-6.8,-2.8],[6.8,-2.8],[-6.8,5.8],[6.8,5.8]]){
      const post=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,5.4,12),plain(0xd8dee6,.4,.7));
      post.position.set(px,2.7,pz); post.castShadow=true; g.add(post);
    }
    for(const px of [-3.6,0,3.6]){ // bombas
      const pump=new THREE.Mesh(new THREE.BoxGeometry(.85,1.55,.6),
        pbr('metal',0xe03a3a,{repeat:1,rough:.4,metal:.5}));
      pump.position.set(px,.78,1.5); pump.castShadow=true; g.add(pump);
      const screen=new THREE.Mesh(new THREE.BoxGeometry(.55,.42,.04),
        plain(0x1a2a3a,.25,.3,{emissive:0x7ad9ff,emissiveIntensity:.8}));
      screen.position.set(px,1.18,1.83); g.add(screen);
      const hose=new THREE.Mesh(new THREE.TorusGeometry(.34,.035,8,18,Math.PI),
        plain(0x22262c,.8));
      hose.position.set(px+.48,.85,1.5); hose.rotation.z=Math.PI; g.add(hose);
    }
    scene.add(g);
    cullables.push({group:g,x,z,dist:520});
    colliders.push({x,z:z-5,r:6.5});
    sign('POSTO TERRA VIVA',x+Math.sin(rot)*7.2,y+6.6,z+Math.cos(rot)*7.2,rot,11);
    stations.push({kind:'loja',name:'Loja do Posto',x,z:z+2});
  })(452,468,.4);

  // Fazenda com celeiro, silo, cerca e plantação
  (function farm(x,z){
    const y=heightAt(x,z); const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=.35;
    const barn=new THREE.Mesh(new THREE.BoxGeometry(11,6,9),pbr('wood',0xb5502e,{repeat:3}));
    barn.position.y=3; barn.castShadow=true; g.add(barn);
    for(const sgn of [-1,1]){
      const roof=new THREE.Mesh(new THREE.BoxGeometry(11.8,.2,5.6),pbr('roof',0x7a3a2e,{repeat:3}));
      roof.position.set(0,7.15,sgn*2.25); roof.rotation.x=sgn*.62; roof.castShadow=true; g.add(roof);
    }
    const door=new THREE.Mesh(new THREE.BoxGeometry(3.6,4.2,.14),pbr('wood',0x8a3a2e,{repeat:2}));
    door.position.set(0,2.1,4.56); g.add(door);
    const brace=new THREE.Mesh(new THREE.BoxGeometry(4.6,.28,.06),plain(0xf2f2f2,.7));
    brace.position.set(0,2.1,4.66); brace.rotation.z=.85; g.add(brace);
    const brace2=brace.clone(); brace2.rotation.z=-.85; g.add(brace2);
    const silo=new THREE.Mesh(new THREE.CylinderGeometry(2.1,2.1,10.5,18),
      pbr('metal',0xc9d2dc,{repeat:3,rough:.45,metal:.6}));
    silo.position.set(8.6,5.25,-1.5); silo.castShadow=true; g.add(silo);
    const siloTop=new THREE.Mesh(new THREE.SphereGeometry(2.12,18,10,0,6.29,0,1.65),
      pbr('metal',0x9aa5b1,{rough:.4,metal:.65}));
    siloTop.position.set(8.6,10.5,-1.5); g.add(siloTop);
    // cerca do curral
    for(let i=0;i<12;i++){
      const a=i/12*Math.PI*2, fx=-13+Math.cos(a)*10, fz=6+Math.sin(a)*8;
      const post=new THREE.Mesh(new THREE.BoxGeometry(.16,1.25,.16),pbr('wood',0x8a6238));
      post.position.set(fx,.62,fz); post.castShadow=true; g.add(post);
    }
    for(let i=0;i<12;i++){
      const a1=i/12*Math.PI*2, a2=(i+1)/12*Math.PI*2;
      const x1=-13+Math.cos(a1)*10,z1=6+Math.sin(a1)*8,x2=-13+Math.cos(a2)*10,z2=6+Math.sin(a2)*8;
      const len=Math.hypot(x2-x1,z2-z1);
      const rail=new THREE.Mesh(new THREE.BoxGeometry(len,.11,.07),pbr('wood',0xa87a48));
      rail.position.set((x1+x2)/2,.95,(z1+z2)/2);
      rail.rotation.y=-Math.atan2(z2-z1,x2-x1); g.add(rail);
    }
    // plantação em fileiras
    for(let row=0;row<6;row++) for(let i=0;i<11;i++){
      const plant=new THREE.Mesh(new THREE.ConeGeometry(.42,1.05,7),
        pbr('leaf',row%2?0x7ab84a:0x5da24a,{flat:true}));
      plant.position.set(4+i*1.7,.55,10.5+row*1.7); plant.castShadow=true; g.add(plant);
    }
    scene.add(g);
    cullables.push({group:g,x,z,dist:520});
    colliders.push({x,z,r:7.5});
    sign('FAZENDA BOA TERRA',x,y+8.6,z+6,.35,10);
  })(-175,335);

  // Ruínas antigas + casa abandonada
  (function ruins(x,z){
    const y=heightAt(x,z); const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=.7;
    const stone=pbr('stone',0xa89a82,{repeat:2});
    for(let i=0;i<7;i++){
      const a=i/7*Math.PI*2;
      const hgt=2.2+((i*53)%40)/10;
      const col=new THREE.Mesh(new THREE.CylinderGeometry(.55,.68,hgt,12),stone);
      col.position.set(Math.cos(a)*7,hgt/2,Math.sin(a)*7);
      col.rotation.z=(i%3-1)*.06; col.castShadow=true; g.add(col);
      const cap=new THREE.Mesh(new THREE.BoxGeometry(1.5,.4,1.5),stone);
      cap.position.set(Math.cos(a)*7,hgt+.2,Math.sin(a)*7); g.add(cap);
    }
    const altar=new THREE.Mesh(new THREE.BoxGeometry(3.4,1.1,2.0),stone);
    altar.position.y=.55; altar.castShadow=true; g.add(altar);
    const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.55,0),
      plain(0x7fe8ff,.2,.3,{emissive:0x3ab8d9,emissiveIntensity:.9}));
    crystal.position.y=1.75; g.add(crystal);
    for(let i=0;i<10;i++){
      const rubble=new THREE.Mesh(new THREE.DodecahedronGeometry(.4+rnd()*.7,0),stone);
      const a=rnd()*6.28;
      rubble.position.set(Math.cos(a)*(4+rnd()*6),.3,Math.sin(a)*(4+rnd()*6));
      rubble.rotation.set(rnd()*3,rnd()*3,rnd()*3); rubble.castShadow=true; g.add(rubble);
    }
    scene.add(g);
    cullables.push({group:g,x,z,dist:460});
    colliders.push({x,z,r:2.2});
  })(-355,-435);
  house(305,-265,.9,0x9a8a72,0x5a4a3a,'CASA ABANDONADA',true);

  // Objetos urbanos e de vila: bancos, lixeiras, barris, caixas, semáforos
  const propSpots=[
    ['banco',8,106,.4],['banco',-8,134,2.8],['lixeira',13,120,0],['lixeira',-13,120,0],
    ['barril',-31,101,0],['barril',-30,103,0],['caixa',31,101,.4],['caixa',32.2,102.1,.9],
    ['banco',520,540,0],['banco',505,575,1.5],['lixeira',536,560,0],['lixeira',504,560,0],
    ['barril',470,540,0],['caixa',576,540,.3],['caixa',577,541.2,.8],
    ['banco',680,-62,0],['lixeira',694,-80,0],['barril',656,-66,0],
    ['banco',120,884,0],['lixeira',104,892,0],['caixa',146,896,.5],
  ];
  for(const [kind,x,z,rot] of propSpots){
    const prop=makeProp(kind);
    prop.position.set(x,heightAt(x,z),z); prop.rotation.y=rot;
    scene.add(prop);
    cullables.push({group:prop,x,z,dist:300});
    if(kind==='barril'||kind==='caixa') colliders.push({x,z,r:.75});
  }
  for(const [x,z,rot] of [[492,532,.8],[548,532,-.8],[492,592,2.4],[548,592,-2.4]]){
    const light=makeProp('semaforo');
    light.position.set(x,heightAt(x,z),z); light.rotation.y=rot;
    scene.add(light);
    cullables.push({group:light,x,z,dist:340});
    trafficLights.push(light.userData.lights);
    colliders.push({x,z,r:.45});
  }
  // flores e arbustos instanciados (LOD natural: 1 chamada de desenho cada)
  const flowerPts=scatter(Math.round(520*vegFactor),(x,z)=>{
    const b=biomeAt(x,z); return (b==='campo'||b==='floresta'||b==='praia')&&heightAt(x,z)>1&&!nearSettlement(x,z,4); });
  const flowerMesh=instanced(new THREE.SphereGeometry(.13,8,6),
    plain(0xffffff,.7),flowerPts,(dd,x,z)=>{
      dd.position.set(x,heightAt(x,z)+.30,z); dd.scale.setScalar(.8+rnd()*.9);
      dd.rotation.set(0,0,0); });
  { const cTmp=new THREE.Color();
    const palette=[0xff5a7a,0xffb02e,0xff7ad9,0xffffff,0xff5a3a,0xb26bff];
    flowerPts.forEach((_,i)=>{ cTmp.set(palette[i%palette.length]);
      flowerMesh.setColorAt(i,cTmp); });
    if(flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate=true; }
  const bushPts=scatter(Math.round(340*vegFactor),(x,z)=>{
    const b=biomeAt(x,z); return b!=='agua'&&b!=='cidade'&&heightAt(x,z)>1&&!nearSettlement(x,z,2); });
  instanced(new THREE.IcosahedronGeometry(.72,1),
    pbr('leaf',0x35703a,{repeat:2,flat:true}),bushPts,(dd,x,z)=>{
      const sc=.7+rnd()*1.15;
      dd.position.set(x,heightAt(x,z)+.48*sc,z);
      dd.scale.set(sc,sc*.78,sc); dd.rotation.set(0,rnd()*6.28,0); });
  // segunda camada de copa (árvores mais cheias)
  instanced(new THREE.IcosahedronGeometry(1.25,1),
    pbr('leaf',0x4a9a44,{repeat:2,flat:true}),treePts,(dd,x,z)=>{
      const sc=.8+rnd()*.9;
      dd.position.set(x+.7,heightAt(x,z)+(3.3)*sc,z+.4);
      dd.scale.set(sc,sc*.9,sc); dd.rotation.set(0,rnd()*6.28,0); });
  // galhos nos troncos
  instanced(new THREE.CylinderGeometry(.07,.13,1.7,7),
    pbr('wood',0x6a4423,{repeat:1}),treePts,(dd,x,z)=>{
      dd.position.set(x+.55,heightAt(x,z)+2.5,z);
      dd.scale.setScalar(1); dd.rotation.set(0,rnd()*6.28,.85); });

  return { sun, hemi, ambient, stars, sunBall, moonBall, clouds, water, falls, skyDome, trafficLights, cullables,
           colliders, nodes, chests, stations, lampMats, canopy };
}

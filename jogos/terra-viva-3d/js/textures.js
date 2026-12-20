// Texturas PBR procedurais (geradas por código, sem arquivos externos):
// mapa de cor + bump (relevo) + roughness/metalness por material.
import * as THREE from 'three';

function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0;
  let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t;
  return ((t^t>>>14)>>>0)/4294967296; }; }

const canvasCache={};
function makeCanvas(kind){
  if(canvasCache[kind]) return canvasCache[kind];
  const S=256, c=document.createElement('canvas'); c.width=c.height=S;
  const x=c.getContext('2d'), r=rng(kind.length*131+7);
  const gray=(v,a=1)=>`rgba(${v},${v},${v},${a})`;
  x.fillStyle=gray(235); x.fillRect(0,0,S,S);

  if(kind==='wood'){
    for(let i=0;i<46;i++){ // veios
      x.strokeStyle=gray(120+r()*90,.55); x.lineWidth=1+r()*3;
      x.beginPath(); const y=r()*S; x.moveTo(0,y);
      for(let px=0;px<=S;px+=32) x.lineTo(px,y+Math.sin(px/40+i)*4+(r()-.5)*5);
      x.stroke();
    }
    for(let i=0;i<5;i++){ const kx=r()*S,ky=r()*S; // nós
      for(let rad=9;rad>1;rad-=2.5){ x.strokeStyle=gray(105,.6);
        x.beginPath(); x.ellipse(kx,ky,rad*1.5,rad,0,0,6.29); x.stroke(); } }
    x.fillStyle=gray(90,.5); x.fillRect(0,0,S,3); x.fillRect(0,S/2,S,3); // tábuas
  }
  else if(kind==='brick'){
    const bh=32,bw=64;
    for(let row=0;row<S/bh;row++) for(let col=-1;col<S/bw+1;col++){
      const off=row%2?bw/2:0, v=175+r()*65;
      x.fillStyle=gray(v); x.fillRect(col*bw+off+3,row*bh+3,bw-6,bh-6);
      for(let i=0;i<26;i++){ x.fillStyle=gray(v-45,.5);
        x.fillRect(col*bw+off+r()*bw,row*bh+r()*bh,2,2); }
    }
    x.fillStyle=gray(120,.85);
    for(let row=0;row<=S/bh;row++) x.fillRect(0,row*bh-2,S,4);
  }
  else if(kind==='concrete'||kind==='plaster'||kind==='asphalt'||kind==='stone'||kind==='sand'){
    const base={concrete:225,plaster:240,asphalt:105,stone:190,sand:238}[kind];
    x.fillStyle=gray(base); x.fillRect(0,0,S,S);
    const n=kind==='asphalt'?5200:2600;
    for(let i=0;i<n;i++){ const v=base+(r()-.5)*90;
      x.fillStyle=gray(Math.max(40,Math.min(255,v)),.65);
      x.fillRect(r()*S,r()*S,1+r()*2.4,1+r()*2.4); }
    if(kind==='concrete'||kind==='stone'){ // manchas e rachaduras
      for(let i=0;i<14;i++){ x.fillStyle=gray(base-55,.16);
        x.beginPath(); x.ellipse(r()*S,r()*S,14+r()*44,8+r()*26,r()*3,0,6.29); x.fill(); }
      x.strokeStyle=gray(80,.5);
      for(let i=0;i<6;i++){ x.beginPath(); let px=r()*S,py=r()*S; x.moveTo(px,py);
        for(let s=0;s<6;s++){ px+=(r()-.5)*46; py+=(r()-.5)*46; x.lineTo(px,py); } x.stroke(); }
    }
    if(kind==='asphalt'){ x.fillStyle=gray(235,.8);
      for(let i=0;i<4;i++) x.fillRect(0,i*64+28,S,5); } // faixas gastas (some no repeat)
  }
  else if(kind==='fabric'){
    for(let i=0;i<S;i+=3){ x.fillStyle=gray(i%6?205:238,.8); x.fillRect(i,0,2,S); }
    for(let i=0;i<S;i+=3){ x.fillStyle=gray(i%6?215:242,.45); x.fillRect(0,i,S,2); }
    for(let i=0;i<500;i++){ x.fillStyle=gray(160+r()*80,.35); x.fillRect(r()*S,r()*S,2,1); }
  }
  else if(kind==='leather'){
    x.fillStyle=gray(215); x.fillRect(0,0,S,S);
    for(let i=0;i<260;i++){ x.strokeStyle=gray(140+r()*70,.4); x.lineWidth=1;
      x.beginPath(); const px=r()*S,py=r()*S;
      x.moveTo(px,py); x.lineTo(px+(r()-.5)*34,py+(r()-.5)*34); x.stroke(); }
    for(let i=0;i<1400;i++){ x.fillStyle=gray(150+r()*90,.4); x.fillRect(r()*S,r()*S,1.6,1.6); }
  }
  else if(kind==='metal'){
    const grad=x.createLinearGradient(0,0,S,S);
    grad.addColorStop(0,gray(225)); grad.addColorStop(.5,gray(190)); grad.addColorStop(1,gray(230));
    x.fillStyle=grad; x.fillRect(0,0,S,S);
    for(let i=0;i<320;i++){ x.strokeStyle=gray(150+r()*90,.35);
      const y=r()*S; x.beginPath(); x.moveTo(0,y); x.lineTo(S,y+(r()-.5)*8); x.stroke(); }
    x.fillStyle=gray(110,.7); // rebites
    for(const [px,py] of [[16,16],[S-16,16],[16,S-16],[S-16,S-16]]){
      x.beginPath(); x.arc(px,py,6,0,6.29); x.fill(); }
  }
  else if(kind==='roof'){
    const rh=42,rw=42;
    for(let row=0;row<S/rh+1;row++) for(let col=0;col<S/rw;col++){
      const v=165+r()*75;
      x.fillStyle=gray(v);
      x.beginPath(); x.arc(col*rw+rw/2,row*rh+rh,rw/2,Math.PI,0); x.fill();
      x.strokeStyle=gray(95,.65); x.lineWidth=3;
      x.beginPath(); x.arc(col*rw+rw/2,row*rh+rh,rw/2,Math.PI,0); x.stroke();
    }
  }
  else if(kind==='leaf'||kind==='grass'){
    x.fillStyle=gray(kind==='leaf'?185:232); x.fillRect(0,0,S,S);
    for(let i=0;i<950;i++){
      const v=kind==='leaf'?120+r()*125:185+r()*65; x.fillStyle=gray(v,kind==='leaf'?.9:.5);
      x.save(); x.translate(r()*S,r()*S); x.rotate(r()*6.28);
      x.beginPath(); x.ellipse(0,0,2.4+r()*4,1.2+r()*2.2,0,0,6.29); x.fill(); x.restore();
    }
  }
  else if(kind==='fur'){
    x.fillStyle=gray(222); x.fillRect(0,0,S,S);
    for(let i=0;i<1500;i++){ const v=130+r()*115;
      x.strokeStyle=gray(v,.55); x.lineWidth=1.2;
      const px=r()*S,py=r()*S;
      x.beginPath(); x.moveTo(px,py); x.lineTo(px+(r()-.5)*7,py+7+r()*13); x.stroke(); }
  }
  else if(kind==='water'){
    x.fillStyle=gray(215); x.fillRect(0,0,S,S);
    for(let i=0;i<130;i++){ x.strokeStyle=gray(150+r()*105,.55); x.lineWidth=1.5+r()*2.5;
      x.beginPath(); const y=r()*S,x0=r()*S;
      x.moveTo(x0,y);
      for(let px=0;px<=70;px+=14) x.lineTo(x0+px,y+Math.sin(px/12+i)*3.5);
      x.stroke(); }
  }
  else { // genérico
    for(let i=0;i<1800;i++){ x.fillStyle=gray(170+r()*85,.5); x.fillRect(r()*S,r()*S,2,2); }
  }
  canvasCache[kind]=c;
  return c;
}

const matCache=new Map();
const ROUGH={water:.16,wood:.82,brick:.92,concrete:.94,plaster:.9,asphalt:.97,stone:.95,sand:1,
  fabric:.96,leather:.72,metal:.38,roof:.88,leaf:.92,grass:.95,fur:.98};
const METAL={metal:.72};

// Material PBR com textura procedural. kind: wood|brick|concrete|plaster|asphalt|
// stone|sand|fabric|leather|metal|roof|leaf|grass|fur
export function pbr(kind,color=0xffffff,opts={}){
  const repeat=opts.repeat||1;
  const key=`${kind}|${color}|${repeat}|${opts.rough??''}|${opts.metal??''}|${opts.flat?1:0}`;
  if(matCache.has(key)) return matCache.get(key);
  const canvas=makeCanvas(kind);
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping; map.repeat.set(repeat,repeat);
  map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  const bump=new THREE.CanvasTexture(canvas);
  bump.wrapS=bump.wrapT=THREE.RepeatWrapping; bump.repeat.set(repeat,repeat);
  const m=new THREE.MeshStandardMaterial({
    color,map,bumpMap:bump,bumpScale:opts.bump??.55,
    roughness:opts.rough??ROUGH[kind]??.9,
    metalness:opts.metal??METAL[kind]??0,
    flatShading:!!opts.flat,
    transparent:!!opts.transparent, opacity:opts.opacity??1,
    emissive:opts.emissive??0x000000, emissiveIntensity:opts.emissiveIntensity??1,
    side:opts.doubleSide?THREE.DoubleSide:THREE.FrontSide,
  });
  matCache.set(key,m);
  return m;
}
export function plain(color,rough=.85,metal=0,opts={}){
  return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,...opts});
}

export function pbrTexture(kind,repeat=1){
  const t=new THREE.CanvasTexture(makeCanvas(kind));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(repeat,repeat);
  t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4;
  return t;
}

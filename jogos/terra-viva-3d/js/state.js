// Estado do jogador + salvamento (automático, backup exportável).
import { SKILLS, xpForLevel, titleFor } from './data.js';

const KEY = 'terra-viva-save-v1';

export function defaultState(){
  const skills = {};
  for(const s of SKILLS) skills[s.id] = { lvl:1, xp:0, points:0, perks:0 };
  return {
    version:1,
    character:{ name:'IIBERTOX', gender:'masculino', skin:0xc68863, hairStyle:0, hairColor:0x201510, shirt:0x2277dd, pants:0x2b3440 },
    level:1, xp:0, prestige:0, money:250,
    hp:100, hunger:100, thirst:100, energy:100,
    pos:{x:0,y:0,z:150}, heading:Math.PI,
    inventory:{ pao:2, agua:2, fruta:3, madeira:4, facao:1 },
    equipped:{ weapon:'facao', armor:null },
    storage:{}, // baú
    skills,
    missions:{ active:{}, done:[] }, // active: id -> progresso
    discovered:[], markers:[], fastTravel:['vila'],
    buildings:[], // {piece,x,y,z,rot}
    vehicles:{}, // id -> {fuel,color,x,z,rot}
    friends:[], chatLog:[],
    stats:{ kills:0, gathered:0, crafted:0, explored:0, deaths:0, playSeconds:0 },
    settings:{ quality:'media', renderDistance:420, sound:true, serverUrl:'' },
    dayTime:0.35, weather:'sol',
    createdAt:Date.now(), lastDaily:'', lastWeekly:'',
  };
}

export class GameState {
  constructor(){
    this.data = this.load() || defaultState();
    this.listeners = [];
  }
  load(){
    try{
      const raw = localStorage.getItem(KEY);
      if(!raw) return null;
      const parsed = JSON.parse(raw);
      const base = defaultState();
      // mescla rasa p/ saves antigos ganharem campos novos
      const merged = { ...base, ...parsed };
      merged.character = { ...base.character, ...(parsed.character||{}) };
      merged.settings = { ...base.settings, ...(parsed.settings||{}) };
      merged.stats = { ...base.stats, ...(parsed.stats||{}) };
      merged.skills = { ...base.skills, ...(parsed.skills||{}) };
      merged.missions = { ...base.missions, ...(parsed.missions||{}) };
      return merged;
    }catch(e){ return null; }
  }
  save(){
    try{ localStorage.setItem(KEY, JSON.stringify(this.data)); }catch(e){}
  }
  reset(){ this.data = defaultState(); this.save(); }
  exportBackup(){
    const blob = new Blob([JSON.stringify(this.data,null,2)],{type:'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'terra-viva-backup.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
  }
  async importBackup(file){
    const text = await file.text();
    const parsed = JSON.parse(text);
    if(!parsed || typeof parsed.level !== 'number') throw new Error('Arquivo inválido');
    this.data = { ...defaultState(), ...parsed };
    this.save();
  }
  get d(){ return this.data; }
  get title(){ return titleFor(this.data.level) + (this.data.prestige?` ★${this.data.prestige}`:''); }
  get xpNeed(){ return xpForLevel(this.data.level); }
  maxHp(){ return 100 + (this.data.level-1)*4 + this.data.prestige*25; }
  maxEnergy(){ return 100 + (this.data.skills.resistencia.lvl-1)*6; }
  capacity(){
    let cap = 40 + (this.data.skills.forca.lvl-1)*3;
    if(this.data.inventory.mochila) cap += 60;
    return cap;
  }
  // Retorna lista de eventos (subiu de nível etc.) p/ UI mostrar.
  addXp(amount){
    const events = [];
    const bonus = 1 + this.data.prestige*0.1;
    this.data.xp += Math.round(amount*bonus);
    while(this.data.level < 500 && this.data.xp >= this.xpNeed){
      this.data.xp -= this.xpNeed;
      this.data.level++;
      const reward = 50 + this.data.level*10;
      this.data.money += reward;
      this.data.hp = this.maxHp();
      events.push({type:'levelup', level:this.data.level, reward, title:this.title});
    }
    if(this.data.level >= 500) this.data.xp = Math.min(this.data.xp, this.xpNeed);
    return events;
  }
  canPrestige(){ return this.data.level >= 500; }
  doPrestige(){
    if(!this.canPrestige()) return false;
    this.data.prestige++;
    this.data.level = 1; this.data.xp = 0;
    this.data.money += 10000;
    this.save();
    return true;
  }
  addSkillXp(skillId, amount){
    const s = this.data.skills[skillId];
    if(!s) return null;
    s.xp += amount;
    const need = 40 + s.lvl*35;
    if(s.xp >= need && s.lvl < 100){
      s.xp -= need; s.lvl++; s.points++;
      return { skill:skillId, lvl:s.lvl };
    }
    return null;
  }
}

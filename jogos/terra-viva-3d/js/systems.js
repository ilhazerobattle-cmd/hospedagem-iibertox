// Regras dos sistemas: inventário, economia, fabricação, missões, raridade.
import { ITEMS, itemOf, rarityOf, MISSIONS, RECIPES } from './data.js';

export function invCount(state,id){ return state.d.inventory[id]||0; }
export function invWeight(state){
  let w=0;
  for(const [id,q] of Object.entries(state.d.inventory)) if(itemOf(id)) w += itemOf(id).weight*q;
  return Math.round(w*10)/10;
}
export function addItem(state,id,qty=1){
  if(!itemOf(id)) return false;
  const cap = state.capacity();
  if(invWeight(state) + itemOf(id).weight*qty > cap && qty>0) return false;
  state.d.inventory[id] = (state.d.inventory[id]||0)+qty;
  if(state.d.inventory[id]<=0) delete state.d.inventory[id];
  return true;
}
export function removeItem(state,id,qty=1){
  if(invCount(state,id)<qty) return false;
  state.d.inventory[id]-=qty;
  if(state.d.inventory[id]<=0) delete state.d.inventory[id];
  return true;
}
export function sellPrice(id){ return Math.max(1,Math.round(itemOf(id).price*.55)); }
export function buyPrice(id){ return itemOf(id).price; }

export function buy(state,id){
  const price=buyPrice(id);
  if(state.d.money<price) return {ok:false,msg:'Dinheiro insuficiente.'};
  if(!addItem(state,id,1)) return {ok:false,msg:'Inventário cheio (peso).'};
  state.d.money-=price; state.save();
  return {ok:true,msg:`Comprou ${itemOf(id).name}.`};
}
export function sell(state,id){
  if(!removeItem(state,id,1)) return {ok:false,msg:'Você não tem esse item.'};
  const price=sellPrice(id);
  state.d.money+=price; state.save();
  return {ok:true,msg:`Vendeu ${itemOf(id).name} por ${price} moedas.`};
}

export function canCraft(state,recipe,nearFire,nearBench){
  const fabLvl=state.d.skills.fabricacao.lvl;
  if(fabLvl < recipe.skill+1) return {ok:false,msg:`Precisa Fabricação nível ${recipe.skill+1}.`};
  if(recipe.fire && !nearFire) return {ok:false,msg:'Precisa estar perto de uma fogueira.'};
  if(!nearBench && recipe.skill>=3) return {ok:false,msg:'Receitas avançadas precisam de bancada.'};
  for(const [id,q] of Object.entries(recipe.needs))
    if(invCount(state,id)<q) return {ok:false,msg:`Falta ${itemOf(id).name} (${invCount(state,id)}/${q}).`};
  return {ok:true};
}
export function craft(state,recipe,nearFire,nearBench){
  const check=canCraft(state,recipe,nearFire,nearBench);
  if(!check.ok) return check;
  for(const [id,q] of Object.entries(recipe.needs)) removeItem(state,id,q);
  // Fabricação alta: chance de item extra
  const bonus = Math.random() < (state.d.skills.fabricacao.lvl-1)*.015 ? 1 : 0;
  if(!addItem(state,recipe.out,1+bonus)){
    for(const [id,q] of Object.entries(recipe.needs)) addItem(state,id,q);
    return {ok:false,msg:'Inventário cheio (peso).'};
  }
  state.d.stats.crafted++;
  state.save();
  return {ok:true,msg:`Fabricou ${itemOf(recipe.out).name}${bonus?' (+1 bônus!)':''}.`};
}

// Missões diárias/semanais geradas por data (reais, mudam todo dia/semana)
export function periodicMissions(){
  const now=new Date();
  const daySeed=now.getFullYear()*1000+ (now.getMonth()+1)*40 + now.getDate();
  const weekSeed=now.getFullYear()*100 + Math.ceil(now.getDate()/7) + now.getMonth()*5;
  const pick=(seed,arr)=>arr[seed%arr.length];
  const dailyTargets=[
    {type:'kill',target:'bandido',label:'bandidos'},{type:'hunt',target:'lobo',label:'lobos'},
    {type:'gather',target:'madeira',label:'madeiras'},{type:'gather',target:'pedra',label:'pedras'},
    {type:'gather',target:'erva',label:'ervas'}];
  const d=pick(daySeed,dailyTargets), w=pick(weekSeed+3,dailyTargets);
  return [
    {id:`diaria-${daySeed}`,kind:'diaria',name:'Missão Diária',giver:'Quadro da Vila',
     desc:`${d.type==='gather'?'Colete':'Derrote'} ${5+(daySeed%6)} ${d.label} hoje.`,
     type:d.type,target:d.target,count:5+(daySeed%6),xp:220,money:260},
    {id:`semanal-${weekSeed}`,kind:'semanal',name:'Missão Semanal',giver:'Quadro da Cidade',
     desc:`${w.type==='gather'?'Colete':'Derrote'} ${18+(weekSeed%14)} ${w.label} esta semana.`,
     type:w.type,target:w.target,count:18+(weekSeed%14),xp:900,money:1400},
  ];
}
export function allMissions(){ return [...MISSIONS, ...periodicMissions()]; }
export function missionById(id){ return allMissions().find(m=>m.id===id); }
export function missionAvailable(state,m){
  if(state.d.missions.done.includes(m.id)) return false;
  if(m.id in state.d.missions.active) return false;
  // principal: só libera se a anterior foi concluída (m1 sempre)
  const prev=MISSIONS.find(x=>x.next===m.id);
  if(prev && !state.d.missions.done.includes(prev.id)) return false;
  if(m.kind==='secreta' && state.d.level<8) return false;
  return true;
}
// Registra progresso; retorna missões completadas agora.
export function missionProgress(state,type,target,amount=1){
  const completed=[];
  for(const id of Object.keys(state.d.missions.active)){
    const m=missionById(id); if(!m) continue;
    if(m.type!==type) continue;
    if(m.target!=='any' && m.target!==target) continue;
    if(m.type==='deliver') continue; // entrega é manual no painel
    state.d.missions.active[id]+=amount;
    if(state.d.missions.active[id]>=m.count) completed.push(m);
  }
  return completed;
}
export function completeMission(state,m){
  if(m.type==='deliver'){
    if(invCount(state,m.target)<m.count) return {ok:false,msg:`Você precisa de ${m.count}x ${itemOf(m.target).name}.`};
    removeItem(state,m.target,m.count);
  }
  delete state.d.missions.active[m.id];
  if(!state.d.missions.done.includes(m.id)) state.d.missions.done.push(m.id);
  state.d.money+=m.money;
  const events=state.addXp(m.xp);
  let rewardMsg='';
  if(m.rewardItem && addItem(state,m.rewardItem,1))
    rewardMsg=` Ganhou ${itemOf(m.rewardItem).name}!`;
  state.save();
  return {ok:true,events,msg:`Missão concluída: ${m.name} (+${m.xp} XP, +${m.money} moedas).${rewardMsg}`};
}

export function rarityRoll(){
  const r=Math.random();
  if(r<.55) return 'comum'; if(r<.80) return 'incomum'; if(r<.92) return 'raro';
  if(r<.975) return 'epico'; if(r<.995) return 'lendario'; return 'mitico';
}
export function lootFor(kind,state){
  const huntBonus=(state.d.skills.caca.lvl-1)*.02;
  const table={
    bandido:[['moeda_antiga',.06],['bandagem',.3],['pao',.35],['ferro',.2]],
    guardiao:[['coracao_montanha',1],['cristal',1],['reliquia',.7]],
    lobo:[['carne',.9],['couro',.7],['osso',.5]],
    veado:[['carne',1],['couro',.8]],
    javali:[['carne',1],['couro',.6],['osso',.4]],
    urso:[['carne',1],['couro',1],['osso',.8],['erva',.3]],
    cavalo:[['couro',.5]],
    galinha:[['carne',.8],['fruta',.2]],
    cachorro:[['couro',.3]],gato:[['couro',.25]],
    vaca:[['carne',1],['couro',1]],porco:[['carne',1],['couro',.5]],
    passaro:[['carne',.6]],peixe:[['peixe',1]],
  }[kind]||[];
  const drops=[];
  for(const [id,chance] of table)
    if(Math.random()<chance+huntBonus) drops.push(id);
  return drops;
}
export { ITEMS, RECIPES };

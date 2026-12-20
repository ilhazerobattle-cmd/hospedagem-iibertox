// Interface: painéis de inventário, missões, habilidades, mapa, loja, etc.
import { ITEMS, itemOf, rarityOf, SKILLS, RECIPES, BUILD_PIECES, REGIONS, SHOP_STOCK, titleFor } from './data.js';
import { invCount, invWeight, buyPrice, sellPrice, canCraft, allMissions, missionAvailable } from './systems.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let ctx=null, current=null, invTab='tudo', shopTab='comprar';

export function toast(msg, gold=false){
  const box=$('#toasts'); if(!box) return;
  const el=document.createElement('div');
  el.className='toast'+(gold?' gold':''); el.textContent=msg;
  box.appendChild(el);
  while(box.children.length>4) box.firstChild.remove();
  setTimeout(()=>{ el.style.opacity='0'; setTimeout(()=>el.remove(),300); }, 3600);
}
export function isPanelOpen(){ return current!==null; }
export function closePanel(){ current=null; $('#panel').classList.add('hidden'); }
export function openPanel(name, context){
  ctx=context; current=name;
  $('#panel').classList.remove('hidden');
  render();
}
export function refreshPanel(){ if(current) render(); }

function tabsHtml(tabs, active, attr){
  return `<div class="tabs">${tabs.map(([id,label])=>
    `<button data-${attr}="${id}" class="${id===active?'active':''}">${label}</button>`).join('')}</div>`;
}
function itemCard(id, qty, buttons){
  const it=itemOf(id), r=rarityOf(it.rarity);
  const stats=[it.dmg?`⚔️ ${it.dmg}`:'',it.def?`🛡️ ${it.def}`:'',
    it.food?`🍗 +${it.food}`:'',it.drink?`💧 +${it.drink}`:'',it.hp?`❤️ ${it.hp>0?'+':''}${it.hp}`:'']
    .filter(Boolean).join(' · ');
  return `<div class="card" style="border-color:${r.color}">
    <div class="icon">${it.icon}</div>
    <div class="name">${it.name} ${qty>1?`x${qty}`:''}</div>
    <div class="rarity" style="color:${r.color}">${r.name}</div>
    <div class="sub">${stats||it.cat} · ${it.weight}kg · 🪙${it.price}</div>
    ${buttons}</div>`;
}

function render(){
  const s=ctx.state, d=s.d, body=$('#panelBody'), title=$('#panelTitle');
  const titles={inventario:'🎒 Inventário',missoes:'📜 Missões',habilidades:'🌟 Habilidades',
    mapa:'🗺️ Mapa',fabricacao:'🔨 Fabricação',construir:'🏠 Construir',
    personagem:'👤 Personagem',online:'💬 Online e Chat',config:'⚙️ Configurações',
    loja:'🛒 '+(ctx.env.shopName||'Loja'),bau:'📦 Baú de Armazenamento',garagem:'🔧 Garagem'};
  title.textContent=titles[current]||current;

  if(current==='inventario'){
    const cats=[['tudo','Tudo'],['arma','Armas'],['armadura','Armaduras'],['roupa','Roupas'],
      ['comida','Comida'],['bebida','Bebidas'],['material','Materiais'],['ferramenta','Ferramentas'],
      ['movel','Móveis'],['raro','Raros']];
    const ids=Object.keys(d.inventory).filter(id=>itemOf(id) &&
      (invTab==='tudo'||itemOf(id).cat===invTab));
    body.innerHTML=`
      <p class="panelNote">Peso: <b>${invWeight(s)} / ${s.capacity()} kg</b> ·
      🪙 ${d.money} moedas · Arma: <b>${d.equipped.weapon?itemOf(d.equipped.weapon).name:'nenhuma'}</b> ·
      Armadura: <b>${d.equipped.armor?itemOf(d.equipped.armor).name:'nenhuma'}</b></p>
      ${tabsHtml(cats,invTab,'invtab')}
      <div class="grid">${ids.length?ids.map(id=>{
        const it=itemOf(id); let btns='';
        if(it.food||it.drink||it.hp) btns+=`<button data-use="${id}">Usar</button>`;
        if(it.cat==='arma'||it.cat==='ferramenta') btns+=`<button data-equip="${id}">Equipar</button>`;
        if(it.cat==='armadura'||it.cat==='roupa') btns+=`<button data-equip="${id}">Vestir</button>`;
        if(id==='combustivel') btns+=`<button data-use="${id}">Abastecer veículo</button>`;
        btns+=`<button class="alt" data-drop="${id}">Soltar</button>`;
        return itemCard(id,d.inventory[id],btns);
      }).join(''):'<p class="panelNote">Nada aqui ainda. Explore e colete recursos!</p>'}</div>`;
  }

  else if(current==='missoes'){
    const missions=allMissions();
    const active=missions.filter(m=>m.id in d.missions.active);
    const available=missions.filter(m=>missionAvailable(s,m));
    const done=missions.filter(m=>d.missions.done.includes(m.id));
    const kindLabel={principal:'⭐ Principal',secundaria:'📌 Secundária',diaria:'📅 Diária',
      semanal:'🗓️ Semanal',secreta:'🔮 Secreta'};
    const row=(m,btn)=>`<div class="listItem"><div>
      <b>${m.name}</b> <span class="sub">${kindLabel[m.kind]||m.kind} · ${esc(m.giver)}</span><br>
      <span class="panelNote">${m.desc}</span><br>
      <span class="panelNote">Recompensa: +${m.xp} XP · +${m.money} moedas${m.rewardItem?' · '+itemOf(m.rewardItem).name:''}</span>
      ${m.id in d.missions.active?`<br><b>Progresso: ${Math.min(d.missions.active[m.id],m.count)}/${m.count}</b>`:''}
      </div><div>${btn}</div></div>`;
    body.innerHTML=`
      <h3>Em andamento</h3>
      ${active.length?active.map(m=>row(m,
        (m.type==='deliver'?`<button data-deliver="${m.id}">Entregar</button>`:'')+
        `<button data-track="${m.id}" style="background:#3a5a8a">Rastrear</button>`)).join('')
        :'<p class="panelNote">Nenhuma missão ativa. Aceite uma abaixo ou fale com NPCs.</p>'}
      <h3>Disponíveis</h3>
      ${available.length?available.map(m=>row(m,`<button data-accept="${m.id}">Aceitar</button>`)).join('')
        :'<p class="panelNote">Nenhuma missão nova por agora.</p>'}
      <h3>Concluídas (${done.length})</h3>
      ${done.map(m=>row(m,'✅')).join('')}`;
  }

  else if(current==='habilidades'){
    body.innerHTML=`<p class="panelNote">Use cada habilidade jogando para ela subir de nível.
      Cada nível dá <b>1 ponto</b> para desbloquear melhorias (3 por habilidade).</p>
      <div class="grid">${SKILLS.map(sk=>{
        const st=d.skills[sk.id], need=40+st.lvl*35;
        return `<div class="card"><div class="icon">${sk.icon}</div>
          <div class="name">${sk.name} · Nv ${st.lvl}</div>
          <div class="sub">${sk.desc}</div>
          <div class="skillBar"><div style="width:${Math.min(100,st.xp/need*100)}%"></div></div>
          <div class="sub">Pontos: <b>${st.points}</b> · Melhorias: ${st.perks}/3</div>
          ${sk.perks.map((p,i)=>`<div class="sub">${i<st.perks?'✅':'🔒'} ${p}</div>`).join('')}
          <button data-perk="${sk.id}" ${st.points<1||st.perks>=3?'disabled':''}>Desbloquear melhoria</button>
        </div>`;}).join('')}</div>`;
  }

  else if(current==='mapa'){
    body.innerHTML=`
      <canvas id="bigMap" width="640" height="640"></canvas>
      <p class="panelNote">Toque no mapa para marcar um destino (GPS). Regiões descobertas liberam
      <b>viagem rápida</b> por 30 moedas. Posição: ${ctx.env.coords}</p>
      <div class="grid">${REGIONS.map(r=>{
        const known=d.discovered.includes(r.id);
        return `<div class="card"><div class="name">${known?'📍':'❓'} ${known?r.name:'???'}</div>
          <div class="sub">${known?r.desc:'Explore para descobrir.'}</div>
          ${known?`<button data-travel="${r.id}">Viagem rápida (30🪙)</button>
                   <button class="alt" data-mark="${r.id}">Marcar no GPS</button>`:''}
        </div>`;}).join('')}</div>`;
    const canvas=$('#bigMap');
    ctx.drawBigMap(canvas);
    canvas.onclick=e=>{
      const rect=canvas.getBoundingClientRect();
      const fx=(e.clientX-rect.left)/rect.width, fz=(e.clientY-rect.top)/rect.height;
      ctx.actions.setMarker((fx-.5)*2400,(fz-.5)*2400);
      ctx.drawBigMap(canvas);
    };
  }

  else if(current==='fabricacao'){
    body.innerHTML=`<p class="panelNote">${ctx.env.nearFire?'🔥 Perto da fogueira: pode cozinhar.':'Sem fogueira perto (cozinhar precisa de fogo).'}
      ${ctx.env.nearBench?'🛠️ Perto da bancada: receitas avançadas liberadas.':'Receitas avançadas precisam de bancada.'}
      Fabricação nível ${d.skills.fabricacao.lvl}.</p>
      <div class="grid">${RECIPES.map(r=>{
        const check=canCraft(s,r,ctx.env.nearFire,ctx.env.nearBench);
        const needs=Object.entries(r.needs).map(([id,q])=>
          `${itemOf(id).icon} ${invCount(s,id)}/${q}`).join(' ');
        return itemCard(r.out,1,`<div class="sub">Precisa: ${needs}${r.fire?' · 🔥':''}</div>
          <button data-craft="${r.id}" ${check.ok?'':'disabled'}>Fabricar</button>
          ${check.ok?'':`<div class="sub">${check.msg}</div>`}`);
      }).join('')}</div>`;
  }

  else if(current==='construir'){
    body.innerHTML=`<p class="panelNote">Escolha uma peça, feche o painel e toque em <b>✋ Colocar</b>
      (ou tecla F) para construir na sua frente. Gire com <b>R</b>. Suas construções são salvas
      e só você pode remover (mirando e apertando <b>X</b> perto).</p>
      <div class="grid">${BUILD_PIECES.map(p=>{
        const cost=p.item?`usa 1x ${itemOf(p.item).name} (${invCount(s,p.item)} no inventário)`
          :Object.entries(p.needs).map(([id,q])=>`${itemOf(id).icon} ${invCount(s,id)}/${q}`).join(' ');
        const afford=p.item?invCount(s,p.item)>=1
          :Object.entries(p.needs).every(([id,q])=>invCount(s,id)>=q);
        return `<div class="card"><div class="icon">${p.icon}</div>
          <div class="name">${p.name}</div><div class="sub">${cost}</div>
          <button data-build="${p.id}" ${afford?'':'disabled'}>Selecionar</button></div>`;
      }).join('')}</div>
      <p class="panelNote">Construções suas no mundo: <b>${d.buildings.length}</b></p>`;
  }

  else if(current==='personagem'){
    body.innerHTML=`
      <div class="listItem"><div><b>${esc(d.character.name)}</b> · ${s.title}<br>
        <span class="panelNote">Nível ${d.level}/500 · XP ${d.xp}/${s.xpNeed} · Prestígio ★${d.prestige}<br>
        Vida máxima ${s.maxHp()} · Capacidade ${s.capacity()}kg</span></div></div>
      <div class="grid">
        <div class="card"><div class="icon">⚔️</div><div class="name">Estatísticas</div>
          <div class="sub">Inimigos derrotados: ${d.stats.kills}<br>Recursos coletados: ${d.stats.gathered}<br>
          Itens fabricados: ${d.stats.crafted}<br>Regiões descobertas: ${d.discovered.length}/${REGIONS.length}<br>
          Mortes: ${d.stats.deaths}</div></div>
        <div class="card"><div class="icon">👑</div><div class="name">Títulos</div>
          <div class="sub">Atual: <b>${titleFor(d.level)}</b><br>
          Suba de nível derrotando inimigos, fazendo missões e explorando.</div></div>
        <div class="card"><div class="icon">★</div><div class="name">Prestígio</div>
          <div class="sub">No nível 500, reinicie para o nível 1 mantendo itens e ganhando
          +10% de XP e +25 de vida por prestígio.</div>
          <button data-prestige="1" ${s.canPrestige()?'':'disabled'}>
            ${s.canPrestige()?'Ativar Prestígio':'Precisa nível 500'}</button></div>
      </div>`;
  }

  else if(current==='loja'){
    const sellable=Object.keys(d.inventory).filter(id=>itemOf(id));
    body.innerHTML=`
      <p class="panelNote">Suas moedas: <b>🪙 ${d.money}</b> · Peso ${invWeight(s)}/${s.capacity()}kg</p>
      ${tabsHtml([['comprar','Comprar'],['vender','Vender']],shopTab,'shoptab')}
      <div class="grid">${shopTab==='comprar'
        ? SHOP_STOCK.map(id=>itemCard(id,1,
            `<button data-buy="${id}" ${d.money<buyPrice(id)?'disabled':''}>Comprar · 🪙${buyPrice(id)}</button>`)).join('')
        : (sellable.length?sellable.map(id=>itemCard(id,d.inventory[id],
            `<button data-sell="${id}">Vender · 🪙${sellPrice(id)}</button>`)).join('')
          :'<p class="panelNote">Inventário vazio.</p>')}
      </div>`;
  }

  else if(current==='bau'){
    const inv=Object.keys(d.inventory).filter(id=>itemOf(id));
    const stored=Object.keys(d.storage).filter(id=>itemOf(id));
    body.innerHTML=`<p class="panelNote">Guarde itens no baú para liberar peso. O baú fica salvo.</p>
      <h3>Seu inventário (toque para guardar)</h3>
      <div class="grid">${inv.map(id=>itemCard(id,d.inventory[id],
        `<button data-store="${id}">Guardar 1</button>`)).join('')||'<p class="panelNote">Vazio.</p>'}</div>
      <h3>No baú (toque para pegar)</h3>
      <div class="grid">${stored.map(id=>itemCard(id,d.storage[id],
        `<button data-unstore="${id}">Pegar 1</button>`)).join('')||'<p class="panelNote">Baú vazio.</p>'}</div>`;
  }

  else if(current==='garagem'){
    body.innerHTML=`<p class="panelNote">Serviços da garagem para o veículo mais próximo de você.</p>
      <div class="grid">
        <div class="card"><div class="icon">⛽</div><div class="name">Abastecer</div>
          <div class="sub">Tanque cheio por 80 moedas.</div>
          <button data-garage="fuel">Abastecer</button></div>
        <div class="card"><div class="icon">🔧</div><div class="name">Reparar</div>
          <div class="sub">Conserta o veículo por 120 moedas.</div>
          <button data-garage="repair">Reparar</button></div>
        <div class="card"><div class="icon">🎨</div><div class="name">Pintura</div>
          <div class="sub">Cor nova por 150 moedas.</div>
          <input type="color" id="paintColor" value="#2277dd" style="width:100%;height:38px">
          <button data-garage="paint">Pintar</button></div>
      </div>`;
  }

  else if(current==='online'){
    body.innerHTML=`
      <p class="panelNote">Status: <b>${ctx.env.onlineStatus}</b><br>
      O multiplayer usa o servidor do projeto (<b>server/server.js</b>). Sem servidor conectado,
      você joga offline com NPCs — o jogo nunca finge que há jogadores reais.</p>
      <label class="panelNote">Endereço do servidor (ex.: ws://localhost:8080)</label>
      <input class="panelInput" id="serverUrl" placeholder="ws://..." value="${esc(d.settings.serverUrl||'')}">
      <div class="tabs">
        <button data-connect="1">Conectar</button>
        <button data-disconnect="1">Desconectar</button>
      </div>
      <h3>Chat ${ctx.env.online?'(online)':'(local — só você vê)'}</h3>
      <div class="chatBox" id="chatBox">${ctx.env.chatHtml||'<div><i>Nenhuma mensagem ainda.</i></div>'}</div>
      <input class="panelInput" id="chatInput" placeholder="Escreva e aperte Enter" maxlength="160">
      <h3>Amigos</h3>
      <div class="tabs"><input class="panelInput" id="friendName" placeholder="Nome do amigo" style="flex:1">
      <button data-addfriend="1">Adicionar</button></div>
      ${d.friends.length?d.friends.map(f=>`<div class="listItem"><span>👤 ${esc(f)}</span></div>`).join('')
        :'<p class="panelNote">Nenhum amigo adicionado ainda.</p>'}
      <h3>Mercado de jogadores</h3>
      <p class="panelNote">${ctx.env.online
        ? 'Conectado: anúncios de jogadores aparecem no chat do servidor.'
        : 'Disponível quando conectado ao servidor. Offline, use as lojas dos NPCs.'}</p>`;
    const chatInput=$('#chatInput');
    chatInput.addEventListener('keydown',e=>{
      if(e.key==='Enter' && chatInput.value.trim()){
        ctx.actions.sendChat(chatInput.value.trim()); chatInput.value='';
      }
      e.stopPropagation();
    });
    const cb=$('#chatBox'); cb.scrollTop=cb.scrollHeight;
  }

  else if(current==='config'){
    body.innerHTML=`
      <div class="listItem"><div><b>Qualidade gráfica</b><br>
        <span class="panelNote">Baixa = celular fraco. Ultra = sombras e reflexos melhores.
        Trocar recarrega o mundo (progresso é salvo antes).</span></div>
        <select id="cfgQuality" class="panelInput" style="width:170px">
          ${['baixa','media','alta','ultra'].map(q=>
            `<option value="${q}" ${d.settings.quality===q?'selected':''}>${q[0].toUpperCase()+q.slice(1)}</option>`).join('')}
        </select></div>
      <div class="listItem"><div><b>Distância de visão</b><br>
        <span class="panelNote">${d.settings.renderDistance}m</span></div>
        <input type="range" id="cfgDistance" min="180" max="900" step="20" value="${d.settings.renderDistance}"></div>
      <div class="listItem"><div><b>Som</b></div>
        <button data-sound="1">${d.settings.sound?'🔊 Ligado':'🔇 Desligado'}</button></div>
      <div class="listItem"><div><b>Backup do progresso</b><br>
        <span class="panelNote">Salvamento automático ligado. Exporte um arquivo de segurança.</span></div>
        <div><button data-backup="export">Exportar</button>
        <button data-backup="import" style="background:#3a5a8a">Importar</button>
        <input type="file" id="backupFile" accept=".json" class="hidden"></div></div>
      <div class="listItem"><div><b>Recomeçar do zero</b><br>
        <span class="panelNote">Apaga nível, itens, missões e construções.</span></div>
        <button data-reset="1" style="background:#b5502e">Apagar progresso</button></div>
      <p class="panelNote">Controles PC: WASD · Shift correr · Espaço pular · Ctrl agachar ·
      clique/Espaço de ataque no botão · E interagir · F construir · R girar peça · X remover ·
      I inventário · M missões · K habilidades · C fabricar · B construir · Tab mapa · Enter chat.</p>`;
    $('#cfgQuality').onchange=e=>ctx.actions.setQuality(e.target.value);
    $('#cfgDistance').onchange=e=>ctx.actions.setDistance(+e.target.value);
    const bf=$('#backupFile');
    bf.onchange=()=>{ if(bf.files[0]) ctx.actions.importBackup(bf.files[0]); };
  }

  // ---- ligações de clique ----
  body.querySelectorAll('[data-invtab]').forEach(b=>b.onclick=()=>{invTab=b.dataset.invtab;render();});
  body.querySelectorAll('[data-shoptab]').forEach(b=>b.onclick=()=>{shopTab=b.dataset.shoptab;render();});
  const wire=(attr,fn)=>body.querySelectorAll(`[data-${attr}]`).forEach(b=>
    b.onclick=()=>fn(b.dataset[attr],b));
  wire('use',id=>ctx.actions.useItem(id));
  wire('equip',id=>ctx.actions.equip(id));
  wire('drop',id=>ctx.actions.drop(id));
  wire('buy',id=>ctx.actions.buy(id));
  wire('sell',id=>ctx.actions.sell(id));
  wire('craft',id=>ctx.actions.craft(id));
  wire('accept',id=>ctx.actions.acceptMission(id));
  wire('deliver',id=>ctx.actions.deliverMission(id));
  wire('track',id=>{ctx.actions.trackMission(id);closePanel();});
  wire('perk',id=>ctx.actions.upgradeSkill(id));
  wire('build',id=>{ctx.actions.selectBuild(id);closePanel();});
  wire('travel',id=>{ctx.actions.fastTravel(id);closePanel();});
  wire('mark',id=>{ctx.actions.markRegion(id);render();});
  wire('store',id=>ctx.actions.storageMove(id,1));
  wire('unstore',id=>ctx.actions.storageMove(id,-1));
  wire('garage',kind=>ctx.actions.garage(kind,$('#paintColor')?.value));
  wire('prestige',()=>ctx.actions.prestige());
  wire('sound',()=>ctx.actions.toggleSound());
  wire('reset',()=>ctx.actions.resetGame());
  wire('connect',()=>ctx.actions.connectOnline($('#serverUrl').value.trim()));
  wire('disconnect',()=>ctx.actions.disconnectOnline());
  wire('addfriend',()=>ctx.actions.addFriend($('#friendName').value.trim()));
  wire('backup',kind=>{
    if(kind==='export') ctx.actions.exportBackup();
    else $('#backupFile').click();
  });
}

$('#panelClose').addEventListener('click',closePanel);

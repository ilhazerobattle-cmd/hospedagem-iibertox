// TERRA VIVA 3D — dados do jogo: itens, raridades, habilidades, missões, receitas, regiões.
export const VERSION = 'terra-viva-v2-visual · 19/12';
export const WORLD_SIZE = 2400; // metros (2400 x 2400)

export const RARITIES = [
  { id:'comum',    name:'Comum',    color:'#b8c0c8', mult:1 },
  { id:'incomum',  name:'Incomum',  color:'#57d977', mult:1.8 },
  { id:'raro',     name:'Raro',     color:'#4da3ff', mult:3.2 },
  { id:'epico',    name:'Épico',    color:'#b26bff', mult:6 },
  { id:'lendario', name:'Lendário', color:'#ffb02e', mult:12 },
  { id:'mitico',   name:'Mítico',   color:'#ff4d6d', mult:25 },
];
export const rarityOf = id => RARITIES.find(r=>r.id===id) || RARITIES[0];

// cat: arma | armadura | roupa | comida | bebida | material | ferramenta | movel | raro
export const ITEMS = {
  // materiais
  madeira:{name:'Madeira',cat:'material',rarity:'comum',price:4,weight:.6,icon:'🪵'},
  pedra:{name:'Pedra',cat:'material',rarity:'comum',price:3,weight:.8,icon:'🪨'},
  fibra:{name:'Fibra',cat:'material',rarity:'comum',price:2,weight:.2,icon:'🌿'},
  ferro:{name:'Minério de Ferro',cat:'material',rarity:'incomum',price:18,weight:1.2,icon:'⛏️'},
  ouro:{name:'Minério de Ouro',cat:'material',rarity:'raro',price:90,weight:1.4,icon:'✨'},
  cristal:{name:'Cristal Vivo',cat:'raro',rarity:'epico',price:320,weight:.5,icon:'💎'},
  couro:{name:'Couro',cat:'material',rarity:'comum',price:10,weight:.5,icon:'🧶'},
  osso:{name:'Osso',cat:'material',rarity:'comum',price:5,weight:.3,icon:'🦴'},
  erva:{name:'Erva Medicinal',cat:'material',rarity:'incomum',price:14,weight:.1,icon:'🌱'},
  combustivel:{name:'Galão de Combustível',cat:'material',rarity:'incomum',price:60,weight:3,icon:'⛽'},
  // comida / bebida
  fruta:{name:'Fruta Silvestre',cat:'comida',rarity:'comum',price:6,weight:.2,icon:'🍎',food:18,drink:6,hp:2},
  carne:{name:'Carne Crua',cat:'comida',rarity:'comum',price:12,weight:.5,icon:'🥩',food:8,hp:-4},
  carne_assada:{name:'Carne Assada',cat:'comida',rarity:'incomum',price:30,weight:.5,icon:'🍖',food:55,hp:12},
  pao:{name:'Pão da Vila',cat:'comida',rarity:'comum',price:8,weight:.3,icon:'🍞',food:32},
  peixe:{name:'Peixe Fresco',cat:'comida',rarity:'comum',price:16,weight:.4,icon:'🐟',food:22},
  peixe_assado:{name:'Peixe Assado',cat:'comida',rarity:'incomum',price:38,weight:.4,icon:'🍽️',food:48,hp:10},
  agua:{name:'Garrafa de Água',cat:'bebida',rarity:'comum',price:5,weight:.6,icon:'💧',drink:60},
  suco:{name:'Suco de Frutas',cat:'bebida',rarity:'incomum',price:18,weight:.5,icon:'🧃',drink:45,food:12,energy:15},
  remedio:{name:'Remédio',cat:'comida',rarity:'raro',price:80,weight:.2,icon:'💊',hp:60},
  bandagem:{name:'Bandagem',cat:'comida',rarity:'comum',price:20,weight:.1,icon:'🩹',hp:28},
  // ferramentas
  machado:{name:'Machado de Pedra',cat:'ferramenta',rarity:'comum',price:45,weight:1.6,icon:'🪓',dmg:9,gather:1.6},
  picareta:{name:'Picareta de Pedra',cat:'ferramenta',rarity:'comum',price:45,weight:1.6,icon:'⛏️',dmg:8,gather:1.6},
  vara_pesca:{name:'Vara de Pesca',cat:'ferramenta',rarity:'incomum',price:70,weight:.8,icon:'🎣'},
  // armas fictícias
  facao:{name:'Facão do Sertão',cat:'arma',rarity:'comum',price:60,weight:1,icon:'🔪',dmg:14},
  espada_ferro:{name:'Espada de Ferro',cat:'arma',rarity:'incomum',price:220,weight:1.8,icon:'🗡️',dmg:24},
  arco:{name:'Arco de Caça',cat:'arma',rarity:'incomum',price:200,weight:1,icon:'🏹',dmg:20,ranged:true},
  lanca:{name:'Lança do Rio',cat:'arma',rarity:'raro',price:520,weight:1.6,icon:'🔱',dmg:36},
  espada_cristal:{name:'Espada de Cristal',cat:'arma',rarity:'epico',price:2400,weight:1.5,icon:'⚔️',dmg:58},
  lamina_sol:{name:'Lâmina do Sol Nascente',cat:'arma',rarity:'lendario',price:9000,weight:1.4,icon:'🌅',dmg:92},
  coracao_montanha:{name:'Coração da Montanha',cat:'arma',rarity:'mitico',price:30000,weight:2,icon:'⛰️',dmg:150},
  // armaduras / roupas
  roupa_simples:{name:'Roupa Simples',cat:'roupa',rarity:'comum',price:30,weight:.5,icon:'👕',def:1,color:0x3a7bd5},
  roupa_couro:{name:'Traje de Couro',cat:'armadura',rarity:'incomum',price:260,weight:2,icon:'🧥',def:6,color:0x8a5a2b},
  armadura_ferro:{name:'Armadura de Ferro',cat:'armadura',rarity:'raro',price:950,weight:6,icon:'🛡️',def:14,color:0x9aa5b1},
  manto_floresta:{name:'Manto da Floresta',cat:'armadura',rarity:'epico',price:3200,weight:2.5,icon:'🍃',def:22,color:0x2e7d4f},
  chapeu:{name:'Chapéu de Palha',cat:'roupa',rarity:'comum',price:25,weight:.2,icon:'👒',def:0,hat:true},
  mochila:{name:'Mochila Grande',cat:'roupa',rarity:'incomum',price:180,weight:1,icon:'🎒',def:1,capacity:60,backpack:true},
  // móveis / construção (viram peças no modo construir)
  cadeira:{name:'Cadeira',cat:'movel',rarity:'comum',price:40,weight:2,icon:'🪑'},
  mesa:{name:'Mesa',cat:'movel',rarity:'comum',price:70,weight:4,icon:'🪵'},
  cama:{name:'Cama',cat:'movel',rarity:'incomum',price:220,weight:6,icon:'🛏️'},
  fogueira:{name:'Fogueira',cat:'movel',rarity:'comum',price:35,weight:2,icon:'🔥'},
  bau:{name:'Baú de Armazenamento',cat:'movel',rarity:'incomum',price:160,weight:5,icon:'📦'},
  bancada:{name:'Bancada de Fabricação',cat:'movel',rarity:'incomum',price:300,weight:8,icon:'🛠️'},
  // raros / tesouros
  moeda_antiga:{name:'Moeda Antiga',cat:'raro',rarity:'raro',price:400,weight:.1,icon:'🪙'},
  reliquia:{name:'Relíquia Perdida',cat:'raro',rarity:'lendario',price:5000,weight:1,icon:'🏺'},
  ovo_dourado:{name:'Ovo Dourado',cat:'raro',rarity:'mitico',price:15000,weight:.8,icon:'🥚'},
};
export const itemOf = id => ITEMS[id];

export const SKILLS = [
  {id:'forca',name:'Força',icon:'💪',desc:'+dano corpo a corpo e +capacidade',perks:['Braço Forte','Golpe Pesado','Força Lendária']},
  {id:'velocidade',name:'Velocidade',icon:'⚡',desc:'+velocidade de corrida',perks:['Pés Leves','Corrida Longa','Vento Vivo']},
  {id:'resistencia',name:'Resistência',icon:'🫁',desc:'+energia e fôlego',perks:['Fôlego','Maratonista','Incansável']},
  {id:'defesa',name:'Defesa',icon:'🛡️',desc:'-dano recebido, bloqueio melhor',perks:['Pele Dura','Muralha','Inabalável']},
  {id:'combate',name:'Combate',icon:'⚔️',desc:'+crítico e habilidade especial',perks:['Reflexo','Crítico Certeiro','Mestre de Batalha']},
  {id:'sobrevivencia',name:'Sobrevivência',icon:'🏕️',desc:'fome/sede caem mais devagar',perks:['Estômago Forte','Adaptado','Filho da Terra']},
  {id:'coleta',name:'Coleta',icon:'🧺',desc:'+recursos ao coletar',perks:['Olho Bom','Coleta Dupla','Mão de Ouro']},
  {id:'fabricacao',name:'Fabricação',icon:'🔨',desc:'receitas melhores e mais baratas',perks:['Artesão','Ferreiro','Mestre Criador']},
  {id:'caca',name:'Caça',icon:'🏹',desc:'+dano em animais e +loot',perks:['Rastreador','Caçador','Predador Alfa']},
  {id:'exploracao',name:'Exploração',icon:'🧭',desc:'+XP ao descobrir lugares',perks:['Curioso','Desbravador','Lenda do Mapa']},
];

export const REGIONS = [
  {id:'vila',name:'Vila Aurora',x:0,z:120,r:170,biome:'campo',desc:'Vila inicial, lojas e missões.'},
  {id:'cidade',name:'Cidade Porto Sol',x:520,z:560,r:260,biome:'cidade',desc:'Cidade grande com mercado e garagem.'},
  {id:'floresta',name:'Floresta Verde',x:-560,z:-160,r:340,biome:'floresta',desc:'Árvores, ervas e animais.'},
  {id:'montanha',name:'Montanha Alta',x:-720,z:-760,r:360,biome:'montanha',desc:'Minérios raros e o Guardião.'},
  {id:'deserto',name:'Deserto Dourado',x:760,z:-420,r:380,biome:'deserto',desc:'Calor, cactos e tesouros enterrados.'},
  {id:'praia',name:'Praia Azul',x:120,z:980,r:320,biome:'praia',desc:'Areia, barcos e pesca.'},
  {id:'lago',name:'Lago Espelho',x:-240,z:520,r:240,biome:'lago',desc:'Água calma e peixes.'},
  {id:'sertao',name:'Vila do Sertão',x:680,z:-80,r:170,biome:'deserto',desc:'Vila do deserto, comerciantes.'},
];

export const TITLES = [
  [1,'Viajante'],[5,'Explorador'],[10,'Aventureiro'],[20,'Caçador'],[35,'Guerreiro'],
  [50,'Herói da Vila'],[75,'Campeão'],[100,'Lenda Viva'],[150,'Mestre do Mundo'],
  [200,'Guardião Supremo'],[300,'Titã'],[400,'Semideus'],[500,'O Eterno'],
];
export const titleFor = lvl => { let t=TITLES[0][1]; for(const [l,n] of TITLES) if(lvl>=l) t=n; return t; };
export const xpForLevel = lvl => Math.round(80 * Math.pow(lvl,1.55)); // XP p/ sair do nível

// type: kill | gather | visit | deliver | craft | hunt
export const MISSIONS = [
  {id:'m1',kind:'principal',name:'Bem-vindo à Terra Viva',giver:'Dona Marta',desc:'Colete 5 madeiras nas árvores perto da vila.',type:'gather',target:'madeira',count:5,xp:60,money:40,next:'m2'},
  {id:'m2',kind:'principal',name:'Primeira Defesa',giver:'Capitão Rui',desc:'Derrote 3 bandidos nos arredores.',type:'kill',target:'bandido',count:3,xp:140,money:120,next:'m3'},
  {id:'m3',kind:'principal',name:'Caminho da Cidade',giver:'Dona Marta',desc:'Visite a Cidade Porto Sol.',type:'visit',target:'cidade',count:1,xp:220,money:200,next:'m4'},
  {id:'m4',kind:'principal',name:'O Cristal Perdido',giver:'Sábia Lina',desc:'Encontre 1 Cristal Vivo nas montanhas.',type:'gather',target:'cristal',count:1,xp:600,money:800,next:'m5'},
  {id:'m5',kind:'principal',name:'Guardião da Montanha',giver:'Sábia Lina',desc:'Derrote o Guardião da Montanha Alta.',type:'kill',target:'guardiao',count:1,xp:2500,money:5000,rewardItem:'lamina_sol',next:'m6'},
  {id:'m6',kind:'principal',name:'Lenda da Terra Viva',giver:'Sábia Lina',desc:'Alcance a Praia Azul e contemple o oceano.',type:'visit',target:'praia',count:1,xp:1200,money:2000,rewardItem:'reliquia'},
  {id:'s1',kind:'secundaria',name:'Caça ao Lobo',giver:'Caçador Zé',desc:'Cace 4 lobos na floresta.',type:'hunt',target:'lobo',count:4,xp:180,money:160},
  {id:'s2',kind:'secundaria',name:'Pedras para a Ponte',giver:'Pedreiro Tom',desc:'Colete 10 pedras.',type:'gather',target:'pedra',count:10,xp:120,money:150},
  {id:'s3',kind:'secundaria',name:'Ervas da Curandeira',giver:'Curandeira Ana',desc:'Colete 6 ervas medicinais.',type:'gather',target:'erva',count:6,xp:160,money:220},
  {id:'s4',kind:'secundaria',name:'Ferro para a Forja',giver:'Ferreira Bia',desc:'Colete 5 minérios de ferro.',type:'gather',target:'ferro',count:5,xp:260,money:420},
  {id:'s5',kind:'secundaria',name:'Banquete da Vila',giver:'Cozinheiro Pedro',desc:'Entregue 3 carnes assadas (fabrique na fogueira).',type:'deliver',target:'carne_assada',count:3,xp:200,money:300},
  {id:'s6',kind:'secundaria',name:'Artesão Iniciante',giver:'Carpinteiro Leo',desc:'Fabrique 2 itens quaisquer.',type:'craft',target:'any',count:2,xp:150,money:180},
  {id:'sec1',kind:'secreta',name:'O Ovo Dourado',giver:'???',desc:'Um tesouro mítico espera no Deserto Dourado…',type:'gather',target:'ovo_dourado',count:1,xp:3000,money:10000},
  {id:'sec2',kind:'secreta',name:'Coração da Montanha',giver:'???',desc:'Dizem que o Guardião guarda uma arma mítica.',type:'gather',target:'coracao_montanha',count:1,xp:4000,money:12000},
];

export const RECIPES = [
  {id:'r_machado',out:'machado',needs:{madeira:3,pedra:2},skill:0},
  {id:'r_picareta',out:'picareta',needs:{madeira:3,pedra:3},skill:0},
  {id:'r_facao',out:'facao',needs:{madeira:2,ferro:2},skill:1},
  {id:'r_espada',out:'espada_ferro',needs:{madeira:2,ferro:5},skill:3},
  {id:'r_arco',out:'arco',needs:{madeira:5,fibra:4},skill:2},
  {id:'r_lanca',out:'lanca',needs:{madeira:4,ferro:3,osso:2},skill:5},
  {id:'r_espada_cristal',out:'espada_cristal',needs:{ferro:4,cristal:2},skill:10},
  {id:'r_roupa_couro',out:'roupa_couro',needs:{couro:6,fibra:3},skill:2},
  {id:'r_armadura',out:'armadura_ferro',needs:{ferro:10,couro:4},skill:6},
  {id:'r_chapeu',out:'chapeu',needs:{fibra:5},skill:0},
  {id:'r_mochila',out:'mochila',needs:{couro:5,fibra:5},skill:2},
  {id:'r_bandagem',out:'bandagem',needs:{fibra:2,erva:1},skill:0},
  {id:'r_remedio',out:'remedio',needs:{erva:4},skill:3},
  {id:'r_carne_assada',out:'carne_assada',needs:{carne:1},skill:0,fire:true},
  {id:'r_peixe_assado',out:'peixe_assado',needs:{peixe:1},skill:0,fire:true},
  {id:'r_suco',out:'suco',needs:{fruta:3},skill:1},
  {id:'r_cadeira',out:'cadeira',needs:{madeira:4},skill:0},
  {id:'r_mesa',out:'mesa',needs:{madeira:6},skill:1},
  {id:'r_cama',out:'cama',needs:{madeira:8,fibra:6},skill:2},
  {id:'r_fogueira',out:'fogueira',needs:{madeira:5,pedra:4},skill:0},
  {id:'r_bau',out:'bau',needs:{madeira:8,ferro:2},skill:2},
  {id:'r_bancada',out:'bancada',needs:{madeira:10,pedra:4,ferro:2},skill:1},
];

export const BUILD_PIECES = [
  {id:'fundacao',name:'Fundação',icon:'🧱',needs:{madeira:4}},
  {id:'parede',name:'Parede',icon:'🪟',needs:{madeira:3}},
  {id:'porta',name:'Porta (abre/fecha)',icon:'🚪',needs:{madeira:4}},
  {id:'telhado',name:'Telhado',icon:'🏠',needs:{madeira:5,fibra:2}},
  {id:'cerca',name:'Cerca / Muro',icon:'🚧',needs:{madeira:2}},
  {id:'escada',name:'Escada (escalar)',icon:'🪜',needs:{madeira:3}},
  {id:'cadeira',name:'Cadeira',icon:'🪑',item:'cadeira'},
  {id:'mesa',name:'Mesa',icon:'🪵',item:'mesa'},
  {id:'cama',name:'Cama (dormir)',icon:'🛏️',item:'cama'},
  {id:'fogueira',name:'Fogueira (cozinhar)',icon:'🔥',item:'fogueira'},
  {id:'bau',name:'Baú (guardar itens)',icon:'📦',item:'bau'},
  {id:'bancada',name:'Bancada (fabricar)',icon:'🛠️',item:'bancada'},
];

export const SHOP_STOCK = ['pao','agua','fruta','bandagem','remedio','combustivel','machado','picareta','facao','espada_ferro','arco','roupa_couro','armadura_ferro','chapeu','mochila','vara_pesca','suco'];

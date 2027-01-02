/**
 * VetorCloud — js/data/items.js
 * Catálogo oficial de itens (Avatar, Quarto, Mascotes, Escudos, Poções de XP,
 * pegadinhas, acessórios combináveis e recompensas exclusivas de Nível — Schema v7+).
 */

import { AVATAR_ASSETS } from '../ui/avatar.js';
import { ROOM_ASSETS } from '../ui/room.js';

// Limite para COMPRA na loja. Escudos ganhos via código ou subida de nível podem ultrapassar (ex.: 3/2).
export const MAX_SHIELDS = 2;

export const SHIELD_PRODUCT = Object.freeze({
  id: 'streak-shield',
  name: 'Escudo de Ofensiva',
  price: 80,
  xpReward: 20,
  maxQuantity: MAX_SHIELDS,
  description: 'Protege sua sequência automaticamente caso um dia fique corrido demais.',
});

export const XP_POTIONS = Object.freeze([
  Object.freeze({
    id: 'potion-xp-15',
    name: 'Poção 1,5x XP',
    multiplier: 1.5,
    charges: 3,
    price: 55,
    xpReward: 15,
    swatch: '#4E7358',
    description: 'Multiplica o XP das próximas 3 metas concluídas por 1,5x.',
  }),
  Object.freeze({
    id: 'potion-xp-20',
    name: 'Poção 2x XP',
    multiplier: 2,
    charges: 3,
    price: 95,
    xpReward: 25,
    swatch: '#C24136',
    description: 'Dobra o XP das próximas 3 metas concluídas (2x).',
  }),
]);

export const ROOM_LAYERS = Object.freeze(
  new Set([
    'roomWall',
    'roomRest',
    'roomSheet',
    'roomWallArt',
    'roomDeskSetup',
    'roomRug',
    'roomFloorExtra',
    'roomPlushie',
    'roomSticker',
    'roomPrank',
  ]),
);

export const LAYER_LABELS = Object.freeze({
  // Avatar
  background: 'Fundo',
  skin: 'Pele',
  eyeColor: 'Olhos',
  hairStyle: 'Corte',
  hairColor: 'Cor do cabelo',
  bangs: 'Franja',
  top: 'Roupa',
  bottom: 'Calça',
  accessory: 'Acessório',
  pet: 'Mascote',
  // Quarto
  roomWall: 'Parede e piso',
  roomRest: 'Cama / Sofá',
  roomSheet: 'Lençol',
  roomWallArt: 'Parede',
  roomDeskSetup: 'Mesa de PC',
  roomRug: 'Tapete',
  roomFloorExtra: 'Academia',
  roomPlushie: 'Pelúcia na cama',
  roomSticker: 'Adesivo',
  roomPrank: 'Console',
});

const VALID_HAIR_GROUPS = new Set(['boy', 'girl', 'unisex']);

export function isRoomLayer(layer) {
  return ROOM_LAYERS.has(layer);
}

function buildItem({
  id,
  layer,
  name,
  price = 0,
  xpReward = null,
  starter = false,
  showInShop = true,
  gender = null,
  unlockLevel = null,
  isPrank = false,
  prankTitle = null,
  prankMessage = null,
}) {
  const isRoom = ROOM_LAYERS.has(layer);
  const asset = isRoom ? ROOM_ASSETS[layer]?.[id] : AVATAR_ASSETS[layer]?.[id];
  const resolvedGender = gender ?? asset?.gender ?? null;
  const resolvedXp = isPrank
    ? 0
    : typeof xpReward === 'number'
      ? xpReward
      : price > 0
        ? Math.min(35, Math.max(10, Math.round(price / 3)))
        : 0;

  return Object.freeze({
    id,
    layer,
    category: isRoom ? 'room' : 'avatar',
    name: name || asset?.label || id,
    price,
    xpReward: resolvedXp,
    starter,
    showInShop,
    swatch: asset?.swatch || '#E8E0D5',
    ...(resolvedGender ? { gender: resolvedGender } : {}),
    ...(typeof unlockLevel === 'number' ? { unlockLevel } : {}),
    ...(isPrank ? { isPrank: true, prankTitle, prankMessage } : {}),
  });
}

export const SHOP_ITEMS = Object.freeze([
  /* ========================================================================
     AVATAR — FUNDOS LEGADOS, PELE, OLHOS, CABELOS, FRANJAS, ROUPAS, PETS
     ======================================================================== */

  buildItem({
    id: 'bg-paper',
    layer: 'background',
    name: 'Quarto creme',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'bg-sage',
    layer: 'background',
    name: 'Janela sálvia',
    price: 45,
    xpReward: 15,
    starter: false,
    showInShop: false,
  }),

  // Tons de pele (3 iniciais grátis + Azul Avatar no LV 35)
  buildItem({
    id: 'skin-light',
    layer: 'skin',
    name: 'Branco',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'skin-warm',
    layer: 'skin',
    name: 'Pardo',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'skin-dark',
    layer: 'skin',
    name: 'Preto',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'skin-avatar-blue',
    layer: 'skin',
    name: 'Azul (Avatar)',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 35,
  }),

  // Cores de olhos (3 grátis + 3 na Loja + Sharingan no LV 18)
  buildItem({
    id: 'eye-black',
    layer: 'eyeColor',
    name: 'Preto',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'eye-blue',
    layer: 'eyeColor',
    name: 'Azul',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'eye-green',
    layer: 'eyeColor',
    name: 'Verde',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'eye-red',
    layer: 'eyeColor',
    name: 'Vermelho rubi',
    price: 40,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'eye-amber',
    layer: 'eyeColor',
    name: 'Âmbar dourado',
    price: 40,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'eye-violet',
    layer: 'eyeColor',
    name: 'Violeta',
    price: 45,
    xpReward: 15,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'eye-sharingan',
    layer: 'eyeColor',
    name: 'Sharingan',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 18,
  }),

  // Cortes de cabelo — Menino (3 iniciais grátis + 3 compráveis)
  buildItem({
    id: 'hair-short',
    layer: 'hairStyle',
    name: 'Curto clássico',
    gender: 'boy',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'hair-parted',
    layer: 'hairStyle',
    name: 'Topete lateral',
    gender: 'boy',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'hair-curly',
    layer: 'hairStyle',
    name: 'Cacheado',
    gender: 'boy',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'hair-mullet',
    layer: 'hairStyle',
    name: 'Mullet',
    gender: 'boy',
    price: 35,
    xpReward: 12,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-buzz',
    layer: 'hairStyle',
    name: 'Buzzcut',
    gender: 'boy',
    price: 30,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-recife',
    layer: 'hairStyle',
    name: 'Trança Recife',
    gender: 'boy',
    price: 40,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),

  // Cortes de cabelo — Menina (3 iniciais grátis + 5 compráveis)
  buildItem({
    id: 'hair-bob',
    layer: 'hairStyle',
    name: 'Chanel curto',
    gender: 'girl',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'hair-long',
    layer: 'hairStyle',
    name: 'Longo solto',
    gender: 'girl',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'hair-ponytail',
    layer: 'hairStyle',
    name: 'Rabo de cavalo',
    gender: 'girl',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'hair-alice-cullen',
    layer: 'hairStyle',
    name: 'Alice (Crepúsculo)',
    gender: 'girl',
    price: 45,
    xpReward: 15,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-wavy',
    layer: 'hairStyle',
    name: 'Ondulado longo',
    gender: 'girl',
    price: 45,
    xpReward: 15,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-pigtails',
    layer: 'hairStyle',
    name: 'Maria-chiquinha',
    gender: 'girl',
    price: 40,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-space-buns',
    layer: 'hairStyle',
    name: 'Space buns',
    gender: 'girl',
    price: 40,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-half-up',
    layer: 'hairStyle',
    name: 'Meio preso',
    gender: 'girl',
    price: 45,
    xpReward: 15,
    starter: false,
    showInShop: true,
  }),

  // Cortes de cabelo — Unissex (4 compráveis)
  buildItem({
    id: 'hair-afro',
    layer: 'hairStyle',
    name: 'Black power',
    gender: 'unisex',
    price: 40,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-dreads',
    layer: 'hairStyle',
    name: 'Dreads',
    gender: 'unisex',
    price: 40,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-bun',
    layer: 'hairStyle',
    name: 'Coque alto',
    gender: 'unisex',
    price: 35,
    xpReward: 12,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-wolf',
    layer: 'hairStyle',
    name: 'Wolf cut',
    gender: 'unisex',
    price: 45,
    xpReward: 15,
    starter: false,
    showInShop: true,
  }),

  // Cores de cabelo (3 grátis + 4 na Loja + Verde c/ mecha preta no LV 25)
  buildItem({
    id: 'hair-brown',
    layer: 'hairColor',
    name: 'Castanho',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'hair-auburn',
    layer: 'hairColor',
    name: 'Ruivo',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'hair-blonde',
    layer: 'hairColor',
    name: 'Loiro',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'hair-alice-red',
    layer: 'hairColor',
    name: 'Vermelho cereja (Alice)',
    price: 10,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-black-red',
    layer: 'hairColor',
    name: 'Preto c/ mechas vermelhas',
    price: 40,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-leopard',
    layer: 'hairColor',
    name: 'Oncinha',
    price: 45,
    xpReward: 15,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-neon-mix',
    layer: 'hairColor',
    name: 'Coloridinho',
    price: 45,
    xpReward: 15,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'hair-green-black',
    layer: 'hairColor',
    name: 'Verde c/ mecha preta',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 25,
  }),

  // Franjas (todas gratuitas)
  buildItem({
    id: 'bangs-none',
    layer: 'bangs',
    name: 'Sem franja',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'bangs-straight',
    layer: 'bangs',
    name: 'Reta',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'bangs-curtain',
    layer: 'bangs',
    name: 'Cortininha',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'bangs-micro',
    layer: 'bangs',
    name: 'Micro-franja',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'bangs-side',
    layer: 'bangs',
    name: 'Lateral',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'bangs-messy',
    layer: 'bangs',
    name: 'Desfiada',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'bangs-swept',
    layer: 'bangs',
    name: 'Caída de lado',
    price: 0,
    starter: true,
    showInShop: false,
  }),

  // Roupas
  buildItem({
    id: 'top-basic',
    layer: 'top',
    name: 'Camiseta básica',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'top-striped',
    layer: 'top',
    name: 'Camisa listrada P&B',
    price: 45,
    xpReward: 15,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'top-red',
    layer: 'top',
    name: 'Moletom lacre',
    price: 50,
    xpReward: 16,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'top-slate',
    layer: 'top',
    name: 'Camisa ardósia',
    price: 60,
    xpReward: 18,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'top-vasco',
    layer: 'top',
    name: 'Camisa do Vasco',
    price: 1,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'top-lgbt',
    layer: 'top',
    name: 'Camiseta Orgulho',
    price: 67,
    xpReward: 22,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'top-letterboxd',
    layer: 'top',
    name: 'Camisa Letterboxd',
    price: 65,
    xpReward: 20,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'top-math',
    layer: 'top',
    name: 'Camisa Fórmulas Matemáticas',
    price: 65,
    xpReward: 20,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'top-scarlet',
    layer: 'top',
    name: 'Moletom Scarlet',
    price: 5000,
    xpReward: 35,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'top-playstation',
    layer: 'top',
    name: 'Moletom PlayStation',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 15,
  }),
  buildItem({
    id: 'top-tung-sahur',
    layer: 'top',
    name: 'Traje Tung Tung Sahur',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 50,
  }),

  // Parte de baixo
  buildItem({
    id: 'bottom-slate',
    layer: 'bottom',
    name: 'Calça ardósia',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'bottom-cargo',
    layer: 'bottom',
    name: 'Calça cargo',
    price: 30,
    xpReward: 12,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'bottom-shorts',
    layer: 'bottom',
    name: 'Bermudão largo',
    price: 30,
    xpReward: 12,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'bottom-skirt',
    layer: 'bottom',
    name: 'Saia',
    price: 30,
    xpReward: 12,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'bottom-neon-green',
    layer: 'bottom',
    name: 'Calça Verde Neon',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 30,
  }),
  buildItem({
    id: 'bottom-tung-sahur',
    layer: 'bottom',
    name: 'Calça + Sapato Tung Tung Sahur',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 50,
  }),

  // Acessórios combináveis (múltipla escolha!)
  buildItem({
    id: 'acc-headphones',
    layer: 'accessory',
    name: 'Fone retrô',
    price: 35,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-potter-glasses',
    layer: 'accessory',
    name: 'Óculos Harry Potter',
    price: 45,
    xpReward: 16,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-omnitrix',
    layer: 'accessory',
    name: 'Omnitrix',
    price: 55,
    xpReward: 18,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-ring',
    layer: 'accessory',
    name: 'Anel',
    price: 25,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-cross-earrings',
    layer: 'accessory',
    name: 'Brincos de cruzinha',
    price: 30,
    xpReward: 12,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-skull-mask',
    layer: 'accessory',
    name: 'Máscara de caveira',
    price: 45,
    xpReward: 16,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-rat-chain',
    layer: 'accessory',
    name: 'Correntinha de rato',
    price: 35,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-neymar-strip',
    layer: 'accessory',
    name: 'Respire Bem do Neymar',
    price: 20,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-star-clip',
    layer: 'accessory',
    name: 'Presilha de estrelinha',
    price: 25,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-cap',
    layer: 'accessory',
    name: 'Boné virado',
    price: 40,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-sunglasses',
    layer: 'accessory',
    name: 'Óculos Escuros',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 50,
  }),
  buildItem({
    id: 'acc-hollow-knight',
    layer: 'accessory',
    name: 'Máscara Hollow Knight',
    price: 55,
    xpReward: 18,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-hornet',
    layer: 'accessory',
    name: 'Máscara da Hornet',
    price: 55,
    xpReward: 18,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'acc-delphox-wand',
    layer: 'accessory',
    name: 'Varinha de Delphox',
    price: 20,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),

  // Mascotes
  buildItem({
    id: 'pet-orelha',
    layer: 'pet',
    name: 'Cachorro Orelha',
    price: 70,
    xpReward: 25,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'pet-pantera',
    layer: 'pet',
    name: 'Pantera',
    price: 65,
    xpReward: 22,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'pet-recife-rat',
    layer: 'pet',
    name: 'Rato de Recife',
    price: 60,
    xpReward: 20,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'pet-unicorn',
    layer: 'pet',
    name: 'Unicórnio',
    price: 85,
    xpReward: 30,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'pet-nyan',
    layer: 'pet',
    name: 'Nyan Cat',
    price: 90,
    xpReward: 30,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'pet-guinea-pig',
    layer: 'pet',
    name: 'Porquinho-da-Índia',
    price: 55,
    xpReward: 20,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'pet-haku',
    layer: 'pet',
    name: 'Dragão Haku (Chihiro)',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 45,
  }),

  /* ========================================================================
     QUARTO — PAREDES, CAMA/SOFÁ/PUFF, LENÇÓIS, QUADROS, MESA, TAPETE, ETC.
     ======================================================================== */

  buildItem({
    id: 'wall-cream',
    layer: 'roomWall',
    name: 'Quarto creme',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'wall-sage',
    layer: 'roomWall',
    name: 'Quarto sálvia',
    price: 45,
    xpReward: 15,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'wall-night',
    layer: 'roomWall',
    name: 'Quarto noturno',
    price: 55,
    xpReward: 18,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'wall-brick',
    layer: 'roomWall',
    name: 'Tijolinho retrô',
    price: 55,
    xpReward: 18,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'wall-forest',
    layer: 'roomWall',
    name: 'Quarto Floresta',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 40,
  }),

  buildItem({
    id: 'rest-bed',
    layer: 'roomRest',
    name: 'Cama clássica',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'rest-sofa',
    layer: 'roomRest',
    name: 'Sofá aconchegante',
    price: 65,
    xpReward: 20,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'rest-puff',
    layer: 'roomRest',
    name: 'Puff gigante',
    price: 50,
    xpReward: 16,
    starter: false,
    showInShop: true,
  }),

  buildItem({
    id: 'sheet-blue',
    layer: 'roomSheet',
    name: 'Lençol azul',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'sheet-red',
    layer: 'roomSheet',
    name: 'Lençol vermelho',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'sheet-green',
    layer: 'roomSheet',
    name: 'Lençol verde',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'sheet-planet-her',
    layer: 'roomSheet',
    name: 'Lençol Planet Her',
    price: 70,
    xpReward: 25,
    starter: false,
    showInShop: true,
  }),

  buildItem({
    id: 'art-minimal',
    layer: 'roomWallArt',
    name: 'Quadro Minecraft',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'art-castlevania',
    layer: 'roomWallArt',
    name: 'Quadro Castlevania',
    price: 55,
    xpReward: 18,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'art-elden-ring',
    layer: 'roomWallArt',
    name: 'Quadro Elden Ring',
    price: 55,
    xpReward: 18,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'art-one-ring',
    layer: 'roomWallArt',
    name: 'Quadro O Um Anel',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 20,
  }),
  buildItem({
    id: 'art-guitar',
    layer: 'roomWallArt',
    name: 'Guitarra na parede',
    price: 60,
    xpReward: 20,
    starter: false,
    showInShop: true,
  }),

  buildItem({
    id: 'desk-empty',
    layer: 'roomDeskSetup',
    name: 'Mesa vazia',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'desk-pc',
    layer: 'roomDeskSetup',
    name: 'PC + Monitor',
    price: 85,
    xpReward: 28,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'desk-pc-switch',
    layer: 'roomDeskSetup',
    name: 'PC + Nintendo Switch',
    price: 110,
    xpReward: 35,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'desk-diary',
    layer: 'roomDeskSetup',
    name: 'Diário',
    price: 10,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'desk-notebook',
    layer: 'roomDeskSetup',
    name: 'Notebook',
    price: 110,
    xpReward: 35,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'desk-vanity-l',
    layer: 'roomDeskSetup',
    name: 'Penteadeira em L (leleca)',
    price: 0,
    starter: false,
    showInShop: false,
  }),

  // Pegadinha da Loja
  buildItem({
    id: 'prank-xbox-one',
    layer: 'roomPrank',
    name: 'Xbox One',
    price: 10,
    xpReward: 0,
    starter: false,
    showInShop: true,
    isPrank: true,
    prankTitle: 'Calma aí, campeão...',
    prankMessage: 'Por que você iria comprar essa merda? Nem tem jogo pra rodar mais.',
  }),

  buildItem({
    id: 'rug-none',
    layer: 'roomRug',
    name: 'Sem tapete',
    price: 0,
    starter: true,
    showInShop: false,
  }),
  buildItem({
    id: 'rug-cream',
    layer: 'roomRug',
    name: 'Tapete creme',
    price: 30,
    xpReward: 12,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'rug-terracotta',
    layer: 'roomRug',
    name: 'Tapete terracota',
    price: 35,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'rug-checker',
    layer: 'roomRug',
    name: 'Tapete xadrez',
    price: 40,
    xpReward: 15,
    starter: false,
    showInShop: true,
  }),

  buildItem({
    id: 'extra-dumbbells',
    layer: 'roomFloorExtra',
    name: 'Halteres de academia',
    price: 20,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),

  buildItem({
    id: 'plush-pikachu-garchomp',
    layer: 'roomPlushie',
    name: 'Pikachu de Garchomp',
    price: 45,
    xpReward: 16,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'plush-gengar',
    layer: 'roomPlushie',
    name: 'Pelúcia Gengar',
    price: 45,
    xpReward: 16,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'plush-pepper',
    layer: 'roomPlushie',
    name: 'Pelúcia de Pimenta',
    price: 40,
    xpReward: 14,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'plush-sylveon',
    layer: 'roomPlushie',
    name: 'Pelúcia Sylveon',
    price: 50,
    xpReward: 16,
    starter: false,
    showInShop: true,
  }),

  buildItem({
    id: 'sticker-acdc',
    layer: 'roomSticker',
    name: 'Adesivo AC/DC',
    price: 20,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'sticker-pokeball',
    layer: 'roomSticker',
    name: 'Adesivo Pokébola',
    price: 20,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'sticker-xbox',
    layer: 'roomSticker',
    name: 'Adesivo Xbox',
    price: 20,
    xpReward: 10,
    starter: false,
    showInShop: true,
  }),
  buildItem({
    id: 'sticker-67',
    layer: 'roomSticker',
    name: 'Adesivo 67 (Six Seven)',
    price: 0,
    starter: false,
    showInShop: false,
    unlockLevel: 7,
  }),
]);

const STARTER_ITEM_IDS = Object.freeze(
  SHOP_ITEMS.filter((item) => item.starter).map((item) => item.id),
);

export function getItemById(itemId) {
  return SHOP_ITEMS.find((item) => item.id === itemId) || null;
}

export function getPotionById(potionId) {
  return XP_POTIONS.find((potion) => potion.id === potionId) || null;
}

export function getVisibleShopItems(category = 'all') {
  return SHOP_ITEMS.filter((item) => {
    if (item.showInShop !== true) return false;
    if (category === 'avatar') return item.category === 'avatar';
    if (category === 'room') return item.category === 'room';
    return true;
  });
}

export function getStarterItemIds() {
  return [...STARTER_ITEM_IDS];
}

export function getAllUnlockableItemIds() {
  return SHOP_ITEMS.filter((item) => !item.isPrank).map((item) => item.id);
}

export function getItemsByLayer(layer) {
  return SHOP_ITEMS.filter((item) => item.layer === layer);
}

export function getHairStyleItemsByGender(gender = 'boy') {
  const safeGender = VALID_HAIR_GROUPS.has(gender) ? gender : 'boy';
  return SHOP_ITEMS.filter(
    (item) => item.layer === 'hairStyle' && item.gender === safeGender,
  );
}

export function getDefaultHairStyleForGender(gender = 'boy') {
  if (gender === 'girl') return 'hair-bob';
  if (gender === 'unisex') return 'hair-afro';
  return 'hair-short';
}
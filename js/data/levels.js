/**
 * VetorCloud — js/data/levels.js
 * Tabela oficial de recompensas de subida de nível (LV 02 ao LV 50).
 * Alterna moedas (pares) e bônus XP / poções / escudos (ímpares) + marcos exclusivos.
 */

export const MAX_REWARD_LEVEL = 50;

const SPECIAL_LEVEL_REWARDS = Object.freeze({
  2: {
    coins: 50,
    subtitle: 'Primeiro passo dado! Toma 50 moedas pra começar a explorar a Loja.',
  },
  3: {
    shields: 1,
    subtitle: 'Você ganhou +1 Escudo de Ofensiva pra proteger sua sequência.',
  },
  4: {
    subtitle: 'Subiu para o Nível 04! Continue no ritmo.',
  },
  5: {
    subtitle: 'Nível 05 alcançado! Metade do caminho pro primeiro grande marco.',
  },
  6: {
    coins: 30,
    subtitle: 'Mais 30 moedas na conta. E já prepara o coração pro próximo nível...',
  },
  7: {
    eyebrow: 'SAIU DO 6 PRO 7?!',
    title: 'SAIU DO 6 pro 7? ADESIVO DO SIX SEVEN!!!!',
    subtitle: 'Você desbloqueou o Adesivo 67 em alta definição e +67 moedas! Cole na porta do guarda-roupa na aba Quarto pra liberar o título secreto.',
    coins: 67,
    itemIds: ['sticker-67'],
  },
  8: {
    subtitle: 'Subiu para o Nível 08! Falta pouco pro Nível 10.',
  },
  9: {
    subtitle: 'Nível 09! Mais um passo e vem recompensa pesada.',
  },
  10: {
    eyebrow: 'MARCO LV 10',
    title: 'Nível 10 — DEZ vezes EU!',
    subtitle: 'Você chegou ao Nível 10! Ganhou +100 moedas e desbloqueou o título "DEZ vezes EU" na aba Avatar.',
    coins: 100,
    titleIds: ['title-dez-vezes-eu'],
  },
  14: {
    eyebrow: 'MARCO LV 14',
    title: 'Nível 14 — Fortin!',
    subtitle: 'Ganhou +65 moedas e o título "que tu arrumou pra tu fortin!!" na aba Avatar.',
    coins: 65,
    titleIds: ['title-fortin'],
  },
  15: {
    eyebrow: 'MARCO LV 15',
    title: 'Nível 15 — Moletom PlayStation!',
    subtitle: 'Desbloqueou o Moletom PlayStation clássico, +80 XP bônus e uma Poção 1,5x XP!',
    xp: 80,
    potionId: 'potion-xp-15',
    itemIds: ['top-playstation'],
  },
  18: {
    eyebrow: 'MARCO LV 18',
    title: 'Nível 18 — Sharingan Despertado!',
    subtitle: 'Você despertou os Olhos Sharingan (equipe na aba Avatar) e ganhou +60 moedas.',
    coins: 60,
    itemIds: ['eye-sharingan'],
  },
  20: {
    eyebrow: 'MARCO LV 20',
    title: 'Nível 20 — Um Anel para a todos governar!',
    subtitle: 'Ganhou o Quadro O Um Anel para a parede do Quarto, +120 moedas e +1 Escudo.',
    coins: 120,
    shields: 1,
    itemIds: ['art-one-ring'],
  },
  25: {
    eyebrow: 'MARCO LV 25',
    title: 'Nível 25 — Meio caminho pro 50!',
    subtitle: 'Desbloqueou a cor de cabelo Verde c/ mecha preta, +120 XP bônus e uma Poção 2x XP!',
    xp: 120,
    potionId: 'potion-xp-20',
    itemIds: ['hair-green-black'],
  },
  30: {
    eyebrow: 'MARCO LV 30',
    title: 'Nível 30 — RESTART!',
    subtitle: 'Desbloqueou a Calça Verde Neon, o título "RESTART", +150 moedas e +1 Escudo!',
    coins: 150,
    shields: 1,
    itemIds: ['bottom-neon-green'],
    titleIds: ['title-restart'],
  },
  35: {
    eyebrow: 'MARCO LV 35',
    title: 'Nível 35 — Bem-vindo a Pandora!',
    subtitle: 'Desbloqueou o tom de pele Azul (Avatar), +160 XP bônus e uma Poção 2x XP!',
    xp: 160,
    potionId: 'potion-xp-20',
    itemIds: ['skin-avatar-blue'],
  },
  40: {
    eyebrow: 'MARCO LV 40',
    title: 'Nível 40 — Over the Garden Wall!',
    subtitle: 'Desbloqueou o tema de Quarto Floresta, o título "Over the Garden Wall", +180 moedas e +1 Escudo!',
    coins: 180,
    shields: 1,
    itemIds: ['wall-forest'],
    titleIds: ['title-otgw'],
  },
  45: {
    eyebrow: 'MARCO LV 45',
    title: 'Nível 45 — O Espírito do Rio!',
    subtitle: 'Desbloqueou o mascote raro Dragão Haku (Viagem de Chihiro), +220 XP bônus e uma Poção 2x XP!',
    xp: 220,
    potionId: 'potion-xp-20',
    itemIds: ['pet-haku'],
  },
  50: {
    eyebrow: 'MARCO LENDÁRIO LV 50',
    title: 'NÍVEL 50 — O MAIS FODA!',
    subtitle: 'Você zerou a jornada! Ganhou 50.000 moedas, o Combo Tung Tung Sahur completo, Óculos Escuros, 2 Escudos, Poção 2x XP e o título "O MAIS FODA"!',
    coins: 50000,
    shields: 2,
    potionId: 'potion-xp-20',
    itemIds: ['top-tung-sahur', 'bottom-tung-sahur', 'acc-sunglasses'],
    titleIds: ['title-mais-foda'],
  },
});

const POTION_15_ODD_LEVELS = new Set([13, 21, 29, 37, 47]);
const SHIELD_ODD_LEVELS = new Set([17, 23, 31, 41]);

function buildLevelReward(level) {
  const safeLevel = Math.floor(Number(level) || 0);
  if (safeLevel < 2) return null;

  const special = SPECIAL_LEVEL_REWARDS[safeLevel];
  if (special) {
    return Object.freeze({
      level: safeLevel,
      eyebrow: special.eyebrow || `SUBIU DE NÍVEL · LV ${String(safeLevel).padStart(2, '0')}`,
      title: special.title || `Nível ${String(safeLevel).padStart(2, '0')} alcançado!`,
      subtitle: special.subtitle || 'Continue nesse ritmo leve!',
      coins: special.coins || 0,
      xp: special.xp || 0,
      shields: special.shields || 0,
      potionId: special.potionId || null,
      itemIds: Object.freeze([...(special.itemIds || [])]),
      titleIds: Object.freeze([...(special.titleIds || [])]),
    });
  }

  // Níveis acima do 50: só celebração limpa
  if (safeLevel > MAX_REWARD_LEVEL) {
    return Object.freeze({
      level: safeLevel,
      eyebrow: `SUBIU DE NÍVEL · LV ${String(safeLevel).padStart(2, '0')}`,
      title: `Nível ${String(safeLevel).padStart(2, '0')} alcançado!`,
      subtitle: 'Você já passou do nível máximo planejado — lenda viva!',
      coins: 0,
      xp: 0,
      shields: 0,
      potionId: null,
      itemIds: Object.freeze([]),
      titleIds: Object.freeze([]),
    });
  }

  // Níveis pares (12, 16, 22, 24, ...): Moedas progressivas
  if (safeLevel % 2 === 0) {
    const coins = 30 + Math.floor(safeLevel / 2) * 5;
    return Object.freeze({
      level: safeLevel,
      eyebrow: `SUBIU DE NÍVEL · LV ${String(safeLevel).padStart(2, '0')}`,
      title: `Nível ${String(safeLevel).padStart(2, '0')} alcançado!`,
      subtitle: `Você ganhou +${coins} moedas para gastar na Loja.`,
      coins,
      xp: 0,
      shields: 0,
      potionId: null,
      itemIds: Object.freeze([]),
      titleIds: Object.freeze([]),
    });
  }

  // Níveis ímpares (11, 13, 17, 19, ...): Bônus XP (+ Poção 1,5x ou Escudo em marcos)
  const xp = 35 + Math.floor((safeLevel - 11) / 2) * 10;
  const potionId = POTION_15_ODD_LEVELS.has(safeLevel) ? 'potion-xp-15' : null;
  const shields = SHIELD_ODD_LEVELS.has(safeLevel) ? 1 : 0;

  let subtitle = `Você ganhou +${xp} XP de bônus para embalar o próximo nível!`;
  if (potionId) {
    subtitle = `Você ganhou +${xp} XP de bônus e uma Poção 1,5x XP grátis!`;
  } else if (shields > 0) {
    subtitle = `Você ganhou +${xp} XP de bônus e +1 Escudo de Ofensiva!`;
  }

  return Object.freeze({
    level: safeLevel,
    eyebrow: `SUBIU DE NÍVEL · LV ${String(safeLevel).padStart(2, '0')}`,
    title: `Nível ${String(safeLevel).padStart(2, '0')} alcançado!`,
    subtitle,
    coins: 0,
    xp,
    shields,
    potionId,
    itemIds: Object.freeze([]),
    titleIds: Object.freeze([]),
  });
}

export const LEVEL_REWARDS = Object.freeze(
  Object.fromEntries(
    Array.from({ length: MAX_REWARD_LEVEL - 1 }, (_, idx) => {
      const lvl = idx + 2;
      return [lvl, buildLevelReward(lvl)];
    }),
  ),
);

export function getLevelReward(level) {
  const safeLevel = Math.floor(Number(level) || 0);
  if (safeLevel < 2) return null;
  return LEVEL_REWARDS[safeLevel] || buildLevelReward(safeLevel);
}

/**
 * VetorCloud — js/logic/economy.js
 * Regras puras de XP, níveis progressivos (LV 1 ao 50), moedas, loja,
 * escudos, poções de XP, equipamento (Avatar + acessórios combináveis + Quarto),
 * títulos e códigos (Schema v7+).
 */

import {
  SHIELD_PRODUCT,
  getAllUnlockableItemIds,
  getItemById,
  getPotionById,
} from '../data/items.js';
import { getPromoCode, normalizePromoCode } from '../data/codes.js';
import { MAX_REWARD_LEVEL, getLevelReward } from '../data/levels.js';
import { getAllTitles, getTitleById } from '../data/titles.js';

export const XP_BASE_LEVEL = 100;
export const XP_STEP_PER_LEVEL = 25;
export const MAX_XP = 10_000_000;

export const TASK_REWARDS = Object.freeze({
  small: Object.freeze({ xp: 10, coins: 5, label: '5 min' }),
  medium: Object.freeze({ xp: 25, coins: 12, label: '20 min' }),
  large: Object.freeze({ xp: 50, coins: 25, label: 'Meta do dia' }),
  weekly: Object.freeze({ xp: 100, coins: 50, label: 'Meta da semana' }),
});

export const VALID_LAYERS = Object.freeze(
  new Set([
    'background',
    'skin',
    'eyeColor',
    'hairStyle',
    'hairColor',
    'bangs',
    'top',
    'bottom',
    'accessory',
    'pet',
  ]),
);

const VALID_ROOM_SINGLE_LAYERS = Object.freeze(
  new Set([
    'roomWall',
    'roomRest',
    'roomSheet',
    'roomWallArt',
    'roomDeskSetup',
    'roomRug',
    'roomFloorExtra',
  ]),
);

const ROOM_COLLECTION_FIELD_BY_LAYER = Object.freeze({
  roomPlushie: 'plushies',
  roomSticker: 'stickers',
});

const SECRET_PROMO_CODES = Object.freeze({
  LELECA: Object.freeze({
    code: 'LELECA',
    title: 'Cantinho da Leleca',
    label: 'Cantinho da Leleca',
    description:
      'Liberou a Penteadeira em L (com espelho, maquiagem, diário e notebook) e a estante clicável para seus livros de 2027.',
    unlockBookshelf: true,
    rewards: Object.freeze({
      coins: 0,
      shields: 0,
      xp: 0,
      itemIds: ['desk-vanity-l'],
    }),
  }),
});

function cloneState(state) {
  if (typeof structuredClone === 'function') {
    return structuredClone(state);
  }
  return JSON.parse(JSON.stringify(state));
}

function toSafeInt(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.floor(num);
}

function addSpentCoins(nextState, amount) {
  const spent = toSafeInt(amount, 0);
  if (!nextState.stats || typeof nextState.stats !== 'object') {
    nextState.stats = { totalCoinsSpent: 0 };
  }
  nextState.stats.totalCoinsSpent = toSafeInt(nextState.stats.totalCoinsSpent, 0) + spent;
}

function applyPotionGrant(nextState, potion) {
  if (!potion) return null;
  const currentBoost = nextState.inventory?.xpBoost || null;

  if (currentBoost && currentBoost.remaining > 0) {
    const nextMultiplier = Math.max(Number(currentBoost.multiplier) || 1, potion.multiplier);
    nextState.inventory.xpBoost = {
      potionId: nextMultiplier >= 2 ? 'potion-xp-20' : potion.id,
      multiplier: nextMultiplier,
      remaining: toSafeInt(currentBoost.remaining, 0) + potion.charges,
    };
  } else {
    nextState.inventory.xpBoost = {
      potionId: potion.id,
      multiplier: potion.multiplier,
      remaining: potion.charges,
    };
  }

  return nextState.inventory.xpBoost;
}

/**
 * Devolve recompensa e rótulo para um peso de tarefa.
 */
export function getTaskReward(weight) {
  return TASK_REWARDS[weight] || TASK_REWARDS.medium;
}

/**
 * XP necessário para concluir `level` e avançar para `level + 1`.
 * LV 01: 100 · LV 02: 125 · LV 03: 150 ...
 */
export function getXpForLevel(level) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  return XP_BASE_LEVEL + (safeLevel - 1) * XP_STEP_PER_LEVEL;
}

/**
 * XP acumulado exato para atingir `targetLevel`.
 */
export function getXpTotalForLevel(targetLevel) {
  const safeTarget = Math.max(1, Math.floor(Number(targetLevel) || 1));
  let total = 0;
  for (let lvl = 1; lvl < safeTarget; lvl += 1) {
    total += getXpForLevel(lvl);
  }
  return Math.min(total, MAX_XP);
}

/**
 * Calcula nível e progresso da barra sempre a partir do XP total.
 */
export function getLevelInfo(totalXp) {
  const safeXp = Math.min(toSafeInt(totalXp), MAX_XP);
  let level = 1;
  let remainingXp = safeXp;
  let xpForNextLevel = getXpForLevel(level);

  while (remainingXp >= xpForNextLevel) {
    remainingXp -= xpForNextLevel;
    level += 1;
    xpForNextLevel = getXpForLevel(level);
  }

  const percent = Math.floor((remainingXp / xpForNextLevel) * 100);

  return {
    totalXp: safeXp,
    level,
    xpInLevel: remainingXp,
    xpForNextLevel,
    percent,
    xpRemaining: xpForNextLevel - remainingXp,
  };
}

/**
 * Concede XP (com suporte opcional a multiplicador de Poção de XP) e moedas
 * ao concluir uma tarefa, respeitando o quanto ela ainda retém (anti-farm).
 */
export function grantTaskReward(profile, task, multiplierOrOptions = 1) {
  const reward = getTaskReward(task?.weight);
  const currentXp = toSafeInt(profile?.xp);
  const currentCoins = toSafeInt(profile?.coins);
  const heldXp = toSafeInt(task?.heldXp);
  const heldCoins = toSafeInt(task?.heldCoins);

  const rawMult =
    typeof multiplierOrOptions === 'object' && multiplierOrOptions !== null
      ? Number(multiplierOrOptions.multiplier)
      : Number(multiplierOrOptions);
  const multiplier = Number.isFinite(rawMult) && rawMult > 1 ? rawMult : 1;

  const targetXp = heldXp === 0 ? Math.round(reward.xp * multiplier) : reward.xp;
  const xpDelta = Math.max(0, targetXp - heldXp);
  const coinsDelta = Math.max(0, reward.coins - heldCoins);

  return {
    profile: {
      ...profile,
      xp: Math.min(currentXp + xpDelta, MAX_XP),
      coins: currentCoins + coinsDelta,
    },
    heldXp: heldXp + xpDelta,
    heldCoins: heldCoins + coinsDelta,
    xpDelta,
    coinsDelta,
    boostApplied: heldXp === 0 && multiplier > 1 && xpDelta > 0,
    boostMultiplier: multiplier,
  };
}

/**
 * Reverte XP e moedas ao desfazer conclusão, sem deixar saldo negativo.
 */
export function revokeTaskReward(profile, task) {
  const safeXp = toSafeInt(profile?.xp);
  const safeCoins = toSafeInt(profile?.coins);
  const heldXp = toSafeInt(task?.heldXp);
  const heldCoins = toSafeInt(task?.heldCoins);

  const xpDebit = Math.min(safeXp, heldXp);
  const coinsDebit = Math.min(safeCoins, heldCoins);

  return {
    profile: {
      ...profile,
      xp: safeXp - xpDebit,
      coins: safeCoins - coinsDebit,
    },
    heldXp: heldXp - xpDebit,
    heldCoins: heldCoins - coinsDebit,
    xpDebit,
    coinsDebit,
  };
}

/**
 * Compra um item cosmético da loja (Avatar ou Quarto).
 * Itens pegadinha (isPrank) não descontam moedas e devolvem reason: 'prank_item'.
 */
export function buyItem(state, itemId) {
  const item = getItemById(itemId);
  if (!item) {
    return { ok: false, reason: 'item_not_found', state };
  }

  if (item.isPrank) {
    return { ok: false, reason: 'prank_item', item, state };
  }

  if (item.showInShop !== true) {
    return { ok: false, reason: 'not_for_sale', state };
  }

  const ownedList = Array.isArray(state.inventory?.ownedItems)
    ? state.inventory.ownedItems
    : [];
  if (ownedList.includes(item.id)) {
    return { ok: false, reason: 'already_owned', state };
  }

  const currentCoins = toSafeInt(state.profile?.coins);
  const price = toSafeInt(item.price);
  if (currentCoins < price) {
    return {
      ok: false,
      reason: 'insufficient_coins',
      missing: price - currentCoins,
      state,
    };
  }

  const currentXp = toSafeInt(state.profile?.xp);
  const xpReward = toSafeInt(item.xpReward, 0);
  const nextXp = Math.min(currentXp + xpReward, MAX_XP);
  const xpGained = nextXp - currentXp;
  const prevLevel = getLevelInfo(currentXp).level;
  const nextLevel = getLevelInfo(nextXp).level;

  const nextState = cloneState(state);
  nextState.profile.coins = currentCoins - price;
  nextState.profile.xp = nextXp;
  nextState.inventory.ownedItems = [...new Set([...ownedList, item.id])];
  addSpentCoins(nextState, price);

  return {
    ok: true,
    state: nextState,
    item,
    price,
    balance: nextState.profile.coins,
    xpGained,
    prevLevel,
    nextLevel,
    leveledUp: nextLevel > prevLevel,
    autoEquipped: false,
  };
}

/**
 * Liga/desliga um acessório possuído na lista de múltipla escolha `equipped.accessories`.
 */
export function toggleAccessory(state, itemId) {
  const item = getItemById(itemId);
  if (!item || item.layer !== 'accessory') {
    return { ok: false, reason: 'item_not_found', state };
  }

  const ownedList = Array.isArray(state.inventory?.ownedItems)
    ? state.inventory.ownedItems
    : [];
  if (!ownedList.includes(item.id)) {
    return { ok: false, reason: 'not_owned', state };
  }

  const currentList = Array.isArray(state.inventory?.equipped?.accessories)
    ? state.inventory.equipped.accessories
    : [];
  const isCurrentlyActive = currentList.includes(item.id);

  const nextState = cloneState(state);
  nextState.inventory.equipped.accessories = isCurrentlyActive
    ? currentList.filter((id) => id !== item.id)
    : [...currentList, item.id];

  return {
    ok: true,
    active: !isCurrentlyActive,
    changed: true,
    state: nextState,
    item,
  };
}

/**
 * Remove todos os acessórios equipados de uma vez.
 */
export function clearAccessories(state) {
  const currentList = Array.isArray(state.inventory?.equipped?.accessories)
    ? state.inventory.equipped.accessories
    : [];
  const changed = currentList.length > 0;
  const nextState = cloneState(state);
  nextState.inventory.equipped.accessories = [];
  return { ok: true, changed, state: nextState, item: null };
}

/**
 * Equipa um item do Avatar já possuído.
 * Para `accessory`, encaminha para o sistema combinável (múltipla escolha).
 * Aceita null/vazio para remover `pet` ou limpar todos os `accessory`.
 */
export function equipItem(state, layer, itemId) {
  if (!VALID_LAYERS.has(layer)) {
    return { ok: false, reason: 'invalid_layer', state };
  }

  if (layer === 'accessory') {
    if (itemId === null || itemId === undefined || itemId === '') {
      return clearAccessories(state);
    }
    return toggleAccessory(state, itemId);
  }

  if (itemId === null || itemId === undefined || itemId === '') {
    if (layer !== 'pet') {
      return { ok: false, reason: 'unequippable_layer', state };
    }

    const changed = state.inventory?.equipped?.pet !== null;
    const nextState = cloneState(state);
    nextState.inventory.equipped.pet = null;
    return { ok: true, changed, state: nextState, item: null };
  }

  const item = getItemById(itemId);
  if (!item) {
    return { ok: false, reason: 'item_not_found', state };
  }

  if (item.layer !== layer) {
    return { ok: false, reason: 'layer_mismatch', state };
  }

  const ownedList = Array.isArray(state.inventory?.ownedItems)
    ? state.inventory.ownedItems
    : [];
  if (!ownedList.includes(item.id)) {
    return { ok: false, reason: 'not_owned', state };
  }

  const changed = state.inventory?.equipped?.[layer] !== item.id;
  const nextState = cloneState(state);
  nextState.inventory.equipped[layer] = item.id;

  return { ok: true, changed, state: nextState, item };
}

/**
 * Equipa um item de escolha única do Quarto.
 */
export function equipRoomItem(state, layer, itemId) {
  if (!VALID_ROOM_SINGLE_LAYERS.has(layer)) {
    return { ok: false, reason: 'invalid_room_layer', state };
  }

  if (itemId === null || itemId === undefined || itemId === '') {
    if (layer !== 'roomFloorExtra') {
      return { ok: false, reason: 'unequippable_room_layer', state };
    }

    const changed = state.inventory?.room?.roomFloorExtra !== null;
    const nextState = cloneState(state);
    nextState.inventory.room.roomFloorExtra = null;
    return { ok: true, changed, state: nextState, item: null };
  }

  const item = getItemById(itemId);
  if (!item) {
    return { ok: false, reason: 'item_not_found', state };
  }

  if (item.layer !== layer) {
    return { ok: false, reason: 'layer_mismatch', state };
  }

  const ownedList = Array.isArray(state.inventory?.ownedItems)
    ? state.inventory.ownedItems
    : [];
  if (!ownedList.includes(item.id)) {
    return { ok: false, reason: 'not_owned', state };
  }

  const changed = state.inventory?.room?.[layer] !== item.id;
  const nextState = cloneState(state);
  nextState.inventory.room[layer] = item.id;

  return { ok: true, changed, state: nextState, item };
}

/**
 * Liga/desliga um item de múltipla escolha do Quarto (pelúcias ou adesivos).
 */
export function toggleRoomCollectionItem(state, layer, itemId) {
  const field = ROOM_COLLECTION_FIELD_BY_LAYER[layer];
  if (!field) {
    return { ok: false, reason: 'invalid_collection_layer', state };
  }

  const item = getItemById(itemId);
  if (!item || item.layer !== layer) {
    return { ok: false, reason: 'item_not_found', state };
  }

  const ownedList = Array.isArray(state.inventory?.ownedItems)
    ? state.inventory.ownedItems
    : [];
  if (!ownedList.includes(item.id)) {
    return { ok: false, reason: 'not_owned', state };
  }

  const currentList = Array.isArray(state.inventory?.room?.[field])
    ? state.inventory.room[field]
    : [];
  const isCurrentlyActive = currentList.includes(item.id);

  const nextState = cloneState(state);
  nextState.inventory.room[field] = isCurrentlyActive
    ? currentList.filter((id) => id !== item.id)
    : [...currentList, item.id];

  return {
    ok: true,
    active: !isCurrentlyActive,
    state: nextState,
    item,
  };
}

/**
 * Compra 1 Escudo de Ofensiva respeitando o teto da loja (2/2) + concede XP.
 */
export function buyShield(state) {
  const currentShields = toSafeInt(state.inventory?.shields);
  if (currentShields >= SHIELD_PRODUCT.maxQuantity) {
    return { ok: false, reason: 'max_shields', state };
  }

  const currentCoins = toSafeInt(state.profile?.coins);
  const price = toSafeInt(SHIELD_PRODUCT.price);
  if (currentCoins < price) {
    return {
      ok: false,
      reason: 'insufficient_coins',
      missing: price - currentCoins,
      state,
    };
  }

  const currentXp = toSafeInt(state.profile?.xp);
  const xpReward = toSafeInt(SHIELD_PRODUCT.xpReward, 0);
  const nextXp = Math.min(currentXp + xpReward, MAX_XP);
  const xpGained = nextXp - currentXp;
  const prevLevel = getLevelInfo(currentXp).level;
  const nextLevel = getLevelInfo(nextXp).level;

  const nextState = cloneState(state);
  nextState.profile.coins = currentCoins - price;
  nextState.profile.xp = nextXp;
  nextState.inventory.shields = currentShields + 1;
  addSpentCoins(nextState, price);

  return {
    ok: true,
    state: nextState,
    shields: nextState.inventory.shields,
    price,
    balance: nextState.profile.coins,
    xpGained,
    prevLevel,
    nextLevel,
    leveledUp: nextLevel > prevLevel,
  };
}

/**
 * Compra e ativa uma Poção de XP.
 */
export function buyPotion(state, potionId) {
  const potion = getPotionById(potionId);
  if (!potion) {
    return { ok: false, reason: 'potion_not_found', state };
  }

  const activeBoost = state.inventory?.xpBoost || null;
  if (
    activeBoost &&
    activeBoost.remaining > 0 &&
    Number(activeBoost.multiplier) !== potion.multiplier
  ) {
    return { ok: false, reason: 'other_potion_active', state };
  }

  const currentCoins = toSafeInt(state.profile?.coins);
  const price = toSafeInt(potion.price);
  if (currentCoins < price) {
    return {
      ok: false,
      reason: 'insufficient_coins',
      missing: price - currentCoins,
      state,
    };
  }

  const currentXp = toSafeInt(state.profile?.xp);
  const xpReward = toSafeInt(potion.xpReward, 0);
  const nextXp = Math.min(currentXp + xpReward, MAX_XP);
  const xpGained = nextXp - currentXp;
  const prevLevel = getLevelInfo(currentXp).level;
  const nextLevel = getLevelInfo(nextXp).level;

  const nextState = cloneState(state);
  nextState.profile.coins = currentCoins - price;
  nextState.profile.xp = nextXp;
  const xpBoost = applyPotionGrant(nextState, potion);
  addSpentCoins(nextState, price);

  return {
    ok: true,
    state: nextState,
    potion,
    xpBoost,
    price,
    balance: nextState.profile.coins,
    xpGained,
    prevLevel,
    nextLevel,
    leveledUp: nextLevel > prevLevel,
  };
}

/**
 * Resgata um código promocional de uso único (inclui suporte ao modo `unlockAll` / `targetLevel` e `LELECA`).
 */
export function redeemCode(state, rawCode) {
  const normalized = normalizePromoCode(rawCode);
  if (!normalized) {
    return { ok: false, reason: 'empty_code', state };
  }

  const rawRedeemed = Array.isArray(state.inventory?.redeemedCodes)
    ? state.inventory.redeemedCodes
    : [];
  const redeemedList = [
    ...new Set(rawRedeemed.map((code) => normalizePromoCode(code)).filter(Boolean)),
  ];

  if (redeemedList.includes(normalized)) {
    return { ok: false, reason: 'already_redeemed', code: normalized, state };
  }

  const entry = getPromoCode(normalized) || SECRET_PROMO_CODES[normalized] || null;
  if (!entry) {
    return { ok: false, reason: 'invalid_code', code: normalized, state };
  }

  const rewards = entry.rewards || {};
  const coinsToGrant = toSafeInt(rewards.coins);
  const shieldsToGrant = toSafeInt(rewards.shields);
  const xpToGrant = toSafeInt(rewards.xp);
  const unlockAll = Boolean(rewards.unlockAll);
  const targetLevel = toSafeInt(rewards.targetLevel, 0);
  const rewardItemIds = Array.isArray(rewards.itemIds)
    ? [...new Set(rewards.itemIds.filter((id) => typeof id === 'string' && id.trim()))]
    : [];

  const nextState = cloneState(state);
  if (!nextState.profile || typeof nextState.profile !== 'object') {
    nextState.profile = {};
  }
  if (!nextState.inventory || typeof nextState.inventory !== 'object') {
    nextState.inventory = {};
  }

  const ownedSet = new Set(
    Array.isArray(nextState.inventory.ownedItems) ? nextState.inventory.ownedItems : [],
  );
  const grantedItems = [];
  const alreadyOwnedItems = [];

  if (unlockAll) {
    for (const id of getAllUnlockableItemIds()) {
      ownedSet.add(id);
    }
    const allTitleIds = getAllTitles().map((t) => t.id);
    nextState.inventory.unlockedTitles = [
      ...new Set([...(nextState.inventory.unlockedTitles || []), ...allTitleIds]),
    ];
    const maxClaim = Math.max(MAX_REWARD_LEVEL, targetLevel || MAX_REWARD_LEVEL);
    const claimedSet = new Set(nextState.inventory.claimedLevelRewards || []);
    for (let lvl = 2; lvl <= maxClaim; lvl += 1) {
      claimedSet.add(lvl);
    }
    nextState.inventory.claimedLevelRewards = [...claimedSet].sort((a, b) => a - b);
  } else {
    for (const itemId of rewardItemIds) {
      const item = getItemById(itemId);
      if (!item) continue;

      if (ownedSet.has(item.id)) {
        alreadyOwnedItems.push(item);
      } else {
        ownedSet.add(item.id);
        grantedItems.push(item);
      }
    }
  }

  if (entry.unlockBookshelf || normalized === 'LELECA') {
    nextState.inventory.bookshelfUnlocked = true;
    if (nextState.inventory.room && typeof nextState.inventory.room === 'object') {
      nextState.inventory.room.roomDeskSetup = 'desk-vanity-l';
    }
  }

  const currentXp = toSafeInt(nextState.profile.xp);
  let nextXp = Math.min(currentXp + xpToGrant, MAX_XP);
  if (targetLevel > 1) {
    nextXp = Math.max(nextXp, getXpTotalForLevel(targetLevel));
  }
  const xpGranted = nextXp - currentXp;
  const prevLevel = getLevelInfo(currentXp).level;
  const nextLevel = getLevelInfo(nextXp).level;

  const currentCoins = toSafeInt(nextState.profile.coins);
  const currentShields = toSafeInt(nextState.inventory.shields);

  nextState.profile.xp = nextXp;
  nextState.profile.coins = currentCoins + coinsToGrant;
  nextState.inventory.shields = currentShields + shieldsToGrant;
  nextState.inventory.ownedItems = [...ownedSet];
  nextState.inventory.redeemedCodes = [...redeemedList, normalized];

  return {
    ok: true,
    state: nextState,
    code: normalized,
    entry,
    unlockAll,
    rewards: {
      coins: coinsToGrant,
      shields: shieldsToGrant,
      xp: xpGranted,
      items: grantedItems,
      alreadyOwnedItems,
    },
    prevLevel,
    nextLevel,
    leveledUp: nextLevel > prevLevel,
    autoEquipped: false,
  };
}

/* ==========================================================================
   SISTEMA DE RECOMPENSAS DE NÍVEL (ANTI-FARM) E TÍTULOS
   ========================================================================== */

export function claimPendingLevelRewards(state) {
  const nextState = cloneState(state);
  if (!nextState.inventory || typeof nextState.inventory !== 'object') {
    nextState.inventory = {};
  }

  const claimedSet = new Set(
    Array.isArray(nextState.inventory.claimedLevelRewards)
      ? nextState.inventory.claimedLevelRewards
      : [],
  );
  const ownedSet = new Set(
    Array.isArray(nextState.inventory.ownedItems) ? nextState.inventory.ownedItems : [],
  );
  const unlockedTitleSet = new Set(
    Array.isArray(nextState.inventory.unlockedTitles)
      ? nextState.inventory.unlockedTitles
      : [],
  );

  const claimedEvents = [];
  let guard = 0;

  while (guard < 60) {
    guard += 1;
    const currentLevel = getLevelInfo(nextState.profile?.xp).level;
    let nextUnclaimed = null;

    for (let lvl = 2; lvl <= currentLevel; lvl += 1) {
      if (!claimedSet.has(lvl)) {
        nextUnclaimed = lvl;
        break;
      }
    }

    if (nextUnclaimed === null) break;

    claimedSet.add(nextUnclaimed);
    const reward = getLevelReward(nextUnclaimed);
    if (!reward) continue;

    if (reward.coins > 0) {
      nextState.profile.coins = toSafeInt(nextState.profile.coins, 0) + reward.coins;
    }

    if (reward.xp > 0) {
      nextState.profile.xp = Math.min(
        toSafeInt(nextState.profile.xp, 0) + reward.xp,
        MAX_XP,
      );
    }

    if (reward.shields > 0) {
      nextState.inventory.shields =
        toSafeInt(nextState.inventory.shields, 0) + reward.shields;
    }

    let grantedPotion = null;
    if (reward.potionId) {
      const potion = getPotionById(reward.potionId);
      if (potion) {
        applyPotionGrant(nextState, potion);
        grantedPotion = potion;
      }
    }

    const grantedItems = [];
    for (const itemId of reward.itemIds) {
      const item = getItemById(itemId);
      if (!item) continue;
      ownedSet.add(item.id);
      grantedItems.push(item);
    }

    const grantedTitles = [];
    for (const titleId of reward.titleIds) {
      const title = getTitleById(titleId);
      if (!title) continue;
      unlockedTitleSet.add(title.id);
      grantedTitles.push(title);
    }

    claimedEvents.push({
      level: nextUnclaimed,
      reward,
      items: grantedItems,
      titles: grantedTitles,
      potion: grantedPotion,
    });
  }

  if (claimedEvents.length === 0) {
    return { state, changed: false, claimedEvents: [] };
  }

  nextState.inventory.claimedLevelRewards = [...claimedSet].sort((a, b) => a - b);
  nextState.inventory.ownedItems = [...ownedSet];
  nextState.inventory.unlockedTitles = [...unlockedTitleSet];

  return {
    state: nextState,
    changed: true,
    claimedEvents,
  };
}

export function equipTitle(state, titleId) {
  if (titleId === null || titleId === undefined || titleId === '') {
    const changed = state.inventory?.equippedTitle !== null;
    const nextState = cloneState(state);
    nextState.inventory.equippedTitle = null;
    return { ok: true, changed, state: nextState, title: null };
  }

  const title = getTitleById(titleId);
  if (!title) {
    return { ok: false, reason: 'title_not_found', state };
  }

  const unlocked = Array.isArray(state.inventory?.unlockedTitles)
    ? state.inventory.unlockedTitles
    : [];
  if (!unlocked.includes(title.id)) {
    return { ok: false, reason: 'title_locked', state };
  }

  const changed = state.inventory?.equippedTitle !== title.id;
  const nextState = cloneState(state);
  nextState.inventory.equippedTitle = title.id;

  return { ok: true, changed, state: nextState, title };
}

export function evaluateTitleUnlocks(state, context = {}) {
  const unlockedList = Array.isArray(state.inventory?.unlockedTitles)
    ? state.inventory.unlockedTitles
    : [];
  const unlockedSet = new Set(unlockedList);
  const ownedList = Array.isArray(state.inventory?.ownedItems)
    ? state.inventory.ownedItems
    : [];
  const ownedSet = new Set(ownedList);
  const room = state.inventory?.room || {};

  const level = getLevelInfo(state.profile?.xp).level;
  const totalSpent = toSafeInt(state.stats?.totalCoinsSpent, 0);
  const bestStreak = Math.max(
    toSafeInt(state.streak?.current, 0),
    toSafeInt(state.streak?.best, 0),
  );

  const equippedRoomIds = [
    room.roomWall,
    room.roomRest,
    room.roomSheet,
    room.roomWallArt,
    room.roomDeskSetup,
    room.roomRug,
    room.roomFloorExtra,
    ...(Array.isArray(room.plushies) ? room.plushies : []),
    ...(Array.isArray(room.stickers) ? room.stickers : []),
  ].filter(Boolean);

  const nonStarterRoomCount = new Set(
    equippedRoomIds.filter((id) => {
      const item = getItemById(id);
      return item && !item.starter;
    }),
  ).size;

  const hasAnyPet = ownedList.some((id) => getItemById(id)?.layer === 'pet');
  const hasSticker67 =
    Array.isArray(room.stickers) && room.stickers.includes('sticker-67');

  const todayKey = context.todayKey || null;
  const todayCompletedCount = todayKey
    ? (Array.isArray(state.tasks) ? state.tasks : []).filter(
        (task) => task.completed && task.completedDate === todayKey,
      ).length
    : 0;

  const checks = [
    ['title-dez-vezes-eu', level >= 10],
    ['title-fortin', level >= 14],
    ['title-restart', level >= 30],
    ['title-otgw', level >= 40],
    ['title-mais-foda', level >= 50],
    ['title-six-seven', hasSticker67],
    ['title-so-rich', totalSpent >= 300],
    ['title-caiu-bait', Boolean(context.triggeredXboxPrank)],
    ['title-vasco', ownedSet.has('top-vasco')],
    ['title-chama-acesa', bestStreak >= 7],
    ['title-arquiteto', nonStarterRoomCount >= 4],
    ['title-dono-pet', hasAnyPet],
    [
      'title-max-steel',
      Boolean(context.activatedPotion) ||
        Boolean(state.inventory?.xpBoost && state.inventory.xpBoost.remaining > 0),
    ],
    ['title-zero-preguica', todayCompletedCount >= 3],
    [
      'title-baratao',
      ownedSet.has('acc-hollow-knight') && ownedSet.has('acc-hornet'),
    ],
  ];

  const newlyUnlocked = [];
  for (const [titleId, condition] of checks) {
    if (!condition || unlockedSet.has(titleId)) continue;
    const title = getTitleById(titleId);
    if (!title) continue;
    unlockedSet.add(titleId);
    newlyUnlocked.push(title);
  }

  if (newlyUnlocked.length === 0) {
    return { state, changed: false, newlyUnlocked: [] };
  }

  const nextState = cloneState(state);
  nextState.inventory.unlockedTitles = [...unlockedSet];

  return {
    state: nextState,
    changed: true,
    newlyUnlocked,
  };
}
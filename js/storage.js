/**
 * VetorCloud — js/storage.js
 * Única porta de entrada e saída de dados da aplicação (Schema v7).
 * Fase 1: localStorage do navegador.
 * Fase 2: substituir internamente por chamadas ao Supabase mantendo a mesma API.
 */

import {
  getDefaultHairStyleForGender,
  getItemById,
  getStarterItemIds,
} from './data/items.js';
import { normalizePromoCode } from './data/codes.js';
import { getTitleById } from './data/titles.js';
import { detectTaskCategory, getCategoryById } from './data/categories.js';
import { MAX_XP } from './logic/economy.js';
import { isValidDateKey, normalizeDateList } from './logic/streak.js';

export const STORAGE_KEY = 'vetorcloud:state';
export const BACKUP_CORRUPTED_KEY = 'vetorcloud:state:corrupted-backup';
export const SCHEMA_VERSION = 7;

const VALID_WEIGHTS = new Set(['small', 'medium', 'large', 'weekly']);
const VALID_FILTERS = new Set(['all', 'small', 'medium', 'large', 'weekly']);
const VALID_GENDERS = new Set(['boy', 'girl', 'nonbinary']);

/**
 * Gera sempre um objeto novo para o estado inicial (Schema v7).
 */
export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: null,

    profile: {
      id: 'local-user',
      displayName: 'Seu avatar',
      gender: 'boy',
      onboardingCompleted: false,
      xp: 0,
      coins: 0,
    },

    tasks: [],

    streak: {
      current: 0,
      best: 0,
      lastActiveDate: null,
      lastCheckedDate: null,
      activeDates: [],
      shieldedDates: [],
    },

    inventory: {
      ownedItems: getStarterItemIds(),
      equipped: {
        background: 'bg-paper',
        skin: 'skin-warm',
        eyeColor: 'eye-black',
        hairStyle: 'hair-short',
        hairColor: 'hair-brown',
        bangs: 'bangs-none',
        top: 'top-basic',
        bottom: 'bottom-slate',
        accessories: [], // múltipla escolha combinável (Schema v7)
        pet: null,
      },
      room: {
        roomWall: 'wall-cream',
        roomRest: 'rest-bed',
        roomSheet: 'sheet-blue',
        roomWallArt: 'art-minimal',
        roomDeskSetup: 'desk-empty',
        roomRug: 'rug-none',
        roomFloorExtra: null,
        plushies: [],
        stickers: [],
      },
      // Começa com 1 escudo de boas-vindas (códigos e níveis podem ultrapassar 2/2).
      shields: 1,
      xpBoost: null,
      redeemedCodes: [],
      claimedLevelRewards: [],
      unlockedTitles: [],
      equippedTitle: null,
      bookshelfUnlocked: false,
      books2027: [],
    },

    stats: {
      totalCoinsSpent: 0,
    },

    meta: {
      lastEnergyFilter: 'all',
      duoPartnerId: null,
    },
  };
}

function toNonNegativeInt(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.floor(num);
}

function getStoredSchemaVersion() {
  try {
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) return 0;
    const parsed = JSON.parse(serialized);
    return typeof parsed?.schemaVersion === 'number' ? parsed.schemaVersion : 0;
  } catch {
    return 0;
  }
}

function backupCorruptedRaw(rawSerialized) {
  if (!rawSerialized) return;
  try {
    window.localStorage.setItem(BACKUP_CORRUPTED_KEY, rawSerialized);
  } catch {
    // Silencioso se o storage estiver bloqueado
  }
}

function sanitizeRedeemedCodes(rawCodes) {
  if (!Array.isArray(rawCodes)) return [];
  const normalized = rawCodes
    .map((code) => normalizePromoCode(code))
    .filter(Boolean);
  return [...new Set(normalized)];
}

function sanitizeClaimedLevels(rawLevels) {
  if (!Array.isArray(rawLevels)) return [];
  const valid = rawLevels
    .map((n) => Math.floor(Number(n)))
    .filter((n) => Number.isFinite(n) && n >= 2);
  return [...new Set(valid)].sort((a, b) => a - b);
}

function sanitizeUnlockedTitles(rawTitles) {
  if (!Array.isArray(rawTitles)) return [];
  const valid = rawTitles
    .filter((id) => typeof id === 'string' && id.trim())
    .map((id) => id.trim())
    .filter((id) => Boolean(getTitleById(id)));
  return [...new Set(valid)];
}

function sanitizeCoverUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

function sanitizeBooks2027(rawBooks) {
  if (!Array.isArray(rawBooks)) return [];
  const seenIds = new Set();
  const valid = [];

  for (const rawBook of rawBooks) {
    if (!rawBook || typeof rawBook !== 'object') continue;
    const id =
      typeof rawBook.id === 'string' && rawBook.id.trim()
        ? rawBook.id.trim()
        : null;
    const title =
      typeof rawBook.title === 'string' && rawBook.title.trim()
        ? rawBook.title.trim().slice(0, 180)
        : null;
    const author =
      typeof rawBook.author === 'string' && rawBook.author.trim()
        ? rawBook.author.trim().slice(0, 120)
        : null;

    if (!id || !title || !author || seenIds.has(id)) continue;
    seenIds.add(id);

    const hasRating =
      rawBook.rating !== '' &&
      rawBook.rating !== null &&
      rawBook.rating !== undefined;
    const rawRating = hasRating ? Number(rawBook.rating) : NaN;
    const rating = Number.isFinite(rawRating)
      ? Math.max(0, Math.min(10, Math.round(rawRating * 2) / 2))
      : 8;

    const rawReadDate =
      typeof rawBook.readDate === 'string' ? rawBook.readDate.trim() : '';
    const readDate = isValidDateKey(rawReadDate) ? rawReadDate : '';

    valid.push({
      id,
      title,
      author,
      year:
        typeof rawBook.year === 'string' || typeof rawBook.year === 'number'
          ? String(rawBook.year).trim().slice(0, 10)
          : '',
      rating,
      coverUrl: sanitizeCoverUrl(rawBook.coverUrl),
      readDate,
      isReread: Boolean(rawBook.isReread),
      review:
        typeof rawBook.review === 'string'
          ? rawBook.review.trim().slice(0, 2000)
          : '',
      createdAt:
        typeof rawBook.createdAt === 'string' ? rawBook.createdAt : null,
      updatedAt:
        typeof rawBook.updatedAt === 'string' ? rawBook.updatedAt : null,
    });
  }

  return valid;
}

function sanitizeXpBoost(rawBoost) {
  if (!rawBoost || typeof rawBoost !== 'object' || Array.isArray(rawBoost)) {
    return null;
  }
  const multiplier = Number(rawBoost.multiplier);
  const remaining = toNonNegativeInt(rawBoost.remaining, 0);

  if (!Number.isFinite(multiplier) || multiplier <= 1 || multiplier > 5 || remaining <= 0) {
    return null;
  }

  return {
    potionId:
      typeof rawBoost.potionId === 'string' && rawBoost.potionId.trim()
        ? rawBoost.potionId.trim()
        : multiplier >= 2
          ? 'potion-xp-20'
          : 'potion-xp-15',
    multiplier,
    remaining,
  };
}

function sanitizeTask(rawTask) {
  if (!rawTask || typeof rawTask !== 'object') return null;

  const id =
    typeof rawTask.id === 'string' && rawTask.id.trim() ? rawTask.id.trim() : null;
  const title =
    typeof rawTask.title === 'string' && rawTask.title.trim()
      ? rawTask.title.trim().slice(0, 90)
      : null;

  if (!id || !title) return null;

  const weight = VALID_WEIGHTS.has(rawTask.weight) ? rawTask.weight : 'medium';
  const hasValidCompletedDate = isValidDateKey(rawTask.completedDate);
  const completed = Boolean(rawTask.completed) && hasValidCompletedDate;
  const createdDate = isValidDateKey(rawTask.createdDate) ? rawTask.createdDate : null;
  const completedDate = completed ? rawTask.completedDate : null;

  const explicitCategory =
    typeof rawTask.category === 'string' && getCategoryById(rawTask.category.trim())
      ? rawTask.category.trim()
      : null;
  const category = explicitCategory || detectTaskCategory(title);

  return {
    id,
    title,
    weight,
    category,
    completed,
    deleted: Boolean(rawTask.deleted),
    createdDate,
    completedDate,
    heldXp: toNonNegativeInt(rawTask.heldXp, 0),
    heldCoins: toNonNegativeInt(rawTask.heldCoins, 0),
    sourceSuggestionId:
      typeof rawTask.sourceSuggestionId === 'string' && rawTask.sourceSuggestionId.trim()
        ? rawTask.sourceSuggestionId.trim()
        : null,
  };
}

/**
 * Garante que todos os campos esperados existam com tipos seguros.
 */
function sanitizeState(raw) {
  const defaults = createDefaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaults;

  const rawProfile =
    raw.profile && typeof raw.profile === 'object' ? raw.profile : {};
  const rawStreak =
    raw.streak && typeof raw.streak === 'object' ? raw.streak : {};
  const rawInventory =
    raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : {};
  const rawEquipped =
    rawInventory.equipped && typeof rawInventory.equipped === 'object'
      ? rawInventory.equipped
      : {};
  const rawRoom =
    rawInventory.room && typeof rawInventory.room === 'object'
      ? rawInventory.room
      : {};
  const rawStats =
    raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  const rawMeta = raw.meta && typeof raw.meta === 'object' ? raw.meta : {};

  const gender = VALID_GENDERS.has(rawProfile.gender)
    ? rawProfile.gender
    : defaults.profile.gender;

  const storedOwned = Array.isArray(rawInventory.ownedItems)
    ? rawInventory.ownedItems
        .filter((item) => typeof item === 'string' && item.trim())
        .map((item) => item.trim())
    : [];
  const ownedItems = [...new Set([...defaults.inventory.ownedItems, ...storedOwned])];
  const ownedSet = new Set(ownedItems);

  const defaultEquipped = {
    ...defaults.inventory.equipped,
    hairStyle: getDefaultHairStyleForGender(gender),
  };

  const pickEquipped = (layer) => {
    if (layer === 'pet' && rawEquipped[layer] === null) {
      return null;
    }
    const id =
      typeof rawEquipped[layer] === 'string' ? rawEquipped[layer].trim() : '';
    const item = id ? getItemById(id) : null;
    return item && item.layer === layer && ownedSet.has(id)
      ? id
      : defaultEquipped[layer];
  };

  const pickAccessories = () => {
    let rawList = [];
    if (Array.isArray(rawEquipped.accessories)) {
      rawList = rawEquipped.accessories;
    } else if (typeof rawEquipped.accessory === 'string' && rawEquipped.accessory.trim()) {
      rawList = [rawEquipped.accessory.trim()];
    }

    const valid = rawList
      .filter((id) => typeof id === 'string' && id.trim())
      .map((id) => id.trim())
      .filter((id) => {
        const item = getItemById(id);
        return item && item.layer === 'accessory' && ownedSet.has(id);
      });

    return [...new Set(valid)];
  };

  const pickRoom = (layer) => {
    if (layer === 'roomFloorExtra' && rawRoom[layer] === null) {
      return null;
    }
    const id = typeof rawRoom[layer] === 'string' ? rawRoom[layer].trim() : '';
    const item = id ? getItemById(id) : null;
    return item && item.layer === layer && ownedSet.has(id)
      ? id
      : defaults.inventory.room[layer];
  };

  const pickRoomMulti = (rawList, expectedLayer) => {
    if (!Array.isArray(rawList)) return [];
    const valid = rawList
      .filter((id) => typeof id === 'string' && id.trim())
      .map((id) => id.trim())
      .filter((id) => {
        const item = getItemById(id);
        return item && item.layer === expectedLayer && ownedSet.has(id);
      });
    return [...new Set(valid)];
  };

  const redeemedCodes = sanitizeRedeemedCodes(rawInventory.redeemedCodes);
  const bookshelfUnlocked =
    Boolean(rawInventory.bookshelfUnlocked) || redeemedCodes.includes('leleca');
  const books2027 = sanitizeBooks2027(rawInventory.books2027);

  const unlockedTitles = sanitizeUnlockedTitles(rawInventory.unlockedTitles);
  const unlockedTitleSet = new Set(unlockedTitles);
  const rawEquippedTitle =
    typeof rawInventory.equippedTitle === 'string'
      ? rawInventory.equippedTitle.trim()
      : null;
  const equippedTitle =
    rawEquippedTitle && unlockedTitleSet.has(rawEquippedTitle)
      ? rawEquippedTitle
      : null;

  const seenTaskIds = new Set();
  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks
        .map(sanitizeTask)
        .filter((task) => {
          if (!task || seenTaskIds.has(task.id)) return false;
          seenTaskIds.add(task.id);
          return true;
        })
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,

    profile: {
      id:
        typeof rawProfile.id === 'string' && rawProfile.id.trim()
          ? rawProfile.id.trim()
          : defaults.profile.id,
      displayName:
        typeof rawProfile.displayName === 'string' && rawProfile.displayName.trim()
          ? rawProfile.displayName.trim().slice(0, 40)
          : defaults.profile.displayName,
      gender,
      onboardingCompleted:
        typeof rawProfile.onboardingCompleted === 'boolean'
          ? rawProfile.onboardingCompleted
          : defaults.profile.onboardingCompleted,
      xp: Math.min(toNonNegativeInt(rawProfile.xp, 0), MAX_XP),
      coins: toNonNegativeInt(rawProfile.coins, 0),
    },

    tasks,

    streak: {
      current: toNonNegativeInt(rawStreak.current, 0),
      best: toNonNegativeInt(rawStreak.best, 0),
      lastActiveDate: isValidDateKey(rawStreak.lastActiveDate)
        ? rawStreak.lastActiveDate
        : null,
      lastCheckedDate: isValidDateKey(rawStreak.lastCheckedDate)
        ? rawStreak.lastCheckedDate
        : null,
      activeDates: normalizeDateList(rawStreak.activeDates),
      shieldedDates: normalizeDateList(rawStreak.shieldedDates),
    },

    inventory: {
      ownedItems,
      equipped: {
        background: pickEquipped('background'),
        skin: pickEquipped('skin'),
        eyeColor: pickEquipped('eyeColor'),
        hairStyle: pickEquipped('hairStyle'),
        hairColor: pickEquipped('hairColor'),
        bangs: pickEquipped('bangs'),
        top: pickEquipped('top'),
        bottom: pickEquipped('bottom'),
        accessories: pickAccessories(),
        pet: pickEquipped('pet'),
      },
      room: {
        roomWall: pickRoom('roomWall'),
        roomRest: pickRoom('roomRest'),
        roomSheet: pickRoom('roomSheet'),
        roomWallArt: pickRoom('roomWallArt'),
        roomDeskSetup: pickRoom('roomDeskSetup'),
        roomRug: pickRoom('roomRug'),
        roomFloorExtra: pickRoom('roomFloorExtra'),
        plushies: pickRoomMulti(rawRoom.plushies, 'roomPlushie'),
        stickers: pickRoomMulti(rawRoom.stickers, 'roomSticker'),
      },
      shields: toNonNegativeInt(rawInventory.shields, defaults.inventory.shields),
      xpBoost: sanitizeXpBoost(rawInventory.xpBoost),
      redeemedCodes,
      claimedLevelRewards: sanitizeClaimedLevels(rawInventory.claimedLevelRewards),
      unlockedTitles,
      equippedTitle,
      bookshelfUnlocked,
      books2027,
    },

    stats: {
      totalCoinsSpent: toNonNegativeInt(rawStats.totalCoinsSpent, 0),
    },

    meta: {
      lastEnergyFilter: VALID_FILTERS.has(rawMeta.lastEnergyFilter)
        ? rawMeta.lastEnergyFilter
        : defaults.meta.lastEnergyFilter,
      duoPartnerId:
        typeof rawMeta.duoPartnerId === 'string' && rawMeta.duoPartnerId.trim()
          ? rawMeta.duoPartnerId.trim()
          : null,
    },
  };
}

/**
 * Migração v1 -> v2
 */
function migrateV1ToV2(raw) {
  const rawProfile =
    raw.profile && typeof raw.profile === 'object' ? raw.profile : {};
  const rawStreak =
    raw.streak && typeof raw.streak === 'object' ? raw.streak : {};
  const rawInventory =
    raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : {};
  const rawEquipped =
    rawInventory.equipped && typeof rawInventory.equipped === 'object'
      ? rawInventory.equipped
      : {};

  const { hair: legacyHair, ...restEquipped } = rawEquipped;

  let hairStyle =
    typeof restEquipped.hairStyle === 'string' ? restEquipped.hairStyle : null;
  let hairColor =
    typeof restEquipped.hairColor === 'string' ? restEquipped.hairColor : null;

  if (!hairStyle || !hairColor) {
    if (legacyHair === 'hair-auburn') {
      hairStyle = hairStyle || 'hair-parted';
      hairColor = hairColor || 'hair-auburn';
    } else if (legacyHair === 'hair-dark') {
      hairStyle = hairStyle || 'hair-short';
      hairColor = hairColor || 'hair-brown';
    } else {
      hairStyle = hairStyle || 'hair-short';
      hairColor = hairColor || 'hair-brown';
    }
  }

  const hasCustomName =
    typeof rawProfile.displayName === 'string' &&
    rawProfile.displayName.trim() !== '' &&
    rawProfile.displayName.trim() !== 'Seu avatar';

  const hasProgress =
    hasCustomName ||
    toNonNegativeInt(rawProfile.xp, 0) > 0 ||
    toNonNegativeInt(rawProfile.coins, 0) > 0 ||
    (Array.isArray(raw.tasks) && raw.tasks.length > 0) ||
    toNonNegativeInt(rawStreak.current, 0) > 0 ||
    toNonNegativeInt(rawStreak.best, 0) > 0 ||
    (Array.isArray(rawStreak.activeDates) && rawStreak.activeDates.length > 0);

  const ownedItems = Array.isArray(rawInventory.ownedItems)
    ? rawInventory.ownedItems
        .filter((item) => typeof item === 'string' && item.trim())
        .map((item) => item.trim())
        .filter((item) => item !== 'hair-dark')
    : [];

  return {
    ...raw,
    schemaVersion: 2,
    profile: {
      ...rawProfile,
      gender: VALID_GENDERS.has(rawProfile.gender) ? rawProfile.gender : 'boy',
      onboardingCompleted:
        typeof rawProfile.onboardingCompleted === 'boolean'
          ? rawProfile.onboardingCompleted
          : hasProgress,
    },
    inventory: {
      ...rawInventory,
      ownedItems,
      equipped: {
        ...restEquipped,
        hairStyle,
        hairColor,
      },
    },
  };
}

/**
 * Migração v2 -> v3
 */
function migrateV2ToV3(raw) {
  const rawInventory =
    raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : {};
  const rawEquipped =
    rawInventory.equipped && typeof rawInventory.equipped === 'object'
      ? rawInventory.equipped
      : {};

  return {
    ...raw,
    schemaVersion: 3,
    inventory: {
      ...rawInventory,
      equipped: {
        ...rawEquipped,
        eyeColor:
          typeof rawEquipped.eyeColor === 'string' && rawEquipped.eyeColor.trim()
            ? rawEquipped.eyeColor.trim()
            : 'eye-black',
        bangs:
          typeof rawEquipped.bangs === 'string' && rawEquipped.bangs.trim()
            ? rawEquipped.bangs.trim()
            : 'bangs-none',
      },
      redeemedCodes: sanitizeRedeemedCodes(rawInventory.redeemedCodes),
    },
  };
}

/**
 * Migração v3 -> v4
 */
function migrateV3ToV4(raw) {
  const rawInventory =
    raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : {};
  const rawEquipped =
    rawInventory.equipped && typeof rawInventory.equipped === 'object'
      ? rawInventory.equipped
      : {};

  return {
    ...raw,
    schemaVersion: 4,
    inventory: {
      ...rawInventory,
      equipped: {
        ...rawEquipped,
        pet:
          typeof rawEquipped.pet === 'string' && rawEquipped.pet.trim()
            ? rawEquipped.pet.trim()
            : null,
      },
      xpBoost: sanitizeXpBoost(rawInventory.xpBoost),
    },
  };
}

/**
 * Migração v4 -> v5
 */
function migrateV4ToV5(raw) {
  const rawInventory =
    raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : {};
  const rawEquipped =
    rawInventory.equipped && typeof rawInventory.equipped === 'object'
      ? rawInventory.equipped
      : {};
  const existingOwned = Array.isArray(rawInventory.ownedItems)
    ? [...rawInventory.ownedItems]
    : [];

  const hadSageBg = existingOwned.includes('bg-sage');
  if (hadSageBg && !existingOwned.includes('wall-sage')) {
    existingOwned.push('wall-sage');
  }

  return {
    ...raw,
    schemaVersion: 5,
    inventory: {
      ...rawInventory,
      ownedItems: existingOwned,
      room: {
        roomWall: rawEquipped.background === 'bg-sage' && hadSageBg ? 'wall-sage' : 'wall-cream',
        roomRest: 'rest-bed',
        roomSheet: 'sheet-blue',
        roomWallArt: 'art-minimal',
        roomDeskSetup: 'desk-empty',
        roomRug: 'rug-none',
        roomFloorExtra: null,
        plushies: [],
        stickers: [],
      },
    },
  };
}

/**
 * Migração v5 -> v6
 */
function migrateV5ToV6(raw) {
  const rawInventory =
    raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : {};
  const rawStats =
    raw.stats && typeof raw.stats === 'object' ? raw.stats : {};

  return {
    ...raw,
    schemaVersion: 6,
    inventory: {
      ...rawInventory,
      claimedLevelRewards: sanitizeClaimedLevels(rawInventory.claimedLevelRewards),
      unlockedTitles: sanitizeUnlockedTitles(rawInventory.unlockedTitles),
      equippedTitle:
        typeof rawInventory.equippedTitle === 'string'
          ? rawInventory.equippedTitle
          : null,
    },
    stats: {
      totalCoinsSpent: toNonNegativeInt(rawStats.totalCoinsSpent, 0),
    },
  };
}

/**
 * Migração v6 -> v7:
 * - converte `equipped.accessory` (único) para `equipped.accessories` (múltipla escolha)
 * - detecta automaticamente a categoria das metas já existentes
 */
function migrateV6ToV7(raw) {
  const rawInventory =
    raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : {};
  const rawEquipped =
    rawInventory.equipped && typeof rawInventory.equipped === 'object'
      ? rawInventory.equipped
      : {};
  const { accessory: legacyAccessory, ...restEquipped } = rawEquipped;

  const accessories = Array.isArray(restEquipped.accessories)
    ? restEquipped.accessories
    : typeof legacyAccessory === 'string' && legacyAccessory.trim()
      ? [legacyAccessory.trim()]
      : [];

  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks.map((task) => {
        if (!task || typeof task !== 'object') return task;
        return {
          ...task,
          category: task.category || detectTaskCategory(task.title),
        };
      })
    : [];

  return {
    ...raw,
    schemaVersion: 7,
    tasks,
    inventory: {
      ...rawInventory,
      equipped: {
        ...restEquipped,
        accessories,
      },
    },
  };
}

/**
 * Ponto único de migração sequencial entre versões de schema.
 */
function migrateState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createDefaultState();
  }

  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0;

  if (version > SCHEMA_VERSION) {
    console.warn(
      `[VetorCloud] Schema guardado (${version}) é mais novo que o suportado (${SCHEMA_VERSION}).`,
    );
  }

  let working = { ...raw };

  if (version < 2) working = migrateV1ToV2(working);
  if (version < 3) working = migrateV2ToV3(working);
  if (version < 4) working = migrateV3ToV4(working);
  if (version < 5) working = migrateV4ToV5(working);
  if (version < 6) working = migrateV5ToV6(working);
  if (version < 7) working = migrateV6ToV7(working);

  return sanitizeState(working);
}

export function loadState() {
  let serialized = null;
  try {
    serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) {
      return createDefaultState();
    }

    const parsed = JSON.parse(serialized);
    const hasValidShape =
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      parsed.profile &&
      typeof parsed.profile === 'object' &&
      Array.isArray(parsed.tasks);

    if (!hasValidShape) {
      backupCorruptedRaw(serialized);
      return createDefaultState();
    }

    return migrateState(parsed);
  } catch (error) {
    console.warn('[VetorCloud] Falha ao ler localStorage; iniciando estado limpo.', error);
    backupCorruptedRaw(serialized);
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    if (getStoredSchemaVersion() > SCHEMA_VERSION) {
      return {
        ok: false,
        reason: 'newer_schema',
        error: new Error('Schema mais recente detetado: recarrega a página.'),
      };
    }

    const payload = {
      ...sanitizeState(state),
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, state: payload };
  } catch (error) {
    console.warn('[VetorCloud] Não foi possível guardar no localStorage.', error);
    return { ok: false, error };
  }
}

export function resetState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Continua mesmo se o removeItem falhar
  }

  const fresh = createDefaultState();
  saveState(fresh);
  return fresh;
}
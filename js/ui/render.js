/**
 * VetorCloud — js/ui/render.js
 * Atualiza o DOM existente a partir do estado da aplicação (schema v7+).
 * Alinhado a index.html (Onboarding + 5 abas + Avatar em 2 níveis + Loja em 2 níveis +
 * Acessórios combináveis + Meta da semana + Categorias automáticas + Títulos +
 * Modal em tópicos + Estante de livros 2027 clicável com galeria de capas e resenhas).
 */

import { createLayerPreviewSvg, renderAvatar } from './avatar.js';
import { createRoomItemPreviewSvg, renderRoom } from './room.js';
import { SUGGESTIONS } from '../data/suggestions.js';
import { getCategoryById } from '../data/categories.js';
import {
  LAYER_LABELS,
  SHIELD_PRODUCT,
  XP_POTIONS,
  getHairStyleItemsByGender,
  getItemById,
  getItemsByLayer,
  getVisibleShopItems,
  isRoomLayer,
} from '../data/items.js';
import { getAllTitles, getTitleById } from '../data/titles.js';
import { TASK_REWARDS, getLevelInfo } from '../logic/economy.js';
import { getDailyProgress, getTodayTasks } from '../logic/tasks.js';
import { computeStreakMetrics, getLocalDateKey } from '../logic/streak.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const EQUIPPED_SUMMARY_LAYERS = [
  'skin',
  'eyeColor',
  'hairStyle',
  'hairColor',
  'bangs',
  'top',
  'bottom',
  'pet',
];

const WARDROBE_CONTAINERS = [
  { layer: 'skin', containerId: 'wardrobe-skin' },
  { layer: 'eyeColor', containerId: 'wardrobe-eye-color' },
  { layer: 'hairStyle', containerId: 'wardrobe-hair-style' },
  { layer: 'hairColor', containerId: 'wardrobe-hair-color' },
  { layer: 'bangs', containerId: 'wardrobe-bangs' },
  { layer: 'top', containerId: 'wardrobe-top' },
  { layer: 'bottom', containerId: 'wardrobe-bottom' },
  { layer: 'accessory', containerId: 'wardrobe-accessory' },
  { layer: 'pet', containerId: 'wardrobe-pet' },
];

const ROOM_SINGLE_CONTAINERS = [
  { layer: 'roomWall', containerId: 'room-wall' },
  { layer: 'roomRest', containerId: 'room-rest' },
  { layer: 'roomSheet', containerId: 'room-sheet' },
  { layer: 'roomWallArt', containerId: 'room-wall-art' },
  { layer: 'roomDeskSetup', containerId: 'room-desk-setup' },
  { layer: 'roomRug', containerId: 'room-rug' },
  { layer: 'roomFloorExtra', containerId: 'room-floor-extra' },
];

const ROOM_SUMMARY_LAYERS = [
  'roomWall',
  'roomRest',
  'roomSheet',
  'roomWallArt',
  'roomDeskSetup',
  'roomRug',
  'roomFloorExtra',
];

const AVATAR_SUBCATEGORIES = Object.freeze({
  wardrobe: [
    { id: 'all', label: 'Todos', layers: ['top', 'bottom', 'accessory', 'pet'] },
    { id: 'top', label: 'Roupas', layers: ['top'] },
    { id: 'bottom', label: 'Calças', layers: ['bottom'] },
    { id: 'accessory', label: 'Acessórios', layers: ['accessory'] },
    { id: 'pet', label: 'Mascotes', layers: ['pet'] },
  ],
  base: [
    { id: 'all', label: 'Todos', layers: ['skin', 'eyeColor', 'hairStyle', 'hairColor', 'bangs'] },
    { id: 'skin', label: 'Pele', layers: ['skin'] },
    { id: 'eyeColor', label: 'Olhos', layers: ['eyeColor'] },
    { id: 'hairStyle', label: 'Cortes', layers: ['hairStyle'] },
    { id: 'hairColor', label: 'Cor do cabelo', layers: ['hairColor'] },
    { id: 'bangs', label: 'Franja', layers: ['bangs'] },
  ],
  titles: [
    { id: 'all', label: 'Todos' },
    { id: 'unlocked', label: 'Liberados' },
    { id: 'locked', label: 'Bloqueados' },
  ],
});

const SHOP_SUBCATEGORIES = Object.freeze({
  avatar: [
    { id: 'all', label: 'Todos', layers: null },
    { id: 'top', label: 'Roupas', layers: ['top'] },
    { id: 'bottom', label: 'Calças', layers: ['bottom'] },
    { id: 'hairStyle', label: 'Cortes', layers: ['hairStyle'] },
    { id: 'hairColor', label: 'Cores de cabelo', layers: ['hairColor'] },
    { id: 'eyeColor', label: 'Olhos', layers: ['eyeColor'] },
    { id: 'accessory', label: 'Acessórios', layers: ['accessory'] },
    { id: 'pet', label: 'Mascotes', layers: ['pet'] },
  ],
  room: [
    { id: 'all', label: 'Todos', layers: null },
    { id: 'wall', label: 'Paredes', layers: ['roomWall'] },
    { id: 'bed', label: 'Cama e Lençóis', layers: ['roomRest', 'roomSheet'] },
    { id: 'wallArt', label: 'Quadros e Guitarra', layers: ['roomWallArt'] },
    { id: 'desk', label: 'Mesa e Consoles', layers: ['roomDeskSetup', 'roomPrank'] },
    { id: 'plushie', label: 'Pelúcias', layers: ['roomPlushie'] },
    { id: 'sticker', label: 'Adesivos', layers: ['roomSticker'] },
    { id: 'floor', label: 'Tapetes e Chão', layers: ['roomRug', 'roomFloorExtra'] },
  ],
});

let lastAvatarSignature = null;
let lastRoomSceneSignature = null;
let lastOnboardingSignature = null;
let lastOnboardingPreviewKey = null;

function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

function createCheckIcon() {
  const svg = createSvgElement('svg', {
    class: 'pixel-art',
    viewBox: '0 0 12 12',
    'shape-rendering': 'crispEdges',
    'aria-hidden': 'true',
  });

  const pixels = [
    [9, 3], [8, 4], [7, 5], [6, 6], [5, 7], [4, 6], [3, 5],
  ];
  for (const [x, y] of pixels) {
    svg.appendChild(createSvgElement('rect', { x, y, width: 1, height: 1, fill: 'currentColor' }));
  }
  return svg;
}

function createCloseIcon() {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 16 16',
    width: 14,
    height: 14,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.8,
    'stroke-linecap': 'round',
    'aria-hidden': 'true',
  });
  svg.appendChild(createSvgElement('path', { d: 'M4 4l8 8M12 4l-8 8' }));
  return svg;
}

function createReviewLinesIcon() {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 16 16',
    width: 14,
    height: 14,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.7,
    'stroke-linecap': 'round',
    'aria-hidden': 'true',
  });
  svg.appendChild(createSvgElement('path', { d: 'M2.5 4h11M2.5 8h11M2.5 12h7' }));
  return svg;
}

function createNoItemIcon() {
  const svg = createSvgElement('svg', {
    class: 'pixel-art',
    viewBox: '0 0 12 12',
    width: 32,
    height: 32,
    'shape-rendering': 'crispEdges',
    'aria-hidden': 'true',
  });
  const rim = [
    [4, 2], [5, 2], [6, 2], [7, 2],
    [3, 3], [8, 3],
    [2, 4], [9, 4], [2, 5], [9, 5], [2, 6], [9, 6], [2, 7], [9, 7],
    [3, 8], [8, 8],
    [4, 9], [5, 9], [6, 9], [7, 9],
  ];
  for (const [x, y] of rim) {
    svg.appendChild(createSvgElement('rect', { x, y, width: 1, height: 1, fill: '#B5ABA2' }));
  }
  for (let i = 3; i <= 8; i += 1) {
    svg.appendChild(createSvgElement('rect', { x: i, y: 11 - i, width: 1, height: 1, fill: '#C24136' }));
  }
  return svg;
}

function createPotionIcon(liquidColor = '#4E7358', size = 28) {
  const svg = createSvgElement('svg', {
    class: 'pixel-art',
    viewBox: '0 0 12 12',
    width: size,
    height: size,
    'shape-rendering': 'crispEdges',
    'aria-hidden': 'true',
  });
  const rects = [
    [5, 1, 2, 1, '#9A6617'],
    [4, 2, 4, 1, '#B5ABA2'],
    [5, 3, 2, 2, '#E6DDD1'],
    [3, 5, 6, 5, '#E6DDD1'],
    [4, 10, 4, 1, '#CFC5B6'],
    [4, 6, 4, 4, liquidColor],
    [3, 7, 6, 2, liquidColor],
    [4, 6, 1, 2, '#FAF7F2'],
  ];
  for (const [x, y, width, height, fill] of rects) {
    svg.appendChild(createSvgElement('rect', { x, y, width, height, fill }));
  }
  return svg;
}

function createShieldIcon(size = 44) {
  const svg = createSvgElement('svg', {
    class: 'pixel-art',
    viewBox: '0 0 12 12',
    width: size,
    height: size,
    'shape-rendering': 'crispEdges',
    'aria-hidden': 'true',
  });
  const rects = [
    [2, 1, 8, 1, '#4E7358'],
    [2, 2, 8, 5, '#4E7358'],
    [3, 7, 6, 2, '#4E7358'],
    [4, 9, 4, 1, '#4E7358'],
    [5, 10, 2, 1, '#4E7358'],
    [4, 3, 4, 4, '#ECF2ED'],
    [5, 4, 2, 2, '#4E7358'],
  ];
  for (const [x, y, width, height, fill] of rects) {
    svg.appendChild(createSvgElement('rect', { x, y, width, height, fill }));
  }
  return svg;
}

function createCoinIcon(size = 40) {
  const svg = createSvgElement('svg', {
    class: 'pixel-art',
    viewBox: '0 0 12 12',
    width: size,
    height: size,
    'shape-rendering': 'crispEdges',
    'aria-hidden': 'true',
  });
  const rects = [
    [4, 2, 4, 1, '#9A6617'],
    [3, 3, 6, 6, '#C4882A'],
    [2, 4, 8, 4, '#C4882A'],
    [4, 9, 4, 1, '#9A6617'],
    [4, 4, 2, 1, '#FBF2E1'],
    [5, 5, 2, 2, '#FBF2E1'],
  ];
  for (const [x, y, width, height, fill] of rects) {
    svg.appendChild(createSvgElement('rect', { x, y, width, height, fill }));
  }
  return svg;
}

function createLevelUpIcon(size = 52) {
  const svg = createSvgElement('svg', {
    class: 'pixel-art',
    viewBox: '0 0 12 12',
    width: size,
    height: size,
    'shape-rendering': 'crispEdges',
    'aria-hidden': 'true',
  });
  const rects = [
    [5, 1, 2, 1, '#C24136'],
    [4, 2, 4, 1, '#C24136'],
    [3, 3, 6, 1, '#D95A4E'],
    [2, 4, 8, 2, '#C24136'],
    [4, 6, 4, 4, '#A6342B'],
    [5, 3, 2, 2, '#FBF2E1'],
    [5, 5, 2, 4, '#FBF2E1'],
    [1, 2, 1, 1, '#E8C538'],
    [10, 2, 1, 1, '#E8C538'],
    [2, 9, 1, 1, '#E8C538'],
    [9, 8, 1, 1, '#E8C538'],
  ];
  for (const [x, y, width, height, fill] of rects) {
    svg.appendChild(createSvgElement('rect', { x, y, width, height, fill }));
  }
  return svg;
}

function createTitleRibbonIcon(size = 50) {
  const svg = createSvgElement('svg', {
    class: 'pixel-art',
    viewBox: '0 0 12 12',
    width: size,
    height: size,
    'shape-rendering': 'crispEdges',
    'aria-hidden': 'true',
  });
  const rects = [
    [3, 1, 6, 1, '#9A6617'],
    [2, 2, 8, 5, '#D49A2A'],
    [3, 3, 6, 3, '#FFE066'],
    [5, 4, 2, 1, '#FAF7F2'],
    [3, 7, 6, 1, '#9A6617'],
    [3, 8, 2, 3, '#C24136'],
    [7, 8, 2, 3, '#C24136'],
    [4, 10, 1, 1, '#A6342B'],
    [7, 10, 1, 1, '#A6342B'],
  ];
  for (const [x, y, width, height, fill] of rects) {
    svg.appendChild(createSvgElement('rect', { x, y, width, height, fill }));
  }
  return svg;
}

function formatMultiplier(multiplier) {
  return String(multiplier).replace('.', ',');
}

function formatDateLabel(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const localDate = new Date(year, month - 1, day, 12, 0, 0);
  const formatted = localDate.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatShortBrDate(dateKey) {
  if (!dateKey || typeof dateKey !== 'string') return '';
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const [year, month, day] = parts;
  const localDate = new Date(year, month - 1, day, 12, 0, 0);
  return localDate.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatBookRating(rating) {
  const num = Number(rating);
  if (!Number.isFinite(num)) return '8/10';
  return `${String(num).replace('.', ',')}/10`;
}

function createBadge(className, text, isPixelMicro = false) {
  const badge = document.createElement('span');
  badge.className = `badge ${className}`;
  if (isPixelMicro) {
    const micro = document.createElement('span');
    micro.className = 'px-micro';
    micro.textContent = text;
    badge.appendChild(micro);
  } else {
    badge.textContent = text;
  }
  return badge;
}

function createSwatchBox(layer, item, options = {}) {
  const swatchBox = document.createElement('div');
  swatchBox.className = options.className || 'shop-item-swatch';

  if (
    (layer === 'bangs' && item.id === 'bangs-none') ||
    (layer === 'roomRug' && item.id === 'rug-none')
  ) {
    swatchBox.appendChild(createNoItemIcon());
    return swatchBox;
  }

  const previewSvg = isRoomLayer(layer)
    ? createRoomItemPreviewSvg(layer, item.id, {
        roomSheet: options.roomSheet || 'sheet-blue',
      })
    : createLayerPreviewSvg(layer, item.id, {
        skin: options.skin || 'skin-warm',
        hairColor: options.hairColor || 'hair-brown',
        eyeColor: options.eyeColor || 'eye-black',
      });

  if (previewSvg) {
    const isWide =
      layer === 'roomWall' ||
      layer === 'roomRug' ||
      layer === 'roomSheet' ||
      layer === 'roomFloorExtra' ||
      item.id === 'prank-xbox-one' ||
      item.id === 'sticker-acdc' ||
      item.id === 'art-one-ring';

    if (isWide) {
      previewSvg.setAttribute('width', options.wideWidth || '64');
      previewSvg.setAttribute('height', options.wideHeight || '42');
    } else {
      const size =
        layer === 'background' ? (options.bgSize || '52') : (options.itemSize || '48');
      previewSvg.setAttribute('width', size);
      previewSvg.setAttribute('height', size);
    }
    swatchBox.appendChild(previewSvg);
  } else {
    const swatch = document.createElement('span');
    swatch.className = 'swatch-pixel';
    swatch.style.backgroundColor = item.swatch;
    swatchBox.appendChild(swatch);
  }

  return swatchBox;
}

/* ==========================================================================
   ONBOARDING
   ========================================================================== */

export function renderOnboarding(draft) {
  if (!draft) return;

  document.body.classList.add('is-onboarding');

  const view = document.getElementById('view-onboarding');
  if (!view) return;

  const avatarMount = document.getElementById('onboarding-avatar-mount');
  if (avatarMount) {
    const signature = JSON.stringify(draft.equipped);
    if (signature !== lastOnboardingSignature) {
      renderAvatar(avatarMount, draft.equipped, {
        ariaLabel: 'Prévia do seu avatar',
      });
      lastOnboardingSignature = signature;
    }
  }

  const greetingEl = document.getElementById('onboarding-greeting');
  if (greetingEl) {
    const cleanName = (draft.displayName || '').trim();
    greetingEl.textContent = cleanName
      ? `Olá, ${cleanName}! Esse é seu visual inicial.`
      : 'Seu visual inicial aparece aqui.';
  }

  const nameInput = document.getElementById('onboarding-name');
  if (nameInput && document.activeElement !== nameInput) {
    const targetName = draft.displayName || '';
    if (nameInput.value !== targetName) {
      nameInput.value = targetName;
    }
  }

  const errorEl = document.getElementById('onboarding-error');
  if (errorEl) {
    errorEl.hidden = !draft.error;
    errorEl.textContent = draft.error || '';
  }

  view.querySelectorAll('input[name="onboarding-gender"]').forEach((input) => {
    input.checked = input.value === draft.gender;
  });

  const activeHairTab =
    draft.hairTab || (draft.gender === 'nonbinary' ? 'unisex' : draft.gender || 'boy');
  view.querySelectorAll('input[name="onboarding-hair-tab"]').forEach((input) => {
    input.checked = input.value === activeHairTab;
  });

  view.querySelectorAll('#onboarding-hair-style-group [data-gender-group]').forEach((group) => {
    group.hidden = group.dataset.genderGroup !== activeHairTab;
  });

  view.querySelectorAll('input[name="onboarding-skin"]').forEach((input) => {
    input.checked = (input.dataset.itemId || input.value) === draft.equipped.skin;
  });

  view.querySelectorAll('input[name="onboarding-eye-color"]').forEach((input) => {
    input.checked = (input.dataset.itemId || input.value) === draft.equipped.eyeColor;
  });

  view.querySelectorAll('input[name="onboarding-hair-style"]').forEach((input) => {
    input.checked = (input.dataset.itemId || input.value) === draft.equipped.hairStyle;
  });

  view.querySelectorAll('input[name="onboarding-hair-color"]').forEach((input) => {
    input.checked = (input.dataset.itemId || input.value) === draft.equipped.hairColor;
  });

  view.querySelectorAll('input[name="onboarding-bangs"]').forEach((input) => {
    input.checked = (input.dataset.itemId || input.value) === draft.equipped.bangs;
  });

  const previewOptions = {
    skin: draft.equipped.skin || 'skin-warm',
    hairColor: draft.equipped.hairColor || 'hair-brown',
    eyeColor: draft.equipped.eyeColor || 'eye-black',
  };
  const previewKey = JSON.stringify(previewOptions);
  const previewChanged = previewKey !== lastOnboardingPreviewKey;

  view.querySelectorAll('[data-preview-layer]').forEach((slot) => {
    const layer = slot.dataset.previewLayer;
    const itemId = slot.dataset.previewId;
    if (!layer || !itemId) return;
    if (layer === 'bangs' && itemId === 'bangs-none') return;
    if (!previewChanged && slot.firstChild) return;

    const svg = createLayerPreviewSvg(layer, itemId, previewOptions);
    if (svg) {
      svg.setAttribute('width', '40');
      svg.setAttribute('height', '40');
      slot.replaceChildren(svg);
    }
  });
  lastOnboardingPreviewKey = previewKey;
}

/* ==========================================================================
   APP PRINCIPAL (5 ABAS)
   ========================================================================== */

function renderTopbar(state) {
  const streakCountEl = document.getElementById('streak-count');
  const streakUnitEl = document.getElementById('streak-unit');
  const coinBalanceEl = document.getElementById('coin-balance');
  const userLevelEl = document.getElementById('user-level');
  const xpFillEl = document.getElementById('xp-bar-fill');
  const xpTextEl = document.getElementById('xp-text');
  const xpTrackEl = document.querySelector('.xp-track');

  const currentStreak = state.streak.current;
  if (streakCountEl) {
    streakCountEl.textContent = String(currentStreak).padStart(2, '0');
  }
  if (streakUnitEl) {
    streakUnitEl.textContent = currentStreak === 1 ? 'DIA' : 'DIAS';
  }
  if (coinBalanceEl) {
    coinBalanceEl.textContent = String(state.profile.coins);
  }

  const levelInfo = getLevelInfo(state.profile.xp);
  const levelLabel = `LV ${String(levelInfo.level).padStart(2, '0')}`;

  if (userLevelEl) userLevelEl.textContent = levelLabel;
  if (xpFillEl) xpFillEl.style.width = `${levelInfo.percent}%`;
  if (xpTextEl) xpTextEl.textContent = `${levelInfo.xpInLevel}/${levelInfo.xpForNextLevel} XP`;
  if (xpTrackEl) xpTrackEl.setAttribute('aria-valuenow', String(levelInfo.percent));

  const panelLevelEl = document.getElementById('panel-level');
  if (panelLevelEl) panelLevelEl.textContent = levelLabel;

  const profileNameEl = document.getElementById('profile-name');
  if (profileNameEl) profileNameEl.textContent = state.profile.displayName;

  const avatarProfileNameEl = document.getElementById('avatar-profile-name');
  if (avatarProfileNameEl) avatarProfileNameEl.textContent = state.profile.displayName;

  const equippedTitleObj = state.inventory?.equippedTitle
    ? getTitleById(state.inventory.equippedTitle)
    : null;

  const titleTodayEl = document.getElementById('profile-title-today');
  const titleAvatarEl = document.getElementById('profile-title-avatar');
  for (const el of [titleTodayEl, titleAvatarEl]) {
    if (!el) continue;
    if (equippedTitleObj) {
      el.hidden = false;
      el.textContent = equippedTitleObj.name;
    } else {
      el.hidden = true;
      el.textContent = '';
    }
  }
}

function renderTaskList(state, todayKey) {
  const todayDateEl = document.getElementById('today-date');
  const dailyProgressEl = document.getElementById('daily-progress');
  const listEl = document.getElementById('task-list');
  const emptyEl = document.getElementById('task-empty');

  if (todayDateEl) {
    todayDateEl.textContent = `${formatDateLabel(todayKey)} · 1 ação mantém a ofensiva acesa.`;
  }

  const progress = getDailyProgress(state, todayKey);
  if (dailyProgressEl) {
    dailyProgressEl.textContent = `${progress.completed}/${progress.total}`;
  }

  if (!listEl) return;

  const activeBoost = state.inventory?.xpBoost || null;
  const tasks = getTodayTasks(state, todayKey);
  const fragment = document.createDocumentFragment();

  for (const task of tasks) {
    const reward = TASK_REWARDS[task.weight] || TASK_REWARDS.medium;
    const isPastLocked =
      task.completed && Boolean(task.completedDate) && task.completedDate !== todayKey;

    const displayedXp = task.completed && task.heldXp > 0
      ? task.heldXp
      : activeBoost && activeBoost.remaining > 0 && task.heldXp === 0
        ? Math.round(reward.xp * activeBoost.multiplier)
        : reward.xp;

    const li = document.createElement('li');
    li.className = task.completed ? 'task-item is-done' : 'task-item';
    li.dataset.taskId = task.id;
    li.dataset.weight = task.weight;

    const checkBtn = document.createElement('button');
    checkBtn.className = 'task-check';
    checkBtn.type = 'button';
    checkBtn.disabled = isPastLocked;
    checkBtn.setAttribute('aria-pressed', String(task.completed));
    checkBtn.setAttribute(
      'aria-label',
      isPastLocked
        ? `Meta concluída em dia anterior: ${task.title}`
        : task.completed
          ? `Desfazer conclusão: ${task.title}`
          : `Concluir meta: ${task.title}`,
    );
    checkBtn.appendChild(createCheckIcon());

    const body = document.createElement('div');
    body.className = 'task-body';

    const title = document.createElement('p');
    title.className = 'task-title';
    title.textContent = task.title;

    const meta = document.createElement('div');
    meta.className = 'task-meta';
    if (task.completed) {
      meta.appendChild(createBadge('badge--done', 'Concluída'));
    }

    const catObj = task.category ? getCategoryById(task.category) : null;
    if (catObj) {
      meta.appendChild(createBadge(catObj.badgeClass, catObj.label));
    }

    meta.appendChild(createBadge(`badge--${task.weight}`, reward.label));
    meta.appendChild(createBadge('badge--reward', `+${displayedXp} XP`, true));
    meta.appendChild(createBadge('badge--reward', `+${reward.coins} MOEDAS`, true));

    body.append(title, meta);

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'icon-btn';
    deleteBtn.type = 'button';
    deleteBtn.dataset.action = 'delete-task';
    deleteBtn.setAttribute('aria-label', `Excluir meta: ${task.title}`);
    deleteBtn.appendChild(createCloseIcon());

    li.append(checkBtn, body, deleteBtn);
    fragment.appendChild(li);
  }

  listEl.replaceChildren(fragment);
  if (emptyEl) {
    emptyEl.hidden = tasks.length > 0;
  }
}

function renderStatusPanel(state, todayKey) {
  const statusEl = document.getElementById('today-streak-status');
  const shieldStatusEl = document.getElementById('shield-status');
  const boostRowEl = document.getElementById('xp-boost-row');
  const boostStatusEl = document.getElementById('xp-boost-status');

  const metrics = computeStreakMetrics(
    state.streak.activeDates,
    state.streak.shieldedDates,
    todayKey,
  );

  if (statusEl) {
    const statusMap = {
      active_today: { text: 'Chama acesa', done: true },
      shielded_pending: { text: 'Protegida por escudo', done: true },
      pending_today: { text: 'Falta 1 meta hoje', done: false },
      broken: { text: 'Ofensiva reiniciada', done: false },
      inactive: { text: 'Comece com 1 meta', done: false },
    };
    const info = statusMap[metrics.status] || statusMap.inactive;
    statusEl.textContent = info.text;
    statusEl.className = info.done
      ? 'status-row-value status-row-value--done'
      : 'status-row-value';
  }

  if (shieldStatusEl) {
    shieldStatusEl.textContent = `${state.inventory.shields}/${SHIELD_PRODUCT.maxQuantity}`;
  }

  const activeBoost = state.inventory?.xpBoost || null;
  if (boostRowEl && boostStatusEl) {
    if (activeBoost && activeBoost.remaining > 0) {
      boostRowEl.hidden = false;
      const metaLabel = activeBoost.remaining === 1 ? '1 meta' : `${activeBoost.remaining} metas`;
      boostStatusEl.textContent = `${formatMultiplier(activeBoost.multiplier)}x · ${metaLabel}`;
    } else {
      boostRowEl.hidden = true;
      boostStatusEl.textContent = '';
    }
  }
}

function markBookshelfInteractive(mountEl, isUnlocked) {
  if (!mountEl) return;
  const shelfGroup = mountEl.querySelector('[data-room-layer="bookshelf"]');
  if (!shelfGroup) return;

  if (isUnlocked) {
    shelfGroup.style.cursor = 'pointer';
    shelfGroup.setAttribute('role', 'button');
    shelfGroup.setAttribute('tabindex', '0');
    shelfGroup.setAttribute('aria-label', 'Abrir estante de livros lidos em 2027');
    shelfGroup.setAttribute('data-open-bookshelf', 'true');
  } else {
    shelfGroup.style.cursor = '';
    shelfGroup.removeAttribute('role');
    shelfGroup.removeAttribute('tabindex');
    shelfGroup.removeAttribute('aria-label');
    shelfGroup.removeAttribute('data-open-bookshelf');
  }
}

function renderAvatarsAndRoomScenes(state) {
  const avatarSignature = JSON.stringify(state.inventory.equipped);
  if (avatarSignature !== lastAvatarSignature) {
    const previewMount = document.getElementById('avatar-preview-mount');
    if (previewMount) {
      renderAvatar(previewMount, state.inventory.equipped, {
        ariaLabel: 'Avatar atual equipado',
      });
      lastAvatarSignature = avatarSignature;
    }
  }

  const bookshelfUnlocked = Boolean(state.inventory?.bookshelfUnlocked);
  const roomSceneSignature = JSON.stringify({
    room: state.inventory.room,
    equipped: state.inventory.equipped,
    bookshelfUnlocked,
  });
  if (roomSceneSignature !== lastRoomSceneSignature) {
    const todayMount = document.getElementById('avatar-today-mount');
    const roomMount = document.getElementById('room-preview-mount');

    if (todayMount) {
      renderRoom(todayMount, state.inventory.room, state.inventory.equipped, {
        ariaLabel: 'Seu quarto e avatar em pixel art',
      });
      markBookshelfInteractive(todayMount, bookshelfUnlocked);
    }
    if (roomMount) {
      renderRoom(roomMount, state.inventory.room, state.inventory.equipped, {
        ariaLabel: 'Prévia em destaque do seu quarto',
      });
      markBookshelfInteractive(roomMount, bookshelfUnlocked);
    }

    if (todayMount && roomMount) {
      lastRoomSceneSignature = roomSceneSignature;
    }
  }
}

function renderEquippedSummary(state) {
  const summaryEl = document.getElementById('equipped-summary');
  if (!summaryEl) return;

  const fragment = document.createDocumentFragment();

  for (const layer of EQUIPPED_SUMMARY_LAYERS) {
    const equippedId = state.inventory.equipped[layer];
    const item = equippedId ? getItemById(equippedId) : null;

    const row = document.createElement('div');
    row.className = 'equipped-row';

    const label = document.createElement('span');
    label.className = 'equipped-layer';
    label.textContent = LAYER_LABELS[layer] || layer;

    const name = document.createElement('span');
    name.className = 'equipped-name';
    name.textContent = item ? item.name : 'Nenhum';

    row.append(label, name);
    fragment.appendChild(row);
  }

  const activeAccs = Array.isArray(state.inventory.equipped.accessories)
    ? state.inventory.equipped.accessories
    : [];
  const accRow = document.createElement('div');
  accRow.className = 'equipped-row';
  const accLabel = document.createElement('span');
  accLabel.className = 'equipped-layer';
  accLabel.textContent = 'Acessórios';
  const accName = document.createElement('span');
  accName.className = 'equipped-name';
  accName.textContent =
    activeAccs.length > 0
      ? activeAccs.map((id) => getItemById(id)?.name || id).join(', ')
      : 'Nenhum';
  accRow.append(accLabel, accName);
  fragment.appendChild(accRow);

  summaryEl.replaceChildren(fragment);
}

function renderAvatarNavigation(state, activeTab = 'wardrobe', activeSubfilter = 'all') {
  const safeTab = ['wardrobe', 'base', 'titles', 'profile'].includes(activeTab)
    ? activeTab
    : 'wardrobe';

  const mainTabsEl = document.getElementById('avatar-main-tabs');
  if (mainTabsEl) {
    mainTabsEl.querySelectorAll('[data-avatar-tab]').forEach((btn) => {
      const isCurrent = btn.dataset.avatarTab === safeTab;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-pressed', String(isCurrent));
    });
  }

  const sectionsRoot = document.getElementById('wardrobe-sections');
  if (sectionsRoot) {
    sectionsRoot.querySelectorAll('[data-avatar-section]').forEach((section) => {
      section.hidden = section.dataset.avatarSection !== safeTab;
    });
  }

  const subcontrolsRow = document.getElementById('avatar-subcontrols-row');
  const subfiltersEl = document.getElementById('avatar-subfilters');
  const subDefs = AVATAR_SUBCATEGORIES[safeTab] || null;

  if (subcontrolsRow) {
    subcontrolsRow.hidden = !subDefs;
  }

  const activeSubDef = subDefs
    ? subDefs.find((sub) => sub.id === activeSubfilter) || subDefs[0]
    : null;
  const resolvedSubId = activeSubDef ? activeSubDef.id : 'all';

  if (subDefs && subfiltersEl) {
    const ownedSet = new Set(state.inventory.ownedItems || []);
    const allTitles = getAllTitles();
    const unlockedSet = new Set(state.inventory?.unlockedTitles || []);

    const getSubCount = (sub) => {
      if (safeTab === 'titles') {
        if (sub.id === 'unlocked') return unlockedSet.size;
        if (sub.id === 'locked') return allTitles.length - unlockedSet.size;
        return allTitles.length;
      }
      const layers = sub.layers || [];
      let total = 0;
      for (const layer of layers) {
        total += getItemsByLayer(layer).filter((item) => ownedSet.has(item.id)).length;
      }
      return total;
    };

    const subFrag = document.createDocumentFragment();
    for (const sub of subDefs) {
      const isCurrent = sub.id === resolvedSubId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = isCurrent ? 'subfilter-pill is-active' : 'subfilter-pill';
      btn.dataset.avatarSubfilter = sub.id;
      btn.setAttribute('aria-pressed', String(isCurrent));

      btn.append(document.createTextNode(sub.label));
      const countSpan = document.createElement('span');
      countSpan.className = 'subfilter-count';
      countSpan.textContent = `(${getSubCount(sub)})`;
      btn.append(countSpan);

      subFrag.appendChild(btn);
    }
    subfiltersEl.replaceChildren(subFrag);
  }

  if (safeTab === 'wardrobe' || safeTab === 'base') {
    const blockId = safeTab === 'wardrobe' ? 'wardrobe-items-block' : 'wardrobe-base-block';
    const blockEl = document.getElementById(blockId);
    if (blockEl) {
      blockEl.querySelectorAll('[data-avatar-sub]').forEach((group) => {
        group.hidden = resolvedSubId !== 'all' && group.dataset.avatarSub !== resolvedSubId;
      });
    }
  }

  return { safeTab, resolvedSubId };
}

function renderTitlesSection(state, titleFilter = 'all') {
  const grid = document.getElementById('wardrobe-titles-grid');
  const countEl = document.getElementById('wardrobe-titles-count');
  if (!grid) return;

  const allTitles = getAllTitles();
  const unlockedSet = new Set(state.inventory?.unlockedTitles || []);
  const equippedTitleId = state.inventory?.equippedTitle || null;

  if (countEl) {
    countEl.textContent = `${unlockedSet.size}/${allTitles.length}`;
  }

  const fragment = document.createDocumentFragment();

  if (titleFilter !== 'locked') {
    const noneCard = document.createElement('article');
    noneCard.className = equippedTitleId === null ? 'title-card is-equipped' : 'title-card';

    const noneTop = document.createElement('div');
    noneTop.className = 'title-card-top';
    const noneCat = document.createElement('span');
    noneCat.className = 'title-card-category';
    noneCat.textContent = 'Padrão';
    noneTop.appendChild(noneCat);

    const noneName = document.createElement('p');
    noneName.className = 'title-card-name';
    noneName.textContent = 'Sem título';

    const noneDesc = document.createElement('p');
    noneDesc.className = 'title-card-desc';
    noneDesc.textContent = 'Exibe apenas o seu nome no perfil.';

    const noneBtn = document.createElement('button');
    noneBtn.type = 'button';
    if (equippedTitleId === null) {
      noneBtn.className = 'btn btn--done btn--sm btn--block';
      noneBtn.disabled = true;
      noneBtn.textContent = 'Equipado';
    } else {
      noneBtn.className = 'btn btn--sm btn--block';
      noneBtn.dataset.titleAction = 'unequip';
      noneBtn.textContent = 'Remover título';
    }

    noneCard.append(noneTop, noneName, noneDesc, noneBtn);
    fragment.appendChild(noneCard);
  }

  let visibleTitles = [];
  if (titleFilter === 'unlocked') {
    visibleTitles = allTitles.filter((t) => unlockedSet.has(t.id));
  } else if (titleFilter === 'locked') {
    visibleTitles = allTitles.filter((t) => !unlockedSet.has(t.id));
  } else {
    visibleTitles = [
      ...allTitles.filter((t) => unlockedSet.has(t.id)),
      ...allTitles.filter((t) => !unlockedSet.has(t.id)),
    ];
  }

  if (visibleTitles.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent =
      titleFilter === 'locked'
        ? 'Você já desbloqueou todos os títulos!'
        : 'Nenhum título desbloqueado ainda. Confira a aba Bloqueados para ver as pistas!';
    fragment.appendChild(empty);
  }

  for (const title of visibleTitles) {
    const isUnlocked = unlockedSet.has(title.id);
    const isEquipped = equippedTitleId === title.id;

    const card = document.createElement('article');
    card.dataset.titleId = title.id;
    card.className = isEquipped
      ? 'title-card is-equipped'
      : isUnlocked
        ? 'title-card'
        : 'title-card is-locked';

    const top = document.createElement('div');
    top.className = 'title-card-top';

    const cat = document.createElement('span');
    cat.className = 'title-card-category';
    cat.textContent = title.category;
    top.appendChild(cat);

    if (isUnlocked) {
      top.appendChild(createBadge('badge--done', 'Liberado'));
    }

    const name = document.createElement('p');
    name.className = 'title-card-name';
    name.textContent = title.name;

    const desc = document.createElement('p');
    desc.className = 'title-card-desc';
    desc.textContent = title.description;

    const btn = document.createElement('button');
    btn.type = 'button';

    if (!isUnlocked) {
      btn.className = 'btn btn--sm btn--block';
      btn.disabled = true;
      btn.textContent = 'Bloqueado';
    } else if (isEquipped) {
      btn.className = 'btn btn--done btn--sm btn--block';
      btn.disabled = true;
      btn.textContent = 'Equipado';
    } else {
      btn.className = 'btn btn--soft btn--sm btn--block';
      btn.dataset.titleAction = 'equip';
      btn.dataset.titleId = title.id;
      btn.textContent = 'Usar título';
    }

    card.append(top, name, desc, btn);
    fragment.appendChild(card);
  }

  grid.replaceChildren(fragment);
}

function buildWardrobeItemCard(item, layer, isEquipped, previewOptions, actionType = 'wardrobe') {
  const card = document.createElement('article');
  card.dataset.itemId = item.id;
  card.dataset.layer = layer;
  card.className = isEquipped ? 'wardrobe-item is-equipped' : 'wardrobe-item';

  const swatchBox = createSwatchBox(layer, item, {
    className: 'shop-item-swatch',
    ...previewOptions,
    bgSize: '48',
    itemSize: '44',
  });

  const info = document.createElement('div');
  info.className = 'shop-item-info';

  const nameText = document.createElement('p');
  nameText.className = 'shop-item-name';
  nameText.textContent = item.name;
  info.appendChild(nameText);

  const btn = document.createElement('button');
  btn.type = 'button';

  if (layer === 'accessory') {
    btn.className = isEquipped ? 'btn btn--done btn--sm btn--block' : 'btn btn--sm btn--block';
    btn.dataset.wardrobeAction = 'toggle-accessory';
    btn.dataset.itemId = item.id;
    btn.textContent = isEquipped ? 'Vestindo · Tirar' : 'Combinar';
  } else if (isEquipped) {
    btn.className = 'btn btn--done btn--sm btn--block';
    btn.disabled = true;
    btn.textContent = 'Equipado';
  } else {
    btn.className = 'btn btn--sm btn--block';
    if (actionType === 'room') {
      btn.dataset.roomAction = 'equip';
    } else {
      btn.dataset.wardrobeAction = 'equip';
    }
    btn.dataset.layer = layer;
    btn.dataset.itemId = item.id;
    btn.textContent = 'Usar';
  }

  card.append(swatchBox, info, btn);
  return card;
}

function buildUnequipWardrobeCard({ layer, label, action, isEquipped, isRoom = false, disabled = false }) {
  const card = document.createElement('article');
  card.dataset.itemId = `${layer}-none`;
  card.dataset.layer = layer;
  card.className = isEquipped ? 'wardrobe-item is-equipped' : 'wardrobe-item';

  const swatch = document.createElement('div');
  swatch.className = 'shop-item-swatch';
  swatch.appendChild(createNoItemIcon());

  const info = document.createElement('div');
  info.className = 'shop-item-info';

  const name = document.createElement('p');
  name.className = 'shop-item-name';
  name.textContent = label;
  info.appendChild(name);

  const btn = document.createElement('button');
  btn.type = 'button';
  if (isEquipped) {
    btn.className = 'btn btn--done btn--sm btn--block';
    btn.disabled = true;
    btn.textContent = 'Limpo';
  } else {
    btn.className = 'btn btn--sm btn--block';
    btn.disabled = disabled;
    if (isRoom) {
      btn.dataset.roomAction = action;
    } else {
      btn.dataset.wardrobeAction = action;
    }
    btn.textContent = 'Tirar todos';
  }

  card.append(swatch, info, btn);
  return card;
}

function buildRoomCollectionCard(item, layer, isActive, activeLabel, inactiveLabel, previewOptions) {
  const card = document.createElement('article');
  card.dataset.itemId = item.id;
  card.dataset.layer = layer;
  card.className = isActive ? 'wardrobe-item is-equipped' : 'wardrobe-item';

  const swatchBox = createSwatchBox(layer, item, {
    className: 'shop-item-swatch',
    ...previewOptions,
    itemSize: '44',
  });

  const info = document.createElement('div');
  info.className = 'shop-item-info';

  const nameText = document.createElement('p');
  nameText.className = 'shop-item-name';
  nameText.textContent = item.name;
  info.appendChild(nameText);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = isActive ? 'btn btn--done btn--sm btn--block' : 'btn btn--sm btn--block';
  btn.dataset.roomAction = 'toggle-collection';
  btn.dataset.layer = layer;
  btn.dataset.itemId = item.id;
  btn.textContent = isActive ? activeLabel : inactiveLabel;

  card.append(swatchBox, info, btn);
  return card;
}

function renderWardrobe(state, options = {}) {
  const wardrobeError = options.wardrobeError || '';
  const activeHairTab =
    options.wardrobeHairTab ||
    (state.profile.gender === 'nonbinary' ? 'unisex' : state.profile.gender || 'boy');

  const { safeTab, resolvedSubId } = renderAvatarNavigation(
    state,
    options.avatarTab || 'wardrobe',
    options.avatarSubfilter || 'all',
  );

  const nameInput = document.getElementById('wardrobe-name-input');
  if (nameInput && document.activeElement !== nameInput) {
    nameInput.value = state.profile.displayName || '';
  }

  document.querySelectorAll('input[name="wardrobe-gender"]').forEach((input) => {
    input.checked = input.value === state.profile.gender;
  });

  document.querySelectorAll('input[name="wardrobe-hair-tab"]').forEach((input) => {
    input.checked = input.value === activeHairTab;
  });

  const errorEl = document.getElementById('wardrobe-profile-error');
  if (errorEl) {
    errorEl.hidden = !wardrobeError;
    errorEl.textContent = wardrobeError;
  }

  renderTitlesSection(state, safeTab === 'titles' ? resolvedSubId : 'all');

  const ownedSet = new Set(state.inventory.ownedItems || []);
  const activeAccSet = new Set(
    Array.isArray(state.inventory.equipped.accessories)
      ? state.inventory.equipped.accessories
      : [],
  );

  const previewOptions = {
    skin: state.inventory.equipped.skin || 'skin-warm',
    hairColor: state.inventory.equipped.hairColor || 'hair-brown',
    eyeColor: state.inventory.equipped.eyeColor || 'eye-black',
  };

  for (const { layer, containerId } of WARDROBE_CONTAINERS) {
    const grid = document.getElementById(containerId);
    if (!grid) continue;

    const pool =
      layer === 'hairStyle'
        ? getHairStyleItemsByGender(activeHairTab)
        : getItemsByLayer(layer);

    const ownedItems = pool.filter((item) => ownedSet.has(item.id));
    const fragment = document.createDocumentFragment();

    for (const item of ownedItems) {
      const isEquipped =
        layer === 'accessory'
          ? activeAccSet.has(item.id)
          : state.inventory.equipped[layer] === item.id;

      fragment.appendChild(
        buildWardrobeItemCard(item, layer, isEquipped, previewOptions, 'wardrobe'),
      );
    }

    if (layer === 'hairStyle' && ownedItems.length === 0) {
      const emptyNote = document.createElement('p');
      emptyNote.className = 'empty-state';
      emptyNote.textContent =
        'Você ainda não comprou cortes desta categoria. Visite a Loja para desbloquear!';
      fragment.appendChild(emptyNote);
    }

    if (layer === 'accessory') {
      fragment.appendChild(
        buildUnequipWardrobeCard({
          layer: 'accessory',
          label: 'Sem acessórios',
          action: 'unequip-accessory',
          isEquipped: activeAccSet.size === 0,
          disabled: activeAccSet.size === 0,
        }),
      );
    }

    if (layer === 'pet') {
      fragment.appendChild(
        buildUnequipWardrobeCard({
          layer: 'pet',
          label: 'Sem mascote',
          action: 'unequip-pet',
          isEquipped: state.inventory.equipped.pet === null,
        }),
      );
    }

    grid.replaceChildren(fragment);
  }
}

function renderRoomSection(state) {
  const room = state.inventory.room || {};
  const ownedSet = new Set(state.inventory.ownedItems || []);
  const previewOptions = {
    roomSheet: room.roomSheet || 'sheet-blue',
  };

  const bookshelfUnlocked = Boolean(state.inventory?.bookshelfUnlocked);
  const booksCount = Array.isArray(state.inventory?.books2027)
    ? state.inventory.books2027.length
    : 0;
  const shelfTitleEl = document.getElementById('bookshelf-slot-title');
  const shelfDescEl = document.getElementById('bookshelf-slot-desc');
  if (shelfTitleEl && shelfDescEl) {
    if (bookshelfUnlocked) {
      shelfTitleEl.textContent = `Estante de 2027 · ${booksCount} ${booksCount === 1 ? 'livro' : 'livros'}`;
      shelfDescEl.textContent = 'Clique direto na estante no quarto para abrir e registrar suas leituras.';
    } else {
      shelfTitleEl.textContent = 'Estante de leitura · Em breve';
      shelfDescEl.textContent = 'Sua estante no canto direito vai guardar os livros que você ler.';
    }
  }

  const summaryEl = document.getElementById('room-equipped-summary');
  if (summaryEl) {
    const frag = document.createDocumentFragment();

    for (const layer of ROOM_SUMMARY_LAYERS) {
      const equippedId = room[layer];
      const item = equippedId ? getItemById(equippedId) : null;

      const row = document.createElement('div');
      row.className = 'equipped-row';

      const label = document.createElement('span');
      label.className = 'equipped-layer';
      label.textContent = LAYER_LABELS[layer] || layer;

      const name = document.createElement('span');
      name.className = 'equipped-name';
      name.textContent = item ? item.name : 'Nenhum';

      row.append(label, name);
      frag.appendChild(row);
    }

    const activePlushies = Array.isArray(room.plushies) ? room.plushies : [];
    const plushRow = document.createElement('div');
    plushRow.className = 'equipped-row';
    const plushLabel = document.createElement('span');
    plushLabel.className = 'equipped-layer';
    plushLabel.textContent = 'Pelúcias';
    const plushVal = document.createElement('span');
    plushVal.className = 'equipped-name';
    plushVal.textContent =
      activePlushies.length > 0
        ? activePlushies.map((id) => getItemById(id)?.name || id).join(', ')
        : 'Nenhuma';
    plushRow.append(plushLabel, plushVal);
    frag.appendChild(plushRow);

    const activeStickers = Array.isArray(room.stickers) ? room.stickers : [];
    const stickerRow = document.createElement('div');
    stickerRow.className = 'equipped-row';
    const stickerLabel = document.createElement('span');
    stickerLabel.className = 'equipped-layer';
    stickerLabel.textContent = 'Adesivos';
    const stickerVal = document.createElement('span');
    stickerVal.className = 'equipped-name';
    stickerVal.textContent =
      activeStickers.length > 0 ? `${activeStickers.length} colado(s)` : 'Nenhum';
    stickerRow.append(stickerLabel, stickerVal);
    frag.appendChild(stickerRow);

    summaryEl.replaceChildren(frag);
  }

  for (const { layer, containerId } of ROOM_SINGLE_CONTAINERS) {
    const grid = document.getElementById(containerId);
    if (!grid) continue;

    const ownedItems = getItemsByLayer(layer).filter((item) => ownedSet.has(item.id));
    const frag = document.createDocumentFragment();

    for (const item of ownedItems) {
      const isEquipped = room[layer] === item.id;
      frag.appendChild(
        buildWardrobeItemCard(item, layer, isEquipped, previewOptions, 'room'),
      );
    }

    if (layer === 'roomFloorExtra') {
      frag.appendChild(
        buildUnequipWardrobeCard({
          layer: 'roomFloorExtra',
          label: 'Sem halteres',
          action: 'unequip-floor-extra',
          isEquipped: room.roomFloorExtra === null,
          isRoom: true,
        }),
      );
    }

    grid.replaceChildren(frag);
  }

  const plushGrid = document.getElementById('room-plushies');
  if (plushGrid) {
    const ownedPlushies = getItemsByLayer('roomPlushie').filter((item) =>
      ownedSet.has(item.id),
    );
    const activeSet = new Set(Array.isArray(room.plushies) ? room.plushies : []);
    const frag = document.createDocumentFragment();

    if (ownedPlushies.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent =
        'Você ainda não tem pelúcias. Compre Pikachu de Garchomp, Gengar, Pimenta ou Sylveon na Loja!';
      frag.appendChild(empty);
    } else {
      for (const item of ownedPlushies) {
        frag.appendChild(
          buildRoomCollectionCard(
            item,
            'roomPlushie',
            activeSet.has(item.id),
            'Na cama · Tirar',
            'Colocar na cama',
            previewOptions,
          ),
        );
      }
    }
    plushGrid.replaceChildren(frag);
  }

  const stickerGrid = document.getElementById('room-stickers');
  if (stickerGrid) {
    const ownedStickers = getItemsByLayer('roomSticker').filter((item) =>
      ownedSet.has(item.id),
    );
    const activeSet = new Set(Array.isArray(room.stickers) ? room.stickers : []);
    const frag = document.createDocumentFragment();

    if (ownedStickers.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent =
        'Nenhum adesivo ainda. Compre adesivos na Loja ou suba de nível para liberar exclusivos!';
      frag.appendChild(empty);
    } else {
      for (const item of ownedStickers) {
        frag.appendChild(
          buildRoomCollectionCard(
            item,
            'roomSticker',
            activeSet.has(item.id),
            'Colado · Tirar',
            'Colar na porta',
            previewOptions,
          ),
        );
      }
    }
    stickerGrid.replaceChildren(frag);
  }
}

function renderCodeSection(state, codeFeedback = null) {
  const feedbackEl = document.getElementById('redeem-code-feedback');
  if (feedbackEl) {
    if (codeFeedback && codeFeedback.message) {
      feedbackEl.hidden = false;
      feedbackEl.textContent = codeFeedback.message;
      feedbackEl.classList.remove('is-success', 'is-error');
      if (codeFeedback.type === 'success') feedbackEl.classList.add('is-success');
      if (codeFeedback.type === 'error') feedbackEl.classList.add('is-error');
    } else {
      feedbackEl.hidden = true;
      feedbackEl.textContent = '';
      feedbackEl.classList.remove('is-success', 'is-error');
    }
  }

  const historyEl = document.getElementById('redeem-code-history');
  if (!historyEl) return;

  const redeemed = Array.isArray(state.inventory?.redeemedCodes)
    ? state.inventory.redeemedCodes
    : [];

  if (redeemed.length === 0) {
    historyEl.hidden = true;
    historyEl.textContent = '';
    return;
  }

  historyEl.hidden = false;
  historyEl.textContent = `Códigos resgatados (${redeemed.length}): ${redeemed.join(', ')}`;
}

function renderSuggestions(state, recentlyAddedIds = new Set()) {
  const gridEl = document.getElementById('suggestions-grid');
  if (!gridEl) return;

  const activeFilter = state.meta.lastEnergyFilter || 'all';
  const radio = document.getElementById(`filter-${activeFilter}`);
  if (radio && !radio.checked) {
    radio.checked = true;
  }

  const fragment = document.createDocumentFragment();
  for (const suggestion of SUGGESTIONS) {
    const reward = TASK_REWARDS[suggestion.energy] || TASK_REWARDS.medium;
    const justAdded = recentlyAddedIds.has(suggestion.id);

    const card = document.createElement('article');
    card.className = 'suggestion-card';
    card.dataset.energy = suggestion.energy;
    card.dataset.suggestionId = suggestion.id;

    const top = document.createElement('div');
    top.className = 'suggestion-card-top';
    top.appendChild(createBadge(`badge--${suggestion.energy}`, reward.label));
    top.appendChild(
      createBadge('badge--reward', `+${reward.xp} XP · +${reward.coins}`, true),
    );

    const title = document.createElement('h2');
    title.className = 'suggestion-title';
    title.textContent = suggestion.title;

    const desc = document.createElement('p');
    desc.className = 'suggestion-desc';
    desc.textContent = suggestion.description;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.action = 'add-suggestion';
    btn.dataset.suggestionId = suggestion.id;

    if (justAdded) {
      btn.className = 'btn btn--done btn--sm btn--block';
      btn.textContent = 'Adicionada a hoje';
    } else {
      btn.className = 'btn btn--soft btn--sm btn--block';
      btn.textContent = '+ Adicionar';
    }

    card.append(top, title, desc, btn);
    fragment.appendChild(card);
  }

  gridEl.replaceChildren(fragment);
}

function renderShopPotions(state) {
  const potionsGrid = document.getElementById('shop-potions-grid');
  if (!potionsGrid) return;

  const coins = state.profile.coins;
  const activeBoost = state.inventory?.xpBoost || null;
  const fragment = document.createDocumentFragment();

  for (const potion of XP_POTIONS) {
    const isSameActive =
      activeBoost &&
      activeBoost.remaining > 0 &&
      Number(activeBoost.multiplier) === potion.multiplier;
    const isOtherActive =
      activeBoost &&
      activeBoost.remaining > 0 &&
      Number(activeBoost.multiplier) !== potion.multiplier;

    const card = document.createElement('article');
    card.className = isSameActive ? 'potion-card is-active' : 'potion-card';
    card.dataset.potionId = potion.id;

    const head = document.createElement('div');
    head.className = 'potion-head';

    const iconBox = document.createElement('div');
    iconBox.className = 'potion-icon-box';
    iconBox.appendChild(createPotionIcon(potion.swatch, 28));

    const textWrap = document.createElement('div');

    const titleRow = document.createElement('div');
    titleRow.className = 'potion-title-row';

    const title = document.createElement('h3');
    title.className = 'potion-title';
    title.textContent = potion.name;
    titleRow.appendChild(title);

    titleRow.appendChild(createBadge('badge--reward', `+${potion.xpReward} XP`, true));

    if (isSameActive) {
      const remLabel =
        activeBoost.remaining === 1 ? '1 META' : `${activeBoost.remaining} METAS`;
      titleRow.appendChild(createBadge('badge--done', `ATIVA · ${remLabel}`, true));
    }

    const desc = document.createElement('p');
    desc.className = 'potion-desc';
    desc.textContent = potion.description;

    textWrap.append(titleRow, desc);
    head.append(iconBox, textWrap);

    const footer = document.createElement('div');
    footer.className = 'potion-footer';

    const priceTag = document.createElement('span');
    priceTag.className = 'price-tag px-micro';
    priceTag.textContent = `${potion.price} MOEDAS`;

    const btn = document.createElement('button');
    btn.type = 'button';

    if (isOtherActive) {
      btn.className = 'btn btn--sm';
      btn.disabled = true;
      btn.textContent = 'Outra poção ativa';
    } else if (coins < potion.price) {
      const missing = potion.price - coins;
      btn.className = 'btn btn--sm';
      btn.disabled = true;
      btn.textContent = `Faltam ${missing} moedas`;
    } else {
      btn.className = 'btn btn--primary btn--sm';
      btn.dataset.shopAction = 'buy-potion';
      btn.dataset.potionId = potion.id;
      btn.textContent = isSameActive ? `+${potion.charges} metas` : 'Comprar poção';
    }

    footer.append(priceTag, btn);
    card.append(head, footer);
    fragment.appendChild(card);
  }

  potionsGrid.replaceChildren(fragment);
}

function renderShop(state, { shopFilter = 'avatar', shopSubfilter = 'all', shopHideOwned = false } = {}) {
  const dept = ['avatar', 'room', 'potions'].includes(shopFilter) ? shopFilter : 'avatar';

  const shieldCard = document.getElementById('shield-shop-card');
  const potionsSection = document.getElementById('shop-potions-section');
  const catalogSection = document.getElementById('shop-catalog-section');
  const catalogTitle = document.getElementById('shop-catalog-title');
  const controlsRow = document.getElementById('shop-controls-row');
  const subfiltersEl = document.getElementById('shop-subfilters');
  const hideOwnedInput = document.getElementById('shop-hide-owned');

  const shieldCountEl = document.getElementById('shield-count');
  const buyShieldBtn = document.getElementById('buy-shield-btn');
  const shieldPriceEl = document.querySelector('#shield-shop-card .price-tag');
  const shopGridEl = document.getElementById('shop-items-grid');
  const shopEmptyEl = document.getElementById('shop-empty');

  const filterRadio = document.getElementById(`shop-filter-${dept}`);
  if (filterRadio instanceof HTMLInputElement && !filterRadio.checked) {
    filterRadio.checked = true;
  }

  if (hideOwnedInput instanceof HTMLInputElement) {
    hideOwnedInput.checked = Boolean(shopHideOwned);
  }

  const showUtility = dept === 'potions';
  const showCatalog = !showUtility;

  if (shieldCard) shieldCard.hidden = !showUtility;
  if (potionsSection) potionsSection.hidden = !showUtility;
  if (catalogSection) catalogSection.hidden = !showCatalog;
  if (controlsRow) controlsRow.hidden = !showCatalog;

  const shields = state.inventory.shields;
  const maxShields = SHIELD_PRODUCT.maxQuantity;
  const coins = state.profile.coins;

  if (shieldCountEl) shieldCountEl.textContent = `${shields}/${maxShields}`;
  if (shieldPriceEl) shieldPriceEl.textContent = `${SHIELD_PRODUCT.price} MOEDAS`;

  if (buyShieldBtn) {
    if (shields >= maxShields) {
      buyShieldBtn.disabled = true;
      buyShieldBtn.className = 'btn btn--done btn--sm';
      buyShieldBtn.textContent = 'Máximo atingido';
    } else if (coins < SHIELD_PRODUCT.price) {
      const missing = SHIELD_PRODUCT.price - coins;
      buyShieldBtn.disabled = true;
      buyShieldBtn.className = 'btn btn--sm';
      buyShieldBtn.textContent = `Faltam ${missing} moedas`;
    } else {
      buyShieldBtn.disabled = false;
      buyShieldBtn.className = 'btn btn--primary btn--sm';
      buyShieldBtn.textContent = 'Comprar escudo';
    }
  }

  renderShopPotions(state);

  if (!shopGridEl || !showCatalog) return;

  const ownedSet = new Set(state.inventory.ownedItems || []);
  const deptItems = getVisibleShopItems(dept);
  const subDefs = SHOP_SUBCATEGORIES[dept] || [];
  const activeSubDef = subDefs.find((sub) => sub.id === shopSubfilter) || subDefs[0];

  const matchesSubfilter = (item, subDef) => {
    if (!subDef || !subDef.layers) return true;
    return subDef.layers.includes(item.layer);
  };

  const isVisibleUnderToggle = (item) => {
    if (!shopHideOwned) return true;
    return item.isPrank || !ownedSet.has(item.id);
  };

  if (subfiltersEl) {
    const subFrag = document.createDocumentFragment();
    for (const sub of subDefs) {
      const count = deptItems.filter(
        (item) => matchesSubfilter(item, sub) && isVisibleUnderToggle(item),
      ).length;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        activeSubDef && sub.id === activeSubDef.id
          ? 'subfilter-pill is-active'
          : 'subfilter-pill';
      btn.dataset.shopSubfilter = sub.id;
      btn.setAttribute('aria-pressed', String(Boolean(activeSubDef && sub.id === activeSubDef.id)));

      btn.append(document.createTextNode(sub.label));
      const countSpan = document.createElement('span');
      countSpan.className = 'subfilter-count';
      countSpan.textContent = `(${count})`;
      btn.append(countSpan);

      subFrag.appendChild(btn);
    }
    subfiltersEl.replaceChildren(subFrag);
  }

  if (catalogTitle) {
    const deptLabel = dept === 'room' ? 'Quarto' : 'Avatar';
    catalogTitle.textContent =
      activeSubDef && activeSubDef.id !== 'all'
        ? `${deptLabel} · ${activeSubDef.label}`
        : `${deptLabel} · Todos os itens`;
  }

  const filteredItems = deptItems.filter(
    (item) => matchesSubfilter(item, activeSubDef) && isVisibleUnderToggle(item),
  );

  const previewOptions = {
    skin: state.inventory.equipped.skin || 'skin-warm',
    hairColor: state.inventory.equipped.hairColor || 'hair-brown',
    eyeColor: state.inventory.equipped.eyeColor || 'eye-black',
    roomSheet: state.inventory.room?.roomSheet || 'sheet-blue',
  };
  const fragment = document.createDocumentFragment();

  for (const item of filteredItems) {
    const isOwned = !item.isPrank && ownedSet.has(item.id);

    const card = document.createElement('article');
    card.dataset.itemId = item.id;
    card.dataset.layer = item.layer;
    card.className = isOwned ? 'shop-item is-owned' : 'shop-item is-locked';

    const swatchBox = createSwatchBox(item.layer, item, {
      className: 'shop-item-swatch',
      ...previewOptions,
    });

    const info = document.createElement('div');
    info.className = 'shop-item-info';

    const layerText = document.createElement('p');
    layerText.className = 'shop-item-layer';
    layerText.textContent = LAYER_LABELS[item.layer] || item.layer;

    const nameText = document.createElement('p');
    nameText.className = 'shop-item-name';
    nameText.textContent = item.name;

    info.append(layerText, nameText);

    if (!isOwned && item.xpReward > 0) {
      const xpWrap = document.createElement('div');
      xpWrap.className = 'shop-item-xp';
      xpWrap.appendChild(createBadge('badge--reward', `+${item.xpReward} XP`, true));
      info.appendChild(xpWrap);
    }

    const btn = document.createElement('button');
    btn.type = 'button';

    if (isOwned) {
      btn.className = 'btn btn--sm btn--block';
      btn.dataset.shopAction = item.category === 'room' ? 'go-room' : 'go-avatar';
      btn.textContent = item.category === 'room' ? 'Na aba Quarto' : 'Na aba Avatar';
    } else if (coins >= item.price) {
      btn.className = 'btn btn--soft btn--sm btn--block';
      btn.dataset.shopAction = 'buy';
      btn.dataset.itemId = item.id;

      const priceSpan = document.createElement('span');
      priceSpan.className = 'px-micro';
      priceSpan.textContent = String(item.price);
      btn.append(priceSpan, document.createTextNode(' · Comprar'));
    } else {
      const missing = item.price - coins;
      btn.className = 'btn btn--sm btn--block';
      btn.disabled = true;
      btn.title = `Faltam ${missing} moedas`;

      const priceSpan = document.createElement('span');
      priceSpan.className = 'px-micro';
      priceSpan.textContent = String(item.price);
      btn.append(priceSpan, document.createTextNode(` · Faltam ${missing}`));
    }

    card.append(swatchBox, info, btn);
    fragment.appendChild(card);
  }

  shopGridEl.replaceChildren(fragment);

  if (shopEmptyEl) {
    shopEmptyEl.hidden = filteredItems.length > 0;
  }
}

/* ==========================================================================
   POP-UP ESTILIZADO (LEVEL UP / TÍTULOS / COMPRA / CÓDIGO / NOVIDADES EM TÓPICOS)
   ========================================================================== */

export function renderRewardModal(modalData, state = null) {
  const backdrop = document.getElementById('reward-modal');
  if (!backdrop) return;

  if (!modalData) {
    backdrop.hidden = true;
    return;
  }

  const eyebrowEl = document.getElementById('reward-modal-eyebrow');
  const previewEl = document.getElementById('reward-modal-preview');
  const titleEl = document.getElementById('reward-modal-title');
  const subtitleEl = document.getElementById('reward-modal-subtitle');
  const badgesEl = document.getElementById('reward-modal-badges');
  const actionBtn = document.getElementById('reward-modal-action-btn');

  if (eyebrowEl) eyebrowEl.textContent = modalData.eyebrow || 'RECOMPENSA';
  if (titleEl) titleEl.textContent = modalData.title || 'Adquirido!';

  if (subtitleEl) {
    if (Array.isArray(modalData.items) && modalData.items.length > 0) {
      const list = document.createElement('ul');
      list.style.textAlign = 'left';
      list.style.margin = '0 auto';
      list.style.paddingLeft = '20px';
      list.style.display = 'flex';
      list.style.flexDirection = 'column';
      list.style.gap = '6px';
      list.style.listStyleType = 'disc';

      for (const text of modalData.items) {
        const li = document.createElement('li');
        li.textContent = text;
        list.appendChild(li);
      }

      subtitleEl.replaceChildren(list);
      subtitleEl.hidden = false;
    } else {
      subtitleEl.textContent = modalData.subtitle || '';
      subtitleEl.hidden = !modalData.subtitle;
    }
  }

  const previewOptions = {
    skin: state?.inventory?.equipped?.skin || 'skin-warm',
    hairColor: state?.inventory?.equipped?.hairColor || 'hair-brown',
    eyeColor: state?.inventory?.equipped?.eyeColor || 'eye-black',
    roomSheet: state?.inventory?.room?.roomSheet || 'sheet-blue',
  };

  if (previewEl) {
    const frag = document.createDocumentFragment();
    const previews = Array.isArray(modalData.previews) ? modalData.previews : [];

    for (const entry of previews) {
      const chip = document.createElement('div');
      chip.className = 'reward-modal-preview-chip';

      let graphic = null;
      if (entry.kind === 'item' && entry.item) {
        graphic = isRoomLayer(entry.item.layer)
          ? createRoomItemPreviewSvg(entry.item.layer, entry.item.id, previewOptions)
          : createLayerPreviewSvg(entry.item.layer, entry.item.id, previewOptions);

        if (graphic) {
          const isWide =
            entry.item.layer === 'roomWall' ||
            entry.item.layer === 'roomRug' ||
            entry.item.layer === 'roomSheet' ||
            entry.item.layer === 'roomFloorExtra' ||
            entry.item.id === 'prank-xbox-one' ||
            entry.item.id === 'sticker-acdc' ||
            entry.item.id === 'art-one-ring';
          graphic.setAttribute('width', isWide ? '88' : '64');
          graphic.setAttribute('height', isWide ? '56' : '64');
        }
      } else if (entry.kind === 'potion') {
        graphic = createPotionIcon(entry.swatch || '#4E7358', 54);
      } else if (entry.kind === 'shield') {
        graphic = createShieldIcon(54);
      } else if (entry.kind === 'coins') {
        graphic = createCoinIcon(50);
      } else if (entry.kind === 'level') {
        graphic = createLevelUpIcon(54);
      } else if (entry.kind === 'title') {
        graphic = createTitleRibbonIcon(52);
      }

      if (graphic) chip.appendChild(graphic);

      if (entry.label) {
        const lbl = document.createElement('span');
        lbl.className = 'reward-modal-preview-label';
        lbl.textContent = entry.label;
        chip.appendChild(lbl);
      }

      frag.appendChild(chip);
    }

    previewEl.replaceChildren(frag);
    previewEl.hidden = previews.length === 0;
  }

  if (badgesEl) {
    const frag = document.createDocumentFragment();
    const badges = Array.isArray(modalData.badges) ? modalData.badges : [];
    for (const badge of badges) {
      frag.appendChild(
        createBadge(badge.className || 'badge--reward', badge.text, badge.pixel !== false),
      );
    }
    badgesEl.replaceChildren(frag);
  }

  if (actionBtn) {
    if (modalData.actionLabel && modalData.actionTarget) {
      actionBtn.hidden = false;
      actionBtn.textContent = modalData.actionLabel;
      actionBtn.dataset.modalTarget = modalData.actionTarget;
      if (modalData.actionAvatarTab) {
        actionBtn.dataset.modalAvatarTab = modalData.actionAvatarTab;
      } else {
        delete actionBtn.dataset.modalAvatarTab;
      }
    } else {
      actionBtn.hidden = true;
      actionBtn.textContent = '';
      delete actionBtn.dataset.modalTarget;
      delete actionBtn.dataset.modalAvatarTab;
    }
  }

  backdrop.hidden = false;
}

/* ==========================================================================
   ESTANTE DE LIVROS 2027 (LETTERBOXD + GALERIA DE CAPAS + POP-UP DE DETALHES)
   ========================================================================== */

function createBookFallbackNode(book) {
  const wrap = document.createElement('div');
  wrap.className = 'book-card-fallback';

  const t = document.createElement('span');
  t.className = 'book-card-fallback-title';
  t.textContent = book.title || 'Sem título';

  const a = document.createElement('span');
  a.className = 'book-card-fallback-author';
  a.textContent = book.author || '';

  wrap.append(t, a);
  return wrap;
}

function populateBookPoster(containerEl, book) {
  containerEl.replaceChildren();
  if (!book?.coverUrl) {
    containerEl.appendChild(createBookFallbackNode(book || {}));
    return;
  }

  const img = document.createElement('img');
  img.src = book.coverUrl;
  img.alt = `Capa de ${book.title}`;
  img.loading = 'lazy';

  const replaceWithFallback = () => {
    containerEl.replaceChildren(createBookFallbackNode(book));
  };

  img.addEventListener('error', replaceWithFallback);
  img.addEventListener('load', () => {
    // Open Library retorna GIF 1x1 quando o ID/ISBN não tem capa real
    if (img.naturalWidth <= 2 || img.naturalHeight <= 2) {
      replaceWithFallback();
    }
  });

  containerEl.appendChild(img);
}

function applyFeedbackElement(feedbackEl, feedback) {
  if (!feedbackEl) return;
  if (feedback && feedback.message) {
    feedbackEl.hidden = false;
    feedbackEl.textContent = feedback.message;
    feedbackEl.classList.remove('is-success', 'is-error');
    if (feedback.type === 'success') feedbackEl.classList.add('is-success');
    if (feedback.type === 'error') feedbackEl.classList.add('is-error');
  } else {
    feedbackEl.hidden = true;
    feedbackEl.textContent = '';
    feedbackEl.classList.remove('is-success', 'is-error');
  }
}

function renderCoverOptionsList(optionsEl, coverCandidates, selectedCoverUrl, datasetKey) {
  if (!optionsEl) return;

  const list = Array.isArray(coverCandidates) ? [...coverCandidates] : [];
  const hasSelectedInList =
    selectedCoverUrl && list.some((c) => c.coverUrl === selectedCoverUrl);

  if (selectedCoverUrl && !hasSelectedInList) {
    list.unshift({
      coverUrl: selectedCoverUrl,
      title: 'Capa atual',
      year: '',
      source: selectedCoverUrl.startsWith('data:image/') ? 'Sua foto' : 'Atual',
    });
  }

  const frag = document.createDocumentFragment();
  for (const candidate of list) {
    const isSelected = candidate.coverUrl === selectedCoverUrl;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = isSelected
      ? 'bookshelf-cover-option is-selected'
      : 'bookshelf-cover-option';
    btn.dataset[datasetKey] = candidate.coverUrl;
    btn.dataset.bookYearChoice = candidate.year ? String(candidate.year) : '';
    btn.title = `${candidate.title || 'Capa'}${candidate.year ? ` (${candidate.year})` : ''}${candidate.source ? ` · ${candidate.source}` : ''}`;
    btn.setAttribute('aria-pressed', String(isSelected));

    const img = document.createElement('img');
    img.src = candidate.coverUrl;
    img.alt = candidate.title || 'Opção de capa';
    img.loading = 'lazy';

    img.addEventListener('error', () => {
      btn.remove();
    });
    img.addEventListener('load', () => {
      if (img.naturalWidth <= 2 || img.naturalHeight <= 2) {
        btn.remove();
      }
    });

    btn.appendChild(img);

    const tagText = candidate.source || candidate.year || '';
    if (tagText) {
      const tag = document.createElement('span');
      tag.className = 'bookshelf-cover-tag';
      tag.textContent = tagText;
      btn.appendChild(tag);
    }

    frag.appendChild(btn);
  }

  optionsEl.replaceChildren(frag);
}

export function renderBookshelfModal({
  isOpen = false,
  books = [],
  isFormOpen = false,
  coverCandidates = [],
  selectedCoverUrl = '',
  feedback = null,
  isSearching = false,
} = {}) {
  const backdrop = document.getElementById('bookshelf-modal');
  if (!backdrop) return;

  backdrop.hidden = !isOpen;
  if (!isOpen) return;

  const list = Array.isArray(books) ? books : [];

  const countBadgeEl = document.getElementById('bookshelf-count-badge');
  if (countBadgeEl) {
    countBadgeEl.textContent =
      list.length === 1 ? '1 LIVRO' : `${list.length} LIVROS`;
  }

  const formBoxEl = document.getElementById('bookshelf-form-box');
  if (formBoxEl) {
    formBoxEl.hidden = !isFormOpen;
  }

  const toggleBtnEl = document.getElementById('bookshelf-toggle-form-btn');
  if (toggleBtnEl) {
    toggleBtnEl.textContent = isFormOpen ? 'Fechar formulário' : '+ Novo livro';
    toggleBtnEl.className = isFormOpen ? 'btn btn--sm' : 'btn btn--primary btn--sm';
  }

  applyFeedbackElement(document.getElementById('bookshelf-feedback'), feedback);

  const coverLabelEl = document.getElementById('bookshelf-cover-label');
  if (coverLabelEl) {
    if (isSearching) {
      coverLabelEl.textContent = 'Procurando várias capas e edições...';
    } else if (coverCandidates.length > 0) {
      coverLabelEl.textContent = `Capas disponíveis (${coverCandidates.length}) — clique para trocar`;
    } else if (selectedCoverUrl && selectedCoverUrl.startsWith('data:image/')) {
      coverLabelEl.textContent = 'Foto do dispositivo selecionada';
    } else {
      coverLabelEl.textContent = 'Digite o livro e autor ou envie uma foto do dispositivo';
    }
  }

  const clearCoverBtn = document.getElementById('bookshelf-clear-cover-btn');
  if (clearCoverBtn) {
    clearCoverBtn.hidden = !selectedCoverUrl;
  }

  renderCoverOptionsList(
    document.getElementById('bookshelf-cover-options'),
    coverCandidates,
    selectedCoverUrl,
    'bookCoverChoice',
  );

  const gridEl = document.getElementById('bookshelf-grid');
  const emptyEl = document.getElementById('bookshelf-empty');
  if (!gridEl) return;

  const frag = document.createDocumentFragment();

  for (const book of list) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'book-card';
    card.dataset.openBookDetail = book.id;
    card.setAttribute('aria-label', `Ver detalhes de ${book.title}`);

    const poster = document.createElement('div');
    poster.className = 'book-card-poster';
    populateBookPoster(poster, book);

    if (book.isReread) {
      const rereadPill = document.createElement('span');
      rereadPill.className = 'book-card-reread-pill';
      rereadPill.textContent = 'Releitura';
      poster.appendChild(rereadPill);
    }

    const titleEl = document.createElement('p');
    titleEl.className = 'book-card-title';
    titleEl.textContent = book.title;
    titleEl.title = book.title;

    const metaText = `${book.author}${book.year ? ` · ${book.year}` : ''}`;
    const metaEl = document.createElement('p');
    metaEl.className = 'book-card-meta';
    metaEl.textContent = metaText;
    metaEl.title = metaText;

    const footerEl = document.createElement('div');
    footerEl.className = 'book-card-footer';
    footerEl.appendChild(createBadge('badge--reward', formatBookRating(book.rating), true));

    if (book.review) {
      const iconsWrap = document.createElement('span');
      iconsWrap.className = 'book-card-icons';
      iconsWrap.title = 'Possui resenha';
      iconsWrap.appendChild(createReviewLinesIcon());
      footerEl.appendChild(iconsWrap);
    }

    card.append(poster, titleEl, metaEl, footerEl);
    frag.appendChild(card);
  }

  gridEl.replaceChildren(frag);
  if (emptyEl) {
    emptyEl.hidden = list.length > 0;
  }
}

export function renderBookDetailModal({
  isOpen = false,
  book = null,
  isEditing = false,
  coverCandidates = [],
  selectedCoverUrl = '',
  feedback = null,
} = {}) {
  const backdrop = document.getElementById('book-detail-modal');
  if (!backdrop) return;

  if (!isOpen || !book) {
    backdrop.hidden = true;
    return;
  }

  backdrop.hidden = false;

  const eyebrowEl = document.getElementById('book-detail-eyebrow');
  if (eyebrowEl) {
    eyebrowEl.textContent = isEditing ? 'EDITAR LEITURA' : 'LEITURA DE 2027';
  }

  const viewWrap = document.getElementById('book-detail-view-wrap');
  const editForm = document.getElementById('book-detail-edit-form');
  if (viewWrap) viewWrap.hidden = isEditing;
  if (editForm) editForm.hidden = !isEditing;

  if (!isEditing) {
    const posterEl = document.getElementById('book-detail-poster');
    if (posterEl) populateBookPoster(posterEl, book);

    const titleEl = document.getElementById('book-detail-title');
    if (titleEl) titleEl.textContent = book.title;

    const authorEl = document.getElementById('book-detail-author');
    if (authorEl) {
      authorEl.textContent = book.year
        ? `${book.author} · ${book.year}`
        : book.author;
    }

    const badgesEl = document.getElementById('book-detail-badges');
    if (badgesEl) {
      const frag = document.createDocumentFragment();
      frag.appendChild(createBadge('badge--reward', formatBookRating(book.rating), true));

      if (book.readDate) {
        frag.appendChild(
          createBadge('badge--done', `Lido em ${formatShortBrDate(book.readDate)}`),
        );
      }

      if (book.isReread) {
        frag.appendChild(createBadge('badge--weekly', 'Releitura'));
      }

      badgesEl.replaceChildren(frag);
    }

    const reviewEl = document.getElementById('book-detail-review-text');
    if (reviewEl) {
      if (book.review) {
        reviewEl.textContent = book.review;
        reviewEl.classList.remove('is-empty');
      } else {
        reviewEl.textContent =
          'Nenhuma resenha escrita ainda. Clique em "Editar / Trocar capa" para registrar o que achou.';
        reviewEl.classList.add('is-empty');
      }
    }
  } else {
    applyFeedbackElement(document.getElementById('edit-book-feedback'), feedback);

    const clearEditCoverBtn = document.getElementById('edit-book-clear-cover-btn');
    if (clearEditCoverBtn) {
      clearEditCoverBtn.disabled = !selectedCoverUrl;
    }

    renderCoverOptionsList(
      document.getElementById('edit-book-cover-options'),
      coverCandidates,
      selectedCoverUrl,
      'editBookCoverChoice',
    );
  }
}

function renderFooterStatus({ notice = null, saveOk = true } = {}) {
  const statusSpan =
    document.getElementById('footer-status') ||
    document.querySelectorAll('.app-footer span')[1];
  if (!statusSpan) return;

  if (!saveOk) {
    statusSpan.textContent = 'Atenção: não foi possível salvar no navegador.';
    return;
  }
  if (notice) {
    statusSpan.textContent = notice;
    return;
  }
  statusSpan.textContent = 'Salvo localmente neste navegador (schema v7).';
}

/**
 * Renderização completa da interface com base no estado atual.
 */
export function renderApp(state, options = {}) {
  document.body.classList.remove('is-onboarding');

  const todayKey = options.todayKey || getLocalDateKey();
  renderTopbar(state);
  renderTaskList(state, todayKey);
  renderStatusPanel(state, todayKey);
  renderAvatarsAndRoomScenes(state);
  renderEquippedSummary(state);
  renderWardrobe(state, options);
  renderRoomSection(state);
  renderCodeSection(state, options.codeFeedback || null);
  renderSuggestions(state, options.recentlyAddedIds);
  renderShop(state, {
    shopFilter: options.shopFilter || 'avatar',
    shopSubfilter: options.shopSubfilter || 'all',
    shopHideOwned: Boolean(options.shopHideOwned),
  });
  renderFooterStatus(options);
}
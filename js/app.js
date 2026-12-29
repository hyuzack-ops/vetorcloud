/**
 * VetorCloud — js/app.js
 * Ponto de entrada ES Module (schema v7+): liga Onboarding (com Não binário),
 * 5 abas (incluindo Quarto), Avatar em 2 níveis, Loja em 2 níveis, acessórios combináveis,
 * Meta da semana, detecção automática de categorias, códigos promocionais (inclui dev-tudo),
 * poções de XP, mascotes, pelúcias, adesivos, pegadinha do Xbox One,
 * sistema de níveis (LV 1 ao 50), títulos desbloqueáveis, fila de pop-ups,
 * exportação PNG de alta qualidade, pop-up de novidades em tópicos e reset.
 */

import { loadState, resetState, saveState } from './storage.js';
import { MAX_SHIELDS, LAYER_LABELS } from './data/items.js';
import { getCategoryById } from './data/categories.js';
import {
  createTask,
  createTaskFromSuggestion,
  deleteTask,
  toggleTaskCompletion,
} from './logic/tasks.js';
import {
  buyItem,
  buyPotion,
  buyShield,
  claimPendingLevelRewards,
  clearAccessories,
  equipItem,
  equipRoomItem,
  equipTitle,
  evaluateTitleUnlocks,
  getLevelInfo,
  redeemCode,
  toggleAccessory,
  toggleRoomCollectionItem,
} from './logic/economy.js';
import { getLocalDateKey, syncStreakState } from './logic/streak.js';
import { renderApp, renderOnboarding, renderRewardModal } from './ui/render.js';

const APP_VERSION = '0.3.0-beta';
const SEEN_VERSION_STORAGE_KEY = 'vetorcloud_seen_version_v1';

const CHANGELOG_MODAL = Object.freeze({
  eyebrow: `NOVIDADES · ${APP_VERSION}`,
  title: 'O que há de novo no VetorCloud',
  items: [
    'Pop-up de novidades agora aparece só uma vez e em lista de tópicos',
    'Opção Não binário na criação de personagem e no perfil',
    'Camisa listrada P&B na Loja',
    'Novo mascote: Pantera (gato preto)',
    'Nova pelúcia de Pimenta para o Quarto',
    'Cabelo de oncinha corrigido',
  ],
  previews: [{ kind: 'level', label: APP_VERSION }],
  badges: [{ text: 'ATUALIZAÇÃO', className: 'badge--done' }],
});

const AVATAR_BASE_LAYERS = new Set([
  'skin',
  'eyeColor',
  'hairStyle',
  'hairColor',
  'bangs',
]);

function normalizeGender(value) {
  if (value === 'girl' || value === 'nonbinary') return value;
  return 'boy';
}

function getDefaultHairTab(gender) {
  if (gender === 'girl') return 'girl';
  if (gender === 'nonbinary') return 'unisex';
  return 'boy';
}

let state = loadState();
let onboardingDraft = null;
let wardrobeError = '';
let wardrobeHairTab = getDefaultHairTab(state.profile.gender);
let avatarTab = 'wardrobe';
let avatarSubfilter = 'all';
let shopFilter = 'avatar';
let shopSubfilter = 'all';
let shopHideOwned = false;
let codeFeedback = null;
let activeRewardModal = null;
const modalQueue = [];
let lastRenderedDateKey = getLocalDateKey();
let saveOk = true;
let notice = null;
let noticeTimer = null;
const recentlyAddedIds = new Set();

function isOnboardingActive() {
  return !state.profile.onboardingCompleted;
}

function formatMultiplier(multiplier) {
  return String(multiplier).replace('.', ',');
}

function getAvatarTabForItem(item) {
  if (!item) return 'wardrobe';
  return AVATAR_BASE_LAYERS.has(item.layer) ? 'base' : 'wardrobe';
}

/* ==========================================================================
   POP-UP DE NOVIDADES POR VERSÃO (APARECE APENAS 1 VEZ)
   ========================================================================== */

function markChangelogSeen() {
  try {
    window.localStorage.setItem(SEEN_VERSION_STORAGE_KEY, APP_VERSION);
  } catch {
    // Ignora bloqueio de storage
  }
}

function openChangelogModal() {
  markChangelogSeen();
  openRewardModal(CHANGELOG_MODAL);
}

function checkChangelogOnLaunch() {
  if (isOnboardingActive()) return;
  try {
    const seen = window.localStorage.getItem(SEEN_VERSION_STORAGE_KEY);
    if (seen === APP_VERSION) return;
    markChangelogSeen();
    openRewardModal(CHANGELOG_MODAL);
  } catch {
    // Ignora bloqueio de storage
  }
}

/* ==========================================================================
   EXPORTAÇÃO DE FOTO (PNG NÍTIDO A PARTIR DO SVG)
   ========================================================================== */

function exportSvgMountAsPng(mountId, filename, scale = 16) {
  const mount = document.getElementById(mountId);
  const svg = mount?.querySelector('svg');
  if (!(svg instanceof SVGSVGElement)) {
    showNotice('Não foi possível capturar a imagem agora.', 3000);
    return;
  }

  const viewBox = (svg.getAttribute('viewBox') || '0 0 32 32')
    .split(/\s+/)
    .map(Number);
  const vbWidth = viewBox[2] || 32;
  const vbHeight = viewBox[3] || 32;

  const clonedSvg = svg.cloneNode(true);
  clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clonedSvg.setAttribute('width', String(vbWidth * scale));
  clonedSvg.setAttribute('height', String(vbHeight * scale));

  const serialized = new XMLSerializer().serializeToString(clonedSvg);
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = vbWidth * scale;
    canvas.height = vbHeight * scale;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((pngBlob) => {
        URL.revokeObjectURL(url);
        if (!pngBlob) return;
        const pngUrl = URL.createObjectURL(pngBlob);
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1500);
        showNotice(`Foto salva como ${filename}!`, 3200);
        updateUI();
      }, 'image/png');
    } else {
      URL.revokeObjectURL(url);
    }
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    showNotice('Falha ao gerar o PNG.', 3000);
    updateUI();
  };
  img.src = url;
}

function createOnboardingDraft() {
  const gender = normalizeGender(state.profile.gender);
  const currentName = state.profile.displayName || '';
  const initialHair =
    state.inventory.equipped.hairStyle ||
    (gender === 'girl' ? 'hair-bob' : gender === 'nonbinary' ? 'hair-wolf' : 'hair-short');

  return {
    displayName: currentName && currentName !== 'Seu avatar' ? currentName : '',
    gender,
    hairTab: getDefaultHairTab(gender),
    equipped: {
      background: 'bg-paper',
      skin: state.inventory.equipped.skin || 'skin-warm',
      eyeColor: state.inventory.equipped.eyeColor || 'eye-black',
      hairStyle: initialHair,
      hairColor: state.inventory.equipped.hairColor || 'hair-brown',
      bangs: state.inventory.equipped.bangs || 'bangs-none',
      top: 'top-basic',
      bottom: 'bottom-slate',
      accessories: [],
      pet: null,
    },
    error: '',
  };
}

function showNotice(message, durationMs = 4500) {
  notice = message;
  if (noticeTimer) {
    window.clearTimeout(noticeTimer);
  }
  noticeTimer = window.setTimeout(() => {
    notice = null;
    if (!isOnboardingActive()) {
      updateUI();
    }
  }, durationMs);
}

/* ==========================================================================
   FILA DE POP-UPS ESTILIZADOS (COMPRA / LEVEL UP / TÍTULOS / PEGADINHA)
   ========================================================================== */

function openRewardModal(modalData) {
  if (!modalData) return;
  if (activeRewardModal) {
    modalQueue.push(modalData);
    return;
  }
  activeRewardModal = modalData;
  renderRewardModal(activeRewardModal, state);
  const closeBtn = document.getElementById('reward-modal-close-btn');
  if (closeBtn) closeBtn.focus();
}

function closeRewardModal() {
  if (!activeRewardModal) return;
  activeRewardModal = null;

  if (modalQueue.length > 0) {
    const nextModal = modalQueue.shift();
    activeRewardModal = nextModal;
    renderRewardModal(activeRewardModal, state);
    const closeBtn = document.getElementById('reward-modal-close-btn');
    if (closeBtn) closeBtn.focus();
    return;
  }

  renderRewardModal(null);
}

function clearModalQueue() {
  modalQueue.length = 0;
  activeRewardModal = null;
  renderRewardModal(null);
}

function buildLevelUpModalData(event) {
  const { level, reward, items, titles, potion } = event;
  const previews = [];
  const badges = [];

  for (const item of items) {
    previews.push({ kind: 'item', item, label: item.name });
  }
  if (potion) {
    previews.push({
      kind: 'potion',
      swatch: potion.swatch,
      label: potion.name,
    });
    badges.push({
      text: `${formatMultiplier(potion.multiplier)}X XP · ${potion.charges} METAS`,
      className: 'badge--done',
    });
  }
  if (reward.shields > 0) {
    const sLabel = reward.shields === 1 ? '+1 escudo' : `+${reward.shields} escudos`;
    previews.push({ kind: 'shield', label: sLabel });
    badges.push({ text: sLabel.toUpperCase(), className: 'badge--done' });
  }
  if (reward.coins > 0) {
    const coinsFormatted = reward.coins.toLocaleString('pt-BR');
    previews.push({ kind: 'coins', label: `+${coinsFormatted} moedas` });
    badges.push({ text: `+${coinsFormatted} MOEDAS`, className: 'badge--reward' });
  }
  if (reward.xp > 0) {
    badges.push({ text: `+${reward.xp} XP BÔNUS`, className: 'badge--reward' });
  }
  for (const title of titles) {
    if (items.length === 0) {
      previews.push({ kind: 'title', label: title.name });
    }
    badges.push({
      text: `TÍTULO: ${title.name}`,
      className: 'badge--done',
      pixel: false,
    });
  }

  if (previews.length === 0) {
    previews.push({
      kind: 'level',
      label: `LV ${String(level).padStart(2, '0')}`,
    });
  }

  let actionLabel = null;
  let actionTarget = null;
  let actionAvatarTab = null;

  if (items.length > 0) {
    const onlyRoom = items.every((item) => item.category === 'room');
    actionLabel = onlyRoom ? 'Ver no Quarto' : 'Ver no Avatar';
    actionTarget = onlyRoom ? 'nav-room' : 'nav-avatar';
    if (!onlyRoom) {
      const firstAvatarItem = items.find((item) => item.category !== 'room');
      actionAvatarTab = getAvatarTabForItem(firstAvatarItem);
    }
  } else if (titles.length > 0) {
    actionLabel = 'Equipar título';
    actionTarget = 'nav-avatar';
    actionAvatarTab = 'titles';
  }

  return {
    eyebrow: reward.eyebrow,
    title: reward.title,
    subtitle: reward.subtitle,
    previews,
    badges,
    actionLabel,
    actionTarget,
    actionAvatarTab,
  };
}

function buildTitleUnlockModalData(title) {
  return {
    eyebrow: 'NOVO TÍTULO DESBLOQUEADO',
    title: title.name,
    subtitle: `${title.description} Você já pode equipar na aba Avatar!`,
    previews: [{ kind: 'title', label: title.category }],
    badges: [{ text: 'TÍTULO LIBERADO', className: 'badge--done' }],
    actionLabel: 'Equipar título',
    actionTarget: 'nav-avatar',
    actionAvatarTab: 'titles',
  };
}

function processProgression(context = {}) {
  if (isOnboardingActive()) return false;

  let changed = false;
  const announcedTitleIds = new Set();

  const levelResult = claimPendingLevelRewards(state);
  if (levelResult.changed) {
    state = levelResult.state;
    changed = true;
    for (const ev of levelResult.claimedEvents) {
      for (const t of ev.titles) {
        announcedTitleIds.add(t.id);
      }
      openRewardModal(buildLevelUpModalData(ev));
    }
  }

  const titleResult = evaluateTitleUnlocks(state, {
    todayKey: getLocalDateKey(),
    ...context,
  });
  if (titleResult.changed) {
    state = titleResult.state;
    changed = true;
    for (const title of titleResult.newlyUnlocked) {
      if (!announcedTitleIds.has(title.id)) {
        openRewardModal(buildTitleUnlockModalData(title));
      }
    }
  }

  if (changed) {
    persist();
    updateUI();
  }

  return changed;
}

function persist() {
  const result = saveState(state);
  saveOk = result.ok;
  if (result.ok) {
    state = result.state;
  }
}

function updateUI() {
  if (isOnboardingActive()) {
    if (!onboardingDraft) {
      onboardingDraft = createOnboardingDraft();
    }
    renderOnboarding(onboardingDraft);
    return;
  }

  lastRenderedDateKey = getLocalDateKey();
  renderApp(state, {
    todayKey: lastRenderedDateKey,
    recentlyAddedIds,
    wardrobeError,
    wardrobeHairTab,
    avatarTab,
    avatarSubfilter,
    shopFilter,
    shopSubfilter,
    shopHideOwned,
    codeFeedback,
    notice,
    saveOk,
  });
}

function reconcileStreak(shouldRender = false) {
  if (isOnboardingActive()) return;

  const todayKey = getLocalDateKey();
  const { state: synced, event } = syncStreakState(state, todayKey);

  if (event.changed) {
    state = synced;
    persist();
  }

  if (event.consumedShields > 0) {
    const label = event.consumedShields === 1 ? 'escudo protegeu' : 'escudos protegeram';
    showNotice(`Seu ${label} sua ofensiva automaticamente!`);
  } else if (event.streakBroken) {
    showNotice('Ofensiva reiniciada — concluir 1 meta hoje já recomeça.');
  }

  if (shouldRender || event.changed || todayKey !== lastRenderedDateKey) {
    updateUI();
  }
}

/* ==========================================================================
   POP-UP ESTILIZADO (EVENTOS DE FECHAR / NAVEGAR)
   ========================================================================== */

function bindRewardModalEvents() {
  const backdrop = document.getElementById('reward-modal');
  const closeBtn = document.getElementById('reward-modal-close-btn');
  const xBtn = document.getElementById('reward-modal-x-btn');
  const actionBtn = document.getElementById('reward-modal-action-btn');

  if (!backdrop) return;

  closeBtn?.addEventListener('click', closeRewardModal);
  xBtn?.addEventListener('click', closeRewardModal);

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeRewardModal();
    }
  });

  actionBtn?.addEventListener('click', () => {
    const targetId = actionBtn.dataset.modalTarget;
    const nextAvatarTab = actionBtn.dataset.modalAvatarTab;
    clearModalQueue();

    if (targetId === 'nav-avatar' && nextAvatarTab) {
      if (['wardrobe', 'base', 'titles', 'profile'].includes(nextAvatarTab)) {
        avatarTab = nextAvatarTab;
        avatarSubfilter = 'all';
        updateUI();
      }
    }

    if (targetId) {
      const radio = document.getElementById(targetId);
      if (radio instanceof HTMLInputElement) {
        radio.checked = true;
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activeRewardModal) {
      closeRewardModal();
    }
  });
}

/* ==========================================================================
   ONBOARDING
   ========================================================================== */

function bindOnboardingEvents() {
  const form = document.getElementById('onboarding-form');
  const nameInput = document.getElementById('onboarding-name');
  if (!form) return;

  if (nameInput) {
    nameInput.addEventListener('input', () => {
      if (!onboardingDraft) return;
      onboardingDraft.displayName = nameInput.value;
      if (onboardingDraft.error && nameInput.value.trim()) {
        onboardingDraft.error = '';
      }
      renderOnboarding(onboardingDraft);
    });
  }

  form.addEventListener('change', (event) => {
    if (!onboardingDraft) return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    if (target.name === 'onboarding-gender') {
      const nextGender = normalizeGender(target.value);
      onboardingDraft.gender = nextGender;
      onboardingDraft.hairTab = getDefaultHairTab(nextGender);
      renderOnboarding(onboardingDraft);
      return;
    }

    if (target.name === 'onboarding-hair-tab') {
      onboardingDraft.hairTab = ['boy', 'girl', 'unisex'].includes(target.value)
        ? target.value
        : 'boy';
      renderOnboarding(onboardingDraft);
      return;
    }

    if (target.name === 'onboarding-skin') {
      onboardingDraft.equipped.skin = target.dataset.itemId || target.value;
      renderOnboarding(onboardingDraft);
      return;
    }

    if (target.name === 'onboarding-eye-color') {
      onboardingDraft.equipped.eyeColor = target.dataset.itemId || target.value;
      renderOnboarding(onboardingDraft);
      return;
    }

    if (target.name === 'onboarding-hair-style') {
      onboardingDraft.equipped.hairStyle = target.dataset.itemId || target.value;
      renderOnboarding(onboardingDraft);
      return;
    }

    if (target.name === 'onboarding-hair-color') {
      onboardingDraft.equipped.hairColor = target.dataset.itemId || target.value;
      renderOnboarding(onboardingDraft);
      return;
    }

    if (target.name === 'onboarding-bangs') {
      onboardingDraft.equipped.bangs = target.dataset.itemId || target.value;
      renderOnboarding(onboardingDraft);
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!onboardingDraft) return;

    const rawName = nameInput ? nameInput.value : onboardingDraft.displayName;
    const cleanName = rawName.trim().slice(0, 40);

    if (!cleanName) {
      onboardingDraft.error = 'Digite um nome ou apelido para começar.';
      renderOnboarding(onboardingDraft);
      nameInput?.focus();
      return;
    }

    const gender = normalizeGender(onboardingDraft.gender);

    state = {
      ...state,
      profile: {
        ...state.profile,
        displayName: cleanName,
        gender,
        onboardingCompleted: true,
      },
      inventory: {
        ...state.inventory,
        equipped: {
          ...state.inventory.equipped,
          background: 'bg-paper',
          skin: onboardingDraft.equipped.skin,
          eyeColor: onboardingDraft.equipped.eyeColor,
          hairStyle: onboardingDraft.equipped.hairStyle,
          hairColor: onboardingDraft.equipped.hairColor,
          bangs: onboardingDraft.equipped.bangs,
          top: 'top-basic',
          bottom: 'bottom-slate',
          accessories: [],
          pet: null,
        },
      },
    };

    wardrobeHairTab = getDefaultHairTab(gender);
    avatarTab = 'wardrobe';
    avatarSubfilter = 'all';
    onboardingDraft = null;
    wardrobeError = '';
    codeFeedback = null;
    persist();

    const navToday = document.getElementById('nav-today');
    if (navToday) navToday.checked = true;

    showNotice(`Boas-vindas, ${cleanName}! Concluir 1 meta hoje acende sua ofensiva.`, 4500);
    reconcileStreak(true);
    checkChangelogOnLaunch();
  });
}

/* ==========================================================================
   RESET COM CONFIRMAÇÃO EM 2 PASSOS
   ========================================================================== */

function bindResetEvents() {
  const openBtn = document.getElementById('reset-open-btn');
  const confirmBox = document.getElementById('reset-confirm-box');
  const cancelBtn = document.getElementById('reset-cancel-btn');
  const confirmBtn = document.getElementById('reset-confirm-btn');
  const navAvatar = document.getElementById('nav-avatar');

  if (!openBtn || !confirmBox || !cancelBtn || !confirmBtn) return;

  const setConfirmOpen = (isOpen, restoreFocus = false) => {
    confirmBox.hidden = !isOpen;
    openBtn.hidden = isOpen;
    openBtn.setAttribute('aria-expanded', String(isOpen));

    if (isOpen) {
      cancelBtn.focus();
    } else if (restoreFocus) {
      openBtn.focus();
    }
  };

  openBtn.addEventListener('click', () => {
    setConfirmOpen(true);
  });

  cancelBtn.addEventListener('click', () => {
    setConfirmOpen(false, true);
  });

  confirmBtn.addEventListener('click', () => {
    clearModalQueue();
    state = resetState();
    wardrobeHairTab = 'boy';
    avatarTab = 'wardrobe';
    avatarSubfilter = 'all';
    shopFilter = 'avatar';
    shopSubfilter = 'all';
    shopHideOwned = false;
    onboardingDraft = createOnboardingDraft();
    wardrobeError = '';
    codeFeedback = null;
    recentlyAddedIds.clear();
    saveOk = true;
    notice = null;
    if (noticeTimer) {
      window.clearTimeout(noticeTimer);
      noticeTimer = null;
    }

    const taskInput = document.getElementById('task-input');
    if (taskInput) taskInput.value = '';

    const codeInput = document.getElementById('redeem-code-input');
    if (codeInput) codeInput.value = '';

    const navToday = document.getElementById('nav-today');
    if (navToday) navToday.checked = true;

    setConfirmOpen(false, false);
    updateUI();
    window.scrollTo({ top: 0, behavior: 'auto' });
  });

  document.addEventListener('keydown', (event) => {
    if (
      event.key === 'Escape' &&
      !confirmBox.hidden &&
      !isOnboardingActive() &&
      !activeRewardModal
    ) {
      setConfirmOpen(false, true);
    }
  });

  document.querySelectorAll('input[name="vc-view"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (navAvatar && !navAvatar.checked && !confirmBox.hidden) {
        setConfirmOpen(false, false);
      }
    });
  });
}

/* ==========================================================================
   RESGATE DE CÓDIGO PROMOCIONAL (COM POP-UP + DEV-TUDO)
   ========================================================================== */

function bindPromoCodeEvents() {
  const form = document.getElementById('redeem-code-form');
  const input = document.getElementById('redeem-code-input');
  if (!form || !input) return;

  input.addEventListener('input', () => {
    if (codeFeedback && codeFeedback.type === 'error') {
      codeFeedback = null;
      const feedbackEl = document.getElementById('redeem-code-feedback');
      if (feedbackEl) {
        feedbackEl.hidden = true;
        feedbackEl.textContent = '';
      }
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const result = redeemCode(state, input.value);

    if (!result.ok) {
      const errorMessages = {
        empty_code: 'Digite um código antes de resgatar.',
        already_redeemed: 'Você já resgatou esse código neste navegador.',
        invalid_code: 'Código inválido ou não encontrado.',
      };
      codeFeedback = {
        type: 'error',
        message: errorMessages[result.reason] || 'Não foi possível resgatar esse código.',
      };
      updateUI();
      input.focus();
      return;
    }

    state = result.state;
    persist();
    input.value = '';

    const { rewards, entry, unlockAll } = result;
    const previews = [];
    const badges = [];
    const summaryParts = [];

    if (unlockAll) {
      previews.push({ kind: 'level', label: `LV ${String(result.nextLevel).padStart(2, '0')}` });
      previews.push({ kind: 'coins', label: `+${rewards.coins.toLocaleString('pt-BR')} moedas` });
      badges.push({ text: 'TODOS OS ITENS', className: 'badge--done' });
      badges.push({ text: 'TÍTULOS LIBERADOS', className: 'badge--done' });
      badges.push({ text: `LV ${String(result.nextLevel).padStart(2, '0')}`, className: 'badge--reward' });
      summaryParts.push('Guarda-roupa + Quarto + Títulos + LV 50');
    } else {
      for (const item of rewards.items) {
        previews.push({ kind: 'item', item, label: item.name });
        summaryParts.push(item.name);
      }
      if (rewards.coins > 0) {
        previews.push({ kind: 'coins', label: `+${rewards.coins} moedas` });
        badges.push({ text: `+${rewards.coins} MOEDAS`, className: 'badge--reward' });
        summaryParts.push(`+${rewards.coins} moedas`);
      }
      if (rewards.shields > 0) {
        const sLabel = rewards.shields === 1 ? '+1 escudo' : `+${rewards.shields} escudos`;
        previews.push({ kind: 'shield', label: sLabel });
        badges.push({ text: sLabel.toUpperCase(), className: 'badge--done' });
        summaryParts.push(sLabel);
      }
      if (rewards.xp > 0) {
        badges.push({ text: `+${rewards.xp} XP`, className: 'badge--reward' });
        summaryParts.push(`+${rewards.xp} XP`);
      }
      if (result.leveledUp) {
        badges.push({
          text: `LV ${String(result.nextLevel).padStart(2, '0')}!`,
          className: 'badge--done',
        });
      }
    }

    const rewardSummary = summaryParts.length > 0 ? summaryParts.join(' · ') : 'Mimo liberado!';
    codeFeedback = {
      type: 'success',
      message: `Código "${result.code}" resgatado: ${rewardSummary}`,
    };
    showNotice(`Código ${result.code} resgatado!`, 4000);
    updateUI();

    const hasItems = rewards.items.length > 0;
    const onlyRoomItems =
      hasItems && rewards.items.every((item) => item.category === 'room');
    const firstAvatarItem = rewards.items.find((item) => item.category !== 'room');

    openRewardModal({
      eyebrow: unlockAll ? 'MODO TESTE ATIVADO' : 'CÓDIGO RESGATADO',
      title: entry?.title || entry?.label || `Código ${result.code}`,
      subtitle:
        entry?.description ||
        (hasItems
          ? onlyRoomItems
            ? 'Os itens já estão disponíveis na aba Quarto.'
            : 'Os itens foram adicionados ao seu guarda-roupa na aba Avatar.'
          : 'Suas recompensas já foram aplicadas à sua conta.'),
      previews,
      badges,
      actionLabel: unlockAll
        ? 'Ver no Avatar'
        : hasItems
          ? (onlyRoomItems ? 'Ver no Quarto' : 'Ver no Avatar')
          : null,
      actionTarget: unlockAll
        ? 'nav-avatar'
        : hasItems
          ? (onlyRoomItems ? 'nav-room' : 'nav-avatar')
          : null,
      actionAvatarTab: unlockAll
        ? 'wardrobe'
        : hasItems && !onlyRoomItems
          ? getAvatarTabForItem(firstAvatarItem)
          : null,
    });

    if (!unlockAll) {
      processProgression();
    }
  });
}

/* ==========================================================================
   EVENTOS PRINCIPAIS DAS 5 ABAS + FOTOS + NOVIDADES
   ========================================================================== */

function bindEvents() {
  bindRewardModalEvents();
  bindOnboardingEvents();
  bindResetEvents();
  bindPromoCodeEvents();

  // Botões de tirar foto em PNG
  document.getElementById('shot-avatar-btn')?.addEventListener('click', () => {
    exportSvgMountAsPng('avatar-preview-mount', 'meu-avatar.png', 16);
  });
  document.getElementById('shot-room-btn')?.addEventListener('click', () => {
    exportSvgMountAsPng('room-preview-mount', 'meu-quarto.png', 8);
  });

  // Botão manual para reabrir o pop-up de novidades
  document.getElementById('open-changelog-btn')?.addEventListener('click', () => {
    openChangelogModal();
  });

  // Criar meta manualmente (com categoria automática + Meta da semana)
  const taskForm = document.getElementById('task-form');
  const taskInput = document.getElementById('task-input');
  const taskWeight = document.getElementById('task-weight');

  if (taskForm && taskInput && taskWeight) {
    taskForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const result = createTask(
        state,
        {
          title: taskInput.value,
          weight: taskWeight.value,
        },
        getLocalDateKey(),
      );

      if (!result.ok) {
        taskInput.focus();
        return;
      }

      state = result.state;
      persist();

      const catObj = result.task?.category ? getCategoryById(result.task.category) : null;
      if (catObj) {
        showNotice(`Meta adicionada · categoria automática: ${catObj.label}`, 3200);
      }

      taskInput.value = '';
      taskInput.focus();
      updateUI();
    });
  }

  // Concluir / desfazer / excluir metas
  const taskList = document.getElementById('task-list');
  if (taskList) {
    taskList.addEventListener('click', (event) => {
      const taskItem = event.target.closest('.task-item');
      if (!taskItem) return;
      const taskId = taskItem.dataset.taskId;
      if (!taskId) return;

      const checkBtn = event.target.closest('.task-check');
      if (checkBtn) {
        if (checkBtn.disabled) return;

        const prevLevel = getLevelInfo(state.profile.xp).level;
        const result = toggleTaskCompletion(state, taskId, getLocalDateKey());
        if (!result.ok) {
          if (result.reason === 'past_task_locked') {
            showNotice('Metas concluídas em dias anteriores ficam travadas.', 3500);
            updateUI();
          }
          return;
        }

        state = result.state;
        const nextLevel = getLevelInfo(state.profile.xp).level;
        persist();

        if (result.action === 'completed') {
          const leveledUp = nextLevel > prevLevel;
          const boostTag = result.boostApplied
            ? ` (Poção ${formatMultiplier(result.boostMultiplier)}x!)`
            : '';
          if (leveledUp) {
            const levelLabel = `LV ${String(nextLevel).padStart(2, '0')}`;
            showNotice(
              result.delta.coins > 0
                ? `Subiu para ${levelLabel}! +${result.delta.xp} XP${boostTag} · +${result.delta.coins} moedas`
                : `Subiu para ${levelLabel}!`,
              4500,
            );
          } else if (result.delta.xp > 0 || result.delta.coins > 0) {
            showNotice(
              `+${result.delta.xp} XP${boostTag} · +${result.delta.coins} moedas`,
              3200,
            );
          }
        }
        updateUI();

        if (result.action === 'completed') {
          processProgression();
        }
        return;
      }

      if (event.target.closest('[data-action="delete-task"], .icon-btn')) {
        const result = deleteTask(state, taskId);
        if (!result.ok) return;

        state = result.state;
        persist();
        updateUI();
      }
    });
  }

  // Adicionar sugestão à lista de Hoje
  const suggestionsGrid = document.getElementById('suggestions-grid');
  if (suggestionsGrid) {
    suggestionsGrid.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action="add-suggestion"]');
      if (!btn) return;

      const suggestionId = btn.dataset.suggestionId;
      const result = createTaskFromSuggestion(state, suggestionId, getLocalDateKey());
      if (!result.ok) return;

      state = result.state;
      persist();
      recentlyAddedIds.add(suggestionId);
      showNotice('Sugestão adicionada às suas metas.', 3000);
      updateUI();

      window.setTimeout(() => {
        recentlyAddedIds.delete(suggestionId);
        if (!isOnboardingActive()) {
          updateUI();
        }
      }, 1400);
    });
  }

  // Salvar último filtro de energia escolhido
  document.querySelectorAll('input[name="vc-energy"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      const energy = radio.id.replace('filter-', '');
      if (['all', 'small', 'medium', 'large', 'weekly'].includes(energy)) {
        state = {
          ...state,
          meta: {
            ...state.meta,
            lastEnergyFilter: energy,
          },
        };
        persist();
      }
    });
  });

  // Aba Avatar: Nível 1 — Departamentos
  const avatarMainTabsEl = document.getElementById('avatar-main-tabs');
  if (avatarMainTabsEl) {
    avatarMainTabsEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-avatar-tab]');
      if (!btn) return;

      const nextTab = btn.dataset.avatarTab;
      if (!['wardrobe', 'base', 'titles', 'profile'].includes(nextTab)) return;
      if (nextTab === avatarTab) return;

      avatarTab = nextTab;
      avatarSubfilter = 'all';
      updateUI();
    });
  }

  // Aba Avatar: Nível 2 — Subcategorias
  const avatarSubfiltersEl = document.getElementById('avatar-subfilters');
  if (avatarSubfiltersEl) {
    avatarSubfiltersEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-avatar-subfilter]');
      if (!btn) return;

      const nextSub = btn.dataset.avatarSubfilter || 'all';
      if (nextSub === avatarSubfilter) return;

      avatarSubfilter = nextSub;
      updateUI();
    });
  }

  // Aba Avatar: editar nome
  const wardrobeProfileForm = document.getElementById('wardrobe-profile-form');
  const wardrobeNameInput = document.getElementById('wardrobe-name-input');
  if (wardrobeProfileForm && wardrobeNameInput) {
    wardrobeNameInput.addEventListener('input', () => {
      if (wardrobeError && wardrobeNameInput.value.trim()) {
        wardrobeError = '';
        const errEl = document.getElementById('wardrobe-profile-error');
        if (errEl) {
          errEl.hidden = true;
          errEl.textContent = '';
        }
      }
    });

    wardrobeProfileForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const cleanName = wardrobeNameInput.value.trim().slice(0, 40);

      if (!cleanName) {
        wardrobeError = 'Digite um nome válido para salvar.';
        updateUI();
        wardrobeNameInput.focus();
        return;
      }

      wardrobeError = '';
      state = {
        ...state,
        profile: {
          ...state.profile,
          displayName: cleanName,
        },
      };
      persist();
      showNotice('Nome atualizado.', 2500);
      updateUI();
    });
  }

  // Aba Avatar: alternar perfil (Menino / Menina / Não binário)
  const wardrobeGenderGroup = document.getElementById('wardrobe-gender-group');
  if (wardrobeGenderGroup) {
    wardrobeGenderGroup.addEventListener('change', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || target.name !== 'wardrobe-gender') return;

      const nextGender = normalizeGender(target.value);
      if (state.profile.gender === nextGender) return;

      state = {
        ...state,
        profile: {
          ...state.profile,
          gender: nextGender,
        },
      };
      wardrobeHairTab = getDefaultHairTab(nextGender);
      persist();
      showNotice('Perfil atualizado. Você continua livre para usar qualquer corte!', 2800);
      updateUI();
    });
  }

  // Aba Avatar: alternar categoria de cortes (Menino / Menina / Unissex)
  const wardrobeHairTabGroup = document.getElementById('wardrobe-hair-tab-group');
  if (wardrobeHairTabGroup) {
    wardrobeHairTabGroup.addEventListener('change', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || target.name !== 'wardrobe-hair-tab') return;
      if (['boy', 'girl', 'unisex'].includes(target.value)) {
        wardrobeHairTab = target.value;
        updateUI();
      }
    });
  }

  // Aba Avatar: equipar itens, alternar acessórios combináveis ou Títulos
  const wardrobeSections = document.getElementById('wardrobe-sections');
  if (wardrobeSections) {
    wardrobeSections.addEventListener('click', (event) => {
      const titleBtn = event.target.closest('[data-title-action]');
      if (titleBtn) {
        const titleAction = titleBtn.dataset.titleAction;
        const result =
          titleAction === 'equip'
            ? equipTitle(state, titleBtn.dataset.titleId)
            : equipTitle(state, null);

        if (!result.ok) return;
        state = result.state;
        persist();
        if (result.changed) {
          showNotice(
            result.title ? `Título "${result.title.name}" equipado!` : 'Título removido.',
            2500,
          );
        }
        updateUI();
        return;
      }

      const btn = event.target.closest('[data-wardrobe-action]');
      if (!btn) return;

      const action = btn.dataset.wardrobeAction;
      let result = null;

      if (action === 'equip') {
        result = equipItem(state, btn.dataset.layer, btn.dataset.itemId);
        if (result.ok && result.changed) {
          showNotice(`${result.item.name} equipado.`, 2500);
        }
      } else if (action === 'toggle-accessory') {
        result = toggleAccessory(state, btn.dataset.itemId);
        if (result.ok) {
          showNotice(
            result.active
              ? `${result.item.name} adicionado ao visual!`
              : `${result.item.name} removido.`,
            2500,
          );
        }
      } else if (action === 'unequip-accessory') {
        result = clearAccessories(state);
        if (result.ok && result.changed) {
          showNotice('Todos os acessórios foram removidos.', 2500);
        }
      } else if (action === 'unequip-pet') {
        result = equipItem(state, 'pet', null);
        if (result.ok && result.changed) {
          showNotice('Mascote guardado.', 2500);
        }
      }

      if (!result || !result.ok) return;
      state = result.state;
      persist();
      updateUI();
    });
  }

  // Aba Quarto
  const roomSections = document.getElementById('room-sections');
  if (roomSections) {
    roomSections.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-room-action]');
      if (!btn) return;

      const action = btn.dataset.roomAction;
      let result = null;

      if (action === 'equip') {
        result = equipRoomItem(state, btn.dataset.layer, btn.dataset.itemId);
        if (result.ok && result.changed) {
          showNotice(`${result.item.name} equipado no quarto.`, 2500);
        }
      } else if (action === 'unequip-floor-extra') {
        result = equipRoomItem(state, 'roomFloorExtra', null);
        if (result.ok && result.changed) {
          showNotice('Halteres guardados.', 2500);
        }
      } else if (action === 'toggle-collection') {
        result = toggleRoomCollectionItem(state, btn.dataset.layer, btn.dataset.itemId);
        if (result.ok) {
          if (btn.dataset.layer === 'roomPlushie') {
            showNotice(
              result.active
                ? `${result.item.name} colocado na cama!`
                : `${result.item.name} guardado.`,
              2500,
            );
          } else if (btn.dataset.layer === 'roomSticker') {
            showNotice(
              result.active
                ? `${result.item.name} colado no guarda-roupa!`
                : `${result.item.name} removido da porta.`,
              2500,
            );
          }
        }
      }

      if (!result || !result.ok) return;
      state = result.state;
      persist();
      updateUI();
      processProgression();
    });
  }

  // Aba Loja: Nível 1
  document.querySelectorAll('input[name="vc-shop-filter"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (['avatar', 'room', 'potions'].includes(radio.value)) {
        shopFilter = radio.value;
        shopSubfilter = 'all';
        updateUI();
      }
    });
  });

  // Aba Loja: Nível 2
  const shopSubfiltersEl = document.getElementById('shop-subfilters');
  if (shopSubfiltersEl) {
    shopSubfiltersEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-shop-subfilter]');
      if (!btn) return;

      const nextSub = btn.dataset.shopSubfilter || 'all';
      if (nextSub === shopSubfilter) return;

      shopSubfilter = nextSub;
      updateUI();
    });
  }

  // Aba Loja: Ocultar já comprados
  const shopHideOwnedInput = document.getElementById('shop-hide-owned');
  if (shopHideOwnedInput instanceof HTMLInputElement) {
    shopHideOwnedInput.addEventListener('change', () => {
      shopHideOwned = Boolean(shopHideOwnedInput.checked);
      updateUI();
    });
  }

  // Aba Loja: Poções de XP
  const shopPotionsGrid = document.getElementById('shop-potions-grid');
  if (shopPotionsGrid) {
    shopPotionsGrid.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-shop-action="buy-potion"]');
      if (!btn) return;

      const result = buyPotion(state, btn.dataset.potionId);
      if (!result.ok) return;

      state = result.state;
      persist();
      showNotice(`${result.potion.name} ativada! (+${result.xpGained} XP)`, 3500);
      updateUI();

      const badges = [];
      if (result.xpGained > 0) {
        badges.push({ text: `+${result.xpGained} XP`, className: 'badge--reward' });
      }
      badges.push({
        text: `${result.xpBoost.remaining} METAS ATIVAS`,
        className: 'badge--done',
      });
      if (result.leveledUp) {
        badges.push({
          text: `LV ${String(result.nextLevel).padStart(2, '0')}!`,
          className: 'badge--done',
        });
      }

      openRewardModal({
        eyebrow: 'POÇÃO ATIVADA',
        title: result.potion.name,
        subtitle: `Suas próximas ${result.xpBoost.remaining} metas concluídas renderão ${formatMultiplier(result.potion.multiplier)}x XP!`,
        previews: [
          {
            kind: 'potion',
            swatch: result.potion.swatch,
            label: `${formatMultiplier(result.potion.multiplier)}x XP`,
          },
        ],
        badges,
        actionLabel: 'Ir para Hoje',
        actionTarget: 'nav-today',
      });

      processProgression({ activatedPotion: true });
    });
  }

  // Aba Loja: Itens / Pegadinha
  const shopGrid = document.getElementById('shop-items-grid');
  if (shopGrid) {
    shopGrid.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-shop-action]');
      if (!btn) return;

      const action = btn.dataset.shopAction;

      if (action === 'go-avatar') {
        const card = btn.closest('.shop-item');
        const layer = card?.dataset.layer;
        avatarTab = layer && AVATAR_BASE_LAYERS.has(layer) ? 'base' : 'wardrobe';
        avatarSubfilter = layer || 'all';
        updateUI();
        const navAvatar = document.getElementById('nav-avatar');
        if (navAvatar) navAvatar.checked = true;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (action === 'go-room') {
        const navRoom = document.getElementById('nav-room');
        if (navRoom) navRoom.checked = true;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (action === 'buy') {
        const result = buyItem(state, btn.dataset.itemId);

        if (!result.ok && result.reason === 'prank_item' && result.item) {
          openRewardModal({
            eyebrow: 'COMPRA RECUSADA',
            title: result.item.prankTitle || 'Calma aí, campeão...',
            subtitle:
              result.item.prankMessage ||
              'Por que você iria comprar essa merda? Nem tem jogo pra rodar mais.',
            previews: [{ kind: 'item', item: result.item, label: result.item.name }],
            badges: [{ text: '0 MOEDAS GASTAS', className: 'badge--done' }],
          });
          processProgression({ triggeredXboxPrank: true });
          return;
        }

        if (!result.ok) return;

        state = result.state;
        persist();

        const isRoomItem = result.item.category === 'room';
        const targetTabName = isRoomItem ? 'Quarto' : 'Avatar';
        const targetTabId = isRoomItem ? 'nav-room' : 'nav-avatar';

        showNotice(
          `${result.item.name} comprado! (+${result.xpGained} XP) Equipe na aba ${targetTabName}.`,
          3500,
        );
        updateUI();

        const badges = [];
        if (result.xpGained > 0) {
          badges.push({ text: `+${result.xpGained} XP`, className: 'badge--reward' });
        }
        badges.push({
          text: LAYER_LABELS[result.item.layer] || result.item.layer,
          className: 'badge--small',
          pixel: false,
        });
        if (result.leveledUp) {
          badges.push({
            text: `LV ${String(result.nextLevel).padStart(2, '0')}!`,
            className: 'badge--done',
          });
        }

        openRewardModal({
          eyebrow: 'COMPRA REALIZADA',
          title: result.item.name,
          subtitle: isRoomItem
            ? 'Já está disponível! Você pode colocar no ambiente quando quiser na aba Quarto.'
            : 'Já está no seu guarda-roupa! Você pode equipar quando quiser na aba Avatar.',
          previews: [{ kind: 'item', item: result.item }],
          badges,
          actionLabel: `Ir para ${targetTabName}`,
          actionTarget: targetTabId,
          actionAvatarTab: isRoomItem ? null : getAvatarTabForItem(result.item),
        });

        processProgression();
      }
    });
  }

  // Aba Loja: Escudo
  const buyShieldBtn = document.getElementById('buy-shield-btn');
  if (buyShieldBtn) {
    buyShieldBtn.addEventListener('click', () => {
      const result = buyShield(state);
      if (!result.ok) return;

      state = result.state;
      persist();
      showNotice(
        `Escudo adquirido (${result.shields}/${MAX_SHIELDS}) · +${result.xpGained} XP`,
        3500,
      );
      updateUI();

      const badges = [];
      if (result.xpGained > 0) {
        badges.push({ text: `+${result.xpGained} XP`, className: 'badge--reward' });
      }
      badges.push({
        text: `${result.shields}/${MAX_SHIELDS} NA RESERVA`,
        className: 'badge--done',
      });
      if (result.leveledUp) {
        badges.push({
          text: `LV ${String(result.nextLevel).padStart(2, '0')}!`,
          className: 'badge--done',
        });
      }

      openRewardModal({
        eyebrow: 'COMPRA REALIZADA',
        title: 'Escudo de Ofensiva',
        subtitle: 'Sua ofensiva fica protegida automaticamente se algum dia apertar demais.',
        previews: [{ kind: 'shield', label: `${result.shields}/${MAX_SHIELDS}` }],
        badges,
      });

      processProgression();
    });
  }

  // Reconciliar ofensiva ao voltar para a aba ou virar meia-noite
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !isOnboardingActive()) {
      reconcileStreak(false);
    }
  });

  window.addEventListener('focus', () => {
    if (!isOnboardingActive()) {
      reconcileStreak(false);
    }
  });

  window.setInterval(() => {
    if (!isOnboardingActive() && getLocalDateKey() !== lastRenderedDateKey) {
      reconcileStreak(true);
    }
  }, 60_000);
}

// Inicialização
if (isOnboardingActive()) {
  onboardingDraft = createOnboardingDraft();
  renderOnboarding(onboardingDraft);
} else {
  reconcileStreak(true);
  processProgression();
  checkChangelogOnLaunch();
}

bindEvents();
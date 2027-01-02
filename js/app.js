/**
 * VetorCloud — js/app.js
 * Ponto de entrada ES Module (schema v7+): liga Onboarding (com Não binário),
 * 5 abas (incluindo Quarto), Avatar em 2 níveis, Loja em 2 níveis, acessórios combináveis,
 * Meta da semana, detecção automática de categorias, códigos promocionais (inclui leleca e dev-tudo),
 * poções de XP, mascotes, pelúcias, adesivos, pegadinha do Xbox One,
 * sistema de níveis (LV 1 ao 50), títulos desbloqueáveis, fila de pop-ups,
 * exportação PNG de alta qualidade, pop-up de novidades em tópicos,
 * estante clicável de livros 2027 (multi-capas + upload local + resenha + detalhes/edição) e reset.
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
import {
  renderApp,
  renderBookDetailModal,
  renderBookshelfModal,
  renderOnboarding,
  renderRewardModal,
} from './ui/render.js';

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
    'Nova pelúcia de Pimenta e Sylveon para o Quarto',
    'Varinha de Delphox, Diário e Notebook',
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

const PT_STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na',
  'nos', 'nas', 'um', 'uma', 'uns', 'umas', 'para', 'por', 'com', 'sem', 'que',
  'seu', 'sua', 'seus', 'suas', 'ao', 'aos', 'the', 'of', 'and', 'in', 'to',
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

// Estado do pop-up 1: Estante de livros 2027
let bookshelfOpen = false;
let bookshelfFormOpen = false;
let bookshelfCoverCandidates = [];
let bookshelfSelectedCoverUrl = '';
let bookshelfUserClearedCover = false;
let bookshelfDetectedYear = '';
let bookshelfFeedback = null;
let bookshelfIsSearching = false;
let bookshelfSearchToken = 0;

// Estado do pop-up 2: Detalhes / Resenha / Edição do livro
let activeBookDetailId = null;
let bookDetailEditing = false;
let editBookCoverCandidates = [];
let editBookSelectedCoverUrl = '';
let editBookFeedback = null;
let editBookSearchToken = 0;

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
   ESTANTE DE LIVROS 2027 — MOTOR MULTI-CAPAS + UPLOAD LOCAL + DETALHES/EDIÇÃO
   ========================================================================== */

function getBooks2027() {
  if (!state.inventory || !Array.isArray(state.inventory.books2027)) {
    return [];
  }
  return state.inventory.books2027;
}

function getBookById(bookId) {
  if (!bookId) return null;
  return getBooks2027().find((b) => b.id === bookId) || null;
}

function stripDiacritics(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function cleanQueryText(text) {
  return String(text || '')
    .replace(/[.,;:!?'"()[\]{}/\\|–—-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactInitials(text) {
  return String(text || '')
    .replace(/\b([a-zA-Z])\.\s*([a-zA-Z])\./g, '$1$2')
    .replace(/\b([a-zA-Z])\./g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCoreKeywords(title) {
  const words = cleanQueryText(stripDiacritics(title))
    .split(/\s+/)
    .filter((w) => w.length > 2 && !PT_STOPWORDS.has(w.toLowerCase()));
  const unique = [...new Set(words)];
  // Para títulos gigantes, pega as 4 palavras mais distintas/longas
  return unique
    .sort((a, b) => b.length - a.length)
    .slice(0, 4)
    .join(' ');
}

function extractAuthorSurname(author) {
  const parts = cleanQueryText(author).split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : '';
}

function upgradeGoogleCoverUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let url = rawUrl.trim().replace(/^http:\/\//i, 'https://');
  url = url.replace(/&edge=curl/gi, '');
  if (url.includes('zoom=5')) {
    url = url.replace('zoom=5', 'zoom=1');
  }
  return url;
}

function scoreBookMatch(candTitle, candAuthors, targetTitle, targetAuthor) {
  const normCandTitle = cleanQueryText(stripDiacritics(candTitle)).toLowerCase();
  const normTargetTitle = cleanQueryText(stripDiacritics(targetTitle)).toLowerCase();
  const normTargetCompact = cleanQueryText(stripDiacritics(compactInitials(targetTitle))).toLowerCase();
  const normCandAuthors = cleanQueryText(stripDiacritics(candAuthors)).toLowerCase();
  const normTargetAuthor = cleanQueryText(stripDiacritics(targetAuthor)).toLowerCase();
  const surname = extractAuthorSurname(normTargetAuthor);

  let score = 0;

  if (normCandTitle && normTargetTitle) {
    if (normCandTitle === normTargetTitle || normCandTitle === normTargetCompact) {
      score += 80;
    } else if (
      normCandTitle.includes(normTargetTitle) ||
      normTargetTitle.includes(normCandTitle)
    ) {
      score += 45;
    } else {
      const targetWords = normTargetTitle.split(' ').filter((w) => w.length >= 2);
      let hits = 0;
      for (const word of targetWords) {
        if (normCandTitle.includes(word)) hits += 1;
      }
      if (targetWords.length > 0) {
        score += Math.round((hits / targetWords.length) * 35);
      }
    }
  }

  if (normTargetAuthor && normCandAuthors) {
    if (normCandAuthors.includes(normTargetAuthor)) {
      score += 50;
    } else if (surname && surname.length >= 3 && normCandAuthors.includes(surname)) {
      score += 35;
    }
  }

  return score;
}

async function fetchJsonSafe(url, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function queryOpenLibrary(title, author) {
  const cleanT = cleanQueryText(title);
  const compactT = cleanQueryText(compactInitials(title));
  const asciiT = cleanQueryText(stripDiacritics(compactT));
  const cleanA = cleanQueryText(author);
  const surname = extractAuthorSurname(author);
  const coreWords = extractCoreKeywords(title);

  const urls = [];
  if (cleanT && cleanA) {
    urls.push(
      `https://openlibrary.org/search.json?title=${encodeURIComponent(cleanT)}&author=${encodeURIComponent(cleanA)}&limit=10`,
    );
  }
  if (compactT && compactT.toLowerCase() !== cleanT.toLowerCase()) {
    urls.push(
      `https://openlibrary.org/search.json?title=${encodeURIComponent(compactT)}&author=${encodeURIComponent(surname || cleanA)}&limit=10`,
    );
  }
  const generalQ = cleanA ? `${asciiT || cleanT} ${cleanA}` : asciiT || cleanT;
  urls.push(`https://openlibrary.org/search.json?q=${encodeURIComponent(generalQ)}&limit=10`);

  if (title.length > 35 && coreWords) {
    urls.push(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(`${coreWords} ${surname}`.trim())}&limit=10`,
    );
  }

  const results = await Promise.all(urls.map((u) => fetchJsonSafe(u)));
  const docMap = new Map();

  for (const data of results) {
    const docs = Array.isArray(data?.docs) ? data.docs : [];
    for (const doc of docs) {
      const key = doc?.key || `${doc?.title || ''}-${doc?.cover_i || ''}`;
      if (!docMap.has(key)) {
        docMap.set(key, doc);
      }
    }
  }

  const ranked = [...docMap.values()]
    .map((doc) => {
      const authorStr = Array.isArray(doc.author_name) ? doc.author_name.join(' ') : '';
      const matchScore = scoreBookMatch(doc.title || '', authorStr, title, author);
      const popularityBoost = Math.min(35, Math.log2((Number(doc.edition_count) || 1) + 1) * 5);
      return { doc, totalScore: matchScore + popularityBoost, matchScore };
    })
    .filter((entry) => entry.matchScore >= 20 || !author)
    .sort((a, b) => b.totalScore - a.totalScore);

  const covers = [];
  let detectedYear = '';

  for (const { doc, totalScore } of ranked.slice(0, 6)) {
    const year = doc?.first_publish_year ? String(doc.first_publish_year) : '';
    if (!detectedYear && year) detectedYear = year;

    if (doc?.cover_i) {
      covers.push({
        coverUrl: `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`,
        title: doc.title || title,
        year,
        source: year || 'Open Library',
        priority: totalScore + 30,
      });
    }
  }

  // Busca edições extras das 2 melhores obras na Open Library para trazer capas alternativas
  const workKeys = ranked
    .map((entry) => entry.doc?.key)
    .filter((k) => typeof k === 'string' && k.startsWith('/works/'))
    .slice(0, 2);

  if (workKeys.length > 0) {
    const editionPages = await Promise.all(
      workKeys.map((wk) =>
        fetchJsonSafe(`https://openlibrary.org${wk}/editions.json?limit=24`),
      ),
    );

    const seenCoverIds = new Set();
    for (const page of editionPages) {
      const entries = Array.isArray(page?.entries) ? page.entries : [];
      for (const ed of entries) {
        const coverIds = Array.isArray(ed?.covers)
          ? ed.covers.filter((id) => Number.isFinite(Number(id)) && Number(id) > 0)
          : [];
        if (coverIds.length === 0) continue;

        const cid = coverIds[0];
        if (seenCoverIds.has(cid)) continue;
        seenCoverIds.add(cid);

        const isPt =
          Array.isArray(ed?.languages) &&
          ed.languages.some((l) => String(l?.key || '').includes('/por'));
        const pubYearMatch = String(ed?.publish_date || '').match(/\b(1\d{3}|20\d{2})\b/);
        const edYear = pubYearMatch ? pubYearMatch[1] : '';

        covers.push({
          coverUrl: `https://covers.openlibrary.org/b/id/${cid}-L.jpg`,
          title: ed?.title || title,
          year: edYear || detectedYear,
          source: isPt ? 'Edição BR/PT' : edYear || 'Edição',
          priority: isPt ? 92 : 65,
        });
      }
    }
  }

  return { covers, year: detectedYear };
}

async function queryGoogleBooks(title, author) {
  const cleanT = cleanQueryText(title);
  const compactT = cleanQueryText(compactInitials(title));
  const cleanA = cleanQueryText(author);
  const surname = extractAuthorSurname(author);
  const coreWords = extractCoreKeywords(title);

  const queries = [];
  if (cleanT && cleanA) {
    queries.push(`intitle:"${cleanT}" inauthor:"${surname || cleanA}"`);
    queries.push(`${cleanT} ${cleanA}`);
  } else if (cleanT) {
    queries.push(cleanT);
  }

  if (compactT && compactT.toLowerCase() !== cleanT.toLowerCase()) {
    queries.push(`${compactT} ${surname || cleanA}`.trim());
  }

  if (title.length > 35 && coreWords) {
    queries.push(`${coreWords} ${surname}`.trim());
  }

  const uniqueQueries = [...new Set(queries.filter(Boolean))].slice(0, 3);
  const responses = await Promise.all(
    uniqueQueries.map((q) =>
      fetchJsonSafe(
        `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=12&printType=books`,
      ),
    ),
  );

  const covers = [];
  let detectedYear = '';

  for (const data of responses) {
    const items = Array.isArray(data?.items) ? data.items : [];
    for (const item of items) {
      const info = item?.volumeInfo || {};
      const infoTitle = info.title || '';
      const infoAuthors = Array.isArray(info.authors) ? info.authors.join(' ') : '';
      const matchScore = scoreBookMatch(infoTitle, infoAuthors, title, author);

      if (matchScore < 20 && author) continue;

      const yearMatch = String(info.publishedDate || '').match(/\b(1\d{3}|20\d{2})\b/);
      const year = yearMatch ? yearMatch[1] : '';
      if (!detectedYear && year) detectedYear = year;

      const rawThumb =
        info.imageLinks?.medium ||
        info.imageLinks?.large ||
        info.imageLinks?.thumbnail ||
        info.imageLinks?.smallThumbnail;

      if (!rawThumb) continue;

      const isPt = String(info.language || '').toLowerCase().startsWith('pt');
      const coverUrl = upgradeGoogleCoverUrl(rawThumb);

      covers.push({
        coverUrl,
        title: infoTitle || title,
        year,
        source: isPt ? 'Google BR' : year || 'Google Books',
        priority: matchScore + (isPt ? 22 : 8),
      });
    }
  }

  return { covers, year: detectedYear };
}

async function searchBookCovers(title, author) {
  const cleanTitle = String(title || '').trim();
  const cleanAuthor = String(author || '').trim();
  if (!cleanTitle) return { candidates: [], year: '' };

  const [olRes, gbRes] = await Promise.allSettled([
    queryOpenLibrary(cleanTitle, cleanAuthor),
    queryGoogleBooks(cleanTitle, cleanAuthor),
  ]);

  const olData = olRes.status === 'fulfilled' ? olRes.value : { covers: [], year: '' };
  const gbData = gbRes.status === 'fulfilled' ? gbRes.value : { covers: [], year: '' };

  const combined = [...olData.covers, ...gbData.covers].sort(
    (a, b) => (b.priority || 0) - (a.priority || 0),
  );

  const deduped = [];
  const seenUrls = new Set();

  for (const item of combined) {
    if (!item.coverUrl || seenUrls.has(item.coverUrl)) continue;
    seenUrls.add(item.coverUrl);
    deduped.push({
      coverUrl: item.coverUrl,
      title: item.title || cleanTitle,
      year: item.year || '',
      source: item.source || '',
    });
    if (deduped.length >= 16) break;
  }

  const detectedYear = olData.year || gbData.year || deduped[0]?.year || '';
  return { candidates: deduped, year: detectedYear };
}

function readAndCompressCoverFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Selecione um arquivo de imagem válido.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem não suportado.'));
      img.onload = () => {
        const maxW = 360;
        const maxH = 540;
        const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
        const width = Math.max(1, Math.round(img.width * ratio));
        const height = Math.max(1, Math.round(img.height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Erro ao preparar a imagem.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function syncBookshelfModal() {
  renderBookshelfModal({
    isOpen: bookshelfOpen,
    books: getBooks2027(),
    isFormOpen: bookshelfFormOpen,
    coverCandidates: bookshelfCoverCandidates,
    selectedCoverUrl: bookshelfSelectedCoverUrl,
    feedback: bookshelfFeedback,
    isSearching: bookshelfIsSearching,
  });
}

function syncBookDetailModal() {
  const book = getBookById(activeBookDetailId);
  if (!book && activeBookDetailId) {
    activeBookDetailId = null;
    bookDetailEditing = false;
  }

  renderBookDetailModal({
    isOpen: Boolean(activeBookDetailId && book),
    book,
    isEditing: bookDetailEditing,
    coverCandidates: editBookCoverCandidates,
    selectedCoverUrl: editBookSelectedCoverUrl,
    feedback: editBookFeedback,
  });
}

function resetNewBookFormFields() {
  const titleInput = document.getElementById('book-title-input');
  const authorInput = document.getElementById('book-author-input');
  const yearInput = document.getElementById('book-year-input');
  const ratingInput = document.getElementById('book-rating-input');
  const readDateInput = document.getElementById('book-read-date-input');
  const rereadInput = document.getElementById('book-reread-input');
  const reviewInput = document.getElementById('book-review-input');
  const fileInput = document.getElementById('book-cover-file-input');

  if (titleInput instanceof HTMLInputElement) titleInput.value = '';
  if (authorInput instanceof HTMLInputElement) authorInput.value = '';
  if (yearInput instanceof HTMLInputElement) yearInput.value = '';
  if (ratingInput instanceof HTMLInputElement) ratingInput.value = '8';
  if (readDateInput instanceof HTMLInputElement) readDateInput.value = '';
  if (rereadInput instanceof HTMLInputElement) rereadInput.checked = false;
  if (reviewInput instanceof HTMLTextAreaElement) reviewInput.value = '';
  if (fileInput instanceof HTMLInputElement) fileInput.value = '';

  bookshelfCoverCandidates = [];
  bookshelfSelectedCoverUrl = '';
  bookshelfUserClearedCover = false;
  bookshelfDetectedYear = '';
  bookshelfIsSearching = false;
}

function openBookshelfModal() {
  if (!state.inventory?.bookshelfUnlocked) {
    showNotice('A estante clicável ainda está bloqueada.', 3000);
    updateUI();
    return;
  }
  bookshelfOpen = true;
  bookshelfFeedback = null;
  // Se a estante ainda estiver vazia, já abre o formulário pronto pra adicionar
  if (getBooks2027().length === 0) {
    bookshelfFormOpen = true;
  }
  syncBookshelfModal();
  if (bookshelfFormOpen) {
    const titleInput = document.getElementById('book-title-input');
    if (titleInput) titleInput.focus();
  }
}

function closeBookshelfModal() {
  bookshelfOpen = false;
  activeBookDetailId = null;
  bookDetailEditing = false;
  syncBookDetailModal();
  syncBookshelfModal();
}

function openBookDetailModal(bookId) {
  const book = getBookById(bookId);
  if (!book) return;

  activeBookDetailId = book.id;
  bookDetailEditing = false;
  editBookCoverCandidates = [];
  editBookSelectedCoverUrl = book.coverUrl || '';
  editBookFeedback = null;
  syncBookDetailModal();
}

function closeBookDetailModal() {
  activeBookDetailId = null;
  bookDetailEditing = false;
  editBookCoverCandidates = [];
  editBookSelectedCoverUrl = '';
  editBookFeedback = null;
  syncBookDetailModal();
}

function enterBookEditMode() {
  const book = getBookById(activeBookDetailId);
  if (!book) return;

  bookDetailEditing = true;
  editBookSelectedCoverUrl = book.coverUrl || '';
  editBookCoverCandidates = [];
  editBookFeedback = null;

  const titleEl = document.getElementById('edit-book-title-input');
  const authorEl = document.getElementById('edit-book-author-input');
  const yearEl = document.getElementById('edit-book-year-input');
  const ratingEl = document.getElementById('edit-book-rating-input');
  const readDateEl = document.getElementById('edit-book-read-date-input');
  const rereadEl = document.getElementById('edit-book-reread-input');
  const reviewEl = document.getElementById('edit-book-review-input');
  const fileEl = document.getElementById('edit-book-cover-file-input');

  if (titleEl instanceof HTMLInputElement) titleEl.value = book.title || '';
  if (authorEl instanceof HTMLInputElement) authorEl.value = book.author || '';
  if (yearEl instanceof HTMLInputElement) yearEl.value = book.year || '';
  if (ratingEl instanceof HTMLInputElement) ratingEl.value = String(book.rating ?? 8);
  if (readDateEl instanceof HTMLInputElement) readDateEl.value = book.readDate || '';
  if (rereadEl instanceof HTMLInputElement) rereadEl.checked = Boolean(book.isReread);
  if (reviewEl instanceof HTMLTextAreaElement) reviewEl.value = book.review || '';
  if (fileEl instanceof HTMLInputElement) fileEl.value = '';

  syncBookDetailModal();
  triggerEditBookCoverSearch({ silentIfEmpty: true });
}

async function triggerBookCoverSearch({ silentIfEmpty = false } = {}) {
  const titleInput = document.getElementById('book-title-input');
  const authorInput = document.getElementById('book-author-input');
  const yearInput = document.getElementById('book-year-input');

  const title = titleInput instanceof HTMLInputElement ? titleInput.value.trim() : '';
  const author = authorInput instanceof HTMLInputElement ? authorInput.value.trim() : '';

  if (!title) {
    if (!silentIfEmpty) {
      bookshelfFeedback = {
        type: 'error',
        message: 'Digite o nome do livro para buscar capas.',
      };
      syncBookshelfModal();
    }
    return;
  }

  const token = ++bookshelfSearchToken;
  bookshelfIsSearching = true;
  bookshelfFeedback = { type: '', message: 'Procurando capas e edições...' };
  syncBookshelfModal();

  const { candidates, year } = await searchBookCovers(title, author);
  if (token !== bookshelfSearchToken) return;

  bookshelfIsSearching = false;
  bookshelfCoverCandidates = candidates;
  bookshelfDetectedYear = year;

  if (yearInput instanceof HTMLInputElement && !yearInput.value.trim() && year) {
    yearInput.value = year;
  }

  const hasCustomPhoto = bookshelfSelectedCoverUrl.startsWith('data:image/');

  if (candidates.length > 0) {
    if (!hasCustomPhoto && !bookshelfUserClearedCover) {
      bookshelfSelectedCoverUrl = candidates[0].coverUrl;
    }
    bookshelfFeedback = {
      type: 'success',
      message: `${candidates.length} capa(s) encontrada(s). A mais famosa já vem selecionada — clique em outra se preferir!`,
    };
  } else {
    if (!hasCustomPhoto) {
      bookshelfSelectedCoverUrl = '';
    }
    bookshelfFeedback = {
      type: 'error',
      message:
        'Não encontrei capa automática para esse título. Você pode clicar em "Enviar foto" ou salvar sem capa.',
    };
  }

  syncBookshelfModal();
}

async function triggerEditBookCoverSearch({ silentIfEmpty = false } = {}) {
  const titleInput = document.getElementById('edit-book-title-input');
  const authorInput = document.getElementById('edit-book-author-input');
  const yearInput = document.getElementById('edit-book-year-input');

  const title = titleInput instanceof HTMLInputElement ? titleInput.value.trim() : '';
  const author = authorInput instanceof HTMLInputElement ? authorInput.value.trim() : '';

  if (!title) {
    if (!silentIfEmpty) {
      editBookFeedback = {
        type: 'error',
        message: 'Digite o nome do livro para buscar capas.',
      };
      syncBookDetailModal();
    }
    return;
  }

  const token = ++editBookSearchToken;
  editBookFeedback = { type: '', message: 'Procurando outras capas...' };
  syncBookDetailModal();

  const { candidates, year } = await searchBookCovers(title, author);
  if (token !== editBookSearchToken) return;

  editBookCoverCandidates = candidates;

  if (yearInput instanceof HTMLInputElement && !yearInput.value.trim() && year) {
    yearInput.value = year;
  }

  if (candidates.length > 0) {
    if (!editBookSelectedCoverUrl) {
      editBookSelectedCoverUrl = candidates[0].coverUrl;
    }
    editBookFeedback = {
      type: 'success',
      message: `${candidates.length} capa(s) encontrada(s). Clique em qualquer uma para trocar.`,
    };
  } else {
    editBookFeedback = {
      type: 'error',
      message: 'Nenhuma capa extra encontrada. Você também pode enviar uma foto do dispositivo.',
    };
  }

  syncBookDetailModal();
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
  syncBookshelfModal();
  syncBookDetailModal();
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
   EVENTOS DA ESTANTE CLICÁVEL DE LIVROS 2027 + POP-UP DE DETALHES/EDIÇÃO
   ========================================================================== */

function bindBookshelfEvents() {
  const bindRoomShelfClick = (mountId) => {
    const mount = document.getElementById(mountId);
    if (!mount) return;

    mount.addEventListener('click', (event) => {
      const shelfTarget = event.target.closest(
        '[data-room-layer="bookshelf"][data-open-bookshelf="true"]',
      );
      if (!shelfTarget) return;
      openBookshelfModal();
    });

    mount.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const shelfTarget = event.target.closest(
        '[data-room-layer="bookshelf"][data-open-bookshelf="true"]',
      );
      if (!shelfTarget) return;
      event.preventDefault();
      openBookshelfModal();
    });
  };

  bindRoomShelfClick('room-preview-mount');
  bindRoomShelfClick('avatar-today-mount');

  // Elementos do Pop-up 1 (Estante)
  const backdrop = document.getElementById('bookshelf-modal');
  const xBtn = document.getElementById('bookshelf-modal-x-btn');
  const toggleFormBtn = document.getElementById('bookshelf-toggle-form-btn');
  const cancelFormBtn = document.getElementById('bookshelf-cancel-form-btn');
  const searchBtn = document.getElementById('bookshelf-search-btn');
  const clearCoverBtn = document.getElementById('bookshelf-clear-cover-btn');
  const fileInput = document.getElementById('book-cover-file-input');
  const form = document.getElementById('bookshelf-form');
  const titleInput = document.getElementById('book-title-input');
  const authorInput = document.getElementById('book-author-input');
  const yearInput = document.getElementById('book-year-input');
  const ratingInput = document.getElementById('book-rating-input');
  const readDateInput = document.getElementById('book-read-date-input');
  const rereadInput = document.getElementById('book-reread-input');
  const reviewInput = document.getElementById('book-review-input');
  const coverOptionsEl = document.getElementById('bookshelf-cover-options');
  const gridEl = document.getElementById('bookshelf-grid');

  // Elementos do Pop-up 2 (Detalhes + Edição)
  const detailBackdrop = document.getElementById('book-detail-modal');
  const detailXBtn = document.getElementById('book-detail-x-btn');
  const detailCloseBtn = document.getElementById('book-detail-close-btn');
  const detailEditBtn = document.getElementById('book-detail-edit-btn');
  const detailDeleteBtn = document.getElementById('book-detail-delete-btn');
  const detailCancelEditBtn = document.getElementById('book-detail-cancel-edit-btn');
  const detailEditForm = document.getElementById('book-detail-edit-form');
  const editTitleInput = document.getElementById('edit-book-title-input');
  const editAuthorInput = document.getElementById('edit-book-author-input');
  const editYearInput = document.getElementById('edit-book-year-input');
  const editRatingInput = document.getElementById('edit-book-rating-input');
  const editReadDateInput = document.getElementById('edit-book-read-date-input');
  const editRereadInput = document.getElementById('edit-book-reread-input');
  const editReviewInput = document.getElementById('edit-book-review-input');
  const editSearchBtn = document.getElementById('edit-book-search-btn');
  const editFileInput = document.getElementById('edit-book-cover-file-input');
  const editClearCoverBtn = document.getElementById('edit-book-clear-cover-btn');
  const editCoverOptionsEl = document.getElementById('edit-book-cover-options');

  xBtn?.addEventListener('click', closeBookshelfModal);
  backdrop?.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeBookshelfModal();
    }
  });

  detailXBtn?.addEventListener('click', closeBookDetailModal);
  detailCloseBtn?.addEventListener('click', closeBookDetailModal);
  detailBackdrop?.addEventListener('click', (event) => {
    if (event.target === detailBackdrop) {
      closeBookDetailModal();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || activeRewardModal) return;
    if (activeBookDetailId) {
      closeBookDetailModal();
    } else if (bookshelfOpen) {
      closeBookshelfModal();
    }
  });

  toggleFormBtn?.addEventListener('click', () => {
    bookshelfFormOpen = !bookshelfFormOpen;
    bookshelfFeedback = null;
    syncBookshelfModal();
    if (bookshelfFormOpen && titleInput instanceof HTMLInputElement) {
      titleInput.focus();
    }
  });

  cancelFormBtn?.addEventListener('click', () => {
    resetNewBookFormFields();
    bookshelfFormOpen = false;
    bookshelfFeedback = null;
    syncBookshelfModal();
  });

  searchBtn?.addEventListener('click', () => {
    bookshelfUserClearedCover = false;
    triggerBookCoverSearch({ silentIfEmpty: false });
  });

  clearCoverBtn?.addEventListener('click', () => {
    bookshelfSelectedCoverUrl = '';
    bookshelfUserClearedCover = true;
    if (fileInput instanceof HTMLInputElement) fileInput.value = '';
    syncBookshelfModal();
  });

  fileInput?.addEventListener('change', async () => {
    if (!(fileInput instanceof HTMLInputElement) || !fileInput.files?.[0]) return;
    try {
      const dataUrl = await readAndCompressCoverFile(fileInput.files[0]);
      bookshelfSelectedCoverUrl = dataUrl;
      bookshelfUserClearedCover = false;
      bookshelfFeedback = {
        type: 'success',
        message: 'Foto carregada do seu dispositivo!',
      };
      syncBookshelfModal();
    } catch (err) {
      bookshelfFeedback = {
        type: 'error',
        message: err?.message || 'Não foi possível carregar essa imagem.',
      };
      syncBookshelfModal();
    }
  });

  let autoSearchTimer = null;
  const scheduleAutoSearch = () => {
    bookshelfUserClearedCover = false;
    if (autoSearchTimer) window.clearTimeout(autoSearchTimer);
    autoSearchTimer = window.setTimeout(() => {
      const t = titleInput instanceof HTMLInputElement ? titleInput.value.trim() : '';
      const a = authorInput instanceof HTMLInputElement ? authorInput.value.trim() : '';
      if (t.length >= 2 && (t.length >= 3 || a.length >= 2)) {
        triggerBookCoverSearch({ silentIfEmpty: true });
      }
    }, 650);
  };

  titleInput?.addEventListener('input', scheduleAutoSearch);
  authorInput?.addEventListener('input', scheduleAutoSearch);

  coverOptionsEl?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-book-cover-choice]');
    if (!btn) return;
    const chosenUrl = btn.dataset.bookCoverChoice || '';
    const chosenYear = btn.dataset.bookYearChoice || '';
    bookshelfSelectedCoverUrl = chosenUrl;
    bookshelfUserClearedCover = false;
    if (yearInput instanceof HTMLInputElement && !yearInput.value.trim() && chosenYear) {
      yearInput.value = chosenYear;
    }
    syncBookshelfModal();
  });

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const title = titleInput instanceof HTMLInputElement ? titleInput.value.trim() : '';
    const author = authorInput instanceof HTMLInputElement ? authorInput.value.trim() : '';

    if (!title || !author) {
      bookshelfFeedback = {
        type: 'error',
        message: 'Preencha o nome do livro e o autor.',
      };
      syncBookshelfModal();
      return;
    }

    const rawRatingStr = ratingInput instanceof HTMLInputElement ? ratingInput.value.trim() : '';
    const rawRating = rawRatingStr === '' ? 8 : Number(rawRatingStr);
    const rating = Number.isFinite(rawRating)
      ? Math.max(0, Math.min(10, Math.round(rawRating * 2) / 2))
      : 8;

    let coverUrl = bookshelfSelectedCoverUrl;
    if (!coverUrl && !bookshelfUserClearedCover) {
      bookshelfIsSearching = true;
      bookshelfFeedback = { type: '', message: 'Buscando a capa mais famosa...' };
      syncBookshelfModal();
      const found = await searchBookCovers(title, author);
      bookshelfIsSearching = false;
      bookshelfCoverCandidates = found.candidates;
      bookshelfDetectedYear = found.year;
      coverUrl = found.candidates[0]?.coverUrl || '';
    }

    const yearVal =
      (yearInput instanceof HTMLInputElement && yearInput.value.trim()) ||
      bookshelfDetectedYear ||
      '';
    const readDate =
      readDateInput instanceof HTMLInputElement ? readDateInput.value.trim() : '';
    const isReread =
      rereadInput instanceof HTMLInputElement ? Boolean(rereadInput.checked) : false;
    const review =
      reviewInput instanceof HTMLTextAreaElement ? reviewInput.value.trim() : '';

    const newBook = {
      id: `book-2027-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      author,
      year: yearVal,
      rating,
      coverUrl,
      readDate,
      isReread,
      review,
      createdAt: new Date().toISOString(),
      updatedAt: null,
    };

    state = {
      ...state,
      inventory: {
        ...state.inventory,
        books2027: [newBook, ...getBooks2027()],
      },
    };
    persist();

    resetNewBookFormFields();
    bookshelfFormOpen = false;
    bookshelfFeedback = {
      type: 'success',
      message: `"${title}" adicionado! Clique na capa dele quando quiser ver ou editar.`,
    };
    updateUI();
  });

  // Clicar em qualquer capa da grade abre o Pop-up 2 (Detalhes/Resenha)
  gridEl?.addEventListener('click', (event) => {
    const card = event.target.closest('[data-open-book-detail]');
    if (!card) return;
    const bookId = card.dataset.openBookDetail;
    if (bookId) {
      openBookDetailModal(bookId);
    }
  });

  // Eventos do Pop-up 2 (Visualizar / Editar / Trocar capa / Excluir)
  detailEditBtn?.addEventListener('click', enterBookEditMode);

  detailCancelEditBtn?.addEventListener('click', () => {
    bookDetailEditing = false;
    editBookFeedback = null;
    syncBookDetailModal();
  });

  detailDeleteBtn?.addEventListener('click', () => {
    const book = getBookById(activeBookDetailId);
    if (!book) return;

    state = {
      ...state,
      inventory: {
        ...state.inventory,
        books2027: getBooks2027().filter((b) => b.id !== book.id),
      },
    };
    persist();
    closeBookDetailModal();
    bookshelfFeedback = {
      type: 'success',
      message: `"${book.title}" foi removido da estante.`,
    };
    updateUI();
  });

  editSearchBtn?.addEventListener('click', () => {
    triggerEditBookCoverSearch({ silentIfEmpty: false });
  });

  editClearCoverBtn?.addEventListener('click', () => {
    editBookSelectedCoverUrl = '';
    if (editFileInput instanceof HTMLInputElement) editFileInput.value = '';
    syncBookDetailModal();
  });

  editFileInput?.addEventListener('change', async () => {
    if (!(editFileInput instanceof HTMLInputElement) || !editFileInput.files?.[0]) return;
    try {
      const dataUrl = await readAndCompressCoverFile(editFileInput.files[0]);
      editBookSelectedCoverUrl = dataUrl;
      editBookFeedback = {
        type: 'success',
        message: 'Nova foto carregada! Clique em "Salvar alterações" para aplicar.',
      };
      syncBookDetailModal();
    } catch (err) {
      editBookFeedback = {
        type: 'error',
        message: err?.message || 'Não foi possível carregar essa imagem.',
      };
      syncBookDetailModal();
    }
  });

  editCoverOptionsEl?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-edit-book-cover-choice]');
    if (!btn) return;
    const chosenUrl = btn.dataset.editBookCoverChoice || '';
    const chosenYear = btn.dataset.bookYearChoice || '';
    editBookSelectedCoverUrl = chosenUrl;
    if (editYearInput instanceof HTMLInputElement && !editYearInput.value.trim() && chosenYear) {
      editYearInput.value = chosenYear;
    }
    syncBookDetailModal();
  });

  detailEditForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const currentBook = getBookById(activeBookDetailId);
    if (!currentBook) return;

    const title = editTitleInput instanceof HTMLInputElement ? editTitleInput.value.trim() : '';
    const author = editAuthorInput instanceof HTMLInputElement ? editAuthorInput.value.trim() : '';

    if (!title || !author) {
      editBookFeedback = {
        type: 'error',
        message: 'Nome do livro e autor não podem ficar vazios.',
      };
      syncBookDetailModal();
      return;
    }

    const rawRatingStr =
      editRatingInput instanceof HTMLInputElement ? editRatingInput.value.trim() : '';
    const rawRating = rawRatingStr === '' ? currentBook.rating : Number(rawRatingStr);
    const rating = Number.isFinite(rawRating)
      ? Math.max(0, Math.min(10, Math.round(rawRating * 2) / 2))
      : currentBook.rating;

    const updatedBook = {
      ...currentBook,
      title,
      author,
      year: editYearInput instanceof HTMLInputElement ? editYearInput.value.trim() : currentBook.year,
      rating,
      readDate:
        editReadDateInput instanceof HTMLInputElement ? editReadDateInput.value.trim() : '',
      isReread:
        editRereadInput instanceof HTMLInputElement ? Boolean(editRereadInput.checked) : false,
      review:
        editReviewInput instanceof HTMLTextAreaElement ? editReviewInput.value.trim() : '',
      coverUrl: editBookSelectedCoverUrl,
      updatedAt: new Date().toISOString(),
    };

    state = {
      ...state,
      inventory: {
        ...state.inventory,
        books2027: getBooks2027().map((b) => (b.id === updatedBook.id ? updatedBook : b)),
      },
    };
    persist();

    bookDetailEditing = false;
    editBookFeedback = null;
    bookshelfFeedback = {
      type: 'success',
      message: `"${updatedBook.title}" atualizado!`,
    };
    updateUI();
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
    bookshelfOpen = false;
    bookshelfFormOpen = false;
    resetNewBookFormFields();
    bookshelfFeedback = null;
    closeBookDetailModal();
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
      !activeRewardModal &&
      !bookshelfOpen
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
   RESGATE DE CÓDIGO PROMOCIONAL (COM POP-UP + LELECA + DEV-TUDO)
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
      if (
        result.state.inventory?.bookshelfUnlocked &&
        String(result.code || '').toLowerCase() === 'leleca'
      ) {
        badges.push({ text: 'ESTANTE 2027 LIBERADA', className: 'badge--done' });
        summaryParts.push('Estante 2027 clicável');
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
   EVENTOS PRINCIPAIS DAS 5 ABAS + FOTOS + NOVIDADES + ESTANTE 2027
   ========================================================================== */

function bindEvents() {
  bindRewardModalEvents();
  bindBookshelfEvents();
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
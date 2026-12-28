/**
 * VetorCloud — js/logic/streak.js
 * Regras puras da ofensiva diária e do Escudo de Ofensiva.
 *
 * REGRA CRÍTICA DE DATA:
 * Toda lógica de dia usa a data local do navegador no formato "YYYY-MM-DD".
 * Nunca use Date.prototype.toISOString() para decidir se é "hoje" ou "ontem".
 */

const MS_PER_DAY = 86_400_000;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Converte um Date para a chave local "YYYY-MM-DD".
 */
export function getLocalDateKey(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new TypeError('getLocalDateKey esperava um objeto Date válido.');
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Valida formato "YYYY-MM-DD" e garante que a data realmente existe no calendário
 * (rejeita valores como "2026-02-30" ou "2026-13-01").
 */
export function isValidDateKey(value) {
  if (typeof value !== 'string' || !DATE_KEY_PATTERN.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const check = new Date(year, month - 1, day, 12, 0, 0);

  return (
    check.getFullYear() === year &&
    check.getMonth() === month - 1 &&
    check.getDate() === day
  );
}

/**
 * Diferença inteira em dias entre duas chaves locais (toKey - fromKey).
 * Nota: Date.UTC aqui NÃO lê o relógio do sistema em UTC; serve apenas como
 * contador gregoriano exato entre duas datas locais, imune a horário de verão.
 */
export function diffDaysLocal(fromKey, toKey) {
  if (!isValidDateKey(fromKey) || !isValidDateKey(toKey)) {
    throw new RangeError(`Data inválida em diffDaysLocal: "${fromKey}" -> "${toKey}".`);
  }

  const [y1, m1, d1] = fromKey.split('-').map(Number);
  const [y2, m2, d2] = toKey.split('-').map(Number);

  const fromOrdinal = Date.UTC(y1, m1 - 1, d1);
  const toOrdinal = Date.UTC(y2, m2 - 1, d2);
  return Math.round((toOrdinal - fromOrdinal) / MS_PER_DAY);
}

/**
 * Soma (ou subtrai) dias inteiros a uma chave local "YYYY-MM-DD".
 * Usa meio-dia local (12:00) para evitar saltos de horário de verão.
 */
export function addDaysToDateKey(dateKey, deltaDays) {
  if (!isValidDateKey(dateKey)) {
    throw new RangeError(`Data inválida em addDaysToDateKey: "${dateKey}".`);
  }

  const [year, month, day] = dateKey.split('-').map(Number);
  const shifted = new Date(year, month - 1, day + deltaDays, 12, 0, 0);
  return getLocalDateKey(shifted);
}

/**
 * Lista todas as datas estritamente entre fromKey e toKey (exclusivo nas pontas).
 */
function getDatesBetweenExclusive(fromKey, toKey) {
  const diff = diffDaysLocal(fromKey, toKey);
  if (diff <= 1) return [];

  const dates = [];
  for (let offset = 1; offset < diff; offset += 1) {
    dates.push(addDaysToDateKey(fromKey, offset));
  }
  return dates;
}

/**
 * Deduplica, filtra datas inválidas e ordena cronologicamente (YYYY-MM-DD).
 */
export function normalizeDateList(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter(isValidDateKey))].sort();
}

/**
 * Conta quantas datas do conjunto shieldedSet caem estritamente entre
 * fromKey e toKey. Evita alocar arrays gigantes se o intervalo for de anos.
 */
function countShieldedBetween(shieldedSet, fromKey, toKey) {
  let count = 0;
  for (const shieldedKey of shieldedSet) {
    if (shieldedKey > fromKey && shieldedKey < toKey) {
      count += 1;
    }
  }
  return count;
}

function isGapCoveredByShields(prevKey, nextKey, shieldedSet) {
  const diff = diffDaysLocal(prevKey, nextKey);
  if (diff === 1) return true;
  if (diff <= 0) return false;
  return countShieldedBetween(shieldedSet, prevKey, nextKey) === diff - 1;
}

function cloneState(state) {
  if (typeof structuredClone === 'function') {
    return structuredClone(state);
  }
  return JSON.parse(JSON.stringify(state));
}

/**
 * Calcula current, best, lastActiveDate e status a partir do histórico
 * de dias ativos + dias cobertos por escudo, até todayKey.
 */
export function computeStreakMetrics(activeDates, shieldedDates, todayKey = getLocalDateKey()) {
  const sortedActive = normalizeDateList(activeDates).filter((key) => key <= todayKey);
  const shieldedSet = new Set(normalizeDateList(shieldedDates));

  if (sortedActive.length === 0) {
    return {
      current: 0,
      best: 0,
      lastActiveDate: null,
      status: 'inactive',
      missedCount: 0,
      uncoveredCount: 0,
    };
  }

  // Recorde histórico considerando escudos apenas como ponte (não somam +1)
  let best = 0;
  let run = 0;
  for (let i = 0; i < sortedActive.length; i += 1) {
    if (i === 0) {
      run = 1;
    } else if (isGapCoveredByShields(sortedActive[i - 1], sortedActive[i], shieldedSet)) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
  }

  const lastActiveDate = sortedActive[sortedActive.length - 1];
  const diffToToday = diffDaysLocal(lastActiveDate, todayKey);
  const missedCount = diffToToday > 1 ? diffToToday - 1 : 0;
  const shieldedGapCount =
    missedCount > 0 ? countShieldedBetween(shieldedSet, lastActiveDate, todayKey) : 0;
  const uncoveredCount = missedCount - shieldedGapCount;

  if (uncoveredCount > 0) {
    return {
      current: 0,
      best,
      lastActiveDate,
      status: 'broken',
      missedCount,
      uncoveredCount,
    };
  }

  // Caminha de trás para frente a partir do último dia ativo
  let current = 1;
  for (let i = sortedActive.length - 1; i > 0; i -= 1) {
    if (isGapCoveredByShields(sortedActive[i - 1], sortedActive[i], shieldedSet)) {
      current += 1;
    } else {
      break;
    }
  }

  let status = 'pending_today';
  if (diffToToday === 0) {
    status = 'active_today';
  } else if (missedCount > 0) {
    status = 'shielded_pending';
  }

  return {
    current,
    best,
    lastActiveDate,
    status,
    missedCount,
    uncoveredCount: 0,
  };
}

/**
 * Reconcilia a ofensiva com a data local atual.
 * Quando commit = false (ao abrir o app), o escudo apenas fica reservado
 * se cobrir toda a lacuna — só é consumido quando commit = true (ao concluir
 * uma meta hoje), evitando gastar escudo à toa em dias sem conclusão.
 */
export function syncStreakState(state, todayKey = getLocalDateKey(), { commit = false } = {}) {
  if (!isValidDateKey(todayKey)) {
    throw new RangeError(`Data local inválida em syncStreakState: "${todayKey}".`);
  }

  const nextState = cloneState(state);
  const prevStreak = state.streak;

  const activeDates = normalizeDateList(nextState.streak.activeDates);
  const shieldedSet = new Set(normalizeDateList(nextState.streak.shieldedDates));
  const latestRecordedActive =
    activeDates.length > 0 ? activeDates[activeDates.length - 1] : null;

  // Proteção contra relógio atrasado ou viagem para fuso anterior (sem apagar histórico)
  const referenceDate = latestRecordedActive || prevStreak.lastActiveDate;
  if (referenceDate && isValidDateKey(referenceDate) && diffDaysLocal(referenceDate, todayKey) < 0) {
    return {
      state: nextState,
      event: {
        status: 'clock_behind',
        current: prevStreak.current,
        best: prevStreak.best,
        lastActiveDate: prevStreak.lastActiveDate,
        consumedShields: 0,
        reservedShields: 0,
        newlyShieldedDates: [],
        streakBroken: false,
        brokenFrom: 0,
        changed: false,
      },
    };
  }

  let consumedShields = 0;
  let newlyShieldedDates = [];
  const availableShields = Math.max(0, Math.floor(Number(nextState.inventory.shields) || 0));
  nextState.inventory.shields = availableShields;

  // Avalia lacuna antes de consumir escudos
  const preMetrics = computeStreakMetrics(activeDates, [...shieldedSet], todayKey);
  const canCover =
    prevStreak.current > 0 &&
    preMetrics.uncoveredCount > 0 &&
    availableShields >= preMetrics.uncoveredCount;

  // Reserva o escudo sem debitar até que uma meta seja concluída hoje
  if (canCover && !commit) {
    return {
      state: nextState,
      event: {
        status: 'shielded_pending',
        current: prevStreak.current,
        best: Math.max(prevStreak.best, preMetrics.best),
        lastActiveDate: prevStreak.lastActiveDate,
        consumedShields: 0,
        reservedShields: preMetrics.uncoveredCount,
        newlyShieldedDates: [],
        streakBroken: false,
        brokenFrom: 0,
        changed: false,
      },
    };
  }

  if (canCover && commit) {
    const missingDates = getDatesBetweenExclusive(preMetrics.lastActiveDate, todayKey);
    newlyShieldedDates = missingDates.filter((dateKey) => !shieldedSet.has(dateKey));

    for (const dateKey of newlyShieldedDates) {
      shieldedSet.add(dateKey);
    }

    consumedShields = newlyShieldedDates.length;
    nextState.inventory.shields = availableShields - consumedShields;
  }

  const finalShielded = [...shieldedSet].sort();
  const finalMetrics = computeStreakMetrics(activeDates, finalShielded, todayKey);
  const streakBroken = prevStreak.current > 0 && finalMetrics.current === 0;

  nextState.streak = {
    current: finalMetrics.current,
    best: finalMetrics.best,
    lastActiveDate: finalMetrics.lastActiveDate,
    lastCheckedDate: todayKey,
    activeDates,
    shieldedDates: finalShielded,
  };

  const changed =
    prevStreak.current !== nextState.streak.current ||
    prevStreak.best !== nextState.streak.best ||
    prevStreak.lastActiveDate !== nextState.streak.lastActiveDate ||
    prevStreak.lastCheckedDate !== nextState.streak.lastCheckedDate ||
    consumedShields > 0 ||
    activeDates.length !== (prevStreak.activeDates?.length ?? 0) ||
    finalShielded.length !== (prevStreak.shieldedDates?.length ?? 0);

  return {
    state: nextState,
    event: {
      status: finalMetrics.status,
      current: finalMetrics.current,
      best: finalMetrics.best,
      lastActiveDate: finalMetrics.lastActiveDate,
      consumedShields,
      reservedShields: 0,
      newlyShieldedDates,
      streakBroken,
      brokenFrom: streakBroken ? prevStreak.current : 0,
      changed,
    },
  };
}

/**
 * Registra que pelo menos 1 tarefa foi concluída na data local todayKey.
 * Efetiva o uso de escudos reservados (commit: true) e é idempotente no mesmo dia.
 */
export function registerDailyCompletion(state, todayKey = getLocalDateKey()) {
  const { state: synced, event: syncEvent } = syncStreakState(state, todayKey, { commit: true });

  if (syncEvent.status === 'clock_behind') {
    return {
      state: synced,
      event: { ...syncEvent, countedToday: false },
    };
  }

  if (synced.streak.activeDates.includes(todayKey)) {
    return {
      state: synced,
      event: { ...syncEvent, countedToday: false },
    };
  }

  const activeDates = normalizeDateList([...synced.streak.activeDates, todayKey]);
  const metrics = computeStreakMetrics(activeDates, synced.streak.shieldedDates, todayKey);

  synced.streak = {
    ...synced.streak,
    current: metrics.current,
    best: metrics.best,
    lastActiveDate: metrics.lastActiveDate,
    lastCheckedDate: todayKey,
    activeDates,
  };

  return {
    state: synced,
    event: {
      ...syncEvent,
      status: metrics.status,
      current: metrics.current,
      best: metrics.best,
      lastActiveDate: metrics.lastActiveDate,
      countedToday: true,
      changed: true,
    },
  };
}

/**
 * Remove dateKey de activeDates e recalcula a ofensiva.
 * Deve ser chamada por tasks.js SOMENTE quando desfazer uma conclusão deixar
 * zero tarefas concluídas naquela data (incluindo registros excluídos).
 */
export function unregisterDailyCompletion(
  state,
  dateKey,
  todayKey = getLocalDateKey(),
) {
  const nextState = cloneState(state);

  if (!isValidDateKey(dateKey) || !nextState.streak.activeDates.includes(dateKey)) {
    return {
      state: nextState,
      event: {
        status: computeStreakMetrics(
          nextState.streak.activeDates,
          nextState.streak.shieldedDates,
          todayKey,
        ).status,
        current: nextState.streak.current,
        best: nextState.streak.best,
        lastActiveDate: nextState.streak.lastActiveDate,
        changed: false,
      },
    };
  }

  const activeDates = normalizeDateList(
    nextState.streak.activeDates.filter((key) => key !== dateKey),
  );
  const metrics = computeStreakMetrics(activeDates, nextState.streak.shieldedDates, todayKey);

  nextState.streak = {
    ...nextState.streak,
    current: metrics.current,
    best: metrics.best,
    lastActiveDate: metrics.lastActiveDate,
    activeDates,
  };

  return {
    state: nextState,
    event: {
      status: metrics.status,
      current: metrics.current,
      best: metrics.best,
      lastActiveDate: metrics.lastActiveDate,
      changed: true,
    },
  };
}
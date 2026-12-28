/**
 * VetorCloud — js/logic/tasks.js
 * Regras puras para criar, concluir, desfazer e excluir tarefas (Schema v7).
 * Inclui Meta da semana (weekly), detecção automática de categoria e Poção de XP.
 */

import { getSuggestionById } from '../data/suggestions.js';
import { detectTaskCategory } from '../data/categories.js';
import { getTaskReward, grantTaskReward, revokeTaskReward } from './economy.js';
import {
  getLocalDateKey,
  registerDailyCompletion,
  unregisterDailyCompletion,
} from './streak.js';

const MAX_TITLE_LENGTH = 90;
const VALID_WEIGHTS = new Set(['small', 'medium', 'large', 'weekly']);

function cloneState(state) {
  if (typeof structuredClone === 'function') {
    return structuredClone(state);
  }
  return JSON.parse(JSON.stringify(state));
}

function generateTaskId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `task-${crypto.randomUUID()}`;
  }
  return `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Cria uma nova tarefa pendente, classifica automaticamente sua categoria
 * pelo banco de palavras-chave e coloca no topo da lista.
 */
export function createTask(
  state,
  { title, weight = 'medium', sourceSuggestionId = null },
  todayKey = getLocalDateKey(),
) {
  const cleanTitle = typeof title === 'string' ? title.trim().slice(0, MAX_TITLE_LENGTH) : '';
  if (!cleanTitle) {
    return { ok: false, reason: 'empty_title', state };
  }

  const safeWeight = VALID_WEIGHTS.has(weight) ? weight : 'medium';
  const task = {
    id: generateTaskId(),
    title: cleanTitle,
    weight: safeWeight,
    category: detectTaskCategory(cleanTitle),
    completed: false,
    deleted: false,
    createdDate: todayKey,
    completedDate: null,
    heldXp: 0,
    heldCoins: 0,
    sourceSuggestionId:
      typeof sourceSuggestionId === 'string' && sourceSuggestionId.trim()
        ? sourceSuggestionId.trim()
        : null,
  };

  const nextState = cloneState(state);
  nextState.tasks = [task, ...nextState.tasks];

  return { ok: true, state: nextState, task };
}

/**
 * Cria uma meta em Hoje a partir de uma sugestão do catálogo.
 */
export function createTaskFromSuggestion(state, suggestionId, todayKey = getLocalDateKey()) {
  const suggestion = getSuggestionById(suggestionId);
  if (!suggestion) {
    return { ok: false, reason: 'suggestion_not_found', state };
  }

  return createTask(
    state,
    {
      title: suggestion.title,
      weight: suggestion.energy,
      sourceSuggestionId: suggestion.id,
    },
    todayKey,
  );
}

/**
 * Alterna entre concluir e desfazer conclusão de uma tarefa,
 * aplicando Poção de XP ativa, atualizando moedas e ofensiva diária.
 */
export function toggleTaskCompletion(state, taskId, todayKey = getLocalDateKey()) {
  const index = state.tasks.findIndex((item) => item.id === taskId);
  if (index === -1 || state.tasks[index].deleted) {
    return { ok: false, reason: 'task_not_found', state };
  }

  let nextState = cloneState(state);
  const task = nextState.tasks[index];

  if (!task.completed) {
    const activeBoost = nextState.inventory?.xpBoost || null;
    const multiplier =
      activeBoost && activeBoost.remaining > 0 ? Number(activeBoost.multiplier) || 1 : 1;

    const granted = grantTaskReward(nextState.profile, task, multiplier);
    const updatedTask = {
      ...task,
      completed: true,
      completedDate: todayKey,
      heldXp: granted.heldXp,
      heldCoins: granted.heldCoins,
    };

    nextState.profile = granted.profile;
    nextState.tasks[index] = updatedTask;

    if (granted.boostApplied && activeBoost) {
      const nextRemaining = Math.max(0, activeBoost.remaining - 1);
      nextState.inventory.xpBoost =
        nextRemaining > 0 ? { ...activeBoost, remaining: nextRemaining } : null;
    }

    const streakResult = registerDailyCompletion(nextState, todayKey);
    nextState = streakResult.state;

    return {
      ok: true,
      action: 'completed',
      state: nextState,
      task: updatedTask,
      reward: getTaskReward(updatedTask.weight),
      delta: { xp: granted.xpDelta, coins: granted.coinsDelta },
      boostApplied: granted.boostApplied,
      boostMultiplier: granted.boostMultiplier,
      streakEvent: streakResult.event,
    };
  }

  // Impede que um clique atrasado na virada do dia desfaça tarefa de ontem
  if (task.completedDate && task.completedDate !== todayKey) {
    return { ok: false, reason: 'past_task_locked', state };
  }

  const previousDate = task.completedDate;
  const revoked = revokeTaskReward(nextState.profile, task);
  const updatedTask = {
    ...task,
    completed: false,
    completedDate: null,
    heldXp: revoked.heldXp,
    heldCoins: revoked.heldCoins,
  };

  nextState.profile = revoked.profile;
  nextState.tasks[index] = updatedTask;

  let streakEvent = null;
  if (previousDate) {
    const stillHasDoneOnDate = nextState.tasks.some(
      (item) => item.completed && item.completedDate === previousDate,
    );
    if (!stillHasDoneOnDate) {
      const streakResult = unregisterDailyCompletion(nextState, previousDate, todayKey);
      nextState = streakResult.state;
      streakEvent = streakResult.event;
    }
  }

  return {
    ok: true,
    action: 'uncompleted',
    state: nextState,
    task: updatedTask,
    delta: { xp: -revoked.xpDebit, coins: -revoked.coinsDebit },
    streakEvent,
  };
}

/**
 * Remove a tarefa da lista sem reverter XP, moedas ou ofensiva já conquistados.
 * Tarefas concluídas permanecem marcadas como deleted: true para preservar o dia.
 */
export function deleteTask(state, taskId) {
  const index = state.tasks.findIndex((item) => item.id === taskId);
  if (index === -1 || state.tasks[index].deleted) {
    return { ok: false, reason: 'task_not_found', state };
  }

  const nextState = cloneState(state);
  const target = nextState.tasks[index];

  if (target.completed) {
    target.deleted = true;
    return { ok: true, state: nextState, removed: target };
  }

  const [removed] = nextState.tasks.splice(index, 1);
  return { ok: true, state: nextState, removed };
}

/**
 * Retorna as metas visíveis em "Hoje":
 * - todas as pendentes não excluídas (diárias e semanais continuam até concluir)
 * - todas as concluídas na data local atual não excluídas
 */
export function getTodayTasks(state, todayKey = getLocalDateKey()) {
  return state.tasks.filter(
    (task) => !task.deleted && (!task.completed || task.completedDate === todayKey),
  );
}

/**
 * Calcula quantas metas de Hoje já foram concluídas.
 */
export function getDailyProgress(state, todayKey = getLocalDateKey()) {
  const todayTasks = getTodayTasks(state, todayKey);
  const completed = todayTasks.filter((task) => task.completed).length;

  return {
    completed,
    total: todayTasks.length,
  };
}

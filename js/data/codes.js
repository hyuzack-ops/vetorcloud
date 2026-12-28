/**
 * VetorCloud — js/data/codes.js
 * Catálogo de códigos promocionais e mimos resgatáveis na aba Avatar.
 */

export const PROMO_CODES = Object.freeze([
  Object.freeze({
    code: 'doja-scarlet',
    label: 'Segredo Scarlet',
    description: 'Libera o Moletom Scarlet e +20 moedas.',
    active: true,
    rewards: Object.freeze({
      coins: 20,
      shields: 0,
      xp: 0,
      itemIds: Object.freeze(['top-scarlet']),
    }),
  }),

  Object.freeze({
    code: 'teste-5000',
    label: 'Pacote de Testes',
    description: 'Entrega +5.000 moedas para testar os itens e poções da loja.',
    active: true,
    rewards: Object.freeze({
      coins: 5000,
      shields: 0,
      xp: 0,
      itemIds: Object.freeze([]),
    }),
  }),

  Object.freeze({
    code: 'dev-tudo',
    label: 'Modo Libera Tudo',
    description:
      'Libera todos os itens do Avatar e do Quarto, todos os 14 títulos, sobe pro LV 50 e dá +50.000 moedas para testes.',
    active: true,
    rewards: Object.freeze({
      coins: 50000,
      shields: 2,
      xp: 0,
      targetLevel: 50,
      unlockAll: true,
      itemIds: Object.freeze([]),
    }),
  }),
]);

/**
 * Normaliza o texto digitado (remove espaços nas pontas e converte para minúsculas).
 */
export function normalizePromoCode(rawCode) {
  if (typeof rawCode !== 'string') return '';
  return rawCode.trim().toLowerCase();
}

/**
 * Procura um código ativo pelo texto informado.
 * Retorna o objeto do código ou null se não existir / estiver inativo.
 */
export function getPromoCode(rawCode) {
  const normalized = normalizePromoCode(rawCode);
  if (!normalized) return null;

  return (
    PROMO_CODES.find(
      (entry) => entry.active !== false && normalizePromoCode(entry.code) === normalized,
    ) || null
  );
}

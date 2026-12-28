/**
 * VetorCloud — js/data/titles.js
 * Catálogo oficial de Títulos (5 marcos de nível + 9 conquistas/memes).
 * Exibidos embaixo do nome na aba Hoje e na vitrine do Avatar; equipáveis na aba Avatar.
 */

export const TITLES = Object.freeze([
  // Marcos de Nível
  Object.freeze({
    id: 'title-dez-vezes-eu',
    name: 'DEZ vezes EU',
    category: 'Nível',
    description: 'Alcançou o Nível 10.',
  }),
  Object.freeze({
    id: 'title-fortin',
    name: 'que tu arrumou pra tu fortin!!',
    category: 'Nível',
    description: 'Alcançou o Nível 14.',
  }),
  Object.freeze({
    id: 'title-restart',
    name: 'RESTART',
    category: 'Nível',
    description: 'Alcançou o Nível 30.',
  }),
  Object.freeze({
    id: 'title-otgw',
    name: 'Over the Garden Wall',
    category: 'Nível',
    description: 'Alcançou o Nível 40.',
  }),
  Object.freeze({
    id: 'title-mais-foda',
    name: 'O MAIS FODA',
    category: 'Nível',
    description: 'Zerou a jornada chegando ao Nível 50.',
  }),
  Object.freeze({
    id: 'title-baratao',
    name: 'BARATÃO',
    category: 'Coleção',
    description: 'Comprou as máscaras do Hollow Knight e da Hornet na Loja.',
  }),

  // Conquistas & Memes
  Object.freeze({
    id: 'title-six-seven',
    name: 'SIX SEVEEENNN',
    category: 'Quarto',
    description: 'Colou o Adesivo 67 na porta do guarda-roupa.',
  }),
  Object.freeze({
    id: 'title-so-rich',
    name: 'im soo rich',
    category: 'Loja',
    description: 'Gastou 300 moedas acumuladas na Loja.',
  }),
  Object.freeze({
    id: 'title-caiu-bait',
    name: 'Caiu no Bait',
    category: 'Loja',
    description: 'Tentou comprar o Xbox One na Loja.',
  }),
  Object.freeze({
    id: 'title-vasco',
    name: 'Gigante da Colina',
    category: 'Loja',
    description: 'Comprou a Camisa do Vasco por 1 moeda.',
  }),
  Object.freeze({
    id: 'title-chama-acesa',
    name: 'Chama Acesa',
    category: 'Ofensiva',
    description: 'Atingiu 7 dias seguidos de ofensiva.',
  }),
  Object.freeze({
    id: 'title-arquiteto',
    name: 'Arquiteto de Quarto',
    category: 'Quarto',
    description: 'Equipou 4 ou mais itens comprados no Quarto ao mesmo tempo.',
  }),
  Object.freeze({
    id: 'title-dono-pet',
    name: 'Dono de Pet',
    category: 'Avatar',
    description: 'Adotou o primeiro mascote na Loja.',
  }),
  Object.freeze({
    id: 'title-max-steel',
    name: 'Max Steel',
    category: 'Poções',
    description: 'Ativou a primeira Poção de XP.',
  }),
  Object.freeze({
    id: 'title-zero-preguica',
    name: 'Zero Preguiça',
    category: 'Metas',
    description: 'Concluiu 3 metas no mesmo dia.',
  }),
]);

export function getTitleById(titleId) {
  return TITLES.find((t) => t.id === titleId) || null;
}

export function getAllTitles() {
  return TITLES;
}

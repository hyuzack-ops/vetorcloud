/**
 * VetorCloud — js/data/suggestions.js
 * Biblioteca de metas leves em português, filtráveis por energia (5 min, 20 min, Meta do dia e Meta da semana).
 */

export const SUGGESTIONS = Object.freeze([
  // Destaque no topo (referência especial)
  Object.freeze({
    id: 's0',
    energy: 'medium',
    title: 'Caminha com mamãe',
    description: 'Dar aquela caminhada boa pra botar o papo em dia e sair um pouco de casa.',
  }),

  // 5 min (small)
  Object.freeze({
    id: 's1',
    energy: 'small',
    title: 'Arrumar a cama e abrir a janela',
    description: 'Ação rápida para mudar o clima do quarto logo no começo do dia.',
  }),
  Object.freeze({
    id: 's2',
    energy: 'small',
    title: 'Alongar pescoço, ombros e costas',
    description: 'Pausa curta para soltar a tensão depois de muito tempo sentado.',
  }),
  Object.freeze({
    id: 's7',
    energy: 'small',
    title: 'Beber um copo de água e respirar fundo',
    description: 'Reinício simples de 1 minuto para sair do piloto automático.',
  }),
  Object.freeze({
    id: 's8',
    energy: 'small',
    title: 'Guardar itens soltos em cima da mesa',
    description: 'Tirar o excesso visual do espaço já deixa o foco mais leve.',
  }),

  // 20 min (medium)
  Object.freeze({
    id: 's13',
    energy: 'medium',
    title: 'Andar de bicicleta',
    description: 'Pegar a bike para dar uma volta, tomar vento no rosto e mexer o corpo.',
  }),
  Object.freeze({
    id: 's3',
    energy: 'medium',
    title: 'Fazer uma caminhada sem fone',
    description: 'Dar a volta no quarteirão e descansar a vista fora das telas.',
  }),
  Object.freeze({
    id: 's4',
    energy: 'medium',
    title: 'Estudar 1 tópico ou capítulo curto',
    description: 'Um bloco focado e sem distrações já conta muito para o ritmo.',
  }),
  Object.freeze({
    id: 's9',
    energy: 'medium',
    title: 'Ler 15 páginas de um livro ou artigo',
    description: 'Leitura tranquila, no seu tempo, sem checar o celular.',
  }),
  Object.freeze({
    id: 's10',
    energy: 'medium',
    title: 'Responder mensagens pendentes com calma',
    description: 'Limpar pendências pequenas para tirar o peso da cabeça.',
  }),

  // Meta do dia (large)
  Object.freeze({
    id: 's5',
    energy: 'large',
    title: 'Tirar um projeto pessoal do papel',
    description: 'Avançar uma etapa concreta que estava parada há dias.',
  }),
  Object.freeze({
    id: 's6',
    energy: 'large',
    title: 'Organizar finanças ou tarefas da semana',
    description: 'Deixar os próximos dias mais tranquilos em menos de uma hora.',
  }),
  Object.freeze({
    id: 's11',
    energy: 'large',
    title: 'Preparar uma refeição de verdade',
    description: 'Cuidar bem de você cozinhando algo simples fora das telas.',
  }),
  Object.freeze({
    id: 's12',
    energy: 'large',
    title: 'Finalizar uma tarefa adiada da semana',
    description: 'Escolher aquilo que você vem empurrando e riscar da lista.',
  }),

  // Meta da semana (weekly — +100 XP · +50 moedas)
  Object.freeze({
    id: 's14',
    energy: 'weekly',
    title: 'Ler 50 páginas de um livro na semana',
    description: 'Meta maior para ir avançando aos poucos durante a semana no seu ritmo.',
  }),
  Object.freeze({
    id: 's15',
    energy: 'weekly',
    title: 'Pedalar ou caminhar 3 vezes na semana',
    description: 'Manter o corpo em movimento sem pressão de fazer tudo num dia só.',
  }),
  Object.freeze({
    id: 's16',
    energy: 'weekly',
    title: 'Fechar um assunto inteiro de estudo na semana',
    description: 'Revisar, fazer exercícios e deixar a matéria redonda até domingo.',
  }),
  Object.freeze({
    id: 's17',
    energy: 'weekly',
    title: 'Dar uma geral completa no quarto',
    description: 'Organizar guarda-roupa, mesa e cantinho para começar a semana leve.',
  }),
]);

export function getSuggestionsByEnergy(energy = 'all') {
  if (energy === 'all') return SUGGESTIONS;
  return SUGGESTIONS.filter((item) => item.energy === energy);
}

export function getSuggestionById(id) {
  return SUGGESTIONS.find((item) => item.id === id) || null;
}

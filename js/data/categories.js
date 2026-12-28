/**
 * VetorCloud — js/data/categories.js
 * Banco de dados de reconhecimento automático de categorias de metas.
 * Lê o título digitado (ignorando acentos e maiúsculas) e classifica a tarefa.
 * Ex.: "ler 10 páginas de agua viva" -> Leitura · "andar de bicicleta" -> Movimento.
 */

export const TASK_CATEGORIES = Object.freeze([
  Object.freeze({
    id: 'reading',
    label: 'Leitura',
    badgeClass: 'badge--cat-reading',
    keywords: [
      'ler', 'leitura', 'livro', 'livros', 'pagina', 'paginas', 'capitulo', 'capitulos',
      'manga', 'hq', 'quadrinho', 'kindle', 'ebook', 'poema', 'poesia', 'conto',
      'romance', 'crônica', 'cronica', 'clarice', 'agua viva', 'biblioteca', 'estante',
    ],
  }),
  Object.freeze({
    id: 'movement',
    label: 'Movimento',
    badgeClass: 'badge--cat-movement',
    keywords: [
      'bicicleta', 'bike', 'pedalar', 'pedal', 'caminhar', 'caminhada', 'caminha',
      'correr', 'corrida', 'academia', 'treino', 'treinar', 'musculacao', 'haltere',
      'halteres', 'alongar', 'alongamento', 'yoga', 'pilates', 'natacao', 'nadar',
      'futebol', 'volei', 'basquete', 'skate', 'patins', 'exercicio', 'exercicios',
      'passear', 'passeio', 'trilha', 'parque', 'orla',
    ],
  }),
  Object.freeze({
    id: 'study',
    label: 'Estudo',
    badgeClass: 'badge--cat-study',
    keywords: [
      'estudar', 'estudo', 'prova', 'aula', 'aulas', 'faculdade', 'escola', 'curso',
      'revisar', 'revisao', 'resumo', 'atividade', 'trabalho', 'tcc', 'artigo',
      'matematica', 'fisica', 'quimica', 'biologia', 'historia', 'ingles', 'codigo',
      'programar', 'javascript', 'python', 'projeto', 'slides', 'apresentacao', 'redacao',
    ],
  }),
  Object.freeze({
    id: 'home',
    label: 'Casa',
    badgeClass: 'badge--cat-home',
    keywords: [
      'arrumar', 'limpar', 'faxina', 'quarto', 'cama', 'louca', 'roupa', 'roupas',
      'lavar', 'varrer', 'organizar', 'mesa', 'mercado', 'compras', 'cozinhar',
      'almoco', 'jantar', 'lixo', 'banheiro', 'casa', 'mochila', 'guarda-roupa',
    ],
  }),
  Object.freeze({
    id: 'wellness',
    label: 'Bem-estar',
    badgeClass: 'badge--cat-wellness',
    keywords: [
      'agua', 'beber', 'hidratar', 'dormir', 'sono', 'descansar', 'respirar',
      'meditar', 'meditacao', 'sol', 'skincare', 'protetor', 'remedio', 'vitamina',
      'fruta', 'cafe', 'cha', 'terapia', 'diario', 'desconectar', 'tela', 'celular',
      'mamae', 'familia', 'amigos', 'ligar',
    ],
  }),
  Object.freeze({
    id: 'creative',
    label: 'Criativo',
    badgeClass: 'badge--cat-creative',
    keywords: [
      'desenhar', 'desenho', 'pintar', 'guitarra', 'violao', 'tocar', 'musica',
      'escrever', 'filme', 'letterboxd', 'assistir', 'cinema', 'foto', 'fotografia',
      'editar', 'video', 'pixel', 'arte', 'croche', 'bordar', 'playlist',
    ],
  }),
]);

const CATEGORY_MAP = new Map(TASK_CATEGORIES.map((cat) => [cat.id, cat]));

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesKeyword(normalizedTitle, keyword) {
  const cleanKey = normalizeText(keyword);
  if (!cleanKey) return false;
  if (cleanKey.includes(' ')) {
    return normalizedTitle.includes(cleanKey);
  }
  const tokens = normalizedTitle.split(' ');
  return tokens.includes(cleanKey);
}

/**
 * Detecta automaticamente a categoria mais provável para o título de uma meta.
 * Retorna o ID da categoria (ex.: 'reading') ou null se for genérica.
 */
export function detectTaskCategory(title) {
  const normalized = normalizeText(title);
  if (!normalized) return null;

  let bestId = null;
  let bestScore = 0;

  for (const cat of TASK_CATEGORIES) {
    let score = 0;
    for (const kw of cat.keywords) {
      if (matchesKeyword(normalized, kw)) {
        // Frases compostas (ex.: "agua viva") têm peso extra
        score += kw.includes(' ') ? 3 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = cat.id;
    }
  }

  return bestId;
}

export function getCategoryById(categoryId) {
  return CATEGORY_MAP.get(categoryId) || null;
}

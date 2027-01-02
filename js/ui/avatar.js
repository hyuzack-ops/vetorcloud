/**
 * VetorCloud — js/ui/avatar.js
 * Renderizador pixel art 32×32 em camadas usando SVG (shape-rendering: crispEdges).
 * Schema v7+: 18 cortes de cabelo, 14 acessórios combináveis em múltipla escolha
 * (inclui Máscara Hollow Knight, Máscara da Hornet e Varinha de Delphox),
 * camisa listrada P&B, mascote Pantera e recompensas de Nível (LV 15 ao LV 50).
 */

export const AVATAR_SIZE = 32;

export const LAYER_ORDER = Object.freeze([
  'background',
  'hairBack',
  'body',
  'face',
  'bottom',
  'top',
  'hair',
  'bangs',
  'accessory',
  'pet',
]);

export const DEFAULT_EQUIPPED = Object.freeze({
  background: 'bg-paper',
  skin: 'skin-warm',
  hairStyle: 'hair-short',
  hairColor: 'hair-brown',
  bangs: 'bangs-none',
  eyeColor: 'eye-black',
  top: 'top-basic',
  bottom: 'bottom-slate',
  accessories: [],
  pet: null,
});

const LEGACY_HAIR_MAP = Object.freeze({
  'hair-dark': { hairStyle: 'hair-short', hairColor: 'hair-brown' },
  'hair-auburn': { hairStyle: 'hair-parted', hairColor: 'hair-auburn' },
});

const r = (x, y, w, h, fill) => ({ x, y, w, h, fill });
const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

function appendRects(parent, rects) {
  for (const rect of rects) {
    parent.appendChild(
      createSvgElement('rect', {
        x: rect.x,
        y: rect.y,
        width: rect.w,
        height: rect.h,
        fill: rect.fill,
      }),
    );
  }
}

function createSpriteSvg(grid, palette, attrs = {}) {
  const rows = grid.length;
  const cols = grid[0]?.length || 1;
  const svg = createSvgElement('svg', {
    viewBox: `0 0 ${cols} ${rows}`,
    'shape-rendering': 'crispEdges',
    ...attrs,
  });

  for (let y = 0; y < rows; y += 1) {
    const line = grid[y];
    let x = 0;
    while (x < cols) {
      const ch = line[x];
      const color = palette[ch];
      if (!color) {
        x += 1;
        continue;
      }
      let run = 1;
      while (x + run < cols && line[x + run] === ch) {
        run += 1;
      }
      svg.appendChild(createSvgElement('rect', { x, y, width: run, height: 1, fill: color }));
      x += run;
    }
  }
  return svg;
}

/* ==========================================================================
1. FUNDOS (32×32)
   ========================================================================== */

const BACKGROUNDS = {
  'bg-paper': {
    label: 'Quarto creme',
    swatch: '#F2EBE0',
    rects: [
      r(0, 0, 32, 32, '#F2EBE0'),
      r(4, 4, 9, 8, '#E8DFD1'),
      r(5, 5, 7, 6, '#FAF7F2'),
      r(6, 7, 4, 2, '#E9D3CE'),
      r(0, 27, 32, 5, '#DFD4C6'),
      r(10, 29, 12, 1, '#CFC3B2'),
    ],
  },
  'bg-sage': {
    label: 'Janela sálvia',
    swatch: '#D8E2D9',
    rects: [
      r(0, 0, 32, 32, '#DCE6DD'),
      r(0, 20, 32, 1, '#C5D3C7'),
      r(0, 21, 32, 6, '#D2DFD4'),
      r(1, 4, 7, 9, '#FAF7F2'),
      r(2, 5, 5, 7, '#EFF6F1'),
      r(5, 5, 2, 2, '#FBF2E1'),
      r(4, 5, 1, 7, '#FAF7F2'),
      r(2, 8, 5, 1, '#FAF7F2'),
      r(1, 12, 7, 1, '#CFC5B6'),
      r(0, 27, 32, 5, '#C4D2C6'),
      r(10, 29, 12, 1, '#AEBEB0'),
      r(26, 22, 1, 1, '#4E7358'),
      r(25, 23, 1, 1, '#6D9276'),
      r(26, 23, 2, 1, '#4E7358'),
      r(26, 24, 1, 1, '#4E7358'),
      r(27, 24, 1, 1, '#6D9276'),
      r(25, 25, 4, 1, '#C24136'),
      r(25, 26, 4, 1, '#A6342B'),
      r(26, 27, 2, 2, '#A6342B'),
      r(25, 29, 4, 1, '#AEBEB0'),
    ],
  },
};

/* ==========================================================================
2. PELES E ROSTO (inclui pele Azul Avatar — LV 35)
   ========================================================================== */

const SKINS = {
  'skin-light': {
    label: 'Branco',
    swatch: '#F4D7C3',
    base: '#F4D7C3',
    shadow: '#E0BDA6',
    cheek: '#E5A296',
    mouth: '#A86B5A',
  },
  'skin-warm': {
    label: 'Pardo',
    swatch: '#D39C74',
    base: '#D39C74',
    shadow: '#B77F58',
    cheek: '#C27662',
    mouth: '#7D4837',
  },
  'skin-dark': {
    label: 'Preto',
    swatch: '#754935',
    base: '#754935',
    shadow: '#5A3625',
    cheek: '#8E5242',
    mouth: '#442418',
  },
  'skin-avatar-blue': {
    label: 'Azul (Avatar)',
    swatch: '#3E8EDE',
    base: '#4C9CEB',
    shadow: '#2D6FB3',
    cheek: '#7AC4FA',
    mouth: '#1F4B7A',
    biolum: '#A8E6FF',
  },
};

function buildBodyRects(skinId) {
  const skin = SKINS[skinId] || SKINS[DEFAULT_EQUIPPED.skin];
  return [
    r(11, 10, 10, 7, skin.base),
    r(10, 12, 1, 2, skin.shadow),
    r(21, 12, 1, 2, skin.shadow),
    r(14, 17, 4, 1, skin.shadow),
    r(9, 21, 2, 1, skin.shadow),
    r(9, 22, 2, 2, skin.base),
    r(21, 21, 2, 1, skin.shadow),
    r(21, 22, 2, 2, skin.base),
    r(9, 24, 2, 1, skin.base),
    r(21, 24, 2, 1, skin.base),
  ];
}

function buildHeadOnlyRects(skinId) {
  const skin = SKINS[skinId] || SKINS[DEFAULT_EQUIPPED.skin];
  return [
    r(11, 10, 10, 7, skin.base),
    r(10, 12, 1, 2, skin.shadow),
    r(21, 12, 1, 2, skin.shadow),
    r(14, 17, 4, 1, skin.shadow),
  ];
}

/* ==========================================================================
3. OLHOS (inclui Sharingan — LV 18)
   ========================================================================== */

const SHARINGAN_PREVIEW_SPRITE = {
  palette: {
    K: '#141010',
    D: '#6E0C11',
    R: '#C81E24',
    L: '#E6393F',
    W: '#FAF7F2',
  },
  grid: [
    '....KKKK....',
    '..KKDRRDKK..',
    '.KDRRKKRRDK.',
    '.KRRRLRRRRK.',
    'KDRRRLRRRDRK',
    'KDRRRKKRRDRK',
    'KDRRRKKRRDRK',
    'KDRRRRRRRDRK',
    '.KRKKRRKKRK.',
    '.KDRRRRRRDK.',
    '..KKDRRDKK..',
    '....KKKK....',
  ],
};

const EYE_COLORS = {
  'eye-black': { label: 'Preto', swatch: '#26201D', top: '#1F1A18', bottom: '#2E2623' },
  'eye-blue': { label: 'Azul', swatch: '#4A89C7', top: '#234B7A', bottom: '#4A89C7' },
  'eye-green': { label: 'Verde', swatch: '#4F9469', top: '#28573B', bottom: '#4F9469' },
  'eye-red': { label: 'Vermelho rubi', swatch: '#C83E3B', top: '#7A1F21', bottom: '#C83E3B' },
  'eye-amber': { label: 'Âmbar dourado', swatch: '#D99B2E', top: '#8C5A14', bottom: '#D99B2E' },
  'eye-violet': { label: 'Violeta', swatch: '#8C63BA', top: '#4D2F73', bottom: '#8C63BA' },
  'eye-sharingan': {
    label: 'Sharingan',
    swatch: '#C81E24',
    top: '#C81E24',
    bottom: '#1A1212',
    sharingan: true,
  },
};

function buildFaceRects(skinId, eyeColorId) {
  const skin = SKINS[skinId] || SKINS[DEFAULT_EQUIPPED.skin];
  const eye = EYE_COLORS[eyeColorId] || EYE_COLORS[DEFAULT_EQUIPPED.eyeColor];

  const extras = [];
  if (skin.biolum) {
    extras.push(r(11, 14, 1, 1, skin.biolum), r(20, 14, 1, 1, skin.biolum));
  }

  if (eye.sharingan) {
    return [
      r(12, 12, 1, 1, '#7A0E12'),
      r(13, 12, 1, 1, '#E0242B'),
      r(13, 13, 1, 1, '#1A1111'),
      r(14, 13, 1, 1, '#C81E24'),
      r(17, 13, 1, 1, '#C81E24'),
      r(18, 12, 1, 1, '#E0242B'),
      r(18, 13, 1, 1, '#1A1111'),
      r(19, 12, 1, 1, '#7A0E12'),
      r(12, 14, 1, 1, skin.cheek),
      r(19, 14, 1, 1, skin.cheek),
      r(15, 15, 2, 1, skin.mouth),
      ...extras,
    ];
  }

  return [
    r(13, 12, 1, 1, eye.top),
    r(13, 13, 1, 1, eye.bottom),
    r(18, 12, 1, 1, eye.top),
    r(18, 13, 1, 1, eye.bottom),
    r(12, 14, 1, 1, skin.cheek),
    r(19, 14, 1, 1, skin.cheek),
    r(15, 15, 2, 1, skin.mouth),
    ...extras,
  ];
}

/* ==========================================================================
4. CORES DE CABELO
   ========================================================================== */

const HAIR_COLORS = {
  'hair-brown': {
    label: 'Castanho',
    swatch: '#3A2D28',
    base: '#3A2D28',
    highlight: '#57443D',
    shadow: '#261C18',
  },
  'hair-auburn': {
    label: 'Ruivo',
    swatch: '#8A452C',
    base: '#8A452C',
    highlight: '#B36443',
    shadow: '#5E2B19',
  },
  'hair-blonde': {
    label: 'Loiro',
    swatch: '#C99A45',
    base: '#C99A45',
    highlight: '#E3BE6E',
    shadow: '#996F28',
  },
  'hair-alice-red': {
    label: 'Vermelho cereja (Alice)',
    swatch: '#7A121C',
    base: '#7A121C',
    highlight: '#B5222E',
    shadow: '#47080F',
  },
  'hair-black-red': {
    label: 'Preto c/ mechas vermelhas',
    swatch: '#261B1C',
    base: '#1D1819',
    highlight: '#C9242E',
    shadow: '#120E0F',
    pattern: 'black-red',
  },
  'hair-leopard': {
    label: 'Oncinha',
    swatch: '#E6C87E',
    base: '#E6C87E',
    highlight: '#F5DF9E',
    shadow: '#B88D42',
    pattern: 'leopard',
  },
  'hair-neon-mix': {
    label: 'Coloridinho',
    swatch: '#E84BA8',
    base: '#9B4CE0',
    highlight: '#FF5CB8',
    shadow: '#2E86E8',
    pattern: 'neon-mix',
  },
  'hair-green-black': {
    label: 'Verde c/ mecha preta',
    swatch: '#26C45B',
    base: '#24B858',
    highlight: '#52E681',
    shadow: '#147A38',
    pattern: 'green-black',
  },
};

function expandPatternRects(rects, palette) {
  const out = [];
  const fixedTokens = { T: '#C24136', G: '#D99B2E', M: '#FAF7F2' };

  for (const rect of rects) {
    if (fixedTokens[rect.fill]) {
      out.push({ ...rect, fill: fixedTokens[rect.fill] });
      continue;
    }

    for (let dy = 0; dy < rect.h; dy += 1) {
      for (let dx = 0; dx < rect.w; dx += 1) {
        const px = rect.x + dx;
        const py = rect.y + dy;
        let fill = palette.base;

        if (palette.pattern === 'black-red') {
          const isRedStreak = py >= 10 || (py >= 8 && (px === 12 || px === 19 || px === 20));
          if (isRedStreak) {
            fill = rect.fill === 'S' ? '#8C141D' : '#CC232E';
          } else {
            fill = rect.fill === 'H' ? '#383032' : rect.fill === 'S' ? '#120E0F' : '#1E191B';
          }
        } else if (palette.pattern === 'leopard') {
          const isSpotCore =
            (px === 12 && py === 7) ||
            (px === 18 && py === 8) ||
            (px === 10 && py === 12) ||
            (px === 21 && py === 13) ||
            (px === 15 && py === 6) ||
            (px === 10 && py === 18) ||
            (px === 22 && py === 19);
          const isSpotRim =
            (px === 13 && py === 7) ||
            (px === 19 && py === 8) ||
            (px === 11 && py === 12) ||
            (px === 22 && py === 13);

          if (isSpotCore) {
            fill = '#3B2314';
          } else if (isSpotRim) {
            fill = '#9C5E26';
          } else {
            fill = rect.fill === 'H' ? '#F5DF9E' : rect.fill === 'S' ? '#C79F52' : '#E6C87E';
          }
        } else if (palette.pattern === 'neon-mix') {
          if (py <= 7) {
            fill = rect.fill === 'S' ? '#C73289' : '#FF5CB8';
          } else if (py <= 11) {
            fill = rect.fill === 'S' ? '#6D2BB3' : '#A14EEB';
          } else {
            fill = rect.fill === 'S' ? '#1E5EB3' : '#32A8F5';
          }
        } else if (palette.pattern === 'green-black') {
          const isBlackStreak =
            px === 12 ||
            px === 13 ||
            px === 19 ||
            (py >= 13 && (px <= 10 || px >= 21));
          if (isBlackStreak) {
            fill = rect.fill === 'H' ? '#2B292B' : '#171517';
          } else {
            fill =
              rect.fill === 'H'
                ? '#59EE8A'
                : rect.fill === 'S'
                  ? '#147A38'
                  : '#24B858';
          }
        }

        out.push(r(px, py, 1, 1, fill));
      }
    }
  }
  return out;
}

function resolveHairRects(rects, colorId) {
  const palette = HAIR_COLORS[colorId] || HAIR_COLORS[DEFAULT_EQUIPPED.hairColor];
  if (palette.pattern) {
    return expandPatternRects(rects, palette);
  }
  const tokenMap = {
    B: palette.base,
    H: palette.highlight,
    S: palette.shadow,
    T: '#C24136',
    G: '#D99B2E',
    M: '#FAF7F2',
  };
  return rects.map((rect) => ({ ...rect, fill: tokenMap[rect.fill] || rect.fill }));
}

/* ==========================================================================
5. CORTES DE CABELO (18 cortes: boy 6 · girl 8 · unisex 4)
   ========================================================================== */

const HAIR_STYLES = {
  // Menino (6)
  'hair-short': {
    label: 'Curto clássico',
    gender: 'boy',
    backRects: [],
    frontRects: [
      r(12, 6, 8, 1, 'B'),
      r(11, 7, 10, 3, 'B'),
      r(13, 7, 3, 1, 'H'),
      r(11, 10, 1, 3, 'B'),
      r(20, 10, 1, 3, 'B'),
      r(12, 10, 2, 1, 'B'),
      r(16, 10, 2, 1, 'B'),
    ],
  },
  'hair-parted': {
    label: 'Topete lateral',
    gender: 'boy',
    backRects: [],
    frontRects: [
      r(12, 5, 5, 1, 'B'),
      r(13, 5, 2, 1, 'H'),
      r(11, 6, 9, 1, 'B'),
      r(11, 7, 10, 3, 'B'),
      r(14, 6, 3, 1, 'H'),
      r(16, 8, 1, 1, 'S'),
      r(11, 10, 1, 3, 'B'),
      r(20, 10, 1, 3, 'B'),
      r(12, 10, 3, 1, 'B'),
      r(18, 10, 2, 1, 'B'),
    ],
  },
  'hair-curly': {
    label: 'Cacheado',
    gender: 'boy',
    backRects: [],
    frontRects: [
      r(12, 5, 3, 1, 'B'),
      r(17, 5, 3, 1, 'B'),
      r(10, 6, 12, 1, 'B'),
      r(10, 7, 12, 3, 'B'),
      r(12, 6, 2, 1, 'H'),
      r(17, 6, 2, 1, 'H'),
      r(11, 9, 1, 1, 'S'),
      r(15, 8, 1, 1, 'S'),
      r(19, 9, 1, 1, 'S'),
      r(10, 10, 2, 3, 'B'),
      r(20, 10, 2, 3, 'B'),
      r(12, 10, 2, 1, 'B'),
      r(15, 10, 2, 1, 'B'),
      r(18, 10, 2, 1, 'B'),
    ],
  },
  'hair-mullet': {
    label: 'Mullet',
    gender: 'boy',
    backRects: [
      r(9, 13, 3, 6, 'S'),
      r(20, 13, 3, 6, 'S'),
      r(10, 17, 3, 4, 'B'),
      r(19, 17, 3, 4, 'B'),
      r(9, 19, 2, 2, 'S'),
      r(21, 19, 2, 2, 'S'),
      r(11, 17, 10, 3, 'S'),
    ],
    frontRects: [
      r(12, 6, 8, 1, 'B'),
      r(11, 7, 10, 3, 'B'),
      r(13, 6, 3, 1, 'H'),
      r(11, 10, 1, 2, 'B'),
      r(20, 10, 1, 2, 'B'),
      r(12, 10, 2, 1, 'B'),
      r(15, 10, 1, 1, 'S'),
      r(17, 10, 2, 1, 'B'),
    ],
  },
  'hair-buzz': {
    label: 'Buzzcut',
    gender: 'boy',
    backRects: [],
    frontRects: [
      r(12, 8, 8, 1, 'B'),
      r(11, 9, 10, 1, 'B'),
      r(13, 8, 3, 1, 'H'),
      r(15, 9, 1, 1, 'H'),
      r(18, 9, 1, 1, 'S'),
      r(11, 10, 10, 1, 'S'),
      r(11, 10, 1, 2, 'S'),
      r(20, 10, 1, 2, 'S'),
    ],
  },
  'hair-recife': {
    label: 'Trança Recife',
    gender: 'boy',
    backRects: [r(21, 12, 1, 2, 'S')],
    frontRects: [
      r(12, 7, 8, 1, 'B'),
      r(11, 8, 10, 2, 'B'),
      r(13, 7, 3, 1, 'H'),
      r(11, 10, 10, 1, 'S'),
      r(11, 10, 1, 2, 'S'),
      r(20, 10, 1, 2, 'S'),
      r(12, 10, 1, 1, 'B'),
      r(14, 10, 2, 1, 'B'),
      r(18, 10, 2, 1, 'B'),
      r(21, 14, 1, 1, 'B'),
      r(21, 15, 1, 1, 'S'),
      r(21, 16, 1, 1, 'B'),
      r(21, 17, 1, 1, 'S'),
      r(21, 18, 1, 1, 'B'),
      r(21, 19, 1, 1, 'T'),
      r(21, 20, 1, 1, 'M'),
      r(21, 21, 1, 1, 'B'),
    ],
  },

  // Menina (8)
  'hair-bob': {
    label: 'Chanel curto',
    gender: 'girl',
    backRects: [r(9, 11, 14, 7, 'S'), r(10, 16, 12, 2, 'S')],
    frontRects: [
      r(12, 6, 8, 1, 'B'),
      r(11, 7, 10, 3, 'B'),
      r(13, 7, 4, 1, 'H'),
      r(10, 10, 2, 7, 'B'),
      r(20, 10, 2, 7, 'B'),
      r(9, 13, 1, 4, 'B'),
      r(22, 13, 1, 4, 'B'),
      r(10, 17, 2, 1, 'S'),
      r(20, 17, 2, 1, 'S'),
      r(12, 10, 2, 1, 'B'),
      r(16, 10, 2, 1, 'B'),
    ],
  },
  'hair-long': {
    label: 'Longo solto',
    gender: 'girl',
    backRects: [
      r(9, 10, 14, 13, 'S'),
      r(8, 14, 2, 9, 'S'),
      r(22, 14, 2, 9, 'S'),
      r(10, 22, 12, 2, 'S'),
      r(9, 23, 14, 1, 'B'),
    ],
    frontRects: [
      r(12, 6, 8, 1, 'B'),
      r(11, 7, 10, 3, 'B'),
      r(13, 7, 4, 1, 'H'),
      r(10, 10, 2, 6, 'B'),
      r(20, 10, 2, 6, 'B'),
      r(9, 11, 1, 11, 'B'),
      r(22, 11, 1, 11, 'B'),
      r(10, 21, 1, 2, 'B'),
      r(21, 21, 1, 2, 'B'),
      r(12, 10, 3, 1, 'B'),
      r(17, 10, 3, 1, 'B'),
    ],
  },
  'hair-ponytail': {
    label: 'Rabo de cavalo',
    gender: 'girl',
    backRects: [
      r(21, 8, 1, 3, 'T'),
      r(22, 8, 2, 2, 'B'),
      r(23, 9, 1, 1, 'H'),
      r(22, 10, 1, 6, 'S'),
      r(23, 10, 2, 6, 'B'),
      r(23, 16, 1, 2, 'S'),
      r(24, 16, 1, 2, 'B'),
    ],
    frontRects: [
      r(12, 6, 8, 1, 'B'),
      r(11, 7, 10, 3, 'B'),
      r(14, 7, 3, 1, 'H'),
      r(11, 10, 1, 3, 'B'),
      r(20, 10, 1, 3, 'B'),
      r(12, 10, 2, 1, 'B'),
      r(17, 10, 2, 1, 'B'),
    ],
  },
  'hair-alice-cullen': {
    label: 'Alice (Crepúsculo)',
    gender: 'girl',
    backRects: [
      r(9, 10, 14, 6, 'S'),
      r(8, 13, 2, 3, 'B'),
      r(22, 13, 2, 3, 'B'),
      r(7, 15, 2, 1, 'B'),
      r(23, 15, 2, 1, 'B'),
    ],
    frontRects: [
      r(12, 5, 8, 1, 'B'),
      r(11, 6, 10, 1, 'B'),
      r(10, 7, 12, 3, 'B'),
      r(13, 6, 3, 1, 'H'),
      r(17, 7, 2, 1, 'H'),
      r(10, 10, 2, 5, 'B'),
      r(20, 10, 2, 5, 'B'),
      r(9, 14, 2, 2, 'B'),
      r(21, 14, 2, 2, 'B'),
      r(8, 15, 1, 1, 'S'),
      r(23, 15, 1, 1, 'S'),
      r(12, 10, 2, 1, 'B'),
      r(15, 10, 1, 1, 'S'),
      r(17, 10, 3, 1, 'B'),
    ],
  },
  'hair-wavy': {
    label: 'Ondulado longo',
    gender: 'girl',
    backRects: [
      r(8, 10, 16, 13, 'S'),
      r(7, 13, 2, 4, 'B'),
      r(23, 13, 2, 4, 'B'),
      r(8, 17, 2, 3, 'S'),
      r(22, 17, 2, 3, 'S'),
      r(7, 20, 3, 3, 'B'),
      r(22, 20, 3, 3, 'B'),
      r(9, 23, 14, 1, 'S'),
    ],
    frontRects: [
      r(12, 5, 8, 1, 'B'),
      r(11, 6, 10, 1, 'B'),
      r(10, 7, 12, 3, 'B'),
      r(13, 6, 4, 1, 'H'),
      r(9, 10, 3, 4, 'B'),
      r(20, 10, 3, 4, 'B'),
      r(8, 13, 2, 4, 'B'),
      r(22, 13, 2, 4, 'B'),
      r(9, 17, 2, 3, 'S'),
      r(21, 17, 2, 3, 'S'),
      r(8, 20, 2, 3, 'B'),
      r(22, 20, 2, 3, 'B'),
      r(9, 14, 1, 1, 'H'),
      r(22, 14, 1, 1, 'H'),
      r(12, 10, 2, 1, 'B'),
      r(18, 10, 2, 1, 'B'),
    ],
  },
  'hair-pigtails': {
    label: 'Maria-chiquinha',
    gender: 'girl',
    backRects: [
      r(9, 9, 1, 2, 'T'),
      r(22, 9, 1, 2, 'T'),
      r(7, 9, 2, 5, 'B'),
      r(6, 12, 2, 6, 'S'),
      r(7, 14, 2, 5, 'B'),
      r(23, 9, 2, 5, 'B'),
      r(24, 12, 2, 6, 'S'),
      r(23, 14, 2, 5, 'B'),
    ],
    frontRects: [
      r(12, 6, 8, 1, 'B'),
      r(11, 7, 10, 3, 'B'),
      r(13, 7, 4, 1, 'H'),
      r(10, 9, 2, 3, 'B'),
      r(20, 9, 2, 3, 'B'),
      r(7, 10, 1, 2, 'H'),
      r(24, 10, 1, 2, 'H'),
      r(12, 10, 2, 1, 'B'),
      r(18, 10, 2, 1, 'B'),
    ],
  },
  'hair-space-buns': {
    label: 'Space buns',
    gender: 'girl',
    backRects: [
      r(8, 3, 4, 4, 'B'),
      r(9, 3, 2, 1, 'H'),
      r(10, 6, 2, 1, 'T'),
      r(20, 3, 4, 4, 'B'),
      r(21, 3, 2, 1, 'H'),
      r(20, 6, 2, 1, 'T'),
    ],
    frontRects: [
      r(12, 6, 8, 1, 'B'),
      r(11, 7, 10, 3, 'B'),
      r(14, 7, 4, 1, 'H'),
      r(10, 10, 2, 3, 'B'),
      r(20, 10, 2, 3, 'B'),
      r(10, 13, 1, 2, 'S'),
      r(21, 13, 1, 2, 'S'),
      r(12, 10, 2, 1, 'B'),
      r(18, 10, 2, 1, 'B'),
    ],
  },
  'hair-half-up': {
    label: 'Meio preso',
    gender: 'girl',
    backRects: [
      r(13, 3, 6, 3, 'B'),
      r(14, 3, 3, 1, 'H'),
      r(13, 6, 6, 1, 'T'),
      r(9, 10, 14, 12, 'S'),
      r(8, 14, 2, 8, 'S'),
      r(22, 14, 2, 8, 'S'),
      r(9, 22, 14, 1, 'B'),
    ],
    frontRects: [
      r(12, 6, 8, 1, 'B'),
      r(11, 7, 10, 3, 'B'),
      r(13, 7, 4, 1, 'H'),
      r(10, 10, 2, 5, 'B'),
      r(20, 10, 2, 5, 'B'),
      r(9, 13, 1, 9, 'B'),
      r(22, 13, 1, 9, 'B'),
      r(12, 10, 2, 1, 'B'),
      r(18, 10, 2, 1, 'B'),
    ],
  },

  // Unissex (4)
  'hair-afro': {
    label: 'Black power',
    gender: 'unisex',
    backRects: [r(9, 4, 14, 12, 'S'), r(7, 6, 18, 8, 'S'), r(8, 5, 16, 10, 'B')],
    frontRects: [
      r(10, 3, 12, 1, 'B'),
      r(8, 4, 16, 2, 'B'),
      r(7, 6, 18, 4, 'B'),
      r(10, 4, 4, 1, 'H'),
      r(16, 4, 3, 1, 'H'),
      r(8, 7, 2, 1, 'H'),
      r(7, 10, 4, 3, 'B'),
      r(21, 10, 4, 3, 'B'),
      r(8, 13, 3, 1, 'S'),
      r(21, 13, 3, 1, 'S'),
      r(11, 10, 10, 1, 'B'),
      r(10, 9, 1, 1, 'S'),
      r(15, 6, 1, 1, 'S'),
      r(19, 8, 1, 1, 'S'),
      r(22, 10, 1, 1, 'S'),
    ],
  },
  'hair-dreads': {
    label: 'Dreads',
    gender: 'unisex',
    backRects: [
      r(9, 10, 2, 10, 'S'),
      r(21, 10, 2, 10, 'S'),
      r(10, 14, 12, 6, 'S'),
      r(8, 14, 1, 6, 'B'),
      r(23, 14, 1, 6, 'B'),
    ],
    frontRects: [
      r(11, 6, 10, 4, 'B'),
      r(12, 5, 2, 1, 'B'),
      r(15, 5, 2, 1, 'H'),
      r(18, 5, 2, 1, 'B'),
      r(10, 8, 2, 11, 'B'),
      r(20, 8, 2, 11, 'B'),
      r(10, 12, 1, 1, 'G'),
      r(21, 15, 1, 1, 'G'),
      r(12, 10, 2, 1, 'B'),
      r(15, 10, 2, 1, 'S'),
      r(18, 10, 2, 1, 'B'),
    ],
  },
  'hair-bun': {
    label: 'Coque alto',
    gender: 'unisex',
    backRects: [
      r(13, 3, 6, 3, 'B'),
      r(14, 2, 4, 1, 'B'),
      r(14, 3, 2, 1, 'H'),
      r(13, 6, 6, 1, 'T'),
    ],
    frontRects: [
      r(12, 6, 8, 1, 'B'),
      r(11, 7, 10, 3, 'B'),
      r(13, 7, 3, 1, 'H'),
      r(11, 10, 1, 3, 'B'),
      r(20, 10, 1, 3, 'B'),
    ],
  },
  'hair-wolf': {
    label: 'Wolf cut',
    gender: 'unisex',
    backRects: [
      r(8, 11, 16, 8, 'S'),
      r(7, 15, 3, 4, 'B'),
      r(22, 15, 3, 4, 'B'),
      r(9, 18, 14, 2, 'B'),
    ],
    frontRects: [
      r(11, 5, 10, 2, 'B'),
      r(10, 7, 12, 3, 'B'),
      r(13, 6, 4, 1, 'H'),
      r(9, 10, 3, 6, 'B'),
      r(20, 10, 3, 6, 'B'),
      r(8, 14, 2, 3, 'S'),
      r(22, 14, 2, 3, 'S'),
      r(12, 10, 2, 1, 'B'),
      r(15, 10, 2, 1, 'S'),
      r(18, 10, 2, 1, 'B'),
    ],
  },
};

/* ==========================================================================
6. FRANJAS
   ========================================================================== */

const BANGS = {
  'bangs-none': { label: 'Sem franja', rects: [] },
  'bangs-straight': {
    label: 'Reta',
    rects: [r(11, 10, 10, 2, 'B'), r(13, 10, 4, 1, 'H'), r(11, 11, 1, 1, 'S'), r(20, 11, 1, 1, 'S')],
  },
  'bangs-curtain': {
    label: 'Cortininha',
    rects: [
      r(11, 10, 4, 2, 'B'),
      r(17, 10, 4, 2, 'B'),
      r(11, 12, 1, 2, 'B'),
      r(20, 12, 1, 2, 'B'),
      r(13, 10, 1, 1, 'H'),
      r(18, 10, 1, 1, 'H'),
    ],
  },
  'bangs-micro': {
    label: 'Micro-franja',
    rects: [r(12, 10, 8, 1, 'B'), r(14, 10, 3, 1, 'H')],
  },
  'bangs-side': {
    label: 'Lateral',
    rects: [r(11, 10, 8, 1, 'B'), r(11, 11, 5, 1, 'B'), r(11, 12, 2, 1, 'S'), r(13, 10, 3, 1, 'H')],
  },
  'bangs-messy': {
    label: 'Desfiada',
    rects: [
      r(11, 10, 10, 1, 'B'),
      r(12, 11, 2, 1, 'B'),
      r(15, 11, 2, 1, 'S'),
      r(18, 11, 2, 1, 'B'),
      r(13, 10, 2, 1, 'H'),
    ],
  },
  'bangs-swept': {
    label: 'Caída de lado',
    rects: [r(13, 10, 8, 1, 'B'), r(16, 11, 5, 1, 'B'), r(19, 12, 2, 1, 'S'), r(16, 10, 3, 1, 'H')],
  },
};

/* ==========================================================================
7. ROUPAS (TOPS)
   ========================================================================== */

const TOPS = {
  'top-basic': {
    label: 'Camiseta básica',
    swatch: '#E8E0D5',
    shortSleeve: true,
    rects: [
      r(11, 18, 10, 6, '#EAE3D9'),
      r(13, 18, 6, 1, '#D9CFC2'),
      r(11, 23, 10, 1, '#D5CBBF'),
      r(9, 19, 2, 2, '#E0D7CA'),
      r(21, 19, 2, 2, '#E0D7CA'),
    ],
  },
  'top-striped': {
    label: 'Camisa listrada P&B',
    swatch: '#FAF7F2',
    shortSleeve: true,
    rects: [
      r(11, 18, 10, 1, '#1A1818'),
      r(11, 19, 10, 1, '#FAF7F2'),
      r(11, 20, 10, 1, '#1A1818'),
      r(11, 21, 10, 1, '#FAF7F2'),
      r(11, 22, 10, 1, '#1A1818'),
      r(11, 23, 10, 1, '#FAF7F2'),
      r(13, 18, 6, 1, '#121010'),
      r(9, 19, 2, 1, '#FAF7F2'),
      r(9, 20, 2, 1, '#1A1818'),
      r(21, 19, 2, 1, '#FAF7F2'),
      r(21, 20, 2, 1, '#1A1818'),
    ],
  },
  'top-red': {
    label: 'Moletom lacre',
    swatch: '#C24136',
    shortSleeve: false,
    rects: [
      r(11, 18, 10, 6, '#C24136'),
      r(13, 18, 6, 1, '#9E2E26'),
      r(14, 21, 4, 2, '#A6342B'),
      r(11, 23, 10, 1, '#9E2E26'),
      r(9, 19, 2, 5, '#B0372D'),
      r(21, 19, 2, 5, '#B0372D'),
    ],
  },
  'top-slate': {
    label: 'Camisa ardósia',
    swatch: '#3B4652',
    shortSleeve: false,
    rects: [
      r(11, 18, 10, 6, '#3B4652'),
      r(14, 18, 4, 1, '#FAF7F2'),
      r(15, 19, 2, 4, '#2E3741'),
      r(11, 23, 10, 1, '#2B333C'),
      r(9, 19, 2, 5, '#323C47'),
      r(21, 19, 2, 5, '#323C47'),
    ],
  },
  'top-vasco': {
    label: 'Camisa do Vasco',
    swatch: '#1F1E1E',
    shortSleeve: true,
    rects: [
      r(11, 18, 10, 6, '#1D1C1C'),
      r(13, 18, 6, 1, '#FAF7F2'),
      r(11, 18, 2, 1, '#FAF7F2'),
      r(12, 19, 2, 1, '#FAF7F2'),
      r(13, 20, 2, 1, '#FAF7F2'),
      r(14, 21, 2, 1, '#FAF7F2'),
      r(15, 22, 2, 1, '#FAF7F2'),
      r(16, 23, 2, 1, '#FAF7F2'),
      r(17, 19, 2, 2, '#D9382E'),
      r(9, 19, 2, 2, '#1D1C1C'),
      r(9, 21, 2, 1, '#FAF7F2'),
      r(21, 19, 2, 2, '#1D1C1C'),
      r(21, 21, 2, 1, '#FAF7F2'),
    ],
  },
  'top-lgbt': {
    label: 'Camiseta Orgulho',
    swatch: '#E84A5F',
    shortSleeve: true,
    rects: [
      r(11, 18, 10, 1, '#E03B3B'),
      r(11, 19, 10, 1, '#F28B30'),
      r(11, 20, 10, 1, '#F2D03B'),
      r(11, 21, 10, 1, '#41A85F'),
      r(11, 22, 10, 1, '#3B7DD8'),
      r(11, 23, 10, 1, '#8C4EC4'),
      r(9, 19, 2, 1, '#D97724'),
      r(9, 20, 2, 1, '#D9B82E'),
      r(21, 19, 2, 1, '#D97724'),
      r(21, 20, 2, 1, '#D9B82E'),
    ],
  },
  'top-letterboxd': {
    label: 'Camisa Letterboxd',
    swatch: '#202830',
    shortSleeve: true,
    rects: [
      r(11, 18, 10, 6, '#202830'),
      r(13, 18, 6, 1, '#14191F'),
      r(9, 19, 2, 2, '#1A2128'),
      r(21, 19, 2, 2, '#1A2128'),
      r(12, 20, 2, 2, '#FF8000'),
      r(15, 20, 2, 2, '#00E054'),
      r(18, 20, 2, 2, '#40BCF4'),
      r(14, 20, 1, 2, '#FAF7F2'),
      r(17, 20, 1, 2, '#FAF7F2'),
    ],
  },
  'top-math': {
    label: 'Camisa Fórmulas Matemáticas',
    swatch: '#2D4237',
    shortSleeve: true,
    rects: [
      r(11, 18, 10, 6, '#2D4237'),
      r(13, 18, 6, 1, '#21332A'),
      r(9, 19, 2, 2, '#24382E'),
      r(21, 19, 2, 2, '#24382E'),
      r(12, 19, 4, 1, '#FAF7F2'),
      r(13, 20, 1, 2, '#FAF7F2'),
      r(15, 20, 1, 2, '#FAF7F2'),
      r(18, 19, 1, 3, '#E8C538'),
      r(17, 20, 3, 1, '#E8C538'),
    ],
  },
  'top-scarlet': {
    label: 'Moletom Scarlet',
    swatch: '#FAF7F2',
    shortSleeve: false,
    rects: [
      r(11, 18, 10, 6, '#FAF7F2'),
      r(13, 18, 6, 1, '#EAE4DC'),
      r(14, 18, 4, 1, '#DCD4CA'),
      r(11, 23, 10, 1, '#E2DBD2'),
      r(9, 19, 2, 4, '#EFEAE2'),
      r(9, 23, 2, 1, '#DCD4CA'),
      r(21, 19, 2, 4, '#EFEAE2'),
      r(21, 23, 2, 1, '#DCD4CA'),
      r(15, 20, 2, 2, '#231B1A'),
      r(13, 21, 2, 2, '#9E8E92'),
      r(13, 21, 1, 1, '#CFC5C8'),
      r(17, 19, 2, 2, '#9E8E92'),
      r(17, 19, 1, 1, '#CFC5C8'),
      r(12, 20, 1, 1, '#2B2120'),
      r(14, 19, 1, 1, '#2B2120'),
      r(12, 22, 1, 1, '#2B2120'),
      r(15, 22, 1, 1, '#2B2120'),
      r(16, 19, 1, 1, '#2B2120'),
      r(19, 19, 1, 1, '#2B2120'),
      r(17, 21, 1, 1, '#2B2120'),
      r(19, 21, 1, 1, '#2B2120'),
    ],
  },
  'top-playstation': {
    label: 'Moletom PlayStation',
    swatch: '#232830',
    shortSleeve: false,
    rects: [
      r(11, 18, 10, 6, '#232830'),
      r(13, 18, 6, 1, '#181C22'),
      r(11, 23, 10, 1, '#181C22'),
      r(9, 19, 2, 5, '#1D2229'),
      r(21, 19, 2, 5, '#1D2229'),
      r(15, 19, 1, 4, '#E01E2B'),
      r(16, 19, 1, 2, '#E01E2B'),
      r(13, 22, 2, 1, '#F2C52C'),
      r(16, 22, 2, 1, '#00A896'),
      r(18, 21, 1, 2, '#2B6FD6'),
    ],
  },
  'top-tung-sahur': {
    label: 'Traje Tung Tung Sahur',
    swatch: '#B86A32',
    shortSleeve: false,
    rects: [
      r(11, 18, 10, 6, '#B86A32'),
      r(11, 18, 2, 6, '#D98B4C'),
      r(19, 18, 2, 6, '#7D421C'),
      r(14, 19, 1, 4, '#9E5424'),
      r(17, 20, 1, 3, '#8F4B1F'),
      r(9, 19, 2, 5, '#C97B3E'),
      r(21, 19, 2, 5, '#8F4B1F'),
      r(22, 20, 1, 6, '#D49A5A'),
      r(22, 20, 1, 1, '#F0C084'),
      r(22, 25, 1, 1, '#7D421C'),
    ],
  },
};

/* ==========================================================================
8. CALÇAS E PARTES DE BAIXO
   ========================================================================== */

const BOTTOMS = {
  'bottom-slate': {
    label: 'Calça ardósia',
    swatch: '#3B4652',
    buildRects() {
      return [
        r(11, 24, 10, 2, '#3B4652'),
        r(11, 26, 4, 2, '#323C47'),
        r(17, 26, 4, 2, '#323C47'),
        r(11, 28, 4, 1, '#26201D'),
        r(17, 28, 4, 1, '#26201D'),
      ];
    },
  },
  'bottom-cargo': {
    label: 'Calça cargo',
    swatch: '#59664A',
    buildRects() {
      return [
        r(11, 24, 10, 2, '#59664A'),
        r(11, 26, 4, 2, '#4B573E'),
        r(17, 26, 4, 2, '#4B573E'),
        r(10, 25, 1, 2, '#6A7858'),
        r(21, 25, 1, 2, '#6A7858'),
        r(11, 28, 4, 1, '#26201D'),
        r(17, 28, 4, 1, '#26201D'),
      ];
    },
  },
  'bottom-shorts': {
    label: 'Bermudão largo',
    swatch: '#4C6B8A',
    buildRects(skin) {
      return [
        r(11, 24, 10, 2, '#4C6B8A'),
        r(10, 25, 5, 2, '#3E5A75'),
        r(17, 25, 5, 2, '#3E5A75'),
        r(12, 27, 3, 1, skin.base),
        r(17, 27, 3, 1, skin.base),
        r(11, 28, 4, 1, '#FAF7F2'),
        r(17, 28, 4, 1, '#FAF7F2'),
      ];
    },
  },
  'bottom-skirt': {
    label: 'Saia',
    swatch: '#7A2E3A',
    buildRects(skin) {
      return [
        r(11, 24, 10, 1, '#63222C'),
        r(10, 25, 12, 2, '#7A2E3A'),
        r(13, 25, 1, 2, '#591D26'),
        r(18, 25, 1, 2, '#591D26'),
        r(12, 27, 3, 1, skin.base),
        r(17, 27, 3, 1, skin.base),
        r(11, 28, 4, 1, '#26201D'),
        r(17, 28, 4, 1, '#26201D'),
      ];
    },
  },
  'bottom-neon-green': {
    label: 'Calça Verde Neon',
    swatch: '#39FF14',
    buildRects() {
      return [
        r(11, 24, 10, 2, '#39FF14'),
        r(11, 26, 4, 2, '#2AE010'),
        r(17, 26, 4, 2, '#2AE010'),
        r(12, 24, 2, 2, '#8CFF66'),
        r(11, 28, 4, 1, '#1F1A18'),
        r(17, 28, 4, 1, '#1F1A18'),
      ];
    },
  },
  'bottom-tung-sahur': {
    label: 'Calça + Sapato Tung Tung Sahur',
    swatch: '#8F4B1F',
    buildRects() {
      return [
        r(11, 24, 10, 2, '#9E5424'),
        r(12, 26, 3, 2, '#B86A32'),
        r(17, 26, 3, 2, '#8F4B1F'),
        r(11, 28, 4, 1, '#542B12'),
        r(17, 28, 4, 1, '#542B12'),
      ];
    },
  },
};

function buildBottomRects(bottomId, skinId) {
  const bottom = BOTTOMS[bottomId] || BOTTOMS[DEFAULT_EQUIPPED.bottom];
  const skin = SKINS[skinId] || SKINS[DEFAULT_EQUIPPED.skin];
  return bottom.buildRects(skin);
}

/* ==========================================================================
9. ACESSÓRIOS COMBINÁVEIS (14 opções — múltipla escolha!)
   ========================================================================== */

const ACCESSORY_RENDER_ORDER = [
  'acc-rat-chain',
  'acc-omnitrix',
  'acc-ring',
  'acc-cross-earrings',
  'acc-skull-mask',
  'acc-neymar-strip',
  'acc-potter-glasses',
  'acc-sunglasses',
  'acc-star-clip',
  'acc-cap',
  'acc-headphones',
  'acc-hollow-knight',
  'acc-hornet',
  'acc-delphox-wand',
];

const ACCESSORIES = {
  'acc-headphones': {
    label: 'Fone retrô',
    swatch: '#C24136',
    previewViewBox: '8 4 16 12',
    rects: [
      r(11, 5, 10, 1, '#3B4652'),
      r(10, 6, 1, 5, '#3B4652'),
      r(21, 6, 1, 5, '#3B4652'),
      r(9, 11, 2, 3, '#C24136'),
      r(21, 11, 2, 3, '#C24136'),
      r(9, 12, 1, 1, '#FAF7F2'),
      r(22, 12, 1, 1, '#FAF7F2'),
    ],
  },
  'acc-potter-glasses': {
    label: 'Óculos Harry Potter',
    swatch: '#26201D',
    previewViewBox: '10 9 12 8',
    rects: [
      r(12, 11, 3, 1, '#26201D'),
      r(12, 14, 3, 1, '#26201D'),
      r(11, 12, 1, 2, '#26201D'),
      r(15, 12, 2, 1, '#26201D'),
      r(17, 11, 3, 1, '#26201D'),
      r(17, 14, 3, 1, '#26201D'),
      r(20, 12, 1, 2, '#26201D'),
    ],
  },
  'acc-sunglasses': {
    label: 'Óculos Escuros',
    swatch: '#171413',
    previewViewBox: '10 9 12 7',
    rects: [
      r(11, 11, 10, 1, '#171413'),
      r(11, 12, 4, 2, '#171413'),
      r(17, 12, 4, 2, '#171413'),
      r(15, 12, 2, 1, '#2E2A28'),
      r(12, 12, 1, 1, '#FAF7F2'),
      r(18, 12, 1, 1, '#FAF7F2'),
    ],
  },
  'acc-omnitrix': {
    label: 'Omnitrix',
    swatch: '#38E046',
    previewViewBox: '7 20 6 6',
    rects: [
      r(8, 22, 1, 2, '#2E3438'),
      r(9, 22, 2, 2, '#171A1C'),
      r(9, 22, 1, 1, '#5EFF3B'),
      r(10, 23, 1, 1, '#29BA3C'),
    ],
  },
  'acc-ring': {
    label: 'Anel',
    swatch: '#E8B923',
    previewViewBox: '19 21 6 6',
    rects: [
      r(21, 24, 2, 1, '#E8B923'),
      r(22, 24, 1, 1, '#FFF5B8'),
      r(22, 23, 1, 1, '#7CE8FF'),
    ],
  },
  'acc-cross-earrings': {
    label: 'Brincos de cruzinha',
    swatch: '#D8DEE6',
    previewViewBox: '8 12 16 7',
    rects: [
      r(10, 14, 1, 3, '#C7D0DA'),
      r(9, 15, 3, 1, '#EEF3F8'),
      r(21, 14, 1, 3, '#C7D0DA'),
      r(20, 15, 3, 1, '#EEF3F8'),
    ],
  },
  'acc-skull-mask': {
    label: 'Máscara de caveira',
    swatch: '#1F1C1C',
    previewViewBox: '10 12 12 7',
    rects: [
      r(11, 14, 10, 3, '#1A1818'),
      r(13, 17, 6, 1, '#121010'),
      r(15, 14, 2, 1, '#D8D2CA'),
      r(12, 15, 1, 1, '#FAF7F2'),
      r(14, 15, 1, 2, '#FAF7F2'),
      r(16, 15, 1, 2, '#FAF7F2'),
      r(18, 15, 1, 2, '#FAF7F2'),
      r(19, 15, 1, 1, '#FAF7F2'),
    ],
  },
  'acc-rat-chain': {
    label: 'Correntinha de rato',
    swatch: '#CFD7E0',
    previewViewBox: '11 16 10 7',
    rects: [
      r(13, 18, 1, 1, '#B8C2CC'),
      r(18, 18, 1, 1, '#B8C2CC'),
      r(14, 19, 4, 1, '#E6ECF2'),
      r(15, 19, 1, 1, '#FFFFFF'),
      r(15, 20, 2, 1, '#9BA6B2'),
    ],
  },
  'acc-neymar-strip': {
    label: 'Respire Bem do Neymar',
    swatch: '#FAF7F2',
    previewViewBox: '12 11 8 6',
    rects: [
      r(14, 13, 4, 1, '#FAF7F2'),
      r(15, 13, 2, 1, '#FFFFFF'),
      r(14, 14, 1, 1, '#E0D6C8'),
      r(17, 14, 1, 1, '#E0D6C8'),
    ],
  },
  'acc-star-clip': {
    label: 'Presilha de estrelinha',
    swatch: '#F7D23B',
    previewViewBox: '16 6 7 7',
    rects: [
      r(19, 8, 1, 3, '#F7D23B'),
      r(18, 9, 3, 1, '#F7D23B'),
      r(19, 9, 1, 1, '#FFF9D6'),
    ],
  },
  'acc-cap': {
    label: 'Boné virado',
    swatch: '#304054',
    previewViewBox: '9 3 17 9',
    rects: [
      r(11, 5, 10, 1, '#263242'),
      r(10, 6, 12, 3, '#304054'),
      r(12, 6, 4, 1, '#4A617D'),
      r(14, 7, 3, 1, '#FAF7F2'),
      r(21, 7, 2, 1, '#263242'),
      r(22, 8, 3, 1, '#1C2530'),
    ],
  },
  'acc-hollow-knight': {
    label: 'Máscara Hollow Knight',
    swatch: '#F4F3EE',
    previewViewBox: '9 3 14 15',
    rects: [
      r(10, 4, 1, 4, '#F4F3EE'),
      r(11, 5, 1, 2, '#E3E1D8'),
      r(11, 7, 1, 2, '#F4F3EE'),
      r(9, 6, 1, 1, '#E3E1D8'),
      r(21, 4, 1, 4, '#F4F3EE'),
      r(20, 5, 1, 2, '#E3E1D8'),
      r(20, 7, 1, 2, '#F4F3EE'),
      r(22, 6, 1, 1, '#E3E1D8'),
      r(11, 8, 10, 1, '#E3E1D8'),
      r(10, 9, 12, 6, '#F4F3EE'),
      r(11, 15, 10, 2, '#F4F3EE'),
      r(13, 17, 6, 1, '#E3E1D8'),
      r(12, 11, 3, 3, '#18171A'),
      r(17, 11, 3, 3, '#18171A'),
      r(12, 11, 1, 1, '#2F2D33'),
      r(17, 11, 1, 1, '#2F2D33'),
    ],
  },
  'acc-hornet': {
    label: 'Máscara da Hornet',
    swatch: '#F8F7F2',
    previewViewBox: '9 2 14 16',
    rects: [
      r(11, 3, 1, 6, '#F8F7F2'),
      r(10, 5, 1, 5, '#E6E4DB'),
      r(20, 3, 1, 6, '#F8F7F2'),
      r(21, 5, 1, 5, '#E6E4DB'),
      r(11, 9, 10, 1, '#E6E4DB'),
      r(10, 10, 12, 5, '#F8F7F2'),
      r(11, 15, 10, 2, '#F8F7F2'),
      r(13, 17, 6, 1, '#E6E4DB'),
      r(12, 12, 3, 2, '#18171A'),
      r(13, 14, 2, 1, '#18171A'),
      r(17, 12, 3, 2, '#18171A'),
      r(17, 14, 2, 1, '#18171A'),
    ],
  },
  'acc-delphox-wand': {
    label: 'Varinha de Delphox',
    swatch: '#F26B21',
    previewViewBox: '21 13 9 14',
    rects: [
      // Chama no topo do graveto
      r(26, 14, 1, 2, '#FF9E2C'),
      r(25, 15, 2, 2, '#F25C19'),
      r(26, 16, 1, 1, '#FFE869'),
      // Graveto curvo com bifurcação
      r(25, 17, 1, 2, '#7D5432'),
      r(24, 18, 1, 1, '#5E3D22'),
      r(24, 19, 1, 3, '#7D5432'),
      r(23, 22, 1, 3, '#634125'),
      r(22, 25, 1, 1, '#4A2F19'),
    ],
  },
};

/* ==========================================================================
10. MASCOTES (PETS)
   ========================================================================== */

const PETS = {
  'pet-orelha': {
    label: 'Cachorro Orelha',
    swatch: '#7A4E2D',
    previewViewBox: '1 19 10 11',
    rects: [
      r(2, 21, 1, 3, '#3B2418'),
      r(9, 21, 1, 3, '#3B2418'),
      r(3, 20, 6, 1, '#6E462B'),
      r(4, 20, 2, 1, '#8C5C38'),
      r(3, 21, 6, 3, '#8C5C38'),
      r(3, 21, 1, 1, '#4A2E1E'),
      r(8, 21, 1, 1, '#4A2E1E'),
      r(5, 21, 1, 1, '#5C3A24'),
      r(4, 22, 1, 1, '#1A1412'),
      r(7, 22, 1, 1, '#1A1412'),
      r(5, 23, 2, 1, '#261A15'),
      r(4, 24, 4, 1, '#DFC096'),
      r(5, 24, 2, 1, '#E07A82'),
      r(3, 25, 6, 3, '#6E462B'),
      r(3, 26, 1, 1, '#4A2E1E'),
      r(8, 25, 1, 1, '#4A2E1E'),
      r(4, 25, 4, 2, '#E6C8A0'),
      r(3, 28, 2, 1, '#E6C8A0'),
      r(7, 28, 2, 1, '#E6C8A0'),
      r(2, 26, 1, 2, '#5C3A24'),
      r(1, 25, 1, 1, '#8C5C38'),
    ],
  },
  'pet-pantera': {
    label: 'Pantera',
    swatch: '#1B1A1F',
    previewViewBox: '1 19 10 11',
    rects: [
      r(3, 20, 1, 1, '#1B1A1F'),
      r(8, 20, 1, 1, '#1B1A1F'),
      r(3, 21, 6, 3, '#1B1A1F'),
      r(4, 21, 1, 1, '#2E2C35'),
      r(7, 21, 1, 1, '#2E2C35'),
      r(4, 22, 1, 1, '#F2C14E'),
      r(7, 22, 1, 1, '#F2C14E'),
      r(5, 23, 2, 1, '#4D3B47'),
      r(3, 24, 6, 4, '#1B1A1F'),
      r(4, 25, 4, 2, '#28262E'),
      r(3, 28, 2, 1, '#1B1A1F'),
      r(7, 28, 2, 1, '#1B1A1F'),
      r(9, 26, 1, 2, '#1B1A1F'),
      r(10, 25, 1, 1, '#2E2C35'),
    ],
  },
  'pet-recife-rat': {
    label: 'Rato de Recife',
    swatch: '#8C847E',
    previewViewBox: '4 12 8 8',
    rects: [
      r(6, 14, 1, 1, '#D9A7A7'),
      r(8, 14, 1, 1, '#D9A7A7'),
      r(6, 15, 3, 2, '#8C847E'),
      r(7, 15, 1, 1, '#1F1A18'),
      r(9, 16, 1, 1, '#E09B9B'),
      r(5, 16, 4, 2, '#736C67'),
      r(4, 17, 1, 1, '#D9A7A7'),
    ],
  },
  'pet-unicorn': {
    label: 'Unicórnio',
    swatch: '#FAF7F2',
    previewViewBox: '1 19 10 11',
    rects: [
      r(5, 20, 1, 2, '#E8C538'),
      r(4, 22, 3, 2, '#FAF7F2'),
      r(6, 22, 1, 1, '#1F1A18'),
      r(3, 22, 1, 3, '#F29CC8'),
      r(3, 24, 5, 3, '#FAF7F2'),
      r(2, 25, 1, 2, '#8CD4F5'),
      r(3, 27, 1, 2, '#E8DFD1'),
      r(7, 27, 1, 2, '#E8DFD1'),
    ],
  },
  'pet-nyan': {
    label: 'Nyan Cat',
    swatch: '#F28CB1',
    previewViewBox: '0 4 12 8',
    rects: [
      r(1, 6, 3, 1, '#E03B3B'),
      r(1, 7, 3, 1, '#F2D03B'),
      r(1, 8, 3, 1, '#41A85F'),
      r(1, 9, 3, 1, '#3B7DD8'),
      r(4, 6, 5, 4, '#E8C39E'),
      r(5, 7, 3, 2, '#F28CB1'),
      r(6, 7, 1, 1, '#C24136'),
      r(8, 7, 3, 3, '#9E9A96'),
      r(9, 8, 1, 1, '#1F1A18'),
      r(10, 8, 1, 1, '#F28CB1'),
    ],
  },
  'pet-guinea-pig': {
    label: 'Porquinho-da-Índia',
    swatch: '#C98A4B',
    previewViewBox: '1 23 9 7',
    rects: [
      r(3, 25, 5, 3, '#FAF7F2'),
      r(3, 25, 2, 3, '#C98A4B'),
      r(6, 25, 2, 2, '#5C3C26'),
      r(7, 26, 1, 1, '#1F1A18'),
      r(3, 28, 1, 1, '#E0B09B'),
      r(6, 28, 1, 1, '#E0B09B'),
    ],
  },
  'pet-haku': {
    label: 'Dragão Haku (Chihiro)',
    swatch: '#4FA69A',
    previewViewBox: '0 5 11 19',
    rects: [
      r(4, 6, 1, 2, '#C9B28B'),
      r(6, 6, 1, 2, '#C9B28B'),
      r(3, 8, 5, 2, '#F2F7F6'),
      r(2, 9, 2, 1, '#DCE8E6'),
      r(4, 8, 1, 1, '#263836'),
      r(1, 10, 2, 1, '#B8D4D0'),
      r(7, 7, 2, 3, '#4FA69A'),
      r(8, 10, 2, 4, '#3D8C81'),
      r(6, 13, 2, 3, '#4FA69A'),
      r(3, 16, 2, 3, '#3D8C81'),
      r(5, 19, 2, 3, '#4FA69A'),
      r(5, 10, 3, 3, '#F2F7F6'),
      r(4, 13, 2, 3, '#E3EFEA'),
      r(2, 16, 2, 3, '#F2F7F6'),
      r(3, 19, 2, 3, '#E3EFEA'),
      r(4, 22, 2, 1, '#4FA69A'),
    ],
  },
};

/* ==========================================================================
   CATÁLOGO VISUAL EXPORTADO
   ========================================================================== */

const LAYERS_BY_NAME = {
  background: BACKGROUNDS,
  skin: SKINS,
  hairStyle: HAIR_STYLES,
  hairColor: HAIR_COLORS,
  bangs: BANGS,
  eyeColor: EYE_COLORS,
  top: TOPS,
  bottom: BOTTOMS,
  accessory: ACCESSORIES,
  pet: PETS,
};

export const AVATAR_ASSETS = Object.freeze({
  background: Object.fromEntries(
    Object.entries(BACKGROUNDS).map(([id, data]) => [
      id,
      { id, layer: 'background', label: data.label, swatch: data.swatch },
    ]),
  ),
  skin: Object.fromEntries(
    Object.entries(SKINS).map(([id, data]) => [
      id,
      { id, layer: 'skin', label: data.label, swatch: data.swatch },
    ]),
  ),
  hairStyle: Object.fromEntries(
    Object.entries(HAIR_STYLES).map(([id, data]) => [
      id,
      {
        id,
        layer: 'hairStyle',
        label: data.label,
        gender: data.gender,
        swatch: HAIR_COLORS[DEFAULT_EQUIPPED.hairColor].swatch,
      },
    ]),
  ),
  hairColor: Object.fromEntries(
    Object.entries(HAIR_COLORS).map(([id, data]) => [
      id,
      { id, layer: 'hairColor', label: data.label, swatch: data.swatch },
    ]),
  ),
  bangs: Object.fromEntries(
    Object.entries(BANGS).map(([id, data]) => [
      id,
      {
        id,
        layer: 'bangs',
        label: data.label,
        swatch: HAIR_COLORS[DEFAULT_EQUIPPED.hairColor].swatch,
      },
    ]),
  ),
  eyeColor: Object.fromEntries(
    Object.entries(EYE_COLORS).map(([id, data]) => [
      id,
      { id, layer: 'eyeColor', label: data.label, swatch: data.swatch },
    ]),
  ),
  top: Object.fromEntries(
    Object.entries(TOPS).map(([id, data]) => [
      id,
      { id, layer: 'top', label: data.label, swatch: data.swatch },
    ]),
  ),
  bottom: Object.fromEntries(
    Object.entries(BOTTOMS).map(([id, data]) => [
      id,
      { id, layer: 'bottom', label: data.label, swatch: data.swatch },
    ]),
  ),
  accessory: Object.fromEntries(
    Object.entries(ACCESSORIES).map(([id, data]) => [
      id,
      { id, layer: 'accessory', label: data.label, swatch: data.swatch },
    ]),
  ),
  pet: Object.fromEntries(
    Object.entries(PETS).map(([id, data]) => [
      id,
      { id, layer: 'pet', label: data.label, swatch: data.swatch },
    ]),
  ),
});

export function getHairStylesByGender(gender = 'boy') {
  const safeGender = ['boy', 'girl', 'unisex'].includes(gender) ? gender : 'boy';
  return Object.values(AVATAR_ASSETS.hairStyle).filter((style) => style.gender === safeGender);
}

export function resolveEquipped(equipped = {}) {
  const source = equipped && typeof equipped === 'object' ? equipped : {};
  const legacyHair =
    typeof source.hair === 'string' && source.hair in LEGACY_HAIR_MAP
      ? LEGACY_HAIR_MAP[source.hair]
      : null;

  const pick = (layer, fallbackValue) => {
    if (layer === 'pet' && source[layer] === null) {
      return null;
    }
    const candidate = source[layer];
    if (typeof candidate === 'string' && candidate in LAYERS_BY_NAME[layer]) {
      return candidate;
    }
    return fallbackValue ?? DEFAULT_EQUIPPED[layer];
  };

  let accessories = [];
  if (Array.isArray(source.accessories)) {
    accessories = [...new Set(source.accessories.filter((id) => id in ACCESSORIES))];
  } else if (typeof source.accessory === 'string' && source.accessory in ACCESSORIES) {
    accessories = [source.accessory];
  }

  return {
    background: pick('background'),
    skin: pick('skin'),
    hairStyle: pick('hairStyle', legacyHair?.hairStyle),
    hairColor: pick('hairColor', legacyHair?.hairColor),
    bangs: pick('bangs'),
    eyeColor: pick('eyeColor'),
    top: pick('top'),
    bottom: pick('bottom'),
    accessories,
    pet: pick('pet'),
  };
}

function buildAccessoryRects(accessoryIds = []) {
  const activeSet = new Set(accessoryIds);
  const ordered = [
    ...ACCESSORY_RENDER_ORDER.filter((id) => activeSet.has(id)),
    ...accessoryIds.filter((id) => !ACCESSORY_RENDER_ORDER.includes(id)),
  ];
  return ordered.flatMap((id) => ACCESSORIES[id]?.rects ?? []);
}

export function createAvatarSvg(equipped = {}, options = {}) {
  const current = resolveEquipped(equipped);
  const hairStyle = HAIR_STYLES[current.hairStyle] || HAIR_STYLES[DEFAULT_EQUIPPED.hairStyle];
  const bangsAsset = BANGS[current.bangs] || BANGS[DEFAULT_EQUIPPED.bangs];

  const svg = createSvgElement('svg', {
    viewBox: `0 0 ${AVATAR_SIZE} ${AVATAR_SIZE}`,
    'shape-rendering': 'crispEdges',
    role: 'img',
    'aria-label': options.ariaLabel || 'Avatar em pixel art do VetorCloud',
    class: options.className ? `pixel-art ${options.className}` : 'pixel-art',
  });

  const layerRects = {
    background: BACKGROUNDS[current.background]?.rects ?? [],
    hairBack: resolveHairRects(hairStyle.backRects, current.hairColor),
    body: buildBodyRects(current.skin),
    face: buildFaceRects(current.skin, current.eyeColor),
    bottom: buildBottomRects(current.bottom, current.skin),
    top: TOPS[current.top]?.rects ?? [],
    hair: resolveHairRects(hairStyle.frontRects, current.hairColor),
    bangs: resolveHairRects(bangsAsset.rects, current.hairColor),
    accessory: buildAccessoryRects(current.accessories),
    pet: current.pet ? (PETS[current.pet]?.rects ?? []) : [],
  };

  for (const layerName of LAYER_ORDER) {
    const group = createSvgElement('g', { 'data-layer': layerName });
    appendRects(group, layerRects[layerName]);
    svg.appendChild(group);
  }

  return svg;
}

export function renderAvatar(target, equipped = {}, options = {}) {
  const container = typeof target === 'string' ? document.querySelector(target) : target;
  if (!container) return null;

  const svg = createAvatarSvg(equipped, options);
  container.replaceChildren(svg);
  return svg;
}

export function createLayerPreviewSvg(layer, itemId, options = {}) {
  const bucket = LAYERS_BY_NAME[layer];
  const item = bucket?.[itemId];
  if (!item) return null;

  const skinId = options.skin && options.skin in SKINS ? options.skin : DEFAULT_EQUIPPED.skin;
  const hairColorId =
    options.hairColor && options.hairColor in HAIR_COLORS
      ? options.hairColor
      : DEFAULT_EQUIPPED.hairColor;
  const eyeColorId =
    options.eyeColor && options.eyeColor in EYE_COLORS
      ? options.eyeColor
      : DEFAULT_EQUIPPED.eyeColor;
  const showHead = options.showHead !== false;

  const className = options.className ? `pixel-art ${options.className}` : 'pixel-art';
  const makeSvg = (viewBox) =>
    createSvgElement('svg', {
      viewBox,
      'shape-rendering': 'crispEdges',
      'aria-hidden': 'true',
      class: className,
    });

  if (layer === 'background') {
    const svg = makeSvg(`0 0 ${AVATAR_SIZE} ${AVATAR_SIZE}`);
    appendRects(svg, item.rects);
    return svg;
  }

  if (layer === 'skin') {
    const svg = makeSvg('9 9 14 10');
    appendRects(svg, buildHeadOnlyRects(itemId));
    appendRects(svg, buildFaceRects(itemId, eyeColorId));
    return svg;
  }

  if (layer === 'hairColor') {
    const svg = makeSvg('0 0 12 12');
    if (item.pattern) {
      appendRects(
        svg,
        resolveHairRects([r(1, 2, 10, 2, 'H'), r(1, 4, 10, 5, 'B'), r(1, 9, 10, 2, 'S')], itemId),
      );
    } else {
      appendRects(svg, [
        r(1, 2, 10, 2, item.highlight),
        r(1, 4, 10, 5, item.base),
        r(1, 9, 10, 2, item.shadow),
      ]);
    }
    return svg;
  }

  if (layer === 'hairStyle') {
    const svg = makeSvg('6 2 21 23');
    appendRects(svg, resolveHairRects(item.backRects, hairColorId));
    if (showHead) {
      appendRects(svg, buildHeadOnlyRects(skinId));
      appendRects(svg, buildFaceRects(skinId, eyeColorId));
    }
    appendRects(svg, resolveHairRects(item.frontRects, hairColorId));
    return svg;
  }

  if (layer === 'bangs') {
    const svg = makeSvg('9 6 14 11');
    appendRects(
      svg,
      resolveHairRects(
        [r(12, 6, 8, 1, 'B'), r(11, 7, 10, 3, 'B'), r(11, 10, 1, 2, 'B'), r(20, 10, 1, 2, 'B')],
        hairColorId,
      ),
    );
    appendRects(svg, buildHeadOnlyRects(skinId));
    appendRects(svg, buildFaceRects(skinId, eyeColorId));
    appendRects(svg, resolveHairRects(item.rects, hairColorId));
    return svg;
  }

  if (layer === 'eyeColor') {
    if (item.sharingan) {
      return createSpriteSvg(SHARINGAN_PREVIEW_SPRITE.grid, SHARINGAN_PREVIEW_SPRITE.palette, {
        'aria-hidden': 'true',
        class: className,
      });
    }
    const svg = makeSvg('10 10 12 7');
    appendRects(svg, buildHeadOnlyRects(skinId));
    appendRects(svg, buildFaceRects(skinId, itemId));
    return svg;
  }

  if (layer === 'top') {
    const svg = makeSvg('8 17 16 9');
    const skin = SKINS[skinId] || SKINS[DEFAULT_EQUIPPED.skin];
    appendRects(svg, [
      r(14, 17, 4, 1, skin.shadow),
      ...(item.shortSleeve
        ? [
            r(9, 21, 2, 1, skin.shadow),
            r(9, 22, 2, 3, skin.base),
            r(21, 21, 2, 1, skin.shadow),
            r(21, 22, 2, 3, skin.base),
          ]
        : [r(9, 24, 2, 1, skin.base), r(21, 24, 2, 1, skin.base)]),
    ]);
    appendRects(svg, item.rects);
    return svg;
  }

  if (layer === 'bottom') {
    const svg = makeSvg('9 23 14 7');
    appendRects(svg, buildBottomRects(itemId, skinId));
    return svg;
  }

  if (layer === 'accessory') {
    const svg = makeSvg(item.previewViewBox || '8 4 16 12');
    appendRects(svg, item.rects);
    return svg;
  }

  if (layer === 'pet') {
    const svg = makeSvg(item.previewViewBox || '0 14 14 16');
    appendRects(svg, item.rects);
    return svg;
  }

  return null;
}
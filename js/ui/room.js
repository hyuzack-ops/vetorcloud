/**
 * VetorCloud — js/ui/room.js
 * Renderizador pixel art 72×44 em camadas (perspectiva 2.5D) usando SVG.
 * Schema v7+: inclui Adesivo 67 HD (LV 07), Quadro O Um Anel HD (LV 20),
 * Quarto Floresta (LV 40), pelúcias (Pimenta + Sylveon), Diário, Notebook
 * e Mesa/Penteadeira em L (código "leleca").
 */

import { createAvatarSvg } from './avatar.js';

export const ROOM_WIDTH = 72;
export const ROOM_HEIGHT = 44;

export const DEFAULT_ROOM = Object.freeze({
  roomWall: 'wall-cream',
  roomRest: 'rest-bed',
  roomSheet: 'sheet-blue',
  roomWallArt: 'art-minimal',
  roomDeskSetup: 'desk-empty',
  roomRug: 'rug-none',
  roomFloorExtra: null,
  plushies: [],
  stickers: [],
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

/**
 * Converte uma matriz de caracteres (pixel art) em um <svg> nítido,
 * mesclando pixels horizontais consecutivos da mesma cor para leveza.
 */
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
      svg.appendChild(
        createSvgElement('rect', {
          x,
          y,
          width: run,
          height: 1,
          fill: color,
        }),
      );
      x += run;
    }
  }

  return svg;
}

/* ==========================================================================
1. PAREDES E PISOS (perspectiva 2.5D — inclui Quarto Floresta LV 40)
   ========================================================================== */

function buildRoomShell(palette) {
  const rects = [
    r(0, 0, 72, 24, palette.wall),
    r(0, 0, 3, 25, palette.wallSide),
    r(69, 0, 3, 25, palette.wallSide),
    r(3, 0, 1, 24, palette.cornerLine),
    r(68, 0, 1, 24, palette.cornerLine),
    r(0, 23, 72, 1, palette.baseboard),
    r(0, 24, 72, 20, palette.floor),
    r(0, 26, 72, 1, palette.floorLine),
    r(0, 29, 72, 1, palette.floorLine),
    r(0, 33, 72, 1, palette.floorLine),
    r(0, 38, 72, 1, palette.floorLine),
    r(0, 24, 72, 1, palette.floorShadow),
    r(0, 25, 2, 1, palette.wallSide),
    r(0, 26, 1, 1, palette.wallSide),
    r(70, 25, 2, 1, palette.wallSide),
    r(71, 26, 1, 1, palette.wallSide),
  ];

  if (palette.bricks) {
    for (let y = 2; y < 22; y += 3) {
      const offset = (y % 2) * 3;
      rects.push(r(4, y, 64, 1, palette.brickMortar));
      for (let x = 6 + offset; x < 66; x += 6) {
        rects.push(r(x, y + 1, 1, 2, palette.brickMortar));
      }
    }
  }

  if (palette.stars) {
    rects.push(
      r(22, 3, 1, 1, '#FBF2E1'),
      r(47, 5, 1, 1, '#FBF2E1'),
      r(50, 2, 1, 1, '#D8C9A8'),
      r(24, 9, 1, 1, '#D8C9A8'),
    );
  }

  if (palette.forest) {
    rects.push(
      r(21, 12, 2, 11, '#1A261E'),
      r(20, 4, 4, 8, '#233B2A'),
      r(19, 7, 6, 6, '#1E3325'),
      r(21, 2, 2, 2, '#2B4A34'),
      r(47, 11, 2, 12, '#1A261E'),
      r(46, 3, 4, 9, '#233B2A'),
      r(45, 6, 6, 6, '#1E3325'),
      r(47, 1, 2, 2, '#2B4A34'),
      r(25, 14, 20, 9, '#243D2C'),
      r(27, 11, 16, 4, '#2A4733'),
      r(23, 6, 1, 1, '#D97B29'),
      r(45, 9, 1, 1, '#C95A2B'),
      r(26, 16, 1, 1, '#F5D061'),
      r(43, 15, 1, 1, '#F5D061'),
      r(22, 18, 1, 1, '#FFE680'),
      r(49, 19, 1, 1, '#FFE680'),
      r(20, 23, 8, 1, '#3D6344'),
      r(42, 23, 9, 1, '#3D6344'),
    );
  }

  return rects;
}

const ROOM_WALLS = {
  'wall-cream': {
    label: 'Quarto creme',
    swatch: '#F2EBE0',
    rects: buildRoomShell({
      wall: '#F2EBE0',
      wallSide: '#E5DBCC',
      cornerLine: '#D9CEBD',
      baseboard: '#D1C4B2',
      floor: '#DFD2C0',
      floorLine: '#D2C2AE',
      floorShadow: '#CBBAA5',
    }),
  },

  'wall-sage': {
    label: 'Quarto sálvia',
    swatch: '#D8E2D9',
    rects: buildRoomShell({
      wall: '#DCE6DD',
      wallSide: '#CBD8CC',
      cornerLine: '#BDCBC0',
      baseboard: '#B3C3B5',
      floor: '#C9D6CA',
      floorLine: '#B8C7BA',
      floorShadow: '#AEC0B1',
    }),
  },

  'wall-night': {
    label: 'Quarto noturno',
    swatch: '#2E3645',
    rects: buildRoomShell({
      wall: '#2E3645',
      wallSide: '#232A36',
      cornerLine: '#1B202B',
      baseboard: '#1F2633',
      floor: '#3D383A',
      floorLine: '#322E30',
      floorShadow: '#262225',
      stars: true,
    }),
  },

  'wall-brick': {
    label: 'Tijolinho retrô',
    swatch: '#B46A55',
    rects: buildRoomShell({
      wall: '#B86E59',
      wallSide: '#9E5A47',
      cornerLine: '#8A4D3C',
      baseboard: '#6E4538',
      floor: '#CBB8A3',
      floorLine: '#BBA690',
      floorShadow: '#A6917B',
      bricks: true,
      brickMortar: '#C98975',
    }),
  },

  'wall-forest': {
    label: 'Quarto Floresta',
    swatch: '#2D4F38',
    rects: buildRoomShell({
      wall: '#2C4A3B',
      wallSide: '#20382C',
      cornerLine: '#172920',
      baseboard: '#4A3625',
      floor: '#5C4430',
      floorLine: '#4D3826',
      floorShadow: '#3D2B1D',
      forest: true,
    }),
  },
};

/* ==========================================================================
2. MÓVEIS FIXOS: GUARDA-ROUPA (ESQ) + ESTANTE DE LIVROS (DIR) + MESA (DIR)
   ========================================================================== */

const WARDROBE_BASE_RECTS = [
  r(4, 25, 15, 2, 'rgba(38, 32, 29, 0.16)'),
  r(5, 5, 13, 1, '#9E7351'),
  r(4, 6, 15, 1, '#8A6040'),
  r(4, 7, 15, 18, '#7A5337'),
  r(5, 8, 6, 15, '#8F6444'),
  r(12, 8, 6, 15, '#8F6444'),
  r(11, 8, 1, 15, '#5C3C26'),
  r(10, 14, 1, 2, '#E2C99A'),
  r(12, 14, 1, 2, '#E2C99A'),
  r(4, 24, 15, 1, '#5C3C26'),
];

const BOOKSHELF_BASE_RECTS = [
  r(53, 25, 15, 2, 'rgba(38, 32, 29, 0.16)'),
  r(54, 5, 13, 1, '#9E7351'),
  r(53, 6, 15, 1, '#7A5337'),
  r(53, 7, 15, 18, '#7A5337'),
  r(54, 8, 13, 4, '#563824'),
  r(54, 13, 13, 4, '#563824'),
  r(54, 18, 13, 5, '#563824'),
  r(55, 9, 2, 3, '#C24136'),
  r(57, 10, 1, 2, '#E8C538'),
  r(58, 9, 2, 3, '#4E7358'),
  r(61, 9, 2, 3, '#3A75B8'),
  r(63, 10, 2, 2, '#D9A782'),
  r(55, 14, 2, 3, '#7A4E9E'),
  r(57, 15, 2, 2, '#FAF7F2'),
  r(60, 14, 2, 3, '#C86F3B'),
  r(62, 14, 1, 3, '#4B5B6B'),
  r(64, 15, 2, 2, '#4E7358'),
  r(55, 19, 2, 4, '#3B4652'),
  r(57, 20, 2, 3, '#C24136'),
  r(60, 21, 5, 1, '#E8DFD1'),
  r(60, 22, 5, 1, '#8E4943'),
  r(53, 24, 15, 1, '#5C3C26'),
];

const DESK_BASE_RECTS = [
  r(50, 39, 19, 2, 'rgba(38, 32, 29, 0.16)'),
  r(51, 30, 17, 2, '#B3855E'),
  r(50, 32, 19, 2, '#8F6444'),
  r(50, 33, 19, 1, '#6E4A30'),
  r(51, 34, 2, 6, '#5C3C26'),
  r(66, 34, 2, 6, '#5C3C26'),
  r(62, 34, 4, 5, '#7A5337'),
  r(63, 35, 2, 1, '#E2C99A'),
  r(63, 37, 2, 1, '#E2C99A'),
];

/* ==========================================================================
3. ADESIVOS DO GUARDA-ROUPA (sprites nítidos — inclui Adesivo 67 HD LV 07)
   ========================================================================== */

const ROOM_STICKERS = {
  'sticker-acdc': {
    label: 'Adesivo AC/DC',
    swatch: '#1F1A18',
    sprite: {
      x: 5.1,
      y: 9,
      w: 5.8,
      h: 2.8,
      palette: {
        K: '#171413',
        W: '#FAF7F2',
        Y: '#F5C542',
        R: '#D9382E',
      },
      grid: [
        'KKKKKKKKKKKKKKKKKKKK',
        'K.W...WW..Y.WW...WWK',
        'KW.W.W...Y..W.W.W..K',
        'KWWW.W...YY.W.W.W..K',
        'KW.W.W....R.W.W.W..K',
        'KW.W..WW.R..WW...WWK',
        'KKKKKKKK.R.KKKKKKKKK',
      ],
    },
  },

  'sticker-pokeball': {
    label: 'Adesivo Pokébola',
    swatch: '#E0342B',
    sprite: {
      x: 12.6,
      y: 8.8,
      w: 4.8,
      h: 4.8,
      palette: {
        K: '#1B1817',
        R: '#E0342B',
        L: '#FF6E66',
        W: '#FFFFFF',
        G: '#D8D4CE',
      },
      grid: [
        '....KKKK....',
        '..KKRRRRKK..',
        '.KRRLLRRRRK.',
        '.KRLRRRRRRK.',
        'KRRRRKKRRRRK',
        'KKKKKWWKKKKK',
        'KKKKKWWKKKKK',
        'KWWWWKKWWWWK',
        '.KWWWWWWWWK.',
        '.KWWWWWWGGK.',
        '..KKGGGGKK..',
        '....KKKK....',
      ],
    },
  },

  'sticker-xbox': {
    label: 'Adesivo Xbox',
    swatch: '#107C10',
    sprite: {
      x: 5.6,
      y: 16.5,
      w: 4.6,
      h: 4.6,
      palette: {
        G: '#107C10',
        D: '#0B5E0B',
        W: '#FFFFFF',
      },
      grid: [
        '.DDDDDDDDDD.',
        'DGGGWWWWGGGD',
        'DGWGWWWWGWGD',
        'DWWGGWWGGWWD',
        'DWWWGGGGWWWD',
        'DWWWWGGWWWWD',
        'DWWWGGGGWWWD',
        'DWWGGWWGGWWD',
        'DWWGWWWWGWWD',
        'DGWGWWWWGWGD',
        'DGGGWWWWGGGD',
        '.DDDDDDDDDD.',
      ],
    },
  },

  'sticker-67': {
    label: 'Adesivo 67',
    swatch: '#2C98FF',
    sprite: {
      x: 12.1,
      y: 16.4,
      w: 5.8,
      h: 4.4,
      palette: {
        D: '#0B2A45',
        B: '#2C98FF',
        L: '#59B2FF',
        W: '#7A5337',
      },
      grid: [
        '....DDDDD..DDDDDDDD.',
        '..DDLLLLLDDLLLLLLLLD',
        '.DLLBBBBBD.DBBBBBBBBD',
        '.DBBDDDDD......DBBBD.',
        '.DBBLLLLBD....DBBBD..',
        '.DBBBDDBBD...DBBBD...',
        '.DBBBDDBBD..DBBBD....',
        '.DBBLLLLBD..DBBBD....',
        '..DBBBBBBD..DBBBD....',
        '...DDDDDD...DDDD.....',
      ],
    },
  },
};

/* ==========================================================================
4. DECORAÇÃO DE PAREDE (QUADROS DETALHADOS + O UM ANEL LV 20 + GUITARRA)
   ========================================================================== */

const ROOM_WALL_ARTS = {
  'art-minimal': {
    label: 'Quadro Minecraft',
    swatch: '#1B3B7A',
    sprite: {
      x: 30,
      y: 2.5,
      w: 11,
      h: 11,
      palette: {
        F: '#261C15',
        B: '#162F66',
        N: '#1E3F82',
        M: '#DCEBFF',
        W: '#FFFFFF',
        T: '#12241B',
        G: '#4C9A2A',
        L: '#6BB832',
        D: '#3B7D20',
        S: '#ECEAE0',
        C: '#C4C1B6',
        K: '#23201E',
        R: '#E82C1E',
        O: '#FF8C1A',
        Y: '#FFE838',
      },
      grid: [
        'FFFFFFFFFFFFFFFFFF',
        'FBBNNNBBBBRBBBRBBF',
        'FBNBBBBRBOYBBOYBFF',
        'FBMMMBBOYYWYOYYOBF',
        'FBMWWBBOYYSSOYOOBF',
        'FBMMMBROSSSSSSYOBF',
        'FBBBBBOSSSSSSSYOBF',
        'FTTBBROCSSSSCCYOBF',
        'FTTTTBOCCKKCKKCYBF',
        'FTTTTTRSKKKSKKCSBF',
        'FTTTTBBSCSCKSCSCBF',
        'FTTTBBSCSCCCSCSCBF',
        'FGGGLGGROSCSSCGGGF',
        'FLLGGGLOYWSCSCGGDF',
        'FGGDGGGOYWWCCCGGGF',
        'FGGGLGGOYWWGGLLGGF',
        'FDGGGGGROYGGGDGGDF',
        'FFFFFFFFFFFFFFFFFF',
      ],
    },
  },

  'art-castlevania': {
    label: 'Quadro Castlevania',
    swatch: '#243C5A',
    sprite: {
      x: 30,
      y: 2.5,
      w: 11,
      h: 11,
      palette: {
        F: '#1E1A22',
        N: '#0D1526',
        S: '#182845',
        M: '#8AB6CF',
        L: '#C4E2F2',
        W: '#EBF7FF',
        C: '#6E141C',
        R: '#A61E2A',
        K: '#14131A',
        P: '#DFD8D2',
        B: '#FF432E',
        O: '#FF9E6B',
      },
      grid: [
        'FFFFFFFFFFFFFFFFFF',
        'FNNNNMMMLLMMMNNNNF',
        'FNNMMLLWWWLCMMMNNF',
        'FNMLWWLLCLLCLWMLNF',
        'FNMLWKLLCRCCLWMLNF',
        'FNMLWLLCRRRCLWMLNF',
        'FNMLLCCRRRRCCKMLNF',
        'FNSMCCRRRRRCKKMSNF',
        'FNSKCCRRRRRCKKKKSF',
        'FNSKPPRRRRPKKKKKKF',
        'FNNKPPRKRRPKKKKKNF',
        'FNNKKPRKKPPBKKKKNF',
        'FNNKKKPKKOBBKKKKNF',
        'FNNNKKKOBBKKKKSNNF',
        'FNNNKKOBBKKKKSSNNF',
        'FNNNNKKKKKKKSSNNNF',
        'FNNNNNKKKKSSSNNNNF',
        'FFFFFFFFFFFFFFFFFF',
      ],
    },
  },

  'art-elden-ring': {
    label: 'Quadro Elden Ring',
    swatch: '#162C30',
    sprite: {
      x: 28.5,
      y: 3,
      w: 14,
      h: 10,
      palette: {
        F: '#211D18',
        D: '#091114',
        T: '#13262A',
        M: '#203E42',
        A: '#8F5614',
        G: '#E5A124',
        Y: '#FFE26A',
        W: '#FFF9D6',
        K: '#0B0D0E',
      },
      grid: [
        'FFFFFFFFFFFFFFFFFFFFFF',
        'FDDDDDDDAGYWGADDDDDDDF',
        'FDDDTTTTDDGYDDTTTTDDDF',
        'FDDTTMMMAAYWAAAMMMTTDF',
        'FDTTMMAGYGGWGGYGAMMTTF',
        'FDTTMAGWAAAGAAAGWAMTTF',
        'FDTMAGYAAYGWGYAAYGAMTF',
        'FDTMAGWAGWAAAWGAGWAMTF',
        'FDTMAGYAAYGWGYAAYGAMTF',
        'FDTTMAGWAAGWGAAGWAMTTF',
        'FDTTMMAGYGGWGGYGAMMTTF',
        'FDDTTMMAAAYWYAAAMMTTDF',
        'FDDDTTTTDDKKKDDTTTDDDF',
        'FDDDDDDTTKKKKKTTDDDDDF',
        'FDDDDDDKKKKKKKKKDDDDDF',
        'FFFFFFFFFFFFFFFFFFFFFF',
      ],
    },
  },

  'art-one-ring': {
    label: 'Quadro O Um Anel',
    swatch: '#D49A2A',
    sprite: {
      x: 28.5,
      y: 3,
      w: 14,
      h: 10,
      palette: {
        F: '#261A10',
        P: '#B8956A',
        M: '#99754D',
        D: '#6E4E2E',
        B: '#8C5E14',
        G: '#D49A2A',
        Y: '#FFE066',
        W: '#FFF7D1',
        R: '#FF6E1A',
      },
      grid: [
        'FFFFFFFFFFFFFFFFFFFFFF',
        'FPPMPPPMPPPPPPPMPPPMPF',
        'FPMMPPPPMMPPPPMMPPPMPF',
        'FPPPPPBBBBGGGBBBBPPPPF',
        'FPPPPBGYYWGGGWYYGBPPPF',
        'FPPPBGWBRRBBBRRBWGBPPF',
        'FPPPBGGBPPPPPPPBGGBPPF',
        'FPPPBGGBDDDDDDDBGGBPPF',
        'FPPPGGYGGYRYRYGGYGGPPF',
        'FPPPGRGYWRGYGRWYGRGPPF',
        'FPPPPBGGYRRWRRYGGBPPPF',
        'FPPPPPDBBGGGGGBBDPPPPF',
        'FPPPMPPPDDDDDDDDPPMPPF',
        'FPMMPPPPPMPPPPMMPPPMPF',
        'FPPPPMPPPPPMPPPPPPMPPF',
        'FFFFFFFFFFFFFFFFFFFFFF',
      ],
    },
  },

  'art-guitar': {
    label: 'Guitarra na parede',
    swatch: '#C24136',
    previewViewBox: '27 2 16 12',
    rects: [
      r(38, 4, 2, 1, '#26201D'),
      r(39, 3, 2, 2, '#D9B26F'),
      r(37, 5, 2, 1, '#5C3C26'),
      r(36, 6, 2, 1, '#5C3C26'),
      r(35, 7, 2, 1, '#5C3C26'),
      r(34, 8, 2, 1, '#5C3C26'),
      r(31, 8, 4, 4, '#C24136'),
      r(30, 9, 5, 3, '#C24136'),
      r(31, 12, 3, 1, '#9E2E26'),
      r(32, 9, 2, 2, '#FAF7F2'),
      r(31, 10, 1, 1, '#26201D'),
    ],
  },
};

/* ==========================================================================
5. LENÇÓIS DA CAMA (3 grátis + Planet Her em alta definição 32×12)
   ========================================================================== */

const PLANET_HER_SPRITE = {
  x: 4,
  y: 31,
  w: 16,
  h: 6,
  palette: {
    N: '#0E1236',
    I: '#1B235E',
    P: '#4E1F7D',
    V: '#7E2BB3',
    M: '#D13B9B',
    K: '#F578C6',
    B: '#1863A8',
    C: '#32B3DE',
    A: '#7BF5EC',
    G: '#FFE885',
    W: '#FFFFFF',
    S: '#090C24',
  },
  grid: [
    'NIIPPVVPPIIINNNBBBCCBBIIINNNWNNN',
    'IPPVVMMVVPPIIWBBBCCCAABBIIINNNNN',
    'IPVVMMKKMVPPIIBBCCAAACBBIINNPINN',
    'NPPVMMKKMVPPIBBCCAAAGCCBIINPPPIN',
    'NNPPVVMMVVPPBBCCAGGGKCCBINPPVVPN',
    'NWIPPVVVVPPPBBCAGGGGKKCBIWPVMMVN',
    'NIIIPPPPPIIIBBCAGGKKMMCBINPPVVPN',
    'NNNNIIPPIIINBBCAAKKMMVBINNNPPINN',
    'NNWNNIIIIINNBBCCAKKMVPPINNNNNWNN',
    'NNNNNNIIINNNIBBBCCPPVVPIINNNNNNN',
    'NNNNNNNNWNNNIIIBBPPPPPIIINNNNNNN',
    'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
  ],
};

const ROOM_SHEETS = {
  'sheet-blue': {
    label: 'Lençol azul',
    swatch: '#4A7BB5',
    base: '#4A7BB5',
    light: '#6C9BD1',
    dark: '#355A87',
  },
  'sheet-red': {
    label: 'Lençol vermelho',
    swatch: '#C24136',
    base: '#C24136',
    light: '#DE655B',
    dark: '#8F2B23',
  },
  'sheet-green': {
    label: 'Lençol verde',
    swatch: '#4E805D',
    base: '#4E805D',
    light: '#6FA37E',
    dark: '#365C41',
  },
  'sheet-planet-her': {
    label: 'Lençol Planet Her',
    swatch: '#7E2BB3',
    sprite: PLANET_HER_SPRITE,
  },
};

function buildSheetRects(sheetId) {
  const sheet = ROOM_SHEETS[sheetId] || ROOM_SHEETS['sheet-blue'];
  if (sheet.sprite) return [];
  return [
    r(4, 31, 16, 5, sheet.base),
    r(4, 31, 16, 1, sheet.light),
    r(4, 36, 16, 1, sheet.dark),
  ];
}

/* ==========================================================================
6. ESPAÇO DE DESCANSO (CAMA / SOFÁ / PUFF)
   ========================================================================== */

const ROOM_RESTS = {
  'rest-bed': {
    label: 'Cama clássica',
    swatch: '#8F6444',
    buildRects(sheetId) {
      return [
        r(2, 39, 19, 2, 'rgba(38, 32, 29, 0.16)'),
        r(2, 27, 2, 12, '#7A5337'),
        r(2, 27, 2, 1, '#9E7351'),
        r(4, 29, 16, 9, '#FAF7F2'),
        r(4, 29, 4, 2, '#EFE9DF'),
        r(5, 29, 2, 1, '#FFFFFF'),
        ...buildSheetRects(sheetId),
        r(4, 37, 16, 2, '#7A5337'),
        r(19, 36, 1, 3, '#5C3C26'),
      ];
    },
  },

  'rest-sofa': {
    label: 'Sofá aconchegante',
    swatch: '#6E7D6B',
    buildRects() {
      return [
        r(2, 39, 19, 2, 'rgba(38, 32, 29, 0.16)'),
        r(3, 27, 17, 6, '#5D6E5A'),
        r(4, 28, 7, 4, '#6E826B'),
        r(12, 28, 7, 4, '#6E826B'),
        r(2, 30, 2, 8, '#4F5E4D'),
        r(19, 30, 2, 8, '#4F5E4D'),
        r(4, 32, 15, 5, '#7E947B'),
        r(11, 32, 1, 5, '#5D6E5A'),
        r(3, 37, 17, 1, '#435041'),
        r(4, 38, 2, 1, '#5C3C26'),
        r(17, 38, 2, 1, '#5C3C26'),
      ];
    },
  },

  'rest-puff': {
    label: 'Puff gigante',
    swatch: '#C24136',
    buildRects() {
      return [
        r(4, 39, 14, 2, 'rgba(38, 32, 29, 0.16)'),
        r(7, 29, 8, 2, '#D95A4E'),
        r(5, 31, 12, 5, '#C24136'),
        r(4, 33, 14, 5, '#C24136'),
        r(6, 31, 4, 2, '#E07267'),
        r(5, 37, 12, 2, '#9E2E26'),
      ];
    },
  },
};

/* ==========================================================================
7. PELÚCIAS NA CAMA (múltipla escolha — podem aparecer juntas!)
   ========================================================================== */

const ROOM_PLUSHIES = {
  'plush-pikachu-garchomp': {
    label: 'Pikachu de Garchomp',
    swatch: '#57528A',
    previewViewBox: '3 22 10 10',
    rects: [
      r(5, 23, 1, 1, '#1F1A18'),
      r(5, 24, 1, 1, '#F2D04B'),
      r(9, 23, 1, 1, '#1F1A18'),
      r(9, 24, 1, 1, '#F2D04B'),
      r(6, 24, 3, 1, '#57528A'),
      r(4, 25, 1, 2, '#57528A'),
      r(10, 25, 1, 2, '#57528A'),
      r(5, 25, 5, 3, '#F2D04B'),
      r(6, 26, 1, 1, '#1F1A18'),
      r(8, 26, 1, 1, '#1F1A18'),
      r(5, 28, 5, 1, '#D9443A'),
      r(5, 29, 5, 2, '#57528A'),
      r(6, 29, 3, 2, '#E8A838'),
      r(4, 29, 1, 1, '#DCE2EC'),
      r(10, 29, 1, 1, '#DCE2EC'),
    ],
  },

  'plush-gengar': {
    label: 'Gengar',
    swatch: '#8B5EC4',
    previewViewBox: '11 22 10 10',
    rects: [
      r(13, 23, 1, 2, '#8B5EC4'),
      r(18, 23, 1, 2, '#8B5EC4'),
      r(15, 24, 2, 1, '#9E72D6'),
      r(13, 25, 6, 5, '#8B5EC4'),
      r(12, 27, 8, 2, '#7B4EB5'),
      r(14, 25, 4, 1, '#9E72D6'),
      r(14, 26, 1, 1, '#E03B3B'),
      r(17, 26, 1, 1, '#E03B3B'),
      r(14, 28, 4, 1, '#FAF7F2'),
      r(13, 30, 2, 1, '#6C42A3'),
      r(17, 30, 2, 1, '#6C42A3'),
    ],
  },

  'plush-pepper': {
    label: 'Pelúcia de Pimenta',
    swatch: '#D92D20',
    previewViewBox: '17 24 8 9',
    rects: [
      r(20, 25, 1, 1, '#3D8C40'),
      r(19, 26, 3, 1, '#4E9E52'),
      r(18, 27, 4, 2, '#D92D20'),
      r(19, 27, 1, 1, '#FF6B5C'),
      r(19, 29, 3, 2, '#C2271B'),
      r(20, 31, 2, 1, '#A11E14'),
      r(19, 28, 1, 1, '#1A1412'),
      r(21, 28, 1, 1, '#1A1412'),
    ],
  },

  'plush-sylveon': {
    label: 'Pelúcia Sylveon',
    swatch: '#F4A6C1',
    previewViewBox: '7 24 10 10',
    rects: [
      // Orelhas longas rosa com interior azul
      r(9, 25, 1, 2, '#F4A6C1'),
      r(10, 25, 1, 1, '#6CC4F2'),
      r(14, 25, 1, 2, '#F4A6C1'),
      r(13, 25, 1, 1, '#6CC4F2'),
      // Cabecinha branca + lacinho rosa
      r(10, 27, 4, 2, '#FFFFFF'),
      r(13, 26, 2, 1, '#F4A6C1'),
      // Olhinhos azuis
      r(10, 28, 1, 1, '#3EA8DE'),
      r(13, 28, 1, 1, '#3EA8DE'),
      // Fita lateral azul/rosa
      r(8, 28, 1, 2, '#FFFFFF'),
      r(8, 30, 1, 1, '#6CC4F2'),
      // Corpo e laço no peito
      r(10, 29, 4, 3, '#FFFFFF'),
      r(11, 29, 2, 1, '#F4A6C1'),
      r(10, 32, 1, 1, '#F4A6C1'),
      r(13, 32, 1, 1, '#F4A6C1'),
    ],
  },
};

/* ==========================================================================
8. SETUP DA MESA DE COMPUTADOR / PENTEADEIRA EM L
   ========================================================================== */

const ROOM_DESK_SETUPS = {
  'desk-empty': {
    label: 'Mesa vazia',
    swatch: '#B3855E',
    rects: [],
  },

  'desk-pc': {
    label: 'PC + Monitor',
    swatch: '#384654',
    previewViewBox: '50 21 20 13',
    rects: [
      r(53, 22, 9, 6, '#26201D'),
      r(54, 23, 7, 4, '#5E99C7'),
      r(55, 24, 3, 1, '#BCE0F7'),
      r(56, 28, 3, 1, '#3B4652'),
      r(55, 29, 5, 1, '#26201D'),
      r(53, 31, 6, 1, '#3B4652'),
      r(60, 31, 1, 1, '#FAF7F2'),
      r(63, 24, 4, 6, '#26201D'),
      r(64, 25, 1, 4, '#4AE0D8'),
      r(66, 25, 1, 1, '#C24136'),
    ],
  },

  'desk-pc-switch': {
    label: 'PC + Nintendo Switch',
    swatch: '#E03B3B',
    previewViewBox: '50 21 20 13',
    rects: [
      r(52, 22, 8, 6, '#26201D'),
      r(53, 23, 6, 4, '#5E99C7'),
      r(54, 24, 3, 1, '#BCE0F7'),
      r(55, 28, 2, 2, '#26201D'),
      r(52, 31, 5, 1, '#3B4652'),
      r(61, 27, 1, 3, '#1CA3EC'),
      r(62, 27, 2, 3, '#26201D'),
      r(64, 27, 1, 3, '#E8433E'),
      r(62, 29, 2, 1, '#4A4644'),
      r(65, 25, 3, 5, '#26201D'),
      r(66, 26, 1, 3, '#D946A8'),
    ],
  },

  'desk-diary': {
    label: 'Diário',
    swatch: '#C24136',
    previewViewBox: '50 26 20 8',
    rects: [
      r(55, 28, 6, 3, '#C24136'),
      r(56, 28, 4, 1, '#E06B60'),
      r(55, 31, 6, 1, '#F5EFE6'),
      r(59, 29, 1, 2, '#E8C538'),
    ],
  },

  'desk-notebook': {
    label: 'Notebook',
    swatch: '#4A5568',
    previewViewBox: '50 22 20 12',
    rects: [
      r(54, 24, 10, 6, '#2D3748'),
      r(55, 25, 8, 4, '#90CDF4'),
      r(56, 26, 3, 1, '#EBF8FF'),
      r(52, 30, 14, 2, '#4A5568'),
      r(54, 30, 10, 1, '#A0AEC0'),
    ],
  },

  // Upgrade exclusivo do código "leleca": Mesa/Penteadeira em L com espelho, maquiagem, diário e notebook
  'desk-vanity-l': {
    label: 'Penteadeira em L (leleca)',
    swatch: '#F4C2D7',
    previewViewBox: '45 19 26 22',
    rects: [
      // Extensão em L da mesa
      r(46, 31, 6, 2, '#B3855E'),
      r(46, 33, 6, 6, '#7A5337'),
      // Espelho iluminado na parede/fundo
      r(53, 20, 8, 9, '#E2C99A'),
      r(54, 21, 6, 7, '#E6F4FA'),
      r(55, 22, 2, 4, '#FFFFFF'),
      r(52, 21, 1, 1, '#FFF5B8'),
      r(61, 21, 1, 1, '#FFF5B8'),
      r(52, 26, 1, 1, '#FFF5B8'),
      r(61, 26, 1, 1, '#FFF5B8'),
      // Coisinhas de maquiagem
      r(53, 29, 1, 2, '#D9468F'), // batom
      r(55, 29, 2, 2, '#F4A6C1'), // paleta
      r(58, 29, 1, 2, '#E8C538'), // pincel/frasco
      // Notebook aberto
      r(61, 25, 6, 5, '#2D3748'),
      r(62, 26, 4, 3, '#90CDF4'),
      r(60, 30, 8, 1, '#4A5568'),
      // Diário na lateral em L
      r(47, 29, 4, 2, '#C24136'),
      r(48, 30, 2, 1, '#F5EFE6'),
      r(49, 29, 1, 1, '#E8C538'),
    ],
  },
};

/* ==========================================================================
9. TAPETES E EXTRAS DE CHÃO (HALTERES)
   ========================================================================== */

const ROOM_RUGS = {
  'rug-none': {
    label: 'Sem tapete',
    swatch: '#DFD2C0',
    rects: [],
  },

  'rug-cream': {
    label: 'Tapete creme',
    swatch: '#FAF7F2',
    previewViewBox: '21 34 29 10',
    rects: [
      r(23, 36, 25, 6, '#FAF7F2'),
      r(24, 37, 23, 4, '#EFE7DB'),
      r(22, 37, 1, 4, '#DFD4C6'),
      r(48, 37, 1, 4, '#DFD4C6'),
    ],
  },

  'rug-terracotta': {
    label: 'Tapete terracota',
    swatch: '#C24136',
    previewViewBox: '21 34 29 10',
    rects: [
      r(23, 36, 25, 6, '#C24136'),
      r(25, 37, 21, 4, '#D96459'),
      r(27, 38, 17, 2, '#E9C4B8'),
      r(22, 37, 1, 4, '#FAF7F2'),
      r(48, 37, 1, 4, '#FAF7F2'),
    ],
  },

  'rug-checker': {
    label: 'Tapete xadrez',
    swatch: '#3B4652',
    previewViewBox: '21 34 29 10',
    rects: [
      r(23, 36, 25, 6, '#FAF7F2'),
      r(23, 36, 5, 2, '#3B4652'),
      r(33, 36, 5, 2, '#3B4652'),
      r(43, 36, 5, 2, '#3B4652'),
      r(28, 38, 5, 2, '#3B4652'),
      r(38, 38, 5, 2, '#3B4652'),
      r(23, 40, 5, 2, '#3B4652'),
      r(33, 40, 5, 2, '#3B4652'),
      r(43, 40, 5, 2, '#3B4652'),
    ],
  },
};

const ROOM_FLOOR_EXTRAS = {
  'extra-dumbbells': {
    label: 'Halteres de academia',
    swatch: '#3B4652',
    previewViewBox: '4 38 14 6',
    rects: [
      r(6, 42, 10, 1, 'rgba(38, 32, 29, 0.18)'),
      r(6, 40, 1, 2, '#26201D'),
      r(7, 41, 2, 1, '#9E9A96'),
      r(9, 40, 1, 2, '#26201D'),
      r(11, 40, 1, 2, '#26201D'),
      r(12, 41, 2, 1, '#9E9A96'),
      r(14, 40, 1, 2, '#26201D'),
    ],
  },
};

/* ==========================================================================
   CATÁLOGO VISUAL EXPORTADO
   ========================================================================== */

const ROOM_LAYERS_BY_NAME = {
  roomWall: ROOM_WALLS,
  roomRest: ROOM_RESTS,
  roomSheet: ROOM_SHEETS,
  roomWallArt: ROOM_WALL_ARTS,
  roomDeskSetup: ROOM_DESK_SETUPS,
  roomRug: ROOM_RUGS,
  roomFloorExtra: ROOM_FLOOR_EXTRAS,
  roomPlushie: ROOM_PLUSHIES,
  roomSticker: ROOM_STICKERS,
};

export const ROOM_ASSETS = Object.freeze(
  Object.fromEntries(
    Object.entries(ROOM_LAYERS_BY_NAME).map(([layer, bucket]) => [
      layer,
      Object.fromEntries(
        Object.entries(bucket).map(([id, data]) => [
          id,
          { id, layer, label: data.label, swatch: data.swatch },
        ]),
      ),
    ]),
  ),
);

export function resolveRoom(room = {}) {
  const source = room && typeof room === 'object' ? room : {};
  const pick = (layer) => {
    if (layer === 'roomFloorExtra' && source[layer] === null) return null;
    const candidate = source[layer];
    if (typeof candidate === 'string' && candidate in ROOM_LAYERS_BY_NAME[layer]) {
      return candidate;
    }
    return DEFAULT_ROOM[layer];
  };

  const plushies = Array.isArray(source.plushies)
    ? [...new Set(source.plushies.filter((id) => id in ROOM_PLUSHIES))]
    : [];

  const stickers = Array.isArray(source.stickers)
    ? [...new Set(source.stickers.filter((id) => id in ROOM_STICKERS))]
    : [];

  return {
    roomWall: pick('roomWall'),
    roomRest: pick('roomRest'),
    roomSheet: pick('roomSheet'),
    roomWallArt: pick('roomWallArt'),
    roomDeskSetup: pick('roomDeskSetup'),
    roomRug: pick('roomRug'),
    roomFloorExtra: pick('roomFloorExtra'),
    plushies,
    stickers,
  };
}

function appendSpriteToGroup(group, sprite) {
  if (!sprite) return;
  group.appendChild(
    createSpriteSvg(sprite.grid, sprite.palette, {
      x: sprite.x,
      y: sprite.y,
      width: sprite.w,
      height: sprite.h,
    }),
  );
}

/**
 * Gera o SVG 72×44 completo do Quarto com o avatar (e mascote) dentro dele.
 */
export function createRoomSvg(room = {}, equipped = {}, options = {}) {
  const current = resolveRoom(room);
  const showAvatar = options.showAvatar !== false;

  const svg = createSvgElement('svg', {
    viewBox: `0 0 ${ROOM_WIDTH} ${ROOM_HEIGHT}`,
    'shape-rendering': 'crispEdges',
    role: 'img',
    'aria-label': options.ariaLabel || 'Seu quarto em pixel art no VetorCloud',
    class: options.className ? `pixel-art ${options.className}` : 'pixel-art',
  });

  const addGroup = (name, rects = []) => {
    const group = createSvgElement('g', { 'data-room-layer': name });
    appendRects(group, rects);
    svg.appendChild(group);
    return group;
  };

  addGroup('wall', ROOM_WALLS[current.roomWall]?.rects ?? []);

  addGroup('wardrobe', WARDROBE_BASE_RECTS);
  const stickersGroup = addGroup('stickers');
  for (const stickerId of current.stickers) {
    const st = ROOM_STICKERS[stickerId];
    if (st?.sprite) {
      appendSpriteToGroup(stickersGroup, st.sprite);
    } else if (st?.rects) {
      appendRects(stickersGroup, st.rects);
    }
  }

  const wallArtDef = ROOM_WALL_ARTS[current.roomWallArt];
  const wallArtGroup = addGroup('wallArt', wallArtDef?.rects ?? []);
  if (wallArtDef?.sprite) {
    appendSpriteToGroup(wallArtGroup, wallArtDef.sprite);
  }

  addGroup('bookshelf', BOOKSHELF_BASE_RECTS);

  addGroup('rug', ROOM_RUGS[current.roomRug]?.rects ?? []);

  const restDef = ROOM_RESTS[current.roomRest] || ROOM_RESTS['rest-bed'];
  const restGroup = addGroup('rest', restDef.buildRects(current.roomSheet));
  if (current.roomRest === 'rest-bed') {
    const sheetDef = ROOM_SHEETS[current.roomSheet];
    if (sheetDef?.sprite) {
      appendSpriteToGroup(restGroup, sheetDef.sprite);
    }
  }

  const plushRects = current.plushies.flatMap((id) => ROOM_PLUSHIES[id]?.rects ?? []);
  addGroup('plushies', plushRects);

  addGroup('desk', DESK_BASE_RECTS);
  addGroup('deskSetup', ROOM_DESK_SETUPS[current.roomDeskSetup]?.rects ?? []);

  addGroup(
    'floorExtra',
    current.roomFloorExtra ? (ROOM_FLOOR_EXTRAS[current.roomFloorExtra]?.rects ?? []) : [],
  );

  if (showAvatar) {
    const avatarSvg = createAvatarSvg(equipped);
    const bgGroup = avatarSvg.querySelector('[data-layer="background"]');
    if (bgGroup) bgGroup.remove();

    const avatarWrapper = createSvgElement('g', {
      'data-room-layer': 'avatar',
      transform: 'translate(20, 12)',
    });

    appendRects(avatarWrapper, [r(10, 29, 12, 1, 'rgba(38, 32, 29, 0.18)')]);

    while (avatarSvg.firstChild) {
      avatarWrapper.appendChild(avatarSvg.firstChild);
    }
    svg.appendChild(avatarWrapper);
  }

  return svg;
}

export function renderRoom(target, room = {}, equipped = {}, options = {}) {
  const container = typeof target === 'string' ? document.querySelector(target) : target;
  if (!container) return null;

  const svg = createRoomSvg(room, equipped, options);
  container.replaceChildren(svg);
  return svg;
}

/**
 * Gera miniaturas SVG limpas de cada item do Quarto (e da pegadinha do Xbox One).
 */
export function createRoomItemPreviewSvg(layer, itemId, options = {}) {
  const className = options.className ? `pixel-art ${options.className}` : 'pixel-art';
  const makeSvg = (viewBox) =>
    createSvgElement('svg', {
      viewBox,
      'shape-rendering': 'crispEdges',
      'aria-hidden': 'true',
      class: className,
    });

  if (itemId === 'prank-xbox-one') {
    const svg = makeSvg('0 0 16 12');
    appendRects(svg, [
      r(1, 4, 14, 5, '#1F1E1E'),
      r(1, 4, 7, 2, '#302E2E'),
      r(8, 4, 7, 2, '#171616'),
      r(2, 6, 6, 1, '#3B3939'),
      r(12, 6, 1, 1, '#FAF7F2'),
      r(1, 9, 14, 1, '#107C10'),
    ]);
    return svg;
  }

  const bucket = ROOM_LAYERS_BY_NAME[layer];
  const item = bucket?.[itemId];
  if (!item) return null;

  if (item.sprite) {
    return createSpriteSvg(item.sprite.grid, item.sprite.palette, {
      'aria-hidden': 'true',
      class: className,
    });
  }

  if (layer === 'roomWall') {
    const svg = makeSvg('0 0 72 44');
    appendRects(svg, item.rects);
    return svg;
  }

  if (layer === 'roomRest') {
    const svg = makeSvg('1 25 21 17');
    appendRects(svg, item.buildRects(options.roomSheet || 'sheet-blue'));
    if (itemId === 'rest-bed') {
      const sheetDef = ROOM_SHEETS[options.roomSheet];
      if (sheetDef?.sprite) {
        appendSpriteToGroup(svg, sheetDef.sprite);
      }
    }
    return svg;
  }

  if (layer === 'roomSheet') {
    const svg = makeSvg('3 30 18 8');
    appendRects(svg, buildSheetRects(itemId));
    return svg;
  }

  if (layer === 'roomDeskSetup') {
    const svg = makeSvg(item.previewViewBox || '50 22 20 18');
    appendRects(svg, DESK_BASE_RECTS);
    appendRects(svg, item.rects);
    return svg;
  }

  if (item.previewViewBox) {
    const svg = makeSvg(item.previewViewBox);
    appendRects(svg, item.rects);
    return svg;
  }

  return null;
}
import React, { createContext, useContext } from 'react';

export type GameStyleId =
  | 'classic-walnut'
  | 'tournament-emerald'
  | 'obsidian-slate'
  | 'imperial-burgundy'
  | 'nordic-marble'
  | 'midnight-amethyst';

export interface GameStyleConfig {
  id: GameStyleId;
  name: string;
  subtitle: string;
  isLight: boolean;
  ui: {
    bg: string;
    headerBg: string;
    surface: string;
    surfaceAlt: string;
    surface2: string;
    surfaceHover: string;
    border: string;
    borderSubtle: string;
    borderStrong: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    textDim: string;
    accent: string;
    accentHover: string;
    accentFg: string;
    accentSoft: string;
    dangerBg: string;
    dangerHover: string;
    dangerText: string;
    dangerBorder: string;
    successBg: string;
    successText: string;
    successBorder: string;
    scrollThumb: string;
  };
  board: {
    light: string;
    dark: string;
    coordLight: string;
    coordDark: string;
    selectedLight: string;
    selectedDark: string;
    lastLight: string;
    lastDark: string;
  };
  pieces: {
    whiteTop: string;
    whiteMid: string;
    whiteBot: string;
    whiteBase0: string;
    whiteBase1: string;
    whiteBase2: string;
    whiteBase3: string;
    whiteStroke: string;
    whiteDetail: string;
    whiteGrain: string;
    blackTop: string;
    blackMid: string;
    blackBot: string;
    blackBase0: string;
    blackBase1: string;
    blackBase2: string;
    blackBase3: string;
    blackStroke: string;
    blackDetail: string;
    blackHighlight: string;
    blackGrain: string;
  };
}

export const DEFAULT_GAME_STYLE_ID: GameStyleId = 'classic-walnut';

export const GAME_STYLES: Record<GameStyleId, GameStyleConfig> = {
  'classic-walnut': {
    id: 'classic-walnut',
    name: 'Clásico Nogal',
    subtitle: 'Estilo original en obsidiana, madera de nogal y oro cálido',
    isLight: false,
    ui: {
      bg: '#121316',
      headerBg: 'rgba(18, 19, 22, 0.95)',
      surface: '#1A1C20',
      surfaceAlt: '#14161A',
      surface2: '#252830',
      surfaceHover: '#2F333D',
      border: 'rgba(255, 255, 255, 0.1)',
      borderSubtle: 'rgba(255, 255, 255, 0.06)',
      borderStrong: 'rgba(255, 255, 255, 0.2)',
      text: '#F2EFE9',
      textSecondary: '#D4D4D8',
      textMuted: '#A1A1AA',
      textDim: '#71717A',
      accent: '#D4A853',
      accentHover: '#E0B96B',
      accentFg: '#121316',
      accentSoft: 'rgba(212, 168, 83, 0.14)',
      dangerBg: '#2A1B1E',
      dangerHover: '#3A2226',
      dangerText: '#FCA5A5',
      dangerBorder: 'rgba(239, 68, 68, 0.3)',
      successBg: '#15241E',
      successText: '#6EE7B7',
      successBorder: 'rgba(16, 185, 129, 0.35)',
      scrollThumb: 'rgba(255, 255, 255, 0.14)',
    },
    board: {
      light: '#EAE0D0',
      dark: '#7A5B45',
      coordLight: '#6A4E3A',
      coordDark: '#EAE0D0',
      selectedLight: '#F3D678',
      selectedDark: '#B89738',
      lastLight: '#E6D693',
      lastDark: '#9E8547',
    },
    pieces: {
      whiteTop: '#FFFDF8',
      whiteMid: '#F1E5CC',
      whiteBot: '#CBB792',
      whiteBase0: '#D7C4A2',
      whiteBase1: '#FBF5E8',
      whiteBase2: '#E6D6B7',
      whiteBase3: '#B9A37C',
      whiteStroke: '#241D17',
      whiteDetail: '#7A6449',
      whiteGrain: 'rgba(130, 102, 68, 0.22)',
      blackTop: '#524B44',
      blackMid: '#272320',
      blackBot: '#12100F',
      blackBase0: '#181513',
      blackBase1: '#4A433D',
      blackBase2: '#26221F',
      blackBase3: '#100E0D',
      blackStroke: '#12100E',
      blackDetail: '#D5C9B4',
      blackHighlight: '#E7DEC9',
      blackGrain: 'rgba(225, 212, 188, 0.14)',
    },
  },
  'tournament-emerald': {
    id: 'tournament-emerald',
    name: 'Torneo Club',
    subtitle: 'Tapete verde campeonato con piezas en boj y grafito',
    isLight: false,
    ui: {
      bg: '#0D1512',
      headerBg: 'rgba(13, 21, 18, 0.95)',
      surface: '#14211B',
      surfaceAlt: '#0F1A15',
      surface2: '#1D2F27',
      surfaceHover: '#273E34',
      border: 'rgba(226, 240, 232, 0.11)',
      borderSubtle: 'rgba(226, 240, 232, 0.06)',
      borderStrong: 'rgba(226, 240, 232, 0.22)',
      text: '#EEF5F0',
      textSecondary: '#C9DDD1',
      textMuted: '#92AFA0',
      textDim: '#648173',
      accent: '#34D399',
      accentHover: '#6EE7B7',
      accentFg: '#061A11',
      accentSoft: 'rgba(52, 211, 153, 0.14)',
      dangerBg: '#2C191C',
      dangerHover: '#3B2125',
      dangerText: '#FCA5A5',
      dangerBorder: 'rgba(239, 68, 68, 0.32)',
      successBg: '#122B21',
      successText: '#6EE7B7',
      successBorder: 'rgba(52, 211, 153, 0.36)',
      scrollThumb: 'rgba(226, 240, 232, 0.16)',
    },
    board: {
      light: '#EDEED1',
      dark: '#4F7754',
      coordLight: '#3E6143',
      coordDark: '#EDEED1',
      selectedLight: '#F7E98A',
      selectedDark: '#9FB84E',
      lastLight: '#E2EB97',
      lastDark: '#6F9557',
    },
    pieces: {
      whiteTop: '#FFFDF3',
      whiteMid: '#EFE6C4',
      whiteBot: '#C4B381',
      whiteBase0: '#D2C294',
      whiteBase1: '#FCF7E1',
      whiteBase2: '#E4D8AE',
      whiteBase3: '#B19F6D',
      whiteStroke: '#1D261E',
      whiteDetail: '#686E4E',
      whiteGrain: 'rgba(110, 108, 66, 0.22)',
      blackTop: '#454E48',
      blackMid: '#232B26',
      blackBot: '#101612',
      blackBase0: '#141B17',
      blackBase1: '#3D4740',
      blackBase2: '#222A25',
      blackBase3: '#0D120F',
      blackStroke: '#0D120F',
      blackDetail: '#D4DDD0',
      blackHighlight: '#E6EFE2',
      blackGrain: 'rgba(212, 224, 210, 0.14)',
    },
  },
  'obsidian-slate': {
    id: 'obsidian-slate',
    name: 'Pizarra Nórdica',
    subtitle: 'Acero nocturno, cuadros pizarra y piezas en perla fría',
    isLight: false,
    ui: {
      bg: '#0E131A',
      headerBg: 'rgba(14, 19, 26, 0.95)',
      surface: '#161D28',
      surfaceAlt: '#111720',
      surface2: '#202A38',
      surfaceHover: '#2B384A',
      border: 'rgba(226, 232, 240, 0.11)',
      borderSubtle: 'rgba(226, 232, 240, 0.06)',
      borderStrong: 'rgba(226, 232, 240, 0.22)',
      text: '#F1F5F9',
      textSecondary: '#CBD5E1',
      textMuted: '#94A3B8',
      textDim: '#64748B',
      accent: '#60A5FA',
      accentHover: '#93C5FD',
      accentFg: '#081426',
      accentSoft: 'rgba(96, 165, 250, 0.14)',
      dangerBg: '#2B1920',
      dangerHover: '#3A212B',
      dangerText: '#FCA5A5',
      dangerBorder: 'rgba(239, 68, 68, 0.32)',
      successBg: '#122625',
      successText: '#6EE7B7',
      successBorder: 'rgba(16, 185, 129, 0.35)',
      scrollThumb: 'rgba(226, 232, 240, 0.16)',
    },
    board: {
      light: '#D8DEE6',
      dark: '#465468',
      coordLight: '#344154',
      coordDark: '#E5E9F0',
      selectedLight: '#BFDBFE',
      selectedDark: '#5E83B5',
      lastLight: '#C8D8EC',
      lastDark: '#526C8E',
    },
    pieces: {
      whiteTop: '#F8FAFC',
      whiteMid: '#DCE3EC',
      whiteBot: '#A9B7C9',
      whiteBase0: '#BAC6D6',
      whiteBase1: '#F1F5F9',
      whiteBase2: '#D0D9E4',
      whiteBase3: '#95A5B8',
      whiteStroke: '#1A2230',
      whiteDetail: '#5B6B82',
      whiteGrain: 'rgba(71, 85, 105, 0.2)',
      blackTop: '#475263',
      blackMid: '#222934',
      blackBot: '#0E1219',
      blackBase0: '#131922',
      blackBase1: '#3F4A5C',
      blackBase2: '#202733',
      blackBase3: '#0C1016',
      blackStroke: '#0B0E14',
      blackDetail: '#CBD5E1',
      blackHighlight: '#E2E8F0',
      blackGrain: 'rgba(203, 213, 225, 0.14)',
    },
  },
  'imperial-burgundy': {
    id: 'imperial-burgundy',
    name: 'Salón Imperial',
    subtitle: 'Caoba palisandro, burdeos aterciopelado y latón antiguo',
    isLight: false,
    ui: {
      bg: '#171012',
      headerBg: 'rgba(23, 16, 18, 0.95)',
      surface: '#22171A',
      surfaceAlt: '#1B1215',
      surface2: '#312126',
      surfaceHover: '#402B31',
      border: 'rgba(245, 232, 224, 0.11)',
      borderSubtle: 'rgba(245, 232, 224, 0.06)',
      borderStrong: 'rgba(245, 232, 224, 0.22)',
      text: '#F7EFEA',
      textSecondary: '#DFCFC9',
      textMuted: '#B89F98',
      textDim: '#846D67',
      accent: '#E2A856',
      accentHover: '#EDC078',
      accentFg: '#1A100D',
      accentSoft: 'rgba(226, 168, 86, 0.14)',
      dangerBg: '#34191D',
      dangerHover: '#462127',
      dangerText: '#FDA4AF',
      dangerBorder: 'rgba(244, 63, 94, 0.34)',
      successBg: '#162820',
      successText: '#6EE7B7',
      successBorder: 'rgba(16, 185, 129, 0.35)',
      scrollThumb: 'rgba(245, 232, 224, 0.16)',
    },
    board: {
      light: '#F0DEC8',
      dark: '#7C3A36',
      coordLight: '#632B28',
      coordDark: '#F0DEC8',
      selectedLight: '#F7D77B',
      selectedDark: '#B57C40',
      lastLight: '#EAD1A2',
      lastDark: '#94543F',
    },
    pieces: {
      whiteTop: '#FFFBF2',
      whiteMid: '#EFE0C6',
      whiteBot: '#C9B18A',
      whiteBase0: '#D6C09C',
      whiteBase1: '#FBF3E4',
      whiteBase2: '#E5D1B0',
      whiteBase3: '#B59B72',
      whiteStroke: '#2A1414',
      whiteDetail: '#7D5444',
      whiteGrain: 'rgba(125, 74, 58, 0.22)',
      blackTop: '#633432',
      blackMid: '#381B1B',
      blackBot: '#1A0C0C',
      blackBase0: '#211010',
      blackBase1: '#592E2C',
      blackBase2: '#331818',
      blackBase3: '#160A0A',
      blackStroke: '#140808',
      blackDetail: '#E5CFAF',
      blackHighlight: '#F2DFC2',
      blackGrain: 'rgba(232, 206, 174, 0.14)',
    },
  },
  'nordic-marble': {
    id: 'nordic-marble',
    name: 'Mármol de Día',
    subtitle: 'Alabastro luminoso, piedra mineral y bronce sobre lienzo claro',
    isLight: true,
    ui: {
      bg: '#F3EFE6',
      headerBg: 'rgba(243, 239, 230, 0.95)',
      surface: '#FFFFFF',
      surfaceAlt: '#ECE7DC',
      surface2: '#E3DDD0',
      surfaceHover: '#D7CFC0',
      border: 'rgba(28, 25, 23, 0.12)',
      borderSubtle: 'rgba(28, 25, 23, 0.08)',
      borderStrong: 'rgba(28, 25, 23, 0.24)',
      text: '#1C1917',
      textSecondary: '#44403C',
      textMuted: '#57534E',
      textDim: '#78716C',
      accent: '#8C5A2B',
      accentHover: '#744921',
      accentFg: '#FFFDF9',
      accentSoft: 'rgba(140, 90, 43, 0.12)',
      dangerBg: '#FEE2E2',
      dangerHover: '#FECACA',
      dangerText: '#B91C1C',
      dangerBorder: 'rgba(185, 28, 28, 0.28)',
      successBg: '#DCFCE7',
      successText: '#15803D',
      successBorder: 'rgba(21, 128, 61, 0.28)',
      scrollThumb: 'rgba(28, 25, 23, 0.22)',
    },
    board: {
      light: '#FAF7F0',
      dark: '#8D8273',
      coordLight: '#6E6356',
      coordDark: '#FAF7F0',
      selectedLight: '#F3DF98',
      selectedDark: '#C1A452',
      lastLight: '#EDE4B4',
      lastDark: '#A39463',
    },
    pieces: {
      whiteTop: '#FFFFFF',
      whiteMid: '#ECE6DA',
      whiteBot: '#C9BFB0',
      whiteBase0: '#D4CCC0',
      whiteBase1: '#FAF7F2',
      whiteBase2: '#E3DDD2',
      whiteBase3: '#B4AA9B',
      whiteStroke: '#292524',
      whiteDetail: '#78716C',
      whiteGrain: 'rgba(120, 113, 108, 0.22)',
      blackTop: '#4A4642',
      blackMid: '#262422',
      blackBot: '#121110',
      blackBase0: '#1A1817',
      blackBase1: '#423E3B',
      blackBase2: '#242220',
      blackBase3: '#100F0E',
      blackStroke: '#0C0A09',
      blackDetail: '#D6D3D1',
      blackHighlight: '#E7E5E4',
      blackGrain: 'rgba(214, 211, 209, 0.16)',
    },
  },
  'midnight-amethyst': {
    id: 'midnight-amethyst',
    name: 'Noche Real',
    subtitle: 'Índigo profundo, amatista discreta y reflejos champán',
    isLight: false,
    ui: {
      bg: '#12111A',
      headerBg: 'rgba(18, 17, 26, 0.95)',
      surface: '#1B1927',
      surfaceAlt: '#15141F',
      surface2: '#272438',
      surfaceHover: '#332F49',
      border: 'rgba(232, 228, 245, 0.11)',
      borderSubtle: 'rgba(232, 228, 245, 0.06)',
      borderStrong: 'rgba(232, 228, 245, 0.22)',
      text: '#F2F0F7',
      textSecondary: '#D1CDE0',
      textMuted: '#9E99B5',
      textDim: '#716C8A',
      accent: '#EAB308',
      accentHover: '#FACC15',
      accentFg: '#141118',
      accentSoft: 'rgba(234, 179, 8, 0.14)',
      dangerBg: '#2E1A22',
      dangerHover: '#3E222E',
      dangerText: '#FDA4AF',
      dangerBorder: 'rgba(244, 63, 94, 0.32)',
      successBg: '#162622',
      successText: '#6EE7B7',
      successBorder: 'rgba(16, 185, 129, 0.35)',
      scrollThumb: 'rgba(232, 228, 245, 0.16)',
    },
    board: {
      light: '#E8E4F0',
      dark: '#534B74',
      coordLight: '#40395C',
      coordDark: '#EDEBF5',
      selectedLight: '#FDE68A',
      selectedDark: '#9B864E',
      lastLight: '#DCD8EC',
      lastDark: '#6A618D',
    },
    pieces: {
      whiteTop: '#FCFBFD',
      whiteMid: '#E6E2EE',
      whiteBot: '#B9B2CA',
      whiteBase0: '#C6BFD5',
      whiteBase1: '#F7F5FA',
      whiteBase2: '#DDD8E8',
      whiteBase3: '#A39BB8',
      whiteStroke: '#1D1A2B',
      whiteDetail: '#686085',
      whiteGrain: 'rgba(104, 96, 133, 0.2)',
      blackTop: '#4B4563',
      blackMid: '#252233',
      blackBot: '#110F1A',
      blackBase0: '#161421',
      blackBase1: '#423D57',
      blackBase2: '#232030',
      blackBase3: '#0E0D16',
      blackStroke: '#0C0B12',
      blackDetail: '#D8D3E6',
      blackHighlight: '#EAE6F5',
      blackGrain: 'rgba(216, 211, 230, 0.15)',
    },
  },
};

export const GAME_STYLE_LIST: GameStyleConfig[] = [
  GAME_STYLES['classic-walnut'],
  GAME_STYLES['tournament-emerald'],
  GAME_STYLES['obsidian-slate'],
  GAME_STYLES['imperial-burgundy'],
  GAME_STYLES['nordic-marble'],
  GAME_STYLES['midnight-amethyst'],
];

const STORAGE_STYLE_CURRENT = 'gm_chess_game_style';
const STORAGE_STYLE_PREV = 'gm_chess_prev_game_style';
const STORAGE_LEGACY_BOARD_THEME = 'gm_chess_board_theme';

export function isValidGameStyleId(value: unknown): value is GameStyleId {
  return typeof value === 'string' && value in GAME_STYLES;
}

export function loadSavedGameStyles(): {
  current: GameStyleId;
  previous: GameStyleId | null;
} {
  let current: GameStyleId = DEFAULT_GAME_STYLE_ID;
  const rawCurrent = localStorage.getItem(STORAGE_STYLE_CURRENT);
  if (isValidGameStyleId(rawCurrent)) {
    current = rawCurrent;
  } else {
    const legacy = localStorage.getItem(STORAGE_LEGACY_BOARD_THEME);
    if (legacy === 'tournament') current = 'tournament-emerald';
    else if (legacy === 'obsidian') current = 'obsidian-slate';
    else if (legacy === 'walnut') current = 'classic-walnut';
  }

  const rawPrev = localStorage.getItem(STORAGE_STYLE_PREV);
  const previous = isValidGameStyleId(rawPrev) && rawPrev !== current ? rawPrev : null;

  return { current, previous };
}

export function persistGameStylesLocally(current: GameStyleId, previous: GameStyleId | null): void {
  try {
    localStorage.setItem(STORAGE_STYLE_CURRENT, current);
    if (previous) {
      localStorage.setItem(STORAGE_STYLE_PREV, previous);
    } else {
      localStorage.removeItem(STORAGE_STYLE_PREV);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function applyGameStyleToDocument(styleId: GameStyleId): void {
  const cfg = GAME_STYLES[styleId] || GAME_STYLES[DEFAULT_GAME_STYLE_ID];
  const root = document.documentElement;
  root.setAttribute('data-game-style', cfg.id);
  if (cfg.isLight) {
    root.classList.remove('dark');
  } else {
    root.classList.add('dark');
  }

  const u = cfg.ui;
  root.style.setProperty('--gm-bg', u.bg);
  root.style.setProperty('--gm-header-bg', u.headerBg);
  root.style.setProperty('--gm-surface', u.surface);
  root.style.setProperty('--gm-surface-alt', u.surfaceAlt);
  root.style.setProperty('--gm-surface-2', u.surface2);
  root.style.setProperty('--gm-surface-hover', u.surfaceHover);
  root.style.setProperty('--gm-border', u.border);
  root.style.setProperty('--gm-border-subtle', u.borderSubtle);
  root.style.setProperty('--gm-border-strong', u.borderStrong);
  root.style.setProperty('--gm-text', u.text);
  root.style.setProperty('--gm-text-secondary', u.textSecondary);
  root.style.setProperty('--gm-text-muted', u.textMuted);
  root.style.setProperty('--gm-text-dim', u.textDim);
  root.style.setProperty('--gm-accent', u.accent);
  root.style.setProperty('--gm-accent-hover', u.accentHover);
  root.style.setProperty('--gm-accent-fg', u.accentFg);
  root.style.setProperty('--gm-accent-soft', u.accentSoft);
  root.style.setProperty('--gm-danger-bg', u.dangerBg);
  root.style.setProperty('--gm-danger-hover', u.dangerHover);
  root.style.setProperty('--gm-danger-text', u.dangerText);
  root.style.setProperty('--gm-danger-border', u.dangerBorder);
  root.style.setProperty('--gm-success-bg', u.successBg);
  root.style.setProperty('--gm-success-text', u.successText);
  root.style.setProperty('--gm-success-border', u.successBorder);
  root.style.setProperty('--gm-scroll-thumb', u.scrollThumb);
}

export const GameStyleContext = createContext<GameStyleId>(DEFAULT_GAME_STYLE_ID);

export function useGameStyle(): GameStyleId {
  return useContext(GameStyleContext);
}

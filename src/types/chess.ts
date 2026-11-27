import type { GameStyleId } from '../styles/gameStyles';

export type PieceColor = 'w' | 'b';
export type PieceSymbol = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type AIDifficulty = 'beginner' | 'club' | 'master';
export type GameMode = 'ai' | 'online' | 'local';
export type AppTab = 'play' | 'saved' | 'analysis' | 'rules';

export interface TimeControl {
  id: string;
  label: string;
  baseSeconds: number;
  incrementSeconds: number;
}

export interface MoveRecord {
  from: string;
  to: string;
  san: string;
  piece: PieceSymbol;
  color: PieceColor;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  flags: string;
  fenAfter: string;
}

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email?: string | null;
  photoURL?: string | null;
  playerId: string;
  elo: number;
  wins: number;
  draws: number;
  losses: number;
  gamesPlayed: number;
  gameStyle?: GameStyleId;
  previousGameStyle?: GameStyleId;
}

export interface PlayerProfile {
  id: string;
  name: string;
  elo: number;
  wins: number;
  draws: number;
  losses: number;
  gamesPlayed: number;
  lastDelta: number;
  isAI?: boolean;
  updatedAt: string;
}

export interface MatchSummaryRecord {
  id: string;
  mode: GameMode;
  whiteName: string;
  blackName: string;
  whiteElo: number;
  blackElo: number;
  winner: PieceColor | 'draw' | null;
  reason: string;
  movesCount: number;
  playedAt: string;
}

export interface RoomPlayer {
  id: string;
  name: string;
  elo: number;
  connected: boolean;
}

export interface RoomSummary {
  id: string;
  name: string;
  timeControl: TimeControl;
  rated: boolean;
  white: RoomPlayer | null;
  black: RoomPlayer | null;
  status: 'waiting' | 'playing' | 'finished';
  spectators: number;
  createdAt: string;
}

export interface RoomChatMessage {
  id: string;
  senderName: string;
  text: string;
  timestamp: string;
}

export interface RoomState {
  id: string;
  name: string;
  timeControl: TimeControl;
  rated: boolean;
  white: RoomPlayer | null;
  black: RoomPlayer | null;
  spectators: number;
  fen: string;
  moves: MoveRecord[];
  status: 'waiting' | 'playing' | 'finished';
  turn: PieceColor;
  inCheck: boolean;
  result: {
    winner: PieceColor | 'draw' | null;
    reason: string;
    whiteDelta?: number;
    blackDelta?: number;
  } | null;
  clocks: {
    w: number;
    b: number;
    lastTickAt: number | null;
  };
  drawOfferBy: PieceColor | null;
  rematchVotes: {
    w: boolean;
    b: boolean;
  };
  chat: RoomChatMessage[];
}

export interface BoardArrow {
  from: string;
  to: string;
  color: 'red' | 'emerald' | 'gold';
  label?: string;
}

export interface MistakeInsight {
  plyIndex: number;
  moveNumber: number;
  fenBefore: string;
  actualMove: {
    from: string;
    to: string;
    san: string;
    piece: PieceSymbol;
  };
  bestEscapeMove: {
    from: string;
    to: string;
    san: string;
    piece: PieceSymbol;
  };
  mateResponse?: {
    from: string;
    to: string;
    san: string;
  };
  severity: 'mate_fatal' | 'mate_missed' | 'blunder' | 'inaccuracy';
  evalDropCp: number;
  titleEs: string;
  explanationEs: string;
}

export interface CompletedGameAnalysis {
  gameId: string;
  savedGameId?: string;
  playedAt: string;
  mode: GameMode;
  playerColor: PieceColor;
  opponentName: string;
  result: PieceColor | 'draw';
  reason: string;
  endedInMateAgainstPlayer: boolean;
  moves: MoveRecord[];
  primaryReminder: MistakeInsight | null;
  otherMistakes: MistakeInsight[];
}

export interface SavedGameRecord {
  id: string;
  userId: string;
  playedAt: string;
  mode: GameMode;
  playerColor: PieceColor;
  opponentName: string;
  result: PieceColor | 'draw';
  reason: string;
  moves: MoveRecord[];
  analysis: CompletedGameAnalysis;
}

export const TIME_CONTROLS: TimeControl[] = [
  { id: 'blitz-3-2', label: 'Blitz 3+2', baseSeconds: 180, incrementSeconds: 2 },
  { id: 'blitz-5-3', label: 'Blitz 5+3', baseSeconds: 300, incrementSeconds: 3 },
  { id: 'rapid-10-0', label: 'Rápida 10+0', baseSeconds: 600, incrementSeconds: 0 },
  { id: 'unlimited', label: 'Sin reloj', baseSeconds: 0, incrementSeconds: 0 },
];

export const AI_TIERS: Record<
  AIDifficulty,
  { id: AIDifficulty; name: string; elo: number; subtitle: string }
> = {
  beginner: {
    id: 'beginner',
    name: 'Muy Fácil',
    elo: 500,
    subtitle: 'Juega casi al azar y deja piezas sin defensa',
  },
  club: {
    id: 'club',
    name: 'Fácil',
    elo: 800,
    subtitle: 'Comete descuidos frecuentes; ideal para ganar',
  },
  master: {
    id: 'master',
    name: 'Moderado',
    elo: 1250,
    subtitle: 'Juego clásico con errores ocasionales',
  },
};

export function getSpanishTitle(elo: number): string {
  if (elo >= 2000) return 'Gran Maestro';
  if (elo >= 1750) return 'Maestro Internacional';
  if (elo >= 1550) return 'Maestro FIDE';
  if (elo >= 1350) return 'Candidato a Maestro';
  if (elo >= 1150) return 'Jugador de Club';
  return 'Aficionado';
}

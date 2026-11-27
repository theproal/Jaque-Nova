import { Chess, type Move } from 'chess.js';
import type { AIDifficulty, PieceColor, PieceSymbol } from '../types/chess';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0 -> rank 1 at index 7)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 12, 12, 12, 12, 12, 12, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

function getPstValue(piece: PieceSymbol, color: PieceColor, row: number, col: number): number {
  const r = color === 'w' ? row : 7 - row;
  switch (piece) {
    case 'p':
      return PAWN_PST[r][col];
    case 'n':
      return KNIGHT_PST[r][col];
    case 'b':
      return BISHOP_PST[r][col];
    case 'r':
      return ROOK_PST[r][col];
    case 'q':
      return QUEEN_PST[r][col];
    case 'k':
      return KING_MID_PST[r][col];
  }
}

/**
 * Fast material + piece-square evaluation from White's perspective (zero move generation).
 */
export function evaluateMaterialAndPst(chess: Chess): number {
  const board = chess.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      const val = PIECE_VALUES[sq.type] + getPstValue(sq.type, sq.color, r, c);
      score += sq.color === 'w' ? val : -val;
    }
  }

  return score;
}

/**
 * Evaluates the board from White's perspective in centipawns (+ means White advantage).
 */
export function evaluateBoard(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw()) {
    return 0;
  }

  let score = evaluateMaterialAndPst(chess);

  if (chess.inCheck()) {
    score += chess.turn() === 'w' ? -35 : 35;
  }

  return score;
}

function scoreMoveOrder(move: Move): number {
  let score = 0;
  if (move.captured) {
    const victim = PIECE_VALUES[move.captured as PieceSymbol] || 100;
    const attacker = PIECE_VALUES[move.piece as PieceSymbol] || 100;
    score += 10 * victim - attacker + 1000;
  }
  if (move.promotion) {
    score += PIECE_VALUES[move.promotion as PieceSymbol] + 800;
  }
  if (move.san.includes('+')) {
    score += 120;
  }
  if (move.san === 'O-O' || move.san === 'O-O-O') {
    score += 90;
  }
  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));
}

function quiescence(chess: Chess, alpha: number, beta: number, maximizing: boolean, depth = 0): number {
  const standPat = evaluateBoard(chess);
  if (depth >= 2 || chess.isGameOver()) {
    return standPat;
  }

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
    const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => Boolean(m.captured || m.promotion)));
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, false, depth + 1);
      chess.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;
    const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => Boolean(m.captured || m.promotion)));
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, true, depth + 1);
      chess.undo();
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

export function alphabeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean
): number {
  if (chess.isCheckmate()) {
    // Prefer faster checkmates
    return chess.turn() === 'w' ? -90000 - depth * 100 : 90000 + depth * 100;
  }
  if (chess.isGameOver()) {
    return 0;
  }
  if (depth === 0) {
    return quiescence(chess, alpha, beta, maximizing, 0);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));

  if (maximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = alphabeta(chess, depth - 1, alpha, beta, false);
      chess.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = alphabeta(chess, depth - 1, alpha, beta, true);
      chess.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export function chooseAIMove(fen: string, difficulty: AIDifficulty): Move | null {
  const chess = new Chess(fen);
  const legalMoves = orderMoves(chess.moves({ verbose: true }));
  if (legalMoves.length === 0) return null;

  const maximizing = chess.turn() === 'w';

  // Muy Fácil: 70% completamente aleatorio, 30% evaluación superficial sin ver capturas en contra
  if (difficulty === 'beginner') {
    if (Math.random() < 0.7) {
      return legalMoves[Math.floor(Math.random() * legalMoves.length)];
    }
    const shallowMoves = legalMoves.map((move) => {
      chess.move(move);
      const score = evaluateBoard(chess) + (Math.random() * 240 - 120);
      chess.undo();
      return { move, score };
    });
    shallowMoves.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
    const pool = shallowMoves.slice(0, Math.min(6, shallowMoves.length));
    return pool[Math.floor(Math.random() * pool.length)].move;
  }

  // Fácil: Solo evalúa el tablero inmediato sin calcular respuestas ni defensas (comete errores frecuentes)
  if (difficulty === 'club') {
    const shallowMoves = legalMoves.map((move) => {
      chess.move(move);
      const score = evaluateBoard(chess) + (Math.random() * 140 - 70);
      chess.undo();
      return { move, score };
    });
    shallowMoves.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));

    if (Math.random() < 0.45) {
      const half = Math.max(1, Math.ceil(shallowMoves.length * 0.6));
      const pool = shallowMoves.slice(0, half);
      return pool[Math.floor(Math.random() * pool.length)].move;
    }

    const topPool = shallowMoves.slice(0, Math.min(3, shallowMoves.length));
    return topPool[Math.floor(Math.random() * topPool.length)].move;
  }

  // Moderado: Búsqueda ligera de profundidad 2 con margen de error humano
  const scoredMoves: { move: Move; score: number }[] = [];
  for (const move of legalMoves) {
    chess.move(move);
    const score = alphabeta(chess, 1, -Infinity, Infinity, !maximizing);
    chess.undo();
    scoredMoves.push({ move, score });
  }
  scoredMoves.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));

  if (Math.random() < 0.3 && scoredMoves.length > 1) {
    const pool = scoredMoves.slice(0, Math.min(4, scoredMoves.length));
    return pool[Math.floor(Math.random() * pool.length)].move;
  }
  return scoredMoves[0].move;
}

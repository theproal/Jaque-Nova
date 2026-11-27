import { Chess, type Move, type Square } from 'chess.js';
import type {
  CompletedGameAnalysis,
  GameMode,
  MistakeInsight,
  MoveRecord,
  PieceColor,
  PieceSymbol,
} from '../types/chess';
import { evaluateMaterialAndPst } from './chessAI';

const PIECE_NAMES_ES: Record<PieceSymbol, string> = {
  p: 'peón',
  n: 'caballo',
  b: 'alfil',
  r: 'torre',
  q: 'dama',
  k: 'rey',
};

const MAT_CP: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Checks if the side currently to move in `chess` has a forced mate in 1
 * using the `san` string already computed by chess.js verbose moves (zero move/undo).
 */
function findMateInOneFast(chess: Chess): Move | null {
  const moves = chess.moves({ verbose: true });
  for (const m of moves) {
    if (m.san.endsWith('#')) return m;
  }
  return null;
}

/**
 * Fast bounded check for forced mate within 2 moves (mate-in-1 or forcing check mate-in-2).
 */
function hasForcedMateInTwoFast(chess: Chess): Move | null {
  const moves = chess.moves({ verbose: true });
  for (const m of moves) {
    if (m.san.endsWith('#')) return m;
  }

  // Only inspect checking moves (bounded to 6) so post-game UI never lags
  const forcing = moves.filter((m) => m.san.includes('+')).slice(0, 6);

  for (const m of forcing) {
    chess.move(m);
    const replies = chess.moves({ verbose: true });
    if (replies.length === 0 || replies.length > 10) {
      chess.undo();
      continue;
    }
    let allRepliesLeadToMate = true;
    for (const r of replies) {
      chess.move(r);
      const mateReply = findMateInOneFast(chess);
      chess.undo();
      if (!mateReply) {
        allRepliesLeadToMate = false;
        break;
      }
    }
    chess.undo();
    if (allRepliesLeadToMate) return m;
  }
  return null;
}

/**
 * Fast 1-ply + forcing-capture evaluation after `playerColor` just moved on `posAfterMove`.
 * Avoids deep quiescence recursion so post-game analysis completes in milliseconds.
 */
function evaluateAfterPlayerMoveFast(posAfterMove: Chess, playerColor: PieceColor): number {
  const oppMoves = posAfterMove.moves({ verbose: true });
  if (oppMoves.length === 0) {
    if (posAfterMove.inCheck()) return 99999; // Player delivered checkmate
    return 0; // Stalemate
  }

  for (const m of oppMoves) {
    if (m.san.endsWith('#')) return -90000; // Opponent has immediate mate-in-1
  }

  const rawWhite = evaluateMaterialAndPst(posAfterMove);
  const staticScore = playerColor === 'w' ? rawWhite : -rawWhite;

  // Inspect only opponent's top 2 captures (highest captured value) to spot hanging pieces
  const oppCaptures: { move: Move; gain: number }[] = [];
  for (const m of oppMoves) {
    if (!m.captured) continue;
    const capVal = MAT_CP[m.captured as PieceSymbol] || 100;
    const attVal = MAT_CP[m.piece as PieceSymbol] || 100;
    const defended = posAfterMove.isAttacked(m.to as Square, playerColor);
    const estGain = defended ? capVal - attVal : capVal;
    if (estGain > 40) {
      oppCaptures.push({ move: m, gain: estGain });
    }
  }

  if (oppCaptures.length === 0) {
    return staticScore;
  }

  oppCaptures.sort((a, b) => b.gain - a.gain);
  const bestLoss = oppCaptures[0].gain;
  return staticScore - Math.round(bestLoss * 0.85);
}

function describeAvoidanceReason(
  chessBefore: Chess,
  actualMove: Move,
  bestMove: Move,
  mateFollowup: Move | null,
  isCheckmatePrevention: boolean
): string {
  const bestPiece = PIECE_NAMES_ES[bestMove.piece as PieceSymbol];
  const actualPiece = PIECE_NAMES_ES[actualMove.piece as PieceSymbol];

  if (isCheckmatePrevention) {
    const mateText = mateFollowup ? ` permitiendo ${mateFollowup.san}` : '';
    if (bestMove.captured) {
      const capName = PIECE_NAMES_ES[bestMove.captured as PieceSymbol];
      return `En la jugada ${Math.floor(chessBefore.moveNumber())}, moviste ${actualMove.san} (${actualPiece} a ${actualMove.to})${mateText}. Si hubieras movido ${bestMove.san} (capturando el ${capName} en ${bestMove.to}), eliminabas la pieza clave del ataque y evitabas el jaque mate.`;
    }
    if (bestMove.piece === 'k') {
      return `Al jugar ${actualMove.san}${mateText}, tu rey quedó atrapado sin casillas de escape. Si hubieras movido el rey hacia ${bestMove.to} (${bestMove.san}), escapabas de la red de mate.`;
    }
    if (bestMove.san.includes('+')) {
      return `Tras ${actualMove.san}${mateText}, el rival ejecutó el remate. Jugando ${bestMove.san} con jaque tomabas la iniciativa y obligabas al rey rival a defenderse, evitando el jaque mate.`;
    }
    return `Tu movimiento ${actualMove.san}${mateText} dejó vulnerable la defensa del rey. Si hubieras desplazado tu ${bestPiece} de ${bestMove.from} a ${bestMove.to} (${bestMove.san}), bloqueabas o reforzabas la casilla crítica evitando el jaque mate.`;
  }

  if (bestMove.captured) {
    const capName = PIECE_NAMES_ES[bestMove.captured as PieceSymbol];
    return `En lugar de ${actualMove.san}, jugar ${bestMove.san} capturaba el ${capName} en ${bestMove.to} y mantenía una posición sólida.`;
  }
  return `La jugada ${actualMove.san} cedió ventaja decisiva. Mover el ${bestPiece} de ${bestMove.from} a ${bestMove.to} (${bestMove.san}) protegía mejor tus piezas y tu rey.`;
}

function buildFensBefore(moves: MoveRecord[]): string[] {
  const replay = new Chess();
  const fensBefore: string[] = [];
  for (const mv of moves) {
    fensBefore.push(replay.fen());
    replay.move({
      from: mv.from,
      to: mv.to,
      promotion: mv.promotion || 'q',
    });
  }
  return fensBefore;
}

function findPrimaryCheckmateReminder(
  moves: MoveRecord[],
  fensBefore: string[],
  playerColor: PieceColor
): MistakeInsight | null {
  if (moves.length < 2) return null;
  const oppColor: PieceColor = playerColor === 'w' ? 'b' : 'w';

  for (let ply = moves.length - 1; ply >= 0; ply--) {
    const mv = moves[ply];
    if (mv.color !== playerColor) continue;
    // Inspect up to the last 3 player moves before mate
    if (moves.length - 1 - ply > 4) break;

    const fenBefore = fensBefore[ply];
    const posBefore = new Chess(fenBefore);
    const legalMoves = posBefore.moves({ verbose: true });
    const actualVerbose = legalMoves.find(
      (m) => m.from === mv.from && m.to === mv.to && (m.promotion || undefined) === mv.promotion
    );
    if (!actualVerbose) continue;

    // Check immediate mate response after actual move
    posBefore.move(actualVerbose);
    const mateResponse =
      findMateInOneFast(posBefore) ||
      (moves.length - 1 - ply <= 2 ? hasForcedMateInTwoFast(posBefore) : null);
    posBefore.undo();

    // First pass (zero movegen!): rank legal alternatives using material/PST + isAttacked
    const staticCandidates: { move: Move; quickScore: number }[] = [];
    for (const alt of legalMoves) {
      if (
        alt.from === actualVerbose.from &&
        alt.to === actualVerbose.to &&
        alt.promotion === actualVerbose.promotion
      ) {
        continue;
      }
      if (alt.san.endsWith('#')) {
        staticCandidates.push({ move: alt, quickScore: 99999 });
        continue;
      }
      posBefore.move(alt);
      const rawWhite = evaluateMaterialAndPst(posBefore);
      let quickScore = playerColor === 'w' ? rawWhite : -rawWhite;
      if (posBefore.isAttacked(alt.to as Square, oppColor)) {
        const defended = posBefore.isAttacked(alt.to as Square, playerColor);
        const pieceVal = MAT_CP[alt.piece as PieceSymbol] || 100;
        quickScore -= defended ? Math.max(0, pieceVal - 150) * 0.6 : pieceVal * 0.9;
      }
      if (alt.san.includes('+')) quickScore += 45;
      posBefore.undo();
      staticCandidates.push({ move: alt, quickScore });
    }

    if (staticCandidates.length === 0) continue;
    staticCandidates.sort((a, b) => b.quickScore - a.quickScore);

    // Second pass: verify top 6 candidates against immediate mate-in-1 (and mate-in-2 on top 2 near end)
    let bestAlt: Move | null = null;
    const nearEnd = moves.length - 1 - ply <= 2;
    const verifyLimit = Math.min(6, staticCandidates.length);

    for (let i = 0; i < verifyLimit; i++) {
      const cand = staticCandidates[i].move;
      posBefore.move(cand);
      const oppMate1 = findMateInOneFast(posBefore);
      let safe = !oppMate1;
      if (safe && nearEnd && i < 2 && !posBefore.isGameOver()) {
        if (hasForcedMateInTwoFast(posBefore)) {
          safe = false;
        }
      }
      posBefore.undo();
      if (safe) {
        bestAlt = cand;
        break;
      }
    }

    // Fallback: if all top 8 allowed mate, check remaining moves quickly for mate-in-1 escape
    if (!bestAlt) {
      for (let i = verifyLimit; i < staticCandidates.length; i++) {
        const cand = staticCandidates[i].move;
        posBefore.move(cand);
        const oppMate1 = findMateInOneFast(posBefore);
        posBefore.undo();
        if (!oppMate1) {
          bestAlt = cand;
          break;
        }
      }
    }

    if (bestAlt && (mateResponse || moves.length - 1 - ply <= 2)) {
      const moveNumber = Math.floor(ply / 2) + 1;
      return {
        plyIndex: ply,
        moveNumber,
        fenBefore,
        actualMove: {
          from: actualVerbose.from,
          to: actualVerbose.to,
          san: actualVerbose.san,
          piece: actualVerbose.piece as PieceSymbol,
        },
        bestEscapeMove: {
          from: bestAlt.from,
          to: bestAlt.to,
          san: bestAlt.san,
          piece: bestAlt.piece as PieceSymbol,
        },
        mateResponse: mateResponse
          ? {
              from: mateResponse.from,
              to: mateResponse.to,
              san: mateResponse.san,
            }
          : undefined,
        severity: 'mate_fatal',
        evalDropCp: 9999,
        titleEs: `Jugada ${moveNumber}: cómo pudiste evitar el jaque mate`,
        explanationEs: describeAvoidanceReason(
          new Chess(fenBefore),
          actualVerbose,
          bestAlt,
          mateResponse,
          true
        ),
      };
    }
  }

  return null;
}

function evaluatePlyMistake(
  ply: number,
  mv: MoveRecord,
  fenBefore: string,
  playerColor: PieceColor
): MistakeInsight | null {
  const posBefore = new Chess(fenBefore);
  const legalMoves = posBefore.moves({ verbose: true });
  if (legalMoves.length <= 1) return null;

  const actualVerbose = legalMoves.find(
    (m) => m.from === mv.from && m.to === mv.to && (m.promotion || undefined) === mv.promotion
  );
  if (!actualVerbose) return null;

  const oppColor: PieceColor = playerColor === 'w' ? 'b' : 'w';

  // Fast static + hanging-piece pre-filter across all legal moves (zero nested movegen)
  const staticScored: { move: Move; quickScore: number }[] = [];
  for (const cand of legalMoves) {
    if (cand.san.endsWith('#')) {
      staticScored.push({ move: cand, quickScore: 99999 });
      continue;
    }
    posBefore.move(cand);
    const rawWhite = evaluateMaterialAndPst(posBefore);
    let quickScore = playerColor === 'w' ? rawWhite : -rawWhite;
    if (posBefore.isAttacked(cand.to as Square, oppColor)) {
      const defended = posBefore.isAttacked(cand.to as Square, playerColor);
      const pieceVal = MAT_CP[cand.piece as PieceSymbol] || 100;
      quickScore -= defended ? Math.max(0, pieceVal - 150) * 0.65 : pieceVal * 0.9;
    }
    posBefore.undo();
    staticScored.push({ move: cand, quickScore });
  }

  staticScored.sort((a, b) => b.quickScore - a.quickScore);

  // Evaluate actual move and top 2 candidates accurately with 1-ply mate/capture check
  posBefore.move(actualVerbose);
  const actualScore = evaluateAfterPlayerMoveFast(posBefore, playerColor);
  posBefore.undo();

  let bestAlt: Move | null = null;
  let bestScore = -Infinity;

  const topCount = Math.min(2, staticScored.length);
  for (let i = 0; i < topCount; i++) {
    const cand = staticScored[i].move;
    posBefore.move(cand);
    const sc = evaluateAfterPlayerMoveFast(posBefore, playerColor);
    posBefore.undo();
    if (sc > bestScore) {
      bestScore = sc;
      bestAlt = cand;
    }
  }

  const drop = bestScore - actualScore;
  if (
    bestAlt &&
    drop >= 140 &&
    (bestAlt.from !== actualVerbose.from || bestAlt.to !== actualVerbose.to)
  ) {
    const moveNumber = Math.floor(ply / 2) + 1;
    const missedMate = bestScore > 50000;
    const walkedIntoMate = actualScore < -50000;

    return {
      plyIndex: ply,
      moveNumber,
      fenBefore,
      actualMove: {
        from: actualVerbose.from,
        to: actualVerbose.to,
        san: actualVerbose.san,
        piece: actualVerbose.piece as PieceSymbol,
      },
      bestEscapeMove: {
        from: bestAlt.from,
        to: bestAlt.to,
        san: bestAlt.san,
        piece: bestAlt.piece as PieceSymbol,
      },
      severity: walkedIntoMate
        ? 'mate_fatal'
        : missedMate
        ? 'mate_missed'
        : drop >= 300
        ? 'blunder'
        : 'inaccuracy',
      evalDropCp: Math.round(Math.min(drop, 9999)),
      titleEs: walkedIntoMate
        ? `Jugada ${moveNumber}: peligro de jaque mate`
        : missedMate
        ? `Jugada ${moveNumber}: jaque mate disponible`
        : `Jugada ${moveNumber}: error táctico (${actualVerbose.san})`,
      explanationEs: walkedIntoMate
        ? describeAvoidanceReason(new Chess(fenBefore), actualVerbose, bestAlt, null, true)
        : missedMate
        ? `Tenías una oportunidad decisiva jugando ${bestAlt.san} en lugar de ${actualVerbose.san}.`
        : describeAvoidanceReason(new Chess(fenBefore), actualVerbose, bestAlt, null, false),
    };
  }

  return null;
}

export async function analyzeCompletedGameAsync(
  params: {
    gameId: string;
    mode: GameMode;
    playerColor: PieceColor;
    opponentName: string;
    result: PieceColor | 'draw';
    reason: string;
    moves: MoveRecord[];
  },
  isCancelled?: () => boolean
): Promise<CompletedGameAnalysis | null> {
  const { gameId, mode, playerColor, opponentName, result, reason, moves } = params;
  const endedInMateAgainstPlayer =
    result !== 'draw' && result !== playerColor && reason.toLowerCase().includes('mate');

  const fensBefore = buildFensBefore(moves);
  await yieldToMain();
  if (isCancelled?.()) return null;

  let primaryReminder = endedInMateAgainstPlayer
    ? findPrimaryCheckmateReminder(moves, fensBefore, playerColor)
    : null;

  await yieldToMain();
  if (isCancelled?.()) return null;

  const candidates: MistakeInsight[] = [];
  // Scan up to the most recent 25 player plies (~50 half-moves) and yield every ply
  const startPly = Math.max(0, moves.length - 50);

  for (let ply = startPly; ply < moves.length; ply++) {
    const mv = moves[ply];
    if (mv.color !== playerColor) continue;
    if (primaryReminder && ply === primaryReminder.plyIndex) continue;

    const insight = evaluatePlyMistake(ply, mv, fensBefore[ply], playerColor);
    if (insight) candidates.push(insight);

    await yieldToMain();
    if (isCancelled?.()) return null;
  }

  candidates.sort((a, b) => b.evalDropCp - a.evalDropCp);
  const otherMistakes: MistakeInsight[] = [];

  if (!primaryReminder && candidates.length > 0) {
    primaryReminder = candidates[0];
    otherMistakes.push(...candidates.slice(1, 3));
  } else {
    otherMistakes.push(...candidates.slice(0, 3));
  }

  return {
    gameId,
    playedAt: new Date().toISOString(),
    mode,
    playerColor,
    opponentName,
    result,
    reason,
    endedInMateAgainstPlayer,
    moves,
    primaryReminder,
    otherMistakes,
  };
}

export function analyzeCompletedGame(params: {
  gameId: string;
  mode: GameMode;
  playerColor: PieceColor;
  opponentName: string;
  result: PieceColor | 'draw';
  reason: string;
  moves: MoveRecord[];
}): CompletedGameAnalysis {
  const { gameId, mode, playerColor, opponentName, result, reason, moves } = params;
  const endedInMateAgainstPlayer =
    result !== 'draw' && result !== playerColor && reason.toLowerCase().includes('mate');
  const fensBefore = buildFensBefore(moves);

  let primaryReminder = endedInMateAgainstPlayer
    ? findPrimaryCheckmateReminder(moves, fensBefore, playerColor)
    : null;

  const candidates: MistakeInsight[] = [];
  const startPly = Math.max(0, moves.length - 80);

  for (let ply = startPly; ply < moves.length; ply++) {
    const mv = moves[ply];
    if (mv.color !== playerColor) continue;
    if (primaryReminder && ply === primaryReminder.plyIndex) continue;

    const insight = evaluatePlyMistake(ply, mv, fensBefore[ply], playerColor);
    if (insight) candidates.push(insight);
  }

  candidates.sort((a, b) => b.evalDropCp - a.evalDropCp);
  const otherMistakes: MistakeInsight[] = [];

  if (!primaryReminder && candidates.length > 0) {
    primaryReminder = candidates[0];
    otherMistakes.push(...candidates.slice(1, 3));
  } else {
    otherMistakes.push(...candidates.slice(0, 3));
  }

  return {
    gameId,
    playedAt: new Date().toISOString(),
    mode,
    playerColor,
    opponentName,
    result,
    reason,
    endedInMateAgainstPlayer,
    moves,
    primaryReminder,
    otherMistakes,
  };
}

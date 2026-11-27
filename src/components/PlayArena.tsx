import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { motion } from 'motion/react';
import {
  Copy,
  Check,
  FlipVertical,
  Volume2,
  VolumeX,
  Flag,
  Handshake,
  RotateCcw,
  ArrowLeft,
  ShieldAlert,
  Send,
  Trophy,
  X,
  Palette,
} from 'lucide-react';
import type {
  AIDifficulty,
  CompletedGameAnalysis,
  GameMode,
  MoveRecord,
  PieceColor,
  PieceSymbol,
  PlayerProfile,
  RoomState,
  TimeControl,
} from '../types/chess';
import { AI_TIERS } from '../types/chess';
import { chooseAIMove } from '../engine/chessAI';
import { analyzeCompletedGameAsync } from '../engine/mistakeAnalyzer';
import type { GameStyleId } from '../styles/gameStyles';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPieces';
import {
  isSoundMuted,
  playCaptureSound,
  playCheckSound,
  playGameOverSound,
  playMoveSound,
  setSoundMuted,
} from '../utils/sound';

const PIECE_MAT_VALUE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function computeCapturedPieces(fen: string): {
  capturedByWhite: PieceSymbol[];
  capturedByBlack: PieceSymbol[];
  whiteAdvantage: number;
} {
  const startCounts: Record<PieceColor, Record<PieceSymbol, number>> = {
    w: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
    b: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
  };
  const currentCounts: Record<PieceColor, Record<PieceSymbol, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };

  const c = new Chess(fen);
  for (const row of c.board()) {
    for (const sq of row) {
      if (sq) {
        currentCounts[sq.color as PieceColor][sq.type as PieceSymbol] += 1;
      }
    }
  }

  const order: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: PieceSymbol[] = [];
  const capturedByBlack: PieceSymbol[] = [];

  for (const sym of order) {
    const missingBlack = Math.max(0, startCounts.b[sym] - currentCounts.b[sym]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(sym);
    const missingWhite = Math.max(0, startCounts.w[sym] - currentCounts.w[sym]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(sym);
  }

  let whiteMat = 0;
  let blackMat = 0;
  for (const sym of order) {
    whiteMat += currentCounts.w[sym] * PIECE_MAT_VALUE[sym];
    blackMat += currentCounts.b[sym] * PIECE_MAT_VALUE[sym];
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whiteMat - blackMat,
  };
}

export interface LocalMatchConfig {
  mode: 'ai' | 'local';
  difficulty?: AIDifficulty;
  playerColor: PieceColor;
  timeControl: TimeControl;
}

interface PlayArenaProps {
  mode: GameMode;
  player: PlayerProfile;
  boardTheme: GameStyleId;
  onOpenStylePicker?: () => void;
  localConfig: LocalMatchConfig | null;
  onlineRoom: RoomState | null;
  onlineSeat: PieceColor | 'spectator';
  onOnlineMove: (from: string, to: string, promotion?: PieceSymbol) => void;
  onOnlineResign: () => void;
  onOnlineDrawOffer: () => void;
  onOnlineDrawAccept: () => void;
  onOnlineDrawDecline: () => void;
  onOnlineRematch: () => void;
  onOnlineChat: (text: string) => void;
  onRecordAIMatch: (payload: {
    playerColor: PieceColor;
    difficulty: AIDifficulty;
    winner: PieceColor | 'draw';
    reason: string;
    movesCount: number;
  }) => Promise<number | null>;
  onSaveGameAnalysis: (analysis: CompletedGameAnalysis) => void;
  onOpenAnalysis: () => void;
  onRestartLocalOrAI: () => void;
  onExitToLobby: () => void;
}

export const PlayArena: React.FC<PlayArenaProps> = ({
  mode,
  player,
  boardTheme,
  onOpenStylePicker,
  localConfig,
  onlineRoom,
  onlineSeat,
  onOnlineMove,
  onOnlineResign,
  onOnlineDrawOffer,
  onOnlineDrawAccept,
  onOnlineDrawDecline,
  onOnlineRematch,
  onOnlineChat,
  onRecordAIMatch,
  onSaveGameAnalysis,
  onOpenAnalysis,
  onRestartLocalOrAI,
  onExitToLobby,
}) => {
  // Local / AI state
  const [localChess, setLocalChess] = useState<Chess>(() => new Chess());
  const [localMoves, setLocalMoves] = useState<MoveRecord[]>([]);
  const [localResult, setLocalResult] = useState<{
    winner: PieceColor | 'draw';
    reason: string;
    eloDelta?: number | null;
  } | null>(null);
  const [localClocks, setLocalClocks] = useState<{ w: number; b: number }>({
    w: localConfig?.timeControl.baseSeconds || 0,
    b: localConfig?.timeControl.baseSeconds || 0,
  });
  const [aiThinking, setAiThinking] = useState(false);

  // Shared UI state
  const [orientation, setOrientation] = useState<PieceColor>(() => {
    if (mode === 'online') return onlineSeat === 'b' ? 'b' : 'w';
    return localConfig?.playerColor || 'w';
  });
  const [muted, setMuted] = useState(isSoundMuted());
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [onlineDisplayClocks, setOnlineDisplayClocks] = useState<{ w: number; b: number }>({ w: 0, b: 0 });
  const [resultModalDismissed, setResultModalDismissed] = useState(false);
  const prevMoveCountRef = useRef<number>(0);
  const analyzedGameIdRef = useRef<string | null>(null);
  const finalizedLocalRef = useRef<boolean>(false);
  const analysisRunIdRef = useRef<number>(0);
  const moveListEndRef = useRef<HTMLDivElement | null>(null);

  // Cancel pending async analysis on unmount
  useEffect(() => {
    return () => {
      analysisRunIdRef.current += 1;
    };
  }, []);

  // Reset local state if localConfig changes
  useEffect(() => {
    if (mode !== 'online' && localConfig) {
      analysisRunIdRef.current += 1;
      finalizedLocalRef.current = false;
      setLocalChess(new Chess());
      setLocalMoves([]);
      setLocalResult(null);
      setLocalClocks({
        w: localConfig.timeControl.baseSeconds,
        b: localConfig.timeControl.baseSeconds,
      });
      setOrientation(localConfig.playerColor);
      setAiThinking(false);
      setResultModalDismissed(false);
      prevMoveCountRef.current = 0;
      analyzedGameIdRef.current = null;
    }
  }, [mode, localConfig]);

  // Sync orientation when entering an online room
  useEffect(() => {
    if (mode === 'online' && (onlineSeat === 'w' || onlineSeat === 'b')) {
      setOrientation(onlineSeat);
    }
  }, [mode, onlineSeat]);

  // Active state unification
  const activeFen = mode === 'online' ? onlineRoom?.fen || new Chess().fen() : localChess.fen();
  const activeMoves = mode === 'online' ? onlineRoom?.moves || [] : localMoves;
  const activeTurn = mode === 'online' ? onlineRoom?.turn || 'w' : (localChess.turn() as PieceColor);
  const activeInCheck = mode === 'online' ? Boolean(onlineRoom?.inCheck) : localChess.inCheck();
  const activeStatus =
    mode === 'online'
      ? onlineRoom?.status || 'waiting'
      : localResult
      ? 'finished'
      : 'playing';

  const activeTimeControl =
    mode === 'online'
      ? onlineRoom?.timeControl
      : localConfig?.timeControl;

  // Scroll move list automatically
  useEffect(() => {
    moveListEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeMoves.length]);

  // Sound effects for online moves
  useEffect(() => {
    if (mode !== 'online' || !onlineRoom) return;
    if (onlineRoom.moves.length > prevMoveCountRef.current) {
      const last = onlineRoom.moves[onlineRoom.moves.length - 1];
      if (onlineRoom.inCheck) playCheckSound();
      else if (last?.captured) playCaptureSound();
      else playMoveSound();
    }
    prevMoveCountRef.current = onlineRoom.moves.length;
  }, [mode, onlineRoom]);

  // Online clock smooth interpolation
  useEffect(() => {
    if (mode !== 'online' || !onlineRoom) return;
    setOnlineDisplayClocks({ w: onlineRoom.clocks.w, b: onlineRoom.clocks.b });
    if (onlineRoom.status !== 'playing' || onlineRoom.timeControl.baseSeconds === 0) return;

    const tick = setInterval(() => {
      if (!onlineRoom.clocks.lastTickAt) return;
      const elapsed = Math.max(0, (Date.now() - onlineRoom.clocks.lastTickAt) / 1000);
      setOnlineDisplayClocks({
        w: onlineRoom.turn === 'w' ? Math.max(0, onlineRoom.clocks.w - elapsed) : onlineRoom.clocks.w,
        b: onlineRoom.turn === 'b' ? Math.max(0, onlineRoom.clocks.b - elapsed) : onlineRoom.clocks.b,
      });
    }, 250);

    return () => clearInterval(tick);
  }, [mode, onlineRoom]);

  // Local/AI clock ticking
  useEffect(() => {
    if (mode === 'online' || !localConfig || localResult) return;
    if (localConfig.timeControl.baseSeconds === 0) return;
    if (localMoves.length === 0) return; // Clock starts after first move

    const timer = setInterval(() => {
      setLocalClocks((prev) => {
        const turn = localChess.turn() as PieceColor;
        if (prev[turn] <= 0) return prev;
        return { ...prev, [turn]: Math.max(0, prev[turn] - 0.25) };
      });
    }, 250);

    return () => clearInterval(timer);
  }, [mode, localConfig, localResult, localMoves.length, localChess]);

  // Detect local/AI clock expiration cleanly
  useEffect(() => {
    if (mode === 'online' || !localConfig || localResult) return;
    if (localConfig.timeControl.baseSeconds === 0 || localMoves.length === 0) return;
    const turn = localChess.turn() as PieceColor;
    if (localClocks[turn] <= 0) {
      const winner: PieceColor = turn === 'w' ? 'b' : 'w';
      const reason =
        turn === 'w' ? 'Tiempo agotado para las blancas' : 'Tiempo agotado para las negras';
      finalizeLocalGame(winner, reason, localMoves);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localClocks, mode, localConfig, localResult]);

  // Save post-game analysis automatically when online game finishes (non-blocking)
  useEffect(() => {
    if (mode !== 'online' || !onlineRoom || onlineRoom.status !== 'finished' || !onlineRoom.result) {
      return;
    }
    const key = `${onlineRoom.id}-${onlineRoom.moves.length}-${onlineRoom.result.reason}`;
    if (analyzedGameIdRef.current === key) return;
    analyzedGameIdRef.current = key;

    const mySeat: PieceColor = onlineSeat === 'b' ? 'b' : 'w';
    const oppName =
      mySeat === 'w' ? onlineRoom.black?.name || 'Oponente' : onlineRoom.white?.name || 'Oponente';

    if (onlineRoom.result.winner) {
      const won = onlineRoom.result.winner === mySeat;
      playGameOverSound(won);
    }

    if (onlineRoom.moves.length >= 2 && onlineRoom.result.winner) {
      const winnerVal = onlineRoom.result.winner;
      const reasonVal = onlineRoom.result.reason;
      const movesSnapshot = [...onlineRoom.moves];
      const runId = ++analysisRunIdRef.current;

      const timer = setTimeout(() => {
        if (analysisRunIdRef.current !== runId) return;
        void analyzeCompletedGameAsync(
          {
            gameId: key,
            mode: 'online',
            playerColor: mySeat,
            opponentName: oppName,
            result: winnerVal,
            reason: reasonVal,
            moves: movesSnapshot,
          },
          () => analysisRunIdRef.current !== runId
        ).then((analysis) => {
          if (analysis && analysisRunIdRef.current === runId) {
            onSaveGameAnalysis(analysis);
          }
        });
      }, 60);

      return () => clearTimeout(timer);
    }
  }, [mode, onlineRoom, onlineSeat, onSaveGameAnalysis]);

  const finalizeLocalGame = async (
    winner: PieceColor | 'draw',
    reason: string,
    movesSnapshot: MoveRecord[]
  ) => {
    if (finalizedLocalRef.current || localResult) return;
    finalizedLocalRef.current = true;
    const pColor = localConfig?.playerColor || 'w';
    playGameOverSound(winner === pColor);

    setLocalResult({ winner, reason, eloDelta: null });

    if (movesSnapshot.length >= 2) {
      const oppName =
        mode === 'ai'
          ? `Motor ${AI_TIERS[localConfig?.difficulty || 'club'].name}`
          : 'Jugador Local';
      const runId = ++analysisRunIdRef.current;
      const gameId = `local-${Date.now()}`;
      const snapshotCopy = [...movesSnapshot];

      // Defer analysis past the first paint so modal & final piece animation never stutter
      setTimeout(() => {
        if (analysisRunIdRef.current !== runId) return;
        void analyzeCompletedGameAsync(
          {
            gameId,
            mode,
            playerColor: pColor,
            opponentName: oppName,
            result: winner,
            reason,
            moves: snapshotCopy,
          },
          () => analysisRunIdRef.current !== runId
        ).then((analysis) => {
          if (analysis && analysisRunIdRef.current === runId) {
            onSaveGameAnalysis(analysis);
          }
        });
      }, 60);
    }

    if (mode === 'ai' && localConfig?.difficulty && movesSnapshot.length >= 2) {
      const eloDelta = await onRecordAIMatch({
        playerColor: pColor,
        difficulty: localConfig.difficulty,
        winner,
        reason,
        movesCount: movesSnapshot.length,
      });
      setLocalResult((prev) => (prev ? { ...prev, eloDelta } : prev));
    }
  };

  const applyLocalMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    if (localResult) return false;
    const next = new Chess(localChess.fen());
    try {
      const mv = next.move({ from, to, promotion: promotion || 'q' });
      if (!mv) return false;

      if (next.inCheck()) playCheckSound();
      else if (mv.captured) playCaptureSound();
      else playMoveSound();

      const moverColor = mv.color as PieceColor;
      if (localConfig && localConfig.timeControl.baseSeconds > 0 && localMoves.length > 0) {
        setLocalClocks((prev) => ({
          ...prev,
          [moverColor]: prev[moverColor] + localConfig.timeControl.incrementSeconds,
        }));
      }

      const record: MoveRecord = {
        from: mv.from,
        to: mv.to,
        san: mv.san,
        piece: mv.piece as PieceSymbol,
        color: moverColor,
        captured: mv.captured as PieceSymbol | undefined,
        promotion: mv.promotion as PieceSymbol | undefined,
        flags: mv.flags,
        fenAfter: next.fen(),
      };

      const updatedMoves = [...localMoves, record];
      setLocalChess(next);
      setLocalMoves(updatedMoves);

      if (next.isCheckmate()) {
        finalizeLocalGame(moverColor, 'Jaque mate', updatedMoves);
      } else if (next.isStalemate()) {
        finalizeLocalGame('draw', 'Tablas por ahogado', updatedMoves);
      } else if (next.isThreefoldRepetition()) {
        finalizeLocalGame('draw', 'Tablas por triple repetición', updatedMoves);
      } else if (next.isInsufficientMaterial()) {
        finalizeLocalGame('draw', 'Tablas por material insuficiente', updatedMoves);
      } else if (next.isDraw()) {
        finalizeLocalGame('draw', 'Tablas por regla de 50 movimientos', updatedMoves);
      }
      return true;
    } catch {
      return false;
    }
  };

  // Trigger AI move automatically when it's AI's turn
  useEffect(() => {
    if (mode !== 'ai' || !localConfig || localResult) return;
    const aiColor: PieceColor = localConfig.playerColor === 'w' ? 'b' : 'w';
    if (localChess.turn() !== aiColor || localChess.isGameOver()) return;

    setAiThinking(true);
    const timer = setTimeout(() => {
      const move = chooseAIMove(localChess.fen(), localConfig.difficulty || 'club');
      setAiThinking(false);
      if (move) {
        applyLocalMove(move.from, move.to, move.promotion as PieceSymbol | undefined);
      }
    }, 1000);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, localConfig, localChess, localResult]);

  const handleBoardMove = (from: string, to: string, promotion?: PieceSymbol) => {
    if (mode === 'online') {
      onOnlineMove(from, to, promotion);
    } else {
      applyLocalMove(from, to, promotion);
    }
  };

  const capturedInfo = useMemo(() => computeCapturedPieces(activeFen), [activeFen]);
  const lastMove =
    activeMoves.length > 0
      ? {
          from: activeMoves[activeMoves.length - 1].from,
          to: activeMoves[activeMoves.length - 1].to,
        }
      : null;

  const allowedColor: PieceColor | 'both' =
    mode === 'local'
      ? 'both'
      : mode === 'ai'
      ? localConfig?.playerColor || 'w'
      : onlineSeat === 'spectator'
      ? 'w'
      : onlineSeat;

  const boardInteractive =
    activeStatus === 'playing' &&
    !(mode === 'online' && onlineSeat === 'spectator') &&
    !(mode === 'ai' && aiThinking);

  // Determine Top & Bottom Player Display Info based on board orientation
  const topColor: PieceColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor: PieceColor = orientation;

  const getSideInfo = (side: PieceColor) => {
    if (mode === 'online' && onlineRoom) {
      const seat = side === 'w' ? onlineRoom.white : onlineRoom.black;
      return {
        name: seat ? seat.name : 'Esperando jugador...',
        elo: seat ? seat.elo : null,
        clock: onlineDisplayClocks[side],
        captured: side === 'w' ? capturedInfo.capturedByWhite : capturedInfo.capturedByBlack,
        advantage:
          side === 'w'
            ? capturedInfo.whiteAdvantage > 0
              ? capturedInfo.whiteAdvantage
              : 0
            : capturedInfo.whiteAdvantage < 0
            ? Math.abs(capturedInfo.whiteAdvantage)
            : 0,
      };
    }

    if (mode === 'ai' && localConfig) {
      const isHuman = side === localConfig.playerColor;
      const tier = AI_TIERS[localConfig.difficulty || 'club'];
      return {
        name: isHuman ? player.name : `Motor ${tier.name}`,
        elo: isHuman ? player.elo : tier.elo,
        clock: localClocks[side],
        captured: side === 'w' ? capturedInfo.capturedByWhite : capturedInfo.capturedByBlack,
        advantage:
          side === 'w'
            ? capturedInfo.whiteAdvantage > 0
              ? capturedInfo.whiteAdvantage
              : 0
            : capturedInfo.whiteAdvantage < 0
            ? Math.abs(capturedInfo.whiteAdvantage)
            : 0,
      };
    }

    return {
      name: side === 'w' ? 'Jugador Blancas' : 'Jugador Negras',
      elo: null,
      clock: localClocks[side],
      captured: side === 'w' ? capturedInfo.capturedByWhite : capturedInfo.capturedByBlack,
      advantage:
        side === 'w'
          ? capturedInfo.whiteAdvantage > 0
            ? capturedInfo.whiteAdvantage
            : 0
          : capturedInfo.whiteAdvantage < 0
          ? Math.abs(capturedInfo.whiteAdvantage)
          : 0,
    };
  };

  const topPlayer = getSideInfo(topColor);
  const bottomPlayer = getSideInfo(bottomColor);

  const movePairs: { num: number; w?: string; b?: string }[] = [];
  for (let i = 0; i < activeMoves.length; i += 2) {
    movePairs.push({
      num: Math.floor(i / 2) + 1,
      w: activeMoves[i]?.san,
      b: activeMoves[i + 1]?.san,
    });
  }

  const finalResult = mode === 'online' ? onlineRoom?.result : localResult;
  const myPerspectiveColor: PieceColor =
    mode === 'online'
      ? onlineSeat === 'b'
        ? 'b'
        : 'w'
      : localConfig?.playerColor || 'w';

  useEffect(() => {
    if (!finalResult) {
      setResultModalDismissed(false);
    }
  }, [finalResult]);

  const resultHeadline = useMemo(() => {
    if (!finalResult) return '';
    if (finalResult.winner === 'draw') return 'Tablas';
    if (mode === 'local') {
      return finalResult.winner === 'w' ? 'Ganan las Blancas' : 'Ganan las Negras';
    }
    return finalResult.winner === myPerspectiveColor ? 'Victoria' : 'Derrota';
  }, [finalResult, mode, myPerspectiveColor]);

  const formattedReason = useMemo(() => {
    if (!finalResult) return '';
    const r = finalResult.reason.trim();
    if (r.toLowerCase() === 'jaque mate') return 'Jaque Mate';
    return r;
  }, [finalResult]);

  const myEloDelta = useMemo(() => {
    if (!finalResult) return null;
    if (mode === 'online' && onlineRoom?.result) {
      if (onlineSeat === 'w') return onlineRoom.result.whiteDelta ?? null;
      if (onlineSeat === 'b') return onlineRoom.result.blackDelta ?? null;
      return null;
    }
    if (mode === 'ai' && localResult) {
      return localResult.eloDelta ?? null;
    }
    return null;
  }, [finalResult, mode, onlineRoom, onlineSeat, localResult]);

  const turnStatusText = useMemo(() => {
    if (activeStatus === 'waiting' && onlineRoom) {
      return `Esperando oponente en la sala ${onlineRoom.id}`;
    }
    if (finalResult) {
      return `${resultHeadline} • ${formattedReason}`;
    }
    if (mode === 'ai' && aiThinking) {
      return 'La máquina está calculando su jugada...';
    }
    const sideLabel = activeTurn === 'w' ? 'Blancas' : 'Negras';
    return activeInCheck ? `Turno de ${sideLabel} · Jaque al Rey` : `Turno de ${sideLabel}`;
  }, [
    activeStatus,
    onlineRoom,
    finalResult,
    resultHeadline,
    formattedReason,
    mode,
    aiThinking,
    activeTurn,
    activeInCheck,
  ]);

  const handleCopyInvite = () => {
    if (!onlineRoom) return;
    const url = `${window.location.origin}?room=${onlineRoom.id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,560px)_1fr] gap-4 sm:gap-6 items-start">
        {/* Left: Board Stack */}
        <div className="min-w-0 space-y-2 sm:space-y-2.5">
          {/* Top Player Bar */}
          <div
            className={`flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border transition-colors ${
              activeStatus === 'playing' && activeTurn === topColor
                ? 'bg-[var(--gm-surface-2)] border-[var(--gm-accent)]'
                : 'bg-[var(--gm-surface)] border-[var(--gm-border)]'
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div
                className={`w-3.5 h-3.5 rounded-sm border shrink-0 ${
                  topColor === 'w'
                    ? 'bg-[#FAF6EE] border-[#231F1B]'
                    : 'bg-[#1E1D1B] border-[var(--gm-border-strong)]'
                }`}
              />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-semibold text-[var(--gm-text)] truncate">
                    {topPlayer.name}
                  </span>
                  {topPlayer.elo !== null && (
                    <span className="font-mono-tabular text-xs text-[var(--gm-text-muted)] shrink-0">
                      {topPlayer.elo}
                    </span>
                  )}
                </div>
                {topPlayer.captured.length > 0 && (
                  <div className="flex flex-wrap items-center gap-0.5 mt-0.5">
                    {topPlayer.captured.slice(0, 10).map((sym, idx) => (
                      <div key={idx} className="w-3.5 h-3.5 sm:w-4 sm:h-4">
                        <ChessPiece color={topColor === 'w' ? 'b' : 'w'} piece={sym} />
                      </div>
                    ))}
                    {topPlayer.advantage > 0 && (
                      <span className="ml-1 font-mono-tabular text-[11px] text-[var(--gm-text-muted)]">
                        +{topPlayer.advantage}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {activeTimeControl && activeTimeControl.baseSeconds > 0 && (
              <div
                className={`font-mono-tabular text-base sm:text-lg font-semibold px-2.5 sm:px-3 py-1 rounded-lg shrink-0 ${
                  activeStatus === 'playing' && activeTurn === topColor
                    ? 'bg-[var(--gm-accent)] text-[var(--gm-accent-fg)]'
                    : 'bg-[var(--gm-surface-alt)] text-[var(--gm-text-secondary)]'
                }`}
              >
                {formatClock(topPlayer.clock)}
              </div>
            )}
          </div>

          {/* Board */}
          <ChessBoard
            fen={activeFen}
            orientation={orientation}
            interactive={boardInteractive}
            allowedColor={allowedColor}
            lastMove={lastMove}
            theme={boardTheme}
            onMove={handleBoardMove}
          />

          {/* Bottom Player Bar */}
          <div
            className={`flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border transition-colors ${
              activeStatus === 'playing' && activeTurn === bottomColor
                ? 'bg-[var(--gm-surface-2)] border-[var(--gm-accent)]'
                : 'bg-[var(--gm-surface)] border-[var(--gm-border)]'
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div
                className={`w-3.5 h-3.5 rounded-sm border shrink-0 ${
                  bottomColor === 'w'
                    ? 'bg-[#FAF6EE] border-[#231F1B]'
                    : 'bg-[#1E1D1B] border-[var(--gm-border-strong)]'
                }`}
              />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-semibold text-[var(--gm-text)] truncate">
                    {bottomPlayer.name}
                  </span>
                  {bottomPlayer.elo !== null && (
                    <span className="font-mono-tabular text-xs text-[var(--gm-text-muted)] shrink-0">
                      {bottomPlayer.elo}
                    </span>
                  )}
                </div>
                {bottomPlayer.captured.length > 0 && (
                  <div className="flex flex-wrap items-center gap-0.5 mt-0.5">
                    {bottomPlayer.captured.slice(0, 10).map((sym, idx) => (
                      <div key={idx} className="w-3.5 h-3.5 sm:w-4 sm:h-4">
                        <ChessPiece color={bottomColor === 'w' ? 'b' : 'w'} piece={sym} />
                      </div>
                    ))}
                    {bottomPlayer.advantage > 0 && (
                      <span className="ml-1 font-mono-tabular text-[11px] text-[var(--gm-text-muted)]">
                        +{bottomPlayer.advantage}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {activeTimeControl && activeTimeControl.baseSeconds > 0 && (
              <div
                className={`font-mono-tabular text-base sm:text-lg font-semibold px-2.5 sm:px-3 py-1 rounded-lg shrink-0 ${
                  activeStatus === 'playing' && activeTurn === bottomColor
                    ? 'bg-[var(--gm-accent)] text-[var(--gm-accent-fg)]'
                    : 'bg-[var(--gm-surface-alt)] text-[var(--gm-text-secondary)]'
                }`}
              >
                {formatClock(bottomPlayer.clock)}
              </div>
            )}
          </div>
        </div>

        {/* Right: Match Status, Actions, Move Sheet, Chat */}
        <aside className="min-w-0 space-y-4">
          {/* Status / Result Card */}
          <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs text-[var(--gm-text-muted)]">
                  {mode === 'online' && onlineRoom
                    ? `Sala ${onlineRoom.id} · ${onlineRoom.timeControl.label}`
                    : mode === 'ai'
                    ? `Contra Motor ${AI_TIERS[localConfig?.difficulty || 'club'].name}`
                    : 'Duelo Local'}
                </p>
                <p
                  className={`mt-1 text-base font-semibold ${
                    activeInCheck && !finalResult
                      ? 'text-[var(--gm-danger-text)]'
                      : 'text-[var(--gm-text)]'
                  }`}
                >
                  {turnStatusText}
                </p>
              </div>

              {myEloDelta !== null && myEloDelta !== 0 && (
                <span
                  className={`font-mono-tabular text-sm font-semibold ${
                    myEloDelta > 0 ? 'text-[var(--gm-success-text)]' : 'text-[var(--gm-danger-text)]'
                  }`}
                >
                  {myEloDelta > 0 ? `+${myEloDelta} ELO` : `${myEloDelta} ELO`}
                </span>
              )}
            </div>

            {/* Online Waiting Room Invite Box */}
            {mode === 'online' && onlineRoom && onlineRoom.status === 'waiting' && (
              <div className="rounded-lg bg-[var(--gm-surface-alt)] border border-[var(--gm-border)] p-3.5 space-y-2.5">
                <p className="text-xs text-[var(--gm-text-secondary)]">
                  Comparte este código o enlace con tu oponente para comenzar:
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-lg font-semibold text-[var(--gm-accent)] tracking-wider">
                    {onlineRoom.id}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-xs font-medium text-[var(--gm-text)] transition-colors"
                  >
                    {copiedInvite ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        <span>Enlace copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Incoming Draw Offer (Online) */}
            {mode === 'online' &&
              onlineRoom?.status === 'playing' &&
              onlineRoom.drawOfferBy &&
              onlineRoom.drawOfferBy !== onlineSeat &&
              onlineSeat !== 'spectator' && (
                <div className="rounded-lg bg-[var(--gm-surface-2)] border border-[var(--gm-accent)] p-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--gm-text)]">
                    Tu rival ofrece tablas
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onOnlineDrawAccept}
                      className="px-3 py-1 rounded bg-[#059669] text-white text-xs font-semibold"
                    >
                      Aceptar
                    </button>
                    <button
                      type="button"
                      onClick={onOnlineDrawDecline}
                      className="px-3 py-1 rounded bg-[var(--gm-surface-alt)] text-[var(--gm-text-secondary)] text-xs"
                    >
                      Rechazar
                    </button>
                  </div>
                </div>
              )}

            {/* Post-Game Highlight CTA (especially Checkmate Avoidance Reminder) */}
            {finalResult && (
              <div className="pt-2 border-t border-[var(--gm-border)] space-y-2.5">
                {activeMoves.length >= 2 && (
                  <button
                    type="button"
                    onClick={onOpenAnalysis}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold transition-colors"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>
                      {finalResult.reason.toLowerCase().includes('mate')
                        ? 'Ver por dónde evitar el jaque mate'
                        : 'Revisar errores de la partida'}
                    </span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {mode === 'online' ? (
                    <button
                      type="button"
                      onClick={onOnlineRematch}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-xs font-semibold transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {(onlineSeat === 'w' && onlineRoom?.rematchVotes.w) ||
                        (onlineSeat === 'b' && onlineRoom?.rematchVotes.b)
                          ? 'Esperando rival...'
                          : 'Pedir revancha'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onRestartLocalOrAI}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-xs font-semibold transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Jugar de nuevo</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onExitToLobby}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-[var(--gm-text)] text-xs font-medium transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Ir al inicio</span>
                  </button>
                </div>
              </div>
            )}

            {/* Active Utility Controls */}
            {!finalResult && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-xs font-medium text-[var(--gm-text)] transition-colors"
                >
                  <FlipVertical className="w-3.5 h-3.5" />
                  <span>Girar</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = !muted;
                    setMuted(nextMuted);
                    setSoundMuted(nextMuted);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-xs font-medium text-[var(--gm-text)] transition-colors"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? 'Sin sonido' : 'Sonido'}</span>
                </button>

                {onOpenStylePicker && (
                  <button
                    type="button"
                    onClick={onOpenStylePicker}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-xs font-medium text-[var(--gm-text)] transition-colors"
                  >
                    <Palette className="w-3.5 h-3.5 text-[var(--gm-accent)]" />
                    <span>Estilo</span>
                  </button>
                )}

                {mode === 'online' && activeStatus === 'playing' && onlineSeat !== 'spectator' && (
                  <button
                    type="button"
                    onClick={onOnlineDrawOffer}
                    disabled={onlineRoom?.drawOfferBy === onlineSeat}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] disabled:opacity-50 text-xs font-medium text-[var(--gm-text)] transition-colors"
                  >
                    <Handshake className="w-3.5 h-3.5" />
                    <span>Tablas</span>
                  </button>
                )}

                {activeStatus === 'playing' && !(mode === 'online' && onlineSeat === 'spectator') && (
                  <button
                    type="button"
                    onClick={() => {
                      if (mode === 'online') {
                        onOnlineResign();
                      } else {
                        const loser =
                          mode === 'ai' ? localConfig?.playerColor || 'w' : activeTurn;
                        const winner: PieceColor = loser === 'w' ? 'b' : 'w';
                        finalizeLocalGame(
                          winner,
                          loser === 'w' ? 'Abandono de las blancas' : 'Abandono de las negras',
                          localMoves
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--gm-danger-bg)] hover:bg-[var(--gm-danger-hover)] text-xs font-medium text-[var(--gm-danger-text)] transition-colors"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Rendirse</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onExitToLobby}
                  className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-[var(--gm-text-muted)] hover:text-[var(--gm-text)] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Salir</span>
                </button>
              </div>
            )}
          </div>

          {/* Algebraic Move List */}
          <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-4">
            <h3 className="text-xs font-semibold text-[var(--gm-text-muted)] mb-2.5">
              Planilla de jugadas
            </h3>
            <div className="h-36 sm:h-48 overflow-y-auto chess-scroll pr-1 space-y-1">
              {movePairs.length === 0 ? (
                <p className="text-xs text-[var(--gm-text-dim)] py-4 text-center">
                  Mueve una pieza para iniciar la partida.
                </p>
              ) : (
                movePairs.map((pair) => (
                  <div
                    key={pair.num}
                    className="grid grid-cols-[36px_1fr_1fr] gap-2 text-sm font-mono-tabular py-0.5"
                  >
                    <span className="text-xs text-[var(--gm-text-dim)]">{pair.num}.</span>
                    <span className="text-[var(--gm-text)]">{pair.w}</span>
                    <span className="text-[var(--gm-text-secondary)]">{pair.b || ''}</span>
                  </div>
                ))
              )}
              <div ref={moveListEndRef} />
            </div>
          </div>

          {/* Online Chat */}
          {mode === 'online' && onlineRoom && (
            <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-4 space-y-3">
              <h3 className="text-xs font-semibold text-[var(--gm-text-muted)]">Chat de sala</h3>
              <div className="h-28 sm:h-32 overflow-y-auto chess-scroll space-y-1.5 pr-1 text-xs">
                {onlineRoom.chat.map((c) => (
                  <div key={c.id} className="leading-snug">
                    <span className="font-semibold text-[var(--gm-accent)]">{c.senderName}: </span>
                    <span className="text-[var(--gm-text-secondary)]">{c.text}</span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  onOnlineChat(chatInput.trim());
                  setChatInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Escribe un mensaje..."
                  maxLength={140}
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[var(--gm-surface-alt)] border border-[var(--gm-border)] text-xs text-[var(--gm-text)] placeholder:text-[var(--gm-text-dim)] focus:outline-none focus:border-[var(--gm-accent)]"
                />
                <button
                  type="submit"
                  aria-label="Enviar mensaje"
                  className="p-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-[var(--gm-text)] transition-colors shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </aside>
      </div>

      {/* End-of-Game Victory / Draw / Defeat Modal */}
      {finalResult && !resultModalDismissed && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Resultado de la partida"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md rounded-2xl bg-[var(--gm-surface)] border border-[var(--gm-border-strong)] shadow-2xl p-6 text-center space-y-5"
          >
            <button
              type="button"
              onClick={() => setResultModalDismissed(true)}
              aria-label="Ver tablero"
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-[var(--gm-surface-2)] text-[var(--gm-text-muted)] hover:text-[var(--gm-text)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center space-y-3 pt-1">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center border ${
                  finalResult.winner === 'draw'
                    ? 'bg-[var(--gm-surface-2)] border-[var(--gm-border-strong)] text-[var(--gm-text-secondary)]'
                    : mode === 'local' || finalResult.winner === myPerspectiveColor
                    ? 'bg-[var(--gm-accent-soft)] border-[var(--gm-accent)] text-[var(--gm-accent)]'
                    : 'bg-[var(--gm-danger-bg)] border-[var(--gm-danger-border)] text-[var(--gm-danger-text)]'
                }`}
              >
                {finalResult.winner === 'draw' ? (
                  <Handshake className="w-6 h-6" />
                ) : mode === 'local' || finalResult.winner === myPerspectiveColor ? (
                  <Trophy className="w-6 h-6" />
                ) : (
                  <ShieldAlert className="w-6 h-6" />
                )}
              </div>

              <div>
                <h2 className="text-2xl sm:text-3xl font-display font-semibold text-[var(--gm-text)] text-balance">
                  {resultHeadline} • {formattedReason}
                </h2>
                <p className="mt-1.5 text-xs text-[var(--gm-text-muted)] font-mono-tabular">
                  {activeMoves.length} {activeMoves.length === 1 ? 'movimiento' : 'movimientos'}
                  {myEloDelta !== null && myEloDelta !== 0 && (
                    <>
                      {' · '}
                      <span
                        className={
                          myEloDelta > 0
                            ? 'text-[var(--gm-success-text)]'
                            : 'text-[var(--gm-danger-text)]'
                        }
                      >
                        {myEloDelta > 0 ? `+${myEloDelta} ELO` : `${myEloDelta} ELO`}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {mode === 'online' ? (
                  <button
                    type="button"
                    onClick={onOnlineRematch}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-sm font-semibold transition-colors"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span>
                      {(onlineSeat === 'w' && onlineRoom?.rematchVotes.w) ||
                      (onlineSeat === 'b' && onlineRoom?.rematchVotes.b)
                        ? 'Esperando rival...'
                        : 'Jugar de nuevo'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onRestartLocalOrAI}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-sm font-semibold transition-colors"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span>Jugar de nuevo</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onExitToLobby}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-[var(--gm-text)] text-sm font-medium border border-[var(--gm-border)] transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Ir al inicio</span>
                </button>
              </div>

              {activeMoves.length >= 2 && (
                <button
                  type="button"
                  onClick={onOpenAnalysis}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--gm-success-bg)] hover:opacity-90 text-[var(--gm-success-text)] border border-[var(--gm-success-border)] text-xs font-semibold transition-opacity"
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>
                    {finalResult.reason.toLowerCase().includes('mate')
                      ? 'Ver por dónde evitar el jaque mate'
                      : 'Revisar errores de la partida'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setResultModalDismissed(true)}
                className="w-full py-1.5 text-xs text-[var(--gm-text-muted)] hover:text-[var(--gm-text)] transition-colors"
              >
                Ver tablero final
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

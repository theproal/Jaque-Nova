import React, { useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { motion } from 'motion/react';
import type { BoardArrow, PieceColor, PieceSymbol } from '../types/chess';
import { GAME_STYLES, useGameStyle, type GameStyleId } from '../styles/gameStyles';
import { ChessPiece } from './ChessPieces';

export type BoardTheme = GameStyleId;

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

interface ChessBoardProps {
  fen: string;
  orientation?: PieceColor;
  interactive?: boolean;
  allowedColor?: PieceColor | 'both';
  lastMove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  theme?: GameStyleId;
  compact?: boolean;
  onMove?: (from: string, to: string, promotion?: PieceSymbol) => void;
}

function squareToPercentCenter(square: string, orientation: PieceColor): { x: number; y: number } {
  const fileIdx = FILES.indexOf(square[0]);
  const rankIdx = RANKS.indexOf(square[1]);
  const col = orientation === 'w' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'w' ? rankIdx : 7 - rankIdx;
  return {
    x: col * 12.5 + 6.25,
    y: row * 12.5 + 6.25,
  };
}

function getSquareOffsetPercent(
  fromSq: string,
  toSq: string,
  orientation: PieceColor
): { dx: number; dy: number } {
  const fromFile = FILES.indexOf(fromSq[0]);
  const fromRank = RANKS.indexOf(fromSq[1]);
  const toFile = FILES.indexOf(toSq[0]);
  const toRank = RANKS.indexOf(toSq[1]);

  const fromCol = orientation === 'w' ? fromFile : 7 - fromFile;
  const fromRow = orientation === 'w' ? fromRank : 7 - fromRank;
  const toCol = orientation === 'w' ? toFile : 7 - toFile;
  const toRow = orientation === 'w' ? toRank : 7 - toRank;

  return {
    dx: (fromCol - toCol) * 100,
    dy: (fromRow - toRow) * 100,
  };
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation = 'w',
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  arrows = [],
  theme,
  compact = false,
  onMove,
}) => {
  const contextStyle = useGameStyle();
  const activeStyleId = theme || contextStyle;
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: PieceColor;
  } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const board = chess.board();
  const turn = chess.turn() as PieceColor;
  const inCheck = chess.inCheck();

  const canAct =
    interactive &&
    !chess.isGameOver() &&
    (allowedColor === 'both' || allowedColor === turn);

  const legalMovesFromSelected = useMemo(() => {
    if (!selectedSquare || !canAct) return new Map<string, boolean>();
    const moves = chess.moves({ square: selectedSquare as Square, verbose: true });
    const map = new Map<string, boolean>();
    for (const m of moves) {
      map.set(m.to, Boolean(m.promotion));
    }
    return map;
  }, [chess, selectedSquare, canAct]);

  const kingInCheckSquare = useMemo(() => {
    if (!inCheck) return null;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.type === 'k' && piece.color === turn) {
          return `${FILES[c]}${RANKS[r]}`;
        }
      }
    }
    return null;
  }, [board, inCheck, turn]);

  const palette = (GAME_STYLES[activeStyleId] || GAME_STYLES['classic-walnut']).board;

  const attemptMove = (from: string, to: string) => {
    if (!canAct || !onMove) return;
    const moves = chess.moves({ square: from as Square, verbose: true });
    const matching = moves.filter((m) => m.to === to);
    if (matching.length === 0) return;

    if (matching.some((m) => Boolean(m.promotion))) {
      setPendingPromotion({ from, to, color: turn });
      setSelectedSquare(null);
      return;
    }

    setSelectedSquare(null);
    onMove(from, to);
  };

  const handleSquareClick = (sq: string, pieceColor?: PieceColor) => {
    if (!canAct) {
      setSelectedSquare(null);
      return;
    }

    if (selectedSquare === sq) {
      setSelectedSquare(null);
      return;
    }

    if (selectedSquare && legalMovesFromSelected.has(sq)) {
      attemptMove(selectedSquare, sq);
      return;
    }

    if (pieceColor && pieceColor === turn && (allowedColor === 'both' || pieceColor === allowedColor)) {
      setSelectedSquare(sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const displayRows = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const displayCols = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  // Detect castling rook secondary animation
  const castlingRookMove = useMemo(() => {
    if (!lastMove) return null;
    const { from, to } = lastMove;
    if (from === 'e1' && to === 'g1') return { from: 'h1', to: 'f1' };
    if (from === 'e1' && to === 'c1') return { from: 'a1', to: 'd1' };
    if (from === 'e8' && to === 'g8') return { from: 'h8', to: 'f8' };
    if (from === 'e8' && to === 'c8') return { from: 'a8', to: 'd8' };
    return null;
  }, [lastMove]);

  return (
    <div className="relative select-none touch-manipulation w-full aspect-square rounded-lg overflow-hidden border border-[var(--gm-border-strong)] shadow-2xl">
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {displayRows.map((r, visualRowIdx) =>
          displayCols.map((c, visualColIdx) => {
            const sqName = `${FILES[c]}${RANKS[r]}`;
            const piece = board[r][c];
            const isLight = (r + c) % 2 === 0;
            const isSelected = selectedSquare === sqName;
            const isLastFrom = lastMove?.from === sqName;
            const isLastTo = lastMove?.to === sqName;
            const isTarget = legalMovesFromSelected.has(sqName);
            const isCheckSq = kingInCheckSquare === sqName;

            const isPrimaryMovedDest = Boolean(piece && lastMove && lastMove.to === sqName);
            const isCastlingRookDest = Boolean(
              piece &&
                piece.type === 'r' &&
                castlingRookMove &&
                castlingRookMove.to === sqName
            );
            const animSourceSq = isPrimaryMovedDest
              ? lastMove!.from
              : isCastlingRookDest
              ? castlingRookMove!.from
              : null;

            const animOffset = animSourceSq
              ? getSquareOffsetPercent(animSourceSq, sqName, orientation)
              : null;

            const showRankCoord = visualColIdx === 0;
            const showFileCoord = visualRowIdx === 7;

            let bg = isLight ? palette.light : palette.dark;
            if (isSelected) {
              bg = isLight ? palette.selectedLight : palette.selectedDark;
            } else if (isLastFrom || isLastTo) {
              bg = isLight ? palette.lastLight : palette.lastDark;
            }

            return (
              <button
                key={sqName}
                type="button"
                aria-label={`Casilla ${sqName}`}
                onClick={() => handleSquareClick(sqName, piece?.color as PieceColor | undefined)}
                onDragOver={(e) => {
                  if (canAct) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom && dragFrom !== sqName) {
                    attemptMove(dragFrom, sqName);
                  }
                  setDragFrom(null);
                }}
                style={{ backgroundColor: bg }}
                className={`relative flex items-center justify-center p-0 border-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gm-accent)] focus-visible:ring-inset transition-colors duration-100 ${
                  animOffset ? 'z-20' : ''
                }`}
              >
                {isCheckSq && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(220,38,38,0.75) 0%, rgba(220,38,38,0.35) 55%, rgba(220,38,38,0) 78%)',
                    }}
                  />
                )}

                {showRankCoord && (
                  <span
                    style={{ color: isLight ? palette.coordLight : palette.coordDark }}
                    className={`absolute top-0.5 left-1 font-mono-tabular font-semibold leading-none pointer-events-none ${
                      compact ? 'text-[9px]' : 'text-[10px] sm:text-[11px]'
                    }`}
                  >
                    {RANKS[r]}
                  </span>
                )}

                {showFileCoord && (
                  <span
                    style={{ color: isLight ? palette.coordLight : palette.coordDark }}
                    className={`absolute bottom-0.5 right-1 font-mono-tabular font-semibold leading-none pointer-events-none ${
                      compact ? 'text-[9px]' : 'text-[10px] sm:text-[11px]'
                    }`}
                  >
                    {FILES[c]}
                  </span>
                )}

                {piece && (
                  <motion.div
                    key={
                      animOffset
                        ? `move-${fen}-${animSourceSq}-${sqName}`
                        : `static-${sqName}`
                    }
                    initial={
                      animOffset
                        ? { x: `${animOffset.dx}%`, y: `${animOffset.dy}%`, scale: 1.07 }
                        : false
                    }
                    animate={{ x: '0%', y: '0%', scale: 1 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="relative z-10 w-full h-full flex items-center justify-center"
                  >
                    <div
                      draggable={
                        canAct &&
                        piece.color === turn &&
                        (allowedColor === 'both' || piece.color === allowedColor)
                      }
                      onDragStart={() => {
                        if (!canAct) return;
                        setDragFrom(sqName);
                        setSelectedSquare(sqName);
                      }}
                      onDragEnd={() => setDragFrom(null)}
                      className={`w-[86%] h-[86%] ${
                        canAct && piece.color === turn
                          ? 'cursor-grab active:cursor-grabbing hover:scale-[1.04] transition-transform duration-150'
                          : ''
                      }`}
                    >
                      <ChessPiece
                        color={piece.color as PieceColor}
                        piece={piece.type as PieceSymbol}
                        styleId={activeStyleId}
                      />
                    </div>
                  </motion.div>
                )}

                {isTarget && !piece && (
                  <span className="absolute z-20 w-[28%] h-[28%] rounded-full bg-black/28 pointer-events-none" />
                )}

                {isTarget && piece && (
                  <span className="absolute inset-[5%] z-20 rounded-full border-[3.5px] border-black/32 pointer-events-none" />
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Tactical SVG Arrows Overlay (used for Checkmate Avoidance Reminder & Analysis) */}
      {arrows.length > 0 && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none z-30"
        >
          <defs>
            <marker
              id="arrow-red"
              markerWidth="4"
              markerHeight="4"
              refX="2.4"
              refY="2"
              orient="auto"
            >
              <path d="M 0,0.4 L 3.4,2 L 0,3.6 Z" fill="#EF4444" />
            </marker>
            <marker
              id="arrow-emerald"
              markerWidth="4"
              markerHeight="4"
              refX="2.4"
              refY="2"
              orient="auto"
            >
              <path d="M 0,0.4 L 3.4,2 L 0,3.6 Z" fill="#10B981" />
            </marker>
            <marker
              id="arrow-gold"
              markerWidth="4"
              markerHeight="4"
              refX="2.4"
              refY="2"
              orient="auto"
            >
              <path d="M 0,0.4 L 3.4,2 L 0,3.6 Z" fill="#D4A853" />
            </marker>
          </defs>
          {arrows.map((arrow, i) => {
            const p1 = squareToPercentCenter(arrow.from, orientation);
            const p2 = squareToPercentCenter(arrow.to, orientation);
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy) || 1;
            const ux = dx / len;
            const uy = dy / len;
            const x1 = p1.x + ux * 2.2;
            const y1 = p1.y + uy * 2.2;
            const x2 = p2.x - ux * 3.1;
            const y2 = p2.y - uy * 3.1;
            const strokeColor =
              arrow.color === 'red'
                ? 'rgba(239, 68, 68, 0.88)'
                : arrow.color === 'emerald'
                ? 'rgba(16, 185, 129, 0.92)'
                : 'rgba(212, 168, 83, 0.9)';
            const markerId =
              arrow.color === 'red'
                ? 'url(#arrow-red)'
                : arrow.color === 'emerald'
                ? 'url(#arrow-emerald)'
                : 'url(#arrow-gold)';
            return (
              <line
                key={`${arrow.from}-${arrow.to}-${i}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={strokeColor}
                strokeWidth="2.1"
                strokeLinecap="round"
                markerEnd={markerId}
              />
            );
          })}
        </svg>
      )}

      {/* Pawn Promotion Picker */}
      {pendingPromotion && (
        <div className="absolute inset-0 z-40 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-[var(--gm-surface)] border border-[var(--gm-border-strong)] rounded-xl p-4 shadow-2xl max-w-xs w-full">
            <p className="text-sm font-medium text-[var(--gm-text)] text-center mb-3">
              Elige pieza de coronación
            </p>
            <div className="grid grid-cols-4 gap-2">
              {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => {
                    const { from, to } = pendingPromotion;
                    setPendingPromotion(null);
                    onMove?.(from, to, promo);
                  }}
                  className="aspect-square rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] border border-[var(--gm-border)] hover:border-[var(--gm-accent)] p-2 transition-colors flex flex-col items-center justify-center"
                >
                  <ChessPiece
                    color={pendingPromotion.color}
                    piece={promo}
                    className="w-10 h-10"
                    styleId={activeStyleId}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingPromotion(null)}
              className="mt-3 w-full py-1.5 text-xs text-[var(--gm-text-muted)] hover:text-[var(--gm-text)] transition-colors"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

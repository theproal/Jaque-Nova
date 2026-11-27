import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  ShieldCheck,
  FlipVertical,
  Trash2,
} from 'lucide-react';
import type { BoardArrow, CompletedGameAnalysis, PieceColor } from '../types/chess';
import type { GameStyleId } from '../styles/gameStyles';
import { ChessBoard } from './ChessBoard';

interface AnalysisViewProps {
  analysis: CompletedGameAnalysis | null;
  theme?: GameStyleId;
  onBackToPlay: () => void;
  onDeleteSavedGame?: (savedGameId: string) => Promise<void>;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  analysis,
  theme,
  onBackToPlay,
  onDeleteSavedGame,
}) => {
  const [plyIndex, setPlyIndex] = useState<number>(() => {
    if (!analysis) return 0;
    return analysis.primaryReminder ? analysis.primaryReminder.plyIndex : analysis.moves.length;
  });
  const [showSafePreview, setShowSafePreview] = useState<boolean>(false);
  const [orientation, setOrientation] = useState<PieceColor>(analysis?.playerColor || 'w');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setShowSafePreview(false);
    setConfirmDelete(false);
    if (!analysis) {
      setPlyIndex(0);
      setOrientation('w');
    } else {
      setPlyIndex(analysis.primaryReminder ? analysis.primaryReminder.plyIndex : analysis.moves.length);
      setOrientation(analysis.playerColor);
    }
  }, [analysis]);

  const allInsights = useMemo(() => {
    if (!analysis) return [];
    const items = [];
    if (analysis.primaryReminder) items.push(analysis.primaryReminder);
    items.push(...analysis.otherMistakes);
    return items.sort((a, b) => a.plyIndex - b.plyIndex);
  }, [analysis]);

  const activeInsight = useMemo(() => {
    return allInsights.find((item) => item.plyIndex === plyIndex) || null;
  }, [allInsights, plyIndex]);

  const { displayFen, arrows, lastMove } = useMemo(() => {
    if (!analysis) {
      return { displayFen: new Chess().fen(), arrows: [] as BoardArrow[], lastMove: null };
    }

    // If user toggled "Simular jugada segura" at an insight ply
    if (activeInsight && showSafePreview) {
      const c = new Chess(activeInsight.fenBefore);
      c.move({
        from: activeInsight.bestEscapeMove.from,
        to: activeInsight.bestEscapeMove.to,
        promotion: 'q',
      });
      return {
        displayFen: c.fen(),
        arrows: [
          {
            from: activeInsight.bestEscapeMove.from,
            to: activeInsight.bestEscapeMove.to,
            color: 'emerald' as const,
          },
        ],
        lastMove: {
          from: activeInsight.bestEscapeMove.from,
          to: activeInsight.bestEscapeMove.to,
        },
      };
    }

    const baseFen =
      plyIndex === 0 ? new Chess().fen() : analysis.moves[plyIndex - 1]?.fenAfter || new Chess().fen();

    const prevMove =
      plyIndex > 0
        ? {
            from: analysis.moves[plyIndex - 1].from,
            to: analysis.moves[plyIndex - 1].to,
          }
        : null;

    const currentArrows: BoardArrow[] = activeInsight
      ? [
          {
            from: activeInsight.actualMove.from,
            to: activeInsight.actualMove.to,
            color: 'red',
          },
          {
            from: activeInsight.bestEscapeMove.from,
            to: activeInsight.bestEscapeMove.to,
            color: 'emerald',
          },
        ]
      : [];

    return {
      displayFen: baseFen,
      arrows: currentArrows,
      lastMove: prevMove,
    };
  }, [analysis, plyIndex, activeInsight, showSafePreview]);

  if (!analysis) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 text-center">
        <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-8">
          <h2 className="text-3xl font-display font-semibold text-[var(--gm-text)]">
            Sin partida anterior registrada
          </h2>
          <p className="mt-3 text-sm text-[var(--gm-text-muted)] max-w-md mx-auto leading-relaxed">
            Juega una partida contra la máquina o en una sala multijugador para desbloquear el análisis
            post-partida y el recordatorio de jugadas que evitan el jaque mate.
          </p>
          <button
            type="button"
            onClick={onBackToPlay}
            className="mt-6 px-5 py-2.5 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-sm font-semibold transition-colors"
          >
            Ir a jugar
          </button>
        </div>
      </div>
    );
  }

  const movePairs: { num: number; white?: string; black?: string; wPly: number; bPly: number }[] = [];
  for (let i = 0; i < analysis.moves.length; i += 2) {
    movePairs.push({
      num: Math.floor(i / 2) + 1,
      white: analysis.moves[i]?.san,
      black: analysis.moves[i + 1]?.san,
      wPly: i + 1,
      bPly: i + 2,
    });
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5 sm:mb-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--gm-text-muted)]">
            <span>Revisión de partida anterior</span>
            <span aria-hidden="true">·</span>
            <span>vs {analysis.opponentName}</span>
            <span aria-hidden="true">·</span>
            <span>{analysis.reason}</span>
          </div>
          <h2 className="mt-1 text-2xl sm:text-3xl font-display font-semibold text-[var(--gm-text)]">
            Análisis de errores y rutas de salvación
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {analysis.primaryReminder && (
            <button
              type="button"
              onClick={() => {
                setShowSafePreview(false);
                setPlyIndex(analysis.primaryReminder!.plyIndex);
              }}
              className="px-4 py-2 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Ir al punto crítico (Jugada {analysis.primaryReminder.moveNumber})
            </button>
          )}

          {analysis.savedGameId && onDeleteSavedGame && (
            confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={async () => {
                    if (!analysis.savedGameId) return;
                    setDeleting(true);
                    try {
                      await onDeleteSavedGame(analysis.savedGameId);
                    } finally {
                      setDeleting(false);
                      setConfirmDelete(false);
                    }
                  }}
                  className="px-3 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  {deleting ? 'Eliminando...' : 'Confirmar borrado'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-2 rounded-lg bg-[var(--gm-surface-2)] text-xs text-[var(--gm-text-secondary)]"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--gm-danger-bg)] hover:bg-[var(--gm-danger-hover)] text-xs font-medium text-[var(--gm-danger-text)] border border-[var(--gm-danger-border)] transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar partida</span>
              </button>
            )
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,540px)_1fr] gap-5 sm:gap-6 items-start">
        {/* Left: Board & Controls */}
        <div className="min-w-0 space-y-3">
          <ChessBoard
            fen={displayFen}
            orientation={orientation}
            interactive={false}
            lastMove={lastMove}
            arrows={arrows}
            theme={theme}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--gm-surface)] border border-[var(--gm-border)] rounded-lg p-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Inicio"
                onClick={() => {
                  setShowSafePreview(false);
                  setPlyIndex(0);
                }}
                className="p-2 rounded-md hover:bg-[var(--gm-surface-2)] text-[var(--gm-text-secondary)] transition-colors"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Anterior"
                onClick={() => {
                  setShowSafePreview(false);
                  setPlyIndex((p) => Math.max(0, p - 1));
                }}
                className="p-2 rounded-md hover:bg-[var(--gm-surface-2)] text-[var(--gm-text-secondary)] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Siguiente"
                onClick={() => {
                  setShowSafePreview(false);
                  setPlyIndex((p) => Math.min(analysis.moves.length, p + 1));
                }}
                className="p-2 rounded-md hover:bg-[var(--gm-surface-2)] text-[var(--gm-text-secondary)] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Final"
                onClick={() => {
                  setShowSafePreview(false);
                  setPlyIndex(analysis.moves.length);
                }}
                className="p-2 rounded-md hover:bg-[var(--gm-surface-2)] text-[var(--gm-text-secondary)] transition-colors"
              >
                <ChevronLast className="w-4 h-4" />
              </button>
            </div>

            <span className="font-mono-tabular text-xs text-[var(--gm-text-muted)]">
              <span className="hidden sm:inline">Movimiento </span>
              <span className="sm:hidden">Mov. </span>
              {plyIndex} / {analysis.moves.length}
            </span>

            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-xs text-[var(--gm-text)] transition-colors"
            >
              <FlipVertical className="w-3.5 h-3.5" />
              <span>Girar</span>
            </button>
          </div>
        </div>

        {/* Right: Insight Breakdown & Move History */}
        <div className="min-w-0 space-y-5">
          {activeInsight ? (
            <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-4 sm:p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs text-[var(--gm-accent)] font-medium">
                    {activeInsight.severity === 'mate_fatal'
                      ? 'Alerta de jaque mate'
                      : 'Momento táctico'}
                  </span>
                  <h3 className="text-lg font-semibold text-[var(--gm-text)] mt-0.5">
                    {activeInsight.titleEs}
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-[var(--gm-danger-bg)] border border-[var(--gm-danger-border)] p-3">
                  <div className="flex items-center gap-2 text-[var(--gm-danger-text)] text-xs font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Tu jugada (flecha roja)</span>
                  </div>
                  <p className="mt-1 font-mono-tabular text-base font-semibold text-[var(--gm-text)]">
                    {activeInsight.actualMove.san}{' '}
                    <span className="text-xs font-normal text-[var(--gm-text-muted)]">
                      ({activeInsight.actualMove.from} → {activeInsight.actualMove.to})
                    </span>
                  </p>
                </div>

                <div className="rounded-lg bg-[var(--gm-success-bg)] border border-[var(--gm-success-border)] p-3">
                  <div className="flex items-center gap-2 text-[var(--gm-success-text)] text-xs font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Alternativa segura (flecha verde)</span>
                  </div>
                  <p className="mt-1 font-mono-tabular text-base font-semibold text-[var(--gm-text)]">
                    {activeInsight.bestEscapeMove.san}{' '}
                    <span className="text-xs font-normal text-[var(--gm-text-muted)]">
                      ({activeInsight.bestEscapeMove.from} → {activeInsight.bestEscapeMove.to})
                    </span>
                  </p>
                </div>
              </div>

              <p className="text-sm text-[var(--gm-text-secondary)] leading-relaxed">
                {activeInsight.explanationEs}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSafePreview((v) => !v)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    showSafePreview
                      ? 'bg-[#059669] text-white'
                      : 'bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-[var(--gm-text)]'
                  }`}
                >
                  {showSafePreview
                    ? 'Volver a posición antes del error'
                    : `Ver tablero tras jugar ${activeInsight.bestEscapeMove.san}`}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-5">
              <h3 className="text-base font-semibold text-[var(--gm-text)]">
                Momentos clave detectados ({allInsights.length})
              </h3>
              {allInsights.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--gm-text-muted)]">
                  No se detectaron errores graves en esta partida. Navega por las jugadas debajo.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {allInsights.map((ins) => (
                    <button
                      key={ins.plyIndex}
                      type="button"
                      onClick={() => {
                        setShowSafePreview(false);
                        setPlyIndex(ins.plyIndex);
                      }}
                      className="w-full text-left p-3 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] border border-[var(--gm-border)] transition-colors flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-[var(--gm-text)]">{ins.titleEs}</p>
                        <p className="text-xs text-[var(--gm-text-muted)] mt-0.5">
                          Jugaste {ins.actualMove.san} · Recomendado: {ins.bestEscapeMove.san}
                        </p>
                      </div>
                      <span className="text-xs text-[var(--gm-accent)] font-medium whitespace-nowrap">
                        Ver tablero
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Move list */}
          <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-4">
            <h4 className="text-sm font-semibold text-[var(--gm-text)] mb-3">Registro de jugadas</h4>
            <div className="max-h-64 overflow-y-auto chess-scroll pr-1 space-y-1">
              {movePairs.map((pair) => {
                const wInsight = allInsights.find((i) => i.plyIndex === pair.wPly - 1);
                const bInsight = allInsights.find((i) => i.plyIndex === pair.bPly - 1);
                return (
                  <div
                    key={pair.num}
                    className="grid grid-cols-[40px_1fr_1fr] gap-2 items-center text-sm font-mono-tabular"
                  >
                    <span className="text-xs text-[var(--gm-text-dim)]">{pair.num}.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSafePreview(false);
                        setPlyIndex(wInsight ? wInsight.plyIndex : pair.wPly);
                      }}
                      className={`text-left px-2.5 py-1 rounded transition-colors ${
                        plyIndex === pair.wPly || (wInsight && plyIndex === wInsight.plyIndex)
                          ? 'bg-[var(--gm-accent-soft)] text-[var(--gm-text)] font-semibold'
                          : 'hover:bg-[var(--gm-surface-2)] text-[var(--gm-text-secondary)]'
                      }`}
                    >
                      {pair.white}
                      {wInsight ? ' ?' : ''}
                    </button>
                    {pair.black ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowSafePreview(false);
                          setPlyIndex(bInsight ? bInsight.plyIndex : pair.bPly);
                        }}
                        className={`text-left px-2.5 py-1 rounded transition-colors ${
                          plyIndex === pair.bPly || (bInsight && plyIndex === bInsight.plyIndex)
                            ? 'bg-[var(--gm-accent-soft)] text-[var(--gm-text)] font-semibold'
                            : 'hover:bg-[var(--gm-surface-2)] text-[var(--gm-text-secondary)]'
                        }`}
                      >
                        {pair.black}
                        {bInsight ? ' ?' : ''}
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

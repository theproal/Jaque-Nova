import React, { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRight, RotateCcw, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { BoardArrow, CompletedGameAnalysis } from '../types/chess';
import type { GameStyleId } from '../styles/gameStyles';
import { ChessBoard } from './ChessBoard';

interface MistakeReminderCardProps {
  analysis: CompletedGameAnalysis | null;
  theme?: GameStyleId;
  onOpenFullAnalysis: () => void;
}

type PreviewStage = 'before' | 'safe' | 'actual';

export const MistakeReminderCard: React.FC<MistakeReminderCardProps> = ({
  analysis,
  theme,
  onOpenFullAnalysis,
}) => {
  const [stage, setStage] = useState<PreviewStage>('before');

  const reminder = analysis?.primaryReminder || null;

  const { previewFen, arrows, lastMove } = useMemo(() => {
    if (!reminder) {
      return {
        previewFen: new Chess().fen(),
        arrows: [] as BoardArrow[],
        lastMove: null,
      };
    }

    if (stage === 'safe') {
      const c = new Chess(reminder.fenBefore);
      c.move({
        from: reminder.bestEscapeMove.from,
        to: reminder.bestEscapeMove.to,
        promotion: 'q',
      });
      return {
        previewFen: c.fen(),
        arrows: [
          {
            from: reminder.bestEscapeMove.from,
            to: reminder.bestEscapeMove.to,
            color: 'emerald' as const,
          },
        ],
        lastMove: { from: reminder.bestEscapeMove.from, to: reminder.bestEscapeMove.to },
      };
    }

    if (stage === 'actual') {
      const c = new Chess(reminder.fenBefore);
      c.move({
        from: reminder.actualMove.from,
        to: reminder.actualMove.to,
        promotion: 'q',
      });
      const actArrows: BoardArrow[] = [
        {
          from: reminder.actualMove.from,
          to: reminder.actualMove.to,
          color: 'red',
        },
      ];
      if (reminder.mateResponse) {
        actArrows.push({
          from: reminder.mateResponse.from,
          to: reminder.mateResponse.to,
          color: 'gold',
        });
      }
      return {
        previewFen: c.fen(),
        arrows: actArrows,
        lastMove: { from: reminder.actualMove.from, to: reminder.actualMove.to },
      };
    }

    return {
      previewFen: reminder.fenBefore,
      arrows: [
        {
          from: reminder.actualMove.from,
          to: reminder.actualMove.to,
          color: 'red' as const,
        },
        {
          from: reminder.bestEscapeMove.from,
          to: reminder.bestEscapeMove.to,
          color: 'emerald' as const,
        },
      ],
      lastMove: null,
    };
  }, [reminder, stage]);

  if (!analysis) {
    return (
      <section className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[var(--gm-text)]">
              Recordatorio de errores de la partida anterior
            </h3>
            <p className="mt-1.5 text-sm text-[var(--gm-text-muted)] leading-relaxed max-w-2xl">
              Cuando finalices una partida, aquí aparecerá automáticamente el tablero en el punto crítico
              indicando con una flecha verde por dónde pudiste haber movido para evitar el jaque mate o
              conservar tu ventaja.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--gm-border)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--gm-text-muted)]">
            <span>Recordatorio de tu última partida</span>
            <span aria-hidden="true">·</span>
            <span>vs {analysis.opponentName}</span>
            <span aria-hidden="true">·</span>
            <span>{analysis.reason}</span>
          </div>
          <h3 className="mt-1 text-base sm:text-lg font-semibold text-[var(--gm-text)]">
            {reminder
              ? reminder.titleEs
              : 'Partida sólida: no se detectaron errores graves hacia jaque mate'}
          </h3>
        </div>

        <button
          type="button"
          onClick={onOpenFullAnalysis}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-xs font-medium text-[var(--gm-text)] border border-[var(--gm-border)] transition-colors whitespace-nowrap shrink-0"
        >
          <span>Análisis completo</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {reminder ? (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5 items-start">
          <div className="w-full max-w-[240px] mx-auto md:mx-0">
            <ChessBoard
              fen={previewFen}
              orientation={analysis.playerColor}
              interactive={false}
              lastMove={lastMove}
              arrows={arrows}
              theme={theme}
              compact
            />
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <div className="flex items-center gap-2 text-[var(--gm-danger-text)]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Jugaste{' '}
                    <strong className="font-mono-tabular text-[var(--gm-text)]">
                      {reminder.actualMove.san}
                    </strong>{' '}
                    ({reminder.actualMove.from} → {reminder.actualMove.to})
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[var(--gm-success-text)]">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    Debiste mover{' '}
                    <strong className="font-mono-tabular text-[var(--gm-text)]">
                      {reminder.bestEscapeMove.san}
                    </strong>{' '}
                    ({reminder.bestEscapeMove.from} → {reminder.bestEscapeMove.to})
                  </span>
                </div>
              </div>

              <p className="text-sm text-[var(--gm-text-secondary)] leading-relaxed">
                {reminder.explanationEs}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStage('before')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors sm:whitespace-nowrap ${
                  stage === 'before'
                    ? 'bg-[var(--gm-accent)] text-[var(--gm-accent-fg)]'
                    : 'bg-[var(--gm-surface-2)] text-[var(--gm-text-secondary)] hover:bg-[var(--gm-surface-hover)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  Posición previa
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStage('safe')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors sm:whitespace-nowrap ${
                  stage === 'safe'
                    ? 'bg-[#059669] text-white'
                    : 'bg-[var(--gm-surface-2)] text-[var(--gm-text-secondary)] hover:bg-[var(--gm-surface-hover)]'
                }`}
              >
                Simular ruta segura ({reminder.bestEscapeMove.san})
              </button>

              <button
                type="button"
                onClick={() => setStage('actual')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors sm:whitespace-nowrap ${
                  stage === 'actual'
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[var(--gm-surface-2)] text-[var(--gm-text-secondary)] hover:bg-[var(--gm-surface-hover)]'
                }`}
              >
                Ver error ({reminder.actualMove.san})
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-[var(--gm-text-muted)]">
          No cometiste errores críticos hacia jaque mate en tu última partida contra {analysis.opponentName}.
          Puedes revisar todas las jugadas paso a paso en el análisis completo.
        </p>
      )}
    </section>
  );
};

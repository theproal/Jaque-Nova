import React, { useState } from 'react';
import { Trash2, Eye, ShieldAlert } from 'lucide-react';
import type { AuthUser, SavedGameRecord } from '../types/chess';
import { GoogleMark } from './GoogleMark';

interface SavedGamesViewProps {
  authUser: AuthUser | null;
  authBusy?: boolean;
  games: SavedGameRecord[];
  loading: boolean;
  onSignInWithGoogle: () => void;
  onInspectGame: (game: SavedGameRecord) => void;
  onDeleteGame: (gameId: string) => Promise<void>;
  onStartPlaying: () => void;
}

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export const SavedGamesView: React.FC<SavedGamesViewProps> = ({
  authUser,
  authBusy = false,
  games,
  loading,
  onSignInWithGoogle,
  onInspectGame,
  onDeleteGame,
  onStartPlaying,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!authUser) {
    return (
      <div className="max-w-3xl mx-auto py-4 sm:py-8">
        <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-5 sm:p-8 text-center space-y-4">
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-[var(--gm-text)]">
            Guarda tus partidas con Google
          </h2>
          <p className="text-sm text-[var(--gm-text-muted)] max-w-md mx-auto leading-relaxed">
            Inicia sesión con tu cuenta de Google para que todas tus partidas, estadísticas ELO y
            recordatorios de jaque mate queden guardados y puedas consultarlos o eliminarlos en
            cualquier momento.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignInWithGoogle}
              className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-white hover:bg-[#F5F5F4] disabled:opacity-60 text-[#1C1917] border border-[var(--gm-border-strong)] text-sm font-semibold transition-colors"
            >
              <GoogleMark className="w-4 h-4 shrink-0" />
              <span>{authBusy ? 'Conectando...' : 'Continuar con Google'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleConfirmDelete = async (gameId: string) => {
    setDeletingId(gameId);
    try {
      await onDeleteGame(gameId);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[var(--gm-text-muted)]">
            Cuenta de {authUser.displayName} · {games.length}{' '}
            {games.length === 1 ? 'partida guardada' : 'partidas guardadas'}
          </p>
          <h2 className="mt-1 text-3xl font-display font-semibold text-[var(--gm-text)]">
            Mis Partidas Guardadas
          </h2>
        </div>

        <button
          type="button"
          onClick={onStartPlaying}
          className="px-4 py-2 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Jugar nueva partida
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-8 text-center text-sm text-[var(--gm-text-muted)]">
          Cargando partidas guardadas...
        </div>
      ) : games.length === 0 ? (
        <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-8 text-center space-y-3">
          <p className="text-base font-medium text-[var(--gm-text)]">
            Todavía no tienes partidas guardadas en tu cuenta
          </p>
          <p className="text-sm text-[var(--gm-text-muted)] max-w-md mx-auto">
            Cada partida que termines contra la máquina o en multijugador se guardará
            automáticamente aquí.
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] divide-y divide-[var(--gm-border-subtle)] overflow-hidden">
          {games.map((game) => {
            const won = game.result === game.playerColor;
            const draw = game.result === 'draw';
            const outcomeLabel = draw ? 'Tablas' : won ? 'Victoria' : 'Derrota';
            const outcomeColor = draw
              ? 'var(--gm-text-secondary)'
              : won
              ? 'var(--gm-success-text)'
              : 'var(--gm-danger-text)';

            const modeLabel =
              game.mode === 'online'
                ? 'Multijugador'
                : game.mode === 'ai'
                ? 'Contra Máquina'
                : 'Duelo Local';

            const isConfirming = confirmDeleteId === game.id;
            const isDeleting = deletingId === game.id;

            return (
              <div
                key={game.id}
                className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-[var(--gm-surface-hover)]/40 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold" style={{ color: outcomeColor }}>
                      {outcomeLabel}
                    </span>
                    <span className="text-[var(--gm-text-dim)]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-medium text-[var(--gm-text)]">
                      vs {game.opponentName}
                    </span>
                    <span className="text-[var(--gm-text-dim)]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-[var(--gm-text-muted)]">{game.reason}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--gm-text-muted)]">
                    <span>{modeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Jugaste con {game.playerColor === 'w' ? 'Blancas' : 'Negras'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{game.moves.length} movimientos</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(game.playedAt)}</span>
                    {game.analysis?.primaryReminder && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[var(--gm-accent)]">
                          <ShieldAlert className="w-3 h-3" />
                          {game.analysis.endedInMateAgainstPlayer
                            ? 'Con ruta para evitar mate'
                            : 'Con sugerencia táctica'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onInspectGame(game)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-xs font-medium text-[var(--gm-text)] border border-[var(--gm-border)] transition-colors whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Ver análisis</span>
                  </button>

                  {isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleConfirmDelete(game.id)}
                        className="px-3 py-2 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        {isDeleting ? 'Eliminando...' : 'Confirmar'}
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-xs text-[var(--gm-text-secondary)] transition-colors"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(game.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--gm-danger-bg)] hover:bg-[var(--gm-danger-hover)] text-xs font-medium text-[var(--gm-danger-text)] border border-[var(--gm-danger-border)] transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

import React from 'react';
import { X, RotateCcw, Check } from 'lucide-react';
import {
  DEFAULT_GAME_STYLE_ID,
  GAME_STYLES,
  GAME_STYLE_LIST,
  type GameStyleId,
} from '../styles/gameStyles';
import { ChessPiece } from './ChessPieces';

interface GameStyleModalProps {
  isOpen: boolean;
  currentStyle: GameStyleId;
  previousStyle: GameStyleId | null;
  onSelectStyle: (styleId: GameStyleId) => void;
  onRestorePrevious: () => void;
  onClose: () => void;
}

export const GameStyleModal: React.FC<GameStyleModalProps> = ({
  isOpen,
  currentStyle,
  previousStyle,
  onSelectStyle,
  onRestorePrevious,
  onClose,
}) => {
  if (!isOpen) return null;

  const activeConfig = GAME_STYLES[currentStyle] || GAME_STYLES[DEFAULT_GAME_STYLE_ID];
  const prevConfig =
    previousStyle && previousStyle !== currentStyle ? GAME_STYLES[previousStyle] : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Estilos visuales del juego"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto chess-scroll rounded-2xl bg-[var(--gm-surface)] border border-[var(--gm-border-strong)] shadow-2xl p-4 sm:p-6 space-y-5 text-[var(--gm-text)]">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--gm-border)]">
          <div>
            <p className="text-xs text-[var(--gm-text-muted)]">
              Personalización guardada · Estilo activo: {activeConfig.name}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-display font-semibold text-[var(--gm-text)]">
              Estilos del Juego
            </h2>
            <p className="mt-1 text-sm text-[var(--gm-text-muted)]">
              Cambia libremente el tablero, las piezas y la paleta completa. Tu estilo actual y el
              anterior quedan guardados automáticamente.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de estilos"
            className="p-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] text-[var(--gm-text-muted)] hover:text-[var(--gm-text)] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Saved Previous Style Quick-Restore Bar */}
        {(prevConfig || currentStyle !== DEFAULT_GAME_STYLE_ID) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--gm-surface-alt)] border border-[var(--gm-border)] px-4 py-3">
            <div className="text-xs text-[var(--gm-text-secondary)]">
              {prevConfig ? (
                <span>
                  Estilo guardado anterior: <strong className="text-[var(--gm-text)]">{prevConfig.name}</strong>
                </span>
              ) : (
                <span>El estilo original Clásico Nogal siempre permanece disponible.</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {prevConfig && (
                <button
                  type="button"
                  onClick={onRestorePrevious}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Volver a {prevConfig.name}</span>
                </button>
              )}

              {currentStyle !== DEFAULT_GAME_STYLE_ID &&
                prevConfig?.id !== DEFAULT_GAME_STYLE_ID && (
                  <button
                    type="button"
                    onClick={() => onSelectStyle(DEFAULT_GAME_STYLE_ID)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] border border-[var(--gm-border)] text-xs font-medium text-[var(--gm-text)] transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restaurar original</span>
                  </button>
                )}
            </div>
          </div>
        )}

        {/* Style Presets Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {GAME_STYLE_LIST.map((preset) => {
            const isActive = preset.id === currentStyle;
            const isPrevious = preset.id === previousStyle && !isActive;

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectStyle(preset.id)}
                className="text-left rounded-xl p-3.5 transition-all duration-150 flex flex-col justify-between gap-3 border"
                style={{
                  backgroundColor: preset.ui.surface,
                  color: preset.ui.text,
                  borderColor: isActive ? preset.ui.accent : preset.ui.borderStrong,
                  boxShadow: isActive ? `0 0 0 1px ${preset.ui.accent}` : undefined,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm truncate">{preset.name}</span>
                    </div>
                    <p
                      className="mt-1 text-xs leading-snug line-clamp-2"
                      style={{ color: preset.ui.textMuted }}
                    >
                      {preset.subtitle}
                    </p>
                  </div>

                  {isActive ? (
                    <span
                      className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: preset.ui.accent,
                        color: preset.ui.accentFg,
                      }}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <span
                      className="w-4 h-4 rounded-full border shrink-0 mt-0.5"
                      style={{
                        backgroundColor: preset.ui.accent,
                        borderColor: preset.ui.borderStrong,
                      }}
                    />
                  )}
                </div>

                {/* Live 2x2 Mini Board & Pieces Preview */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div
                    className="grid grid-cols-2 grid-rows-2 w-20 h-20 rounded-md overflow-hidden border shrink-0"
                    style={{ borderColor: preset.ui.borderStrong }}
                  >
                    <div
                      className="flex items-center justify-center p-1"
                      style={{ backgroundColor: preset.board.light }}
                    >
                      <ChessPiece color="b" piece="n" styleId={preset.id} />
                    </div>
                    <div
                      className="flex items-center justify-center p-1"
                      style={{ backgroundColor: preset.board.dark }}
                    >
                      <ChessPiece color="w" piece="q" styleId={preset.id} />
                    </div>
                    <div
                      className="flex items-center justify-center p-1"
                      style={{ backgroundColor: preset.board.dark }}
                    >
                      <ChessPiece color="w" piece="k" styleId={preset.id} />
                    </div>
                    <div
                      className="flex items-center justify-center p-1"
                      style={{ backgroundColor: preset.board.light }}
                    >
                      <ChessPiece color="b" piece="p" styleId={preset.id} />
                    </div>
                  </div>

                  <div className="flex-1 text-right space-y-1 text-xs">
                    <span
                      className="block font-medium"
                      style={{ color: isActive ? preset.ui.accent : preset.ui.textMuted }}
                    >
                      {isActive
                        ? 'Activo ahora'
                        : isPrevious
                        ? 'Guardado previo'
                        : preset.isLight
                        ? 'Modo claro'
                        : 'Modo oscuro'}
                    </span>
                    <span
                      className="inline-block px-2.5 py-1 rounded-md text-[11px] font-semibold"
                      style={{
                        backgroundColor: isActive ? preset.ui.accent : preset.ui.surface2,
                        color: isActive ? preset.ui.accentFg : preset.ui.text,
                      }}
                    >
                      {isActive ? 'En uso' : 'Aplicar'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--gm-border)]">
          <span className="text-xs text-[var(--gm-text-muted)]">
            Los cambios se guardan al instante para tus próximas partidas.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};

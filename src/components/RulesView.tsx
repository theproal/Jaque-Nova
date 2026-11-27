import React from 'react';

interface RulesViewProps {
  onStartPlaying: () => void;
}

export const RulesView: React.FC<RulesViewProps> = ({ onStartPlaying }) => {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <p className="text-xs text-[var(--gm-text-muted)]">Guía del club y reglamento FIDE</p>
        <h2 className="mt-1 text-3xl font-display font-semibold text-[var(--gm-text)]">
          Reglas, Estilos Visuales y Recordatorio Táctico
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-5 space-y-2.5">
          <h3 className="text-base font-semibold text-[var(--gm-text)]">01. Modos de Juego</h3>
          <p className="text-sm text-[var(--gm-text-secondary)] leading-relaxed">
            Puedes enfrentarte a la máquina en tres niveles accesibles (Muy Fácil 500, Fácil 800 y
            Moderado 1250), jugar un duelo local o crear una sala multijugador en tiempo real
            mediante un código o enlace directo.
          </p>
        </div>

        <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-5 space-y-2.5">
          <h3 className="text-base font-semibold text-[var(--gm-text)]">
            02. Estilos del Juego Guardados
          </h3>
          <p className="text-sm text-[var(--gm-text-secondary)] leading-relaxed">
            Personaliza libremente el tablero, las piezas y la paleta completa desde el botón de
            Estilos. Tanto tu estilo activo como el anterior quedan guardados para que puedas
            volver cuando quieras.
          </p>
        </div>

        <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-5 space-y-2.5">
          <h3 className="text-base font-semibold text-[var(--gm-text)]">
            03. Recordatorio de Errores y Jaque Mate
          </h3>
          <p className="text-sm text-[var(--gm-text-secondary)] leading-relaxed">
            Al terminar cada partida, el analizador revisa tus jugadas críticas. Si recibiste jaque
            mate, identifica el instante exacto en que aún podías salvar al rey y dibuja en el tablero
            una flecha roja con tu jugada y una flecha verde mostrando por dónde pudiste haber
            movido para evitar el jaque mate.
          </p>
        </div>

        <div className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-5 space-y-2.5">
          <h3 className="text-base font-semibold text-[var(--gm-text)]">
            04. Reglas Especiales Activas
          </h3>
          <p className="text-sm text-[var(--gm-text-secondary)] leading-relaxed">
            El tablero aplica todas las reglas oficiales: enroque corto y largo, captura al paso,
            coronación de peón (Dama, Torre, Alfil o Caballo), tablas por ahogado, triple repetición,
            material insuficiente y regla de 50 movimientos.
          </p>
        </div>
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={onStartPlaying}
          className="px-5 py-2.5 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-sm font-semibold transition-colors"
        >
          Volver al tablero
        </button>
      </div>
    </div>
  );
};

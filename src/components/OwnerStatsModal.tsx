import React, { useEffect, useState } from 'react';
import { Calculator, Crown, RotateCcw, Save, ShieldCheck, X } from 'lucide-react';
import { OWNER_EMAIL, type EditableOwnerStats } from '../services/firebaseChess';
import { getSpanishTitle, type PlayerProfile } from '../types/chess';

interface OwnerStatsModalProps {
  isOpen: boolean;
  player: PlayerProfile;
  userEmail: string | null | undefined;
  isAuthorizedOwner: boolean;
  onSave: (stats: EditableOwnerStats) => Promise<void>;
  onClose: () => void;
}

const REPUTATION_PRESETS: Array<{ label: string; elo: number }> = [
  { label: 'Aficionado', elo: 950 },
  { label: 'Club', elo: 1200 },
  { label: 'Candidato', elo: 1450 },
  { label: 'Maestro FIDE', elo: 1650 },
  { label: 'M. Internacional', elo: 1850 },
  { label: 'Gran Maestro', elo: 2250 },
];

export const OwnerStatsModal: React.FC<OwnerStatsModalProps> = ({
  isOpen,
  player,
  userEmail,
  isAuthorizedOwner,
  onSave,
  onClose,
}) => {
  const [elo, setElo] = useState(String(player.elo));
  const [wins, setWins] = useState(String(player.wins));
  const [draws, setDraws] = useState(String(player.draws));
  const [losses, setLosses] = useState(String(player.losses));
  const [gamesPlayed, setGamesPlayed] = useState(String(player.gamesPlayed));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setElo(String(player.elo));
    setWins(String(player.wins));
    setDraws(String(player.draws));
    setLosses(String(player.losses));
    setGamesPlayed(String(player.gamesPlayed));
    setErrorMsg(null);
    setSaving(false);
  }, [isOpen, player]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const parseIntSafe = (raw: string, fallback: number, min: number, max: number) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };

  const previewElo = parseIntSafe(elo, player.elo, 100, 9999);
  const previewWins = parseIntSafe(wins, 0, 0, 1000000);
  const previewDraws = parseIntSafe(draws, 0, 0, 1000000);
  const previewLosses = parseIntSafe(losses, 0, 0, 1000000);
  const previewGames = parseIntSafe(gamesPlayed, 0, 0, 3000000);

  const handleSumMatches = () => {
    const sum = previewWins + previewDraws + previewLosses;
    setGamesPlayed(String(Math.min(3000000, sum)));
  };

  const handleResetDefaults = () => {
    setElo('1200');
    setWins('0');
    setDraws('0');
    setLosses('0');
    setGamesPlayed('0');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthorizedOwner) {
      setErrorMsg(`Permiso denegado. Solo ${OWNER_EMAIL} puede guardar cambios de Owner.`);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        elo: previewElo,
        wins: previewWins,
        draws: previewDraws,
        losses: previewLosses,
        gamesPlayed: previewGames,
      });
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'No se pudieron guardar los cambios en Firestore.';
      setErrorMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-stats-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl bg-[var(--gm-surface)] border border-[var(--gm-border-strong)] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--gm-border)] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <h2
                id="owner-stats-modal-title"
                className="text-lg font-display font-bold text-[var(--gm-text)]"
              >
                Edición Owner
              </h2>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--gm-danger-bg)] border border-[var(--gm-danger-border)] gm-owner-badge">
                OWNER
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--gm-text-muted)] truncate">
              Edita tu reputación ELO y estadísticas del perfil ({userEmail || OWNER_EMAIL})
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Cerrar edición Owner"
            className="p-1.5 rounded-lg text-[var(--gm-text-muted)] hover:text-[var(--gm-text)] hover:bg-[var(--gm-surface-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto chess-scroll">
          {/* Live Reputation Preview */}
          <div className="rounded-xl bg-[var(--gm-surface-alt)] border border-[var(--gm-border)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[var(--gm-text-muted)]">
                Vista previa de reputación
              </p>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="font-mono-tabular text-2xl font-bold text-[var(--gm-accent)]">
                  {previewElo}
                </span>
                <span className="text-sm font-semibold text-[var(--gm-text)]">
                  {getSpanishTitle(previewElo)}
                </span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-[var(--gm-text-muted)]">
                Partidas: <span className="font-mono-tabular text-[var(--gm-text)]">{previewGames}</span>
              </p>
              <p className="mt-0.5 font-mono-tabular text-xs text-[var(--gm-text-secondary)]">
                {previewWins}G · {previewDraws}E · {previewLosses}P
              </p>
            </div>
          </div>

          {/* Quick Reputation Presets */}
          <div>
            <p className="text-xs font-medium text-[var(--gm-text-muted)] mb-2">
              Atajos de reputación
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {REPUTATION_PRESETS.map((preset) => {
                const active = previewElo === preset.elo;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setElo(String(preset.elo))}
                    className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-[var(--gm-surface-2)] border-[var(--gm-accent)] text-[var(--gm-text)]'
                        : 'bg-[var(--gm-surface-alt)] border-[var(--gm-border)] text-[var(--gm-text-muted)] hover:text-[var(--gm-text)]'
                    }`}
                  >
                    <span className="block text-[11px] font-medium truncate">{preset.label}</span>
                    <span className="block font-mono-tabular text-[11px] text-[var(--gm-accent)]">
                      {preset.elo} ELO
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ELO & Stats Numeric Form */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="owner-elo-input"
                className="block text-xs font-medium text-[var(--gm-text-secondary)] mb-1"
              >
                Reputación / ELO actual (100 – 9999)
              </label>
              <input
                id="owner-elo-input"
                type="number"
                min={100}
                max={9999}
                step={1}
                value={elo}
                onChange={(e) => setElo(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-[var(--gm-bg)] border border-[var(--gm-border-strong)] focus:border-[var(--gm-accent)] focus:outline-none font-mono-tabular text-sm text-[var(--gm-text)]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="owner-wins-input"
                  className="block text-xs font-medium text-[var(--gm-text-secondary)] mb-1"
                >
                  Victorias (G)
                </label>
                <input
                  id="owner-wins-input"
                  type="number"
                  min={0}
                  max={1000000}
                  step={1}
                  value={wins}
                  onChange={(e) => setWins(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[var(--gm-bg)] border border-[var(--gm-border-strong)] focus:border-[var(--gm-accent)] focus:outline-none font-mono-tabular text-sm text-[var(--gm-text)]"
                />
              </div>
              <div>
                <label
                  htmlFor="owner-draws-input"
                  className="block text-xs font-medium text-[var(--gm-text-secondary)] mb-1"
                >
                  Empates (E)
                </label>
                <input
                  id="owner-draws-input"
                  type="number"
                  min={0}
                  max={1000000}
                  step={1}
                  value={draws}
                  onChange={(e) => setDraws(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[var(--gm-bg)] border border-[var(--gm-border-strong)] focus:border-[var(--gm-accent)] focus:outline-none font-mono-tabular text-sm text-[var(--gm-text)]"
                />
              </div>
              <div>
                <label
                  htmlFor="owner-losses-input"
                  className="block text-xs font-medium text-[var(--gm-text-secondary)] mb-1"
                >
                  Derrotas (P)
                </label>
                <input
                  id="owner-losses-input"
                  type="number"
                  min={0}
                  max={1000000}
                  step={1}
                  value={losses}
                  onChange={(e) => setLosses(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[var(--gm-bg)] border border-[var(--gm-border-strong)] focus:border-[var(--gm-accent)] focus:outline-none font-mono-tabular text-sm text-[var(--gm-text)]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="owner-games-input"
                  className="text-xs font-medium text-[var(--gm-text-secondary)]"
                >
                  Total de partidas jugadas
                </label>
                <button
                  type="button"
                  onClick={handleSumMatches}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--gm-accent)] hover:underline"
                >
                  <Calculator className="w-3 h-3" />
                  <span>Sumar G + E + P</span>
                </button>
              </div>
              <input
                id="owner-games-input"
                type="number"
                min={0}
                max={3000000}
                step={1}
                value={gamesPlayed}
                onChange={(e) => setGamesPlayed(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-[var(--gm-bg)] border border-[var(--gm-border-strong)] focus:border-[var(--gm-accent)] focus:outline-none font-mono-tabular text-sm text-[var(--gm-text)]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[var(--gm-text-muted)] bg-[var(--gm-surface-alt)] border border-[var(--gm-border-subtle)] rounded-lg px-3 py-2">
            <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
            <span>
              Acceso exclusivo verificado para la cuenta Owner. Los cambios se sincronizan con tu
              perfil en la nube y tus salas en línea.
            </span>
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-[var(--gm-danger-bg)] border border-[var(--gm-danger-border)] px-3 py-2 text-xs text-[var(--gm-danger-text)]">
              {errorMsg}
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-2 border-t border-[var(--gm-border)] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--gm-surface-alt)] hover:bg-[var(--gm-surface-hover)] border border-[var(--gm-border)] text-xs font-medium text-[var(--gm-text-muted)] hover:text-[var(--gm-text)] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restablecer</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] border border-[var(--gm-border)] text-xs font-medium text-[var(--gm-text)] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !isAuthorizedOwner}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] disabled:opacity-60 text-[var(--gm-accent-fg)] text-xs font-semibold transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

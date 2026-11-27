import React, { useState } from 'react';
import {
  Cpu,
  Globe,
  Users,
  Play,
  Copy,
  Check,
  Edit3,
  Clock,
  LogOut,
  BookmarkCheck,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Crown,
  Lock,
  BarChart3,
} from 'lucide-react';
import { GoogleMark } from './GoogleMark';
import { ChessPiece } from './ChessPieces';
import { isOwnerAccount } from '../services/firebaseChess';
import { GAME_STYLES, type GameStyleId } from '../styles/gameStyles';
import type {
  AIDifficulty,
  AuthUser,
  CompletedGameAnalysis,
  GameMode,
  PieceColor,
  PlayerProfile,
  RoomSummary,
} from '../types/chess';
import { AI_TIERS, TIME_CONTROLS, getSpanishTitle } from '../types/chess';
import { MistakeReminderCard } from './MistakeReminderCard';

interface LobbyPanelProps {
  player: PlayerProfile;
  authUser: AuthUser | null;
  authBusy?: boolean;
  savedGamesCount: number;
  onSignInWithGoogle: () => void;
  onLogout: () => void;
  onOpenSavedGames: () => void;
  onUpdatePlayerName: (name: string) => void;
  gameStyle: GameStyleId;
  previousGameStyle: GameStyleId | null;
  onOpenStylePicker: () => void;
  onRestorePreviousStyle: () => void;
  wsConnected: boolean;
  publicRooms: RoomSummary[];
  lastAnalysis: CompletedGameAnalysis | null;
  onStartAI: (opts: {
    difficulty: AIDifficulty;
    colorPref: PieceColor | 'random';
    timeControlId: string;
  }) => void;
  onStartLocal: (opts: { timeControlId: string }) => void;
  onCreateOnlineRoom: (opts: {
    roomName: string;
    timeControlId: string;
    colorPref: PieceColor | 'random';
    rated: boolean;
  }) => void;
  onJoinOnlineRoom: (roomId: string) => void;
  onOpenAnalysis: () => void;
  onOpenOwnerStatsEditor: () => void;
}

export const LobbyPanel: React.FC<LobbyPanelProps> = ({
  player,
  authUser,
  authBusy = false,
  savedGamesCount,
  onSignInWithGoogle,
  onLogout,
  onOpenSavedGames,
  onUpdatePlayerName,
  gameStyle,
  previousGameStyle,
  onOpenStylePicker,
  onRestorePreviousStyle,
  wsConnected,
  publicRooms,
  lastAnalysis,
  onStartAI,
  onStartLocal,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onOpenAnalysis,
  onOpenOwnerStatsEditor,
}) => {
  const [selectedMode, setSelectedMode] = useState<GameMode>('ai');

  // AI options
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('club');
  const [aiColor, setAiColor] = useState<PieceColor | 'random'>('w');
  const [aiTimeId, setAiTimeId] = useState<string>('blitz-5-3');

  // Online options
  const [roomName, setRoomName] = useState<string>('');
  const [onlineTimeId, setOnlineTimeId] = useState<string>('blitz-5-3');
  const [onlineColor, setOnlineColor] = useState<PieceColor | 'random'>('random');
  const [onlineRated, setOnlineRated] = useState<boolean>(true);
  const [joinCode, setJoinCode] = useState<string>('');

  // Local options
  const [localTimeId, setLocalTimeId] = useState<string>('rapid-10-0');

  // Name editing & profile options
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(player.name);
  const [profileOptionsOpen, setProfileOptionsOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isOwner = isOwnerAccount(authUser);

  const activeStyleCfg = GAME_STYLES[gameStyle] || GAME_STYLES['classic-walnut'];
  const prevStyleCfg =
    previousGameStyle && previousGameStyle !== gameStyle ? GAME_STYLES[previousGameStyle] : null;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    if (cleaned) {
      onUpdatePlayerName(cleaned);
    }
    setEditingName(false);
  };

  const handleCopyInvite = (roomId: string) => {
    const url = `${window.location.origin}?room=${roomId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(roomId);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 sm:gap-6 items-start">
        {/* Main Mode Configurator */}
        <div className="min-w-0 space-y-5 sm:space-y-6">
          <section className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 sm:pb-5 border-b border-[var(--gm-border)]">
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-4xl font-display font-semibold text-[var(--gm-text)] tracking-tight leading-tight">
                  Nueva Partida de Ajedrez
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-[var(--gm-text-muted)]">
                  Elige enfrentarte a la máquina o crear una sala multijugador en tiempo real.
                </p>
              </div>
            </div>

            {/* Mode Segmented Selector */}
            <div className="mt-4 sm:mt-5 grid grid-cols-3 gap-1 sm:gap-2 p-1 bg-[var(--gm-bg)] border border-[var(--gm-border)] rounded-xl">
              <button
                type="button"
                onClick={() => setSelectedMode('ai')}
                className={`min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-sm font-medium text-center leading-tight transition-colors ${
                  selectedMode === 'ai'
                    ? 'bg-[var(--gm-accent)] text-[var(--gm-accent-fg)]'
                    : 'text-[var(--gm-text-muted)] hover:text-[var(--gm-text)]'
                }`}
              >
                <Cpu className="w-4 h-4 shrink-0" />
                <span>Contra Máquina</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMode('online')}
                className={`min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-sm font-medium text-center leading-tight transition-colors ${
                  selectedMode === 'online'
                    ? 'bg-[var(--gm-accent)] text-[var(--gm-accent-fg)]'
                    : 'text-[var(--gm-text-muted)] hover:text-[var(--gm-text)]'
                }`}
              >
                <Globe className="w-4 h-4 shrink-0" />
                <span>Multijugador</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMode('local')}
                className={`min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-sm font-medium text-center leading-tight transition-colors ${
                  selectedMode === 'local'
                    ? 'bg-[var(--gm-accent)] text-[var(--gm-accent-fg)]'
                    : 'text-[var(--gm-text-muted)] hover:text-[var(--gm-text)]'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>Duelo Local</span>
              </button>
            </div>

            {/* Mode 1: vs AI */}
            {selectedMode === 'ai' && (
              <div className="mt-6 space-y-5">
                <div>
                  <label className="block text-xs font-medium text-[var(--gm-text-muted)] mb-2">
                    Nivel del motor
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(['beginner', 'club', 'master'] as AIDifficulty[]).map((tierKey) => {
                      const tier = AI_TIERS[tierKey];
                      const active = aiDifficulty === tierKey;
                      return (
                        <button
                          key={tierKey}
                          type="button"
                          onClick={() => setAiDifficulty(tierKey)}
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--gm-accent-soft)',
                                  borderColor: 'var(--gm-accent)',
                                }
                              : undefined
                          }
                          className={`text-left p-3.5 rounded-xl border transition-colors ${
                            active
                              ? 'text-[var(--gm-text)]'
                              : 'bg-[var(--gm-surface-alt)] border-[var(--gm-border)] hover:border-[var(--gm-border-strong)] text-[var(--gm-text-secondary)]'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-semibold text-sm">{tier.name}</span>
                            <span className="font-mono-tabular text-xs text-[var(--gm-accent)]">
                              {tier.elo} ELO
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--gm-text-muted)] leading-snug">
                            {tier.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--gm-text-muted)] mb-2">
                      Tu color
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'w', label: 'Blancas' },
                          { id: 'random', label: 'Aleatorio' },
                          { id: 'b', label: 'Negras' },
                        ] as const
                      ).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setAiColor(c.id)}
                          className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                            aiColor === c.id
                              ? 'bg-[var(--gm-surface-2)] border-[var(--gm-accent)] text-[var(--gm-text)]'
                              : 'bg-[var(--gm-surface-alt)] border-[var(--gm-border)] text-[var(--gm-text-muted)] hover:text-[var(--gm-text)]'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--gm-text-muted)] mb-2">
                      Control de tiempo
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {TIME_CONTROLS.map((tc) => (
                        <button
                          key={tc.id}
                          type="button"
                          onClick={() => setAiTimeId(tc.id)}
                          className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                            aiTimeId === tc.id
                              ? 'bg-[var(--gm-surface-2)] border-[var(--gm-accent)] text-[var(--gm-text)]'
                              : 'bg-[var(--gm-surface-alt)] border-[var(--gm-border)] text-[var(--gm-text-muted)] hover:text-[var(--gm-text)]'
                          }`}
                        >
                          {tc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      onStartAI({
                        difficulty: aiDifficulty,
                        colorPref: aiColor,
                        timeControlId: aiTimeId,
                      })
                    }
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-sm font-semibold transition-colors"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Jugar contra {AI_TIERS[aiDifficulty].name}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Mode 2: Online Multiplayer */}
            {selectedMode === 'online' && (
              <div className="mt-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Create Room */}
                  <div className="rounded-xl bg-[var(--gm-surface-alt)] border border-[var(--gm-border)] p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-[var(--gm-text)]">
                        Crear sala privada o pública
                      </h3>
                      <span className="text-xs text-[var(--gm-text-muted)]">
                        {wsConnected ? 'En línea' : 'Conectando...'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs text-[var(--gm-text-muted)] mb-1">
                        Nombre de la mesa (opcional)
                      </label>
                      <input
                        type="text"
                        value={roomName}
                        onChange={(e) => setRoomName(e.target.value)}
                        placeholder={`Mesa de ${player.name}`}
                        maxLength={40}
                        className="w-full px-3 py-2 rounded-lg bg-[var(--gm-surface)] border border-[var(--gm-border)] text-sm text-[var(--gm-text)] placeholder:text-[var(--gm-text-dim)] focus:outline-none focus:border-[var(--gm-accent)]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {TIME_CONTROLS.map((tc) => (
                        <button
                          key={tc.id}
                          type="button"
                          onClick={() => setOnlineTimeId(tc.id)}
                          className={`py-1.5 px-2.5 rounded-lg text-xs font-medium border transition-colors ${
                            onlineTimeId === tc.id
                              ? 'bg-[var(--gm-surface-2)] border-[var(--gm-accent)] text-[var(--gm-text)]'
                              : 'bg-[var(--gm-surface)] border-[var(--gm-border)] text-[var(--gm-text-muted)]'
                          }`}
                        >
                          {tc.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(['w', 'random', 'b'] as const).map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setOnlineColor(c)}
                            className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                              onlineColor === c
                                ? 'bg-[var(--gm-surface-2)] border-[var(--gm-accent)] text-[var(--gm-text)]'
                                : 'bg-[var(--gm-surface)] border-[var(--gm-border)] text-[var(--gm-text-muted)]'
                            }`}
                          >
                            {c === 'w' ? 'Blancas' : c === 'b' ? 'Negras' : 'Azar'}
                          </button>
                        ))}
                      </div>

                      <label className="inline-flex items-center gap-2 text-xs text-[var(--gm-text-secondary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={onlineRated}
                          onChange={(e) => setOnlineRated(e.target.checked)}
                          className="accent-[var(--gm-accent)] rounded"
                        />
                        <span>Puntuada ELO</span>
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={!wsConnected}
                      onClick={() =>
                        onCreateOnlineRoom({
                          roomName: roomName.trim() || `Mesa de ${player.name}`,
                          timeControlId: onlineTimeId,
                          colorPref: onlineColor,
                          rated: onlineRated,
                        })
                      }
                      className="w-full py-2.5 px-4 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] disabled:opacity-50 text-[var(--gm-accent-fg)] text-sm font-semibold transition-colors"
                    >
                      Crear sala y esperar rival
                    </button>
                  </div>

                  {/* Join Room by Code */}
                  <div className="rounded-xl bg-[var(--gm-surface-alt)] border border-[var(--gm-border)] p-4 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold text-[var(--gm-text)]">
                        Unirse con código
                      </h3>
                      <p className="text-xs text-[var(--gm-text-muted)] leading-relaxed">
                        Si un amigo creó una sala, introduce su código de 6 caracteres (por ejemplo,
                        GM4X9A) para sentarte frente al tablero.
                      </p>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (joinCode.trim()) onJoinOnlineRoom(joinCode.trim().toUpperCase());
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={joinCode}
                          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                          placeholder="Código (ej. GM4821)"
                          maxLength={10}
                          className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[var(--gm-surface)] border border-[var(--gm-border)] font-mono-tabular text-sm text-[var(--gm-text)] placeholder:text-[var(--gm-text-dim)] focus:outline-none focus:border-[var(--gm-accent)]"
                        />
                        <button
                          type="submit"
                          disabled={!wsConnected || !joinCode.trim()}
                          className="px-4 py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] disabled:opacity-50 text-xs font-semibold text-[var(--gm-text)] border border-[var(--gm-border)] transition-colors whitespace-nowrap shrink-0"
                        >
                          Entrar
                        </button>
                      </form>
                    </div>

                    <div className="pt-2 border-t border-[var(--gm-border)] text-xs text-[var(--gm-text-muted)]">
                      Las salas activas aparecen automáticamente en la lista de abajo.
                    </div>
                  </div>
                </div>

                {/* Live Public Rooms List */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--gm-text)]">
                      Salas activas en vivo ({publicRooms.length})
                    </h3>
                  </div>

                  {publicRooms.length === 0 ? (
                    <div className="rounded-xl bg-[var(--gm-surface-alt)] border border-[var(--gm-border)] p-5 text-center text-sm text-[var(--gm-text-muted)]">
                      No hay salas abiertas en este momento. Crea una mesa para empezar un duelo
                      multijugador o comparte el enlace con un amigo.
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--gm-border-subtle)] rounded-xl bg-[var(--gm-surface-alt)] border border-[var(--gm-border)] overflow-hidden">
                      {publicRooms.map((room) => {
                        const host = room.white || room.black;
                        const isWaiting = room.status === 'waiting';
                        return (
                          <div
                            key={room.id}
                            className="p-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--gm-surface-hover)]/40 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-[var(--gm-text)]">
                                  {room.name}
                                </span>
                                <span className="font-mono-tabular text-xs text-[var(--gm-accent)]">
                                  {room.id}
                                </span>
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--gm-text-muted)]">
                                <span>
                                  {host ? `${host.name} (${host.elo})` : 'Sala abierta'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {room.timeControl.label}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{room.rated ? 'Puntuada' : 'Amistosa'}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopyInvite(room.id)}
                                className="p-2 rounded-lg bg-[var(--gm-surface)] hover:bg-[var(--gm-surface-2)] border border-[var(--gm-border)] text-[var(--gm-text-muted)] hover:text-[var(--gm-text)] transition-colors"
                                title="Copiar enlace de invitación"
                              >
                                {copiedId === room.id ? (
                                  <Check className="w-3.5 h-3.5 text-[#10B981]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onJoinOnlineRoom(room.id)}
                                className="px-3.5 py-2 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-xs font-semibold transition-colors whitespace-nowrap"
                              >
                                {isWaiting ? 'Unirse y jugar' : 'Observar'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Mode 3: Local 2-Player */}
            {selectedMode === 'local' && (
              <div className="mt-6 space-y-5">
                <p className="text-sm text-[var(--gm-text-secondary)] leading-relaxed">
                  Juega frente a frente con otro jugador en el mismo dispositivo. Ideal para partidas
                  rápidas de análisis o torneos presenciales.
                </p>

                <div>
                  <label className="block text-xs font-medium text-[var(--gm-text-muted)] mb-2">
                    Control de tiempo
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {TIME_CONTROLS.map((tc) => (
                      <button
                        key={tc.id}
                        type="button"
                        onClick={() => setLocalTimeId(tc.id)}
                        className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                          localTimeId === tc.id
                            ? 'bg-[var(--gm-surface-2)] border-[var(--gm-accent)] text-[var(--gm-text)]'
                            : 'bg-[var(--gm-surface-alt)] border-[var(--gm-border)] text-[var(--gm-text-muted)] hover:text-[var(--gm-text)]'
                        }`}
                      >
                        {tc.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onStartLocal({ timeControlId: localTimeId })}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-sm font-semibold transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Iniciar duelo local</span>
                </button>
              </div>
            )}
          </section>

          {/* Previous Match Checkmate-Avoidance Mistake Reminder */}
          <MistakeReminderCard
            analysis={lastAnalysis}
            theme={gameStyle}
            onOpenFullAnalysis={onOpenAnalysis}
          />
        </div>

        {/* Right Column: Player Profile & Game Style Switcher */}
        <aside className="min-w-0 space-y-5 sm:space-y-6">
          {/* Player Identity & ELO Card */}
          <section className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-[var(--gm-text-muted)]">Tu perfil de jugador</p>
                  {isOwner && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--gm-danger-bg)] border border-[var(--gm-danger-border)] gm-owner-badge">
                      <Crown className="w-2.5 h-2.5 text-[#F59E0B]" />
                      OWNER
                    </span>
                  )}
                </div>
                {editingName ? (
                  <form onSubmit={handleSaveName} className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      maxLength={24}
                      autoFocus
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[var(--gm-bg)] border border-[var(--gm-accent)] text-sm text-[var(--gm-text)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-[var(--gm-accent)] text-[var(--gm-accent-fg)] text-xs font-semibold"
                    >
                      Guardar
                    </button>
                  </form>
                ) : (
                  <div className="mt-1 flex items-center gap-2">
                    <h2 className="text-xl font-semibold text-[var(--gm-text)] truncate">
                      {player.name}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(player.name);
                        setEditingName(true);
                      }}
                      aria-label="Cambiar nombre"
                      className="p-1 rounded hover:bg-[var(--gm-surface-hover)] text-[var(--gm-text-muted)] hover:text-[var(--gm-text)] transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--gm-border)]">
              <div>
                <p className="text-xs text-[var(--gm-text-muted)]">ELO actual</p>
                <p className="mt-0.5 font-mono-tabular text-2xl font-semibold text-[var(--gm-accent)]">
                  {player.elo}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--gm-text-muted)]">Categoría</p>
                <p className="mt-1 text-sm font-medium text-[var(--gm-text)]">
                  {getSpanishTitle(player.elo)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[var(--gm-text-muted)] pt-2 border-t border-[var(--gm-border)]">
              <span>Partidas: {player.gamesPlayed}</span>
              <span className="font-mono-tabular">
                {player.wins}G · {player.draws}E · {player.losses}P
              </span>
            </div>

            {/* Account Status & Saved Games */}
            <div className="pt-2 border-t border-[var(--gm-border)] space-y-2.5">
              {authUser ? (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      {authUser.photoURL && (
                        <img
                          src={authUser.photoURL}
                          alt={authUser.displayName}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-cover border border-[var(--gm-border-strong)] shrink-0"
                        />
                      )}
                      <span
                        className="font-medium truncate"
                        style={{ color: 'var(--gm-success-text)' }}
                      >
                        Google · {authUser.email || authUser.displayName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onLogout}
                      className="inline-flex items-center gap-1 text-[var(--gm-text-muted)] hover:text-[var(--gm-text)] transition-colors shrink-0"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Salir</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenSavedGames}
                    className="w-full inline-flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--gm-surface-alt)] hover:bg-[var(--gm-surface-hover)] border border-[var(--gm-border)] text-xs font-medium text-[var(--gm-text)] transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <BookmarkCheck className="w-3.5 h-3.5 text-[var(--gm-accent)]" />
                      <span>Mis partidas guardadas</span>
                    </span>
                    <span className="font-mono-tabular text-[var(--gm-accent)]">
                      {savedGamesCount}
                    </span>
                  </button>
                </>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-[var(--gm-text-muted)] leading-snug">
                    Inicia sesión con Google para guardar tus partidas y conservar tu progreso.
                  </p>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onSignInWithGoogle}
                    className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-3 rounded-lg bg-white hover:bg-[#F5F5F4] disabled:opacity-60 text-[#1C1917] border border-[var(--gm-border-strong)] text-xs font-semibold transition-colors"
                  >
                    <GoogleMark className="w-4 h-4 shrink-0" />
                    <span>{authBusy ? 'Conectando...' : 'Continuar con Google'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Common Options & Bottom Owner Edit Gate */}
            <div className="pt-2.5 border-t border-[var(--gm-border)] space-y-2.5">
              <button
                type="button"
                aria-expanded={profileOptionsOpen}
                onClick={() => setProfileOptionsOpen((v) => !v)}
                className="w-full inline-flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--gm-surface-alt)] hover:bg-[var(--gm-surface-hover)] border border-[var(--gm-border)] text-xs font-medium text-[var(--gm-text)] transition-colors"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--gm-accent)]" />
                  <span>Opciones comunes</span>
                </span>
                {profileOptionsOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[var(--gm-text-muted)]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--gm-text-muted)]" />
                )}
              </button>

              {profileOptionsOpen && (
                <div className="rounded-lg bg-[var(--gm-surface-alt)] border border-[var(--gm-border-subtle)] p-2 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(player.name);
                      setEditingName(true);
                      setProfileOptionsOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-[var(--gm-surface-hover)] text-xs text-[var(--gm-text)] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Edit3 className="w-3.5 h-3.5 text-[var(--gm-accent)]" />
                      <span>Cambiar nombre de jugador</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenStylePicker}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-[var(--gm-surface-hover)] text-xs text-[var(--gm-text)] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Palette className="w-3.5 h-3.5 text-[var(--gm-accent)]" />
                      <span>Cambiar estilo visual</span>
                    </span>
                    <span className="text-[11px] text-[var(--gm-text-muted)] truncate max-w-[110px]">
                      {activeStyleCfg.name}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenAnalysis}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-[var(--gm-surface-hover)] text-xs text-[var(--gm-text)] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <BarChart3 className="w-3.5 h-3.5 text-[var(--gm-accent)]" />
                      <span>Ver análisis anterior</span>
                    </span>
                  </button>

                  {authUser && (
                    <button
                      type="button"
                      onClick={onOpenSavedGames}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-[var(--gm-surface-hover)] text-xs text-[var(--gm-text)] transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <BookmarkCheck className="w-3.5 h-3.5 text-[var(--gm-accent)]" />
                        <span>Administrar partidas guardadas</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--gm-accent)]">
                        {savedGamesCount}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Very bottom: Edición Owner */}
              <div className="pt-2 border-t border-[var(--gm-border-subtle)] space-y-1.5">
                <button
                  type="button"
                  disabled={!isOwner}
                  aria-disabled={!isOwner}
                  onClick={() => {
                    if (isOwner) onOpenOwnerStatsEditor();
                  }}
                  title={
                    isOwner
                      ? 'Abrir editor exclusivo de reputación y estadísticas'
                      : 'Sin permiso: solo la cuenta Owner puede editar estadísticas'
                  }
                  className={
                    isOwner
                      ? 'w-full inline-flex items-center justify-between px-3 py-2.5 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] border border-[var(--gm-accent)] text-xs font-semibold text-[var(--gm-text)] transition-colors'
                      : 'w-full inline-flex items-center justify-between px-3 py-2.5 rounded-lg bg-[var(--gm-surface-alt)] border border-[var(--gm-border)] text-xs font-medium text-[var(--gm-text-dim)] opacity-60 cursor-not-allowed'
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    {isOwner ? (
                      <Crown className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[var(--gm-text-dim)] shrink-0" />
                    )}
                    <span>Edición Owner</span>
                  </span>
                  {isOwner ? (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--gm-danger-bg)] border border-[var(--gm-danger-border)] gm-owner-badge">
                      OWNER
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--gm-text-dim)]">Bloqueado</span>
                  )}
                </button>
                {!isOwner && (
                  <p className="text-[11px] text-[var(--gm-text-dim)] leading-snug">
                    Solo la cuenta autorizada tiene permiso para editar estadísticas; aquí dispones
                    de las opciones comunes.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Game Style Switcher Card (Replaces Leaderboard Card) */}
          <section className="rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-border)] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[var(--gm-text-muted)]">Apariencia del juego</p>
                <h3 className="mt-0.5 text-base font-semibold text-[var(--gm-text)]">
                  {activeStyleCfg.name}
                </h3>
                <p className="mt-1 text-xs text-[var(--gm-text-muted)] leading-snug">
                  {activeStyleCfg.subtitle}
                </p>
              </div>

              {/* Compact 2x2 live board swatch */}
              <div
                className="grid grid-cols-2 grid-rows-2 w-12 h-12 rounded-md overflow-hidden border border-[var(--gm-border-strong)] shrink-0"
                aria-hidden="true"
              >
                <div
                  className="flex items-center justify-center p-0.5"
                  style={{ backgroundColor: activeStyleCfg.board.light }}
                >
                  <ChessPiece color="b" piece="n" styleId={gameStyle} />
                </div>
                <div
                  className="flex items-center justify-center p-0.5"
                  style={{ backgroundColor: activeStyleCfg.board.dark }}
                >
                  <ChessPiece color="w" piece="q" styleId={gameStyle} />
                </div>
                <div
                  className="flex items-center justify-center p-0.5"
                  style={{ backgroundColor: activeStyleCfg.board.dark }}
                >
                  <ChessPiece color="w" piece="k" styleId={gameStyle} />
                </div>
                <div
                  className="flex items-center justify-center p-0.5"
                  style={{ backgroundColor: activeStyleCfg.board.light }}
                >
                  <ChessPiece color="b" piece="p" styleId={gameStyle} />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={onOpenStylePicker}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-xs font-semibold transition-colors"
              >
                <Palette className="w-4 h-4" />
                <span>Cambiar estilo del juego</span>
              </button>

              {prevStyleCfg && (
                <button
                  type="button"
                  onClick={onRestorePreviousStyle}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[var(--gm-surface-alt)] hover:bg-[var(--gm-surface-hover)] border border-[var(--gm-border)] text-xs font-medium text-[var(--gm-text)] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[var(--gm-accent)]" />
                  <span>Volver a {prevStyleCfg.name}</span>
                </button>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { Palette, Users } from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  deleteSavedGameFromFirestore,
  ensureUserAndLeaderboard,
  isOwnerAccount,
  saveGameToFirestore,
  subscribeSavedGames,
  syncEloToFirestore,
  updateOwnerStatsInFirestore,
  updateUserDisplayNameInFirestore,
  updateUserGameStyleInFirestore,
  type EditableOwnerStats,
} from './services/firebaseChess';
import type {
  AIDifficulty,
  AppTab,
  AuthUser,
  CompletedGameAnalysis,
  GameMode,
  PieceColor,
  PlayerProfile,
  RoomState,
  RoomSummary,
  SavedGameRecord,
} from './types/chess';
import { TIME_CONTROLS } from './types/chess';
import {
  applyGameStyleToDocument,
  GameStyleContext,
  loadSavedGameStyles,
  persistGameStylesLocally,
  type GameStyleId,
} from './styles/gameStyles';
import { LobbyPanel } from './components/LobbyPanel';
import { PlayArena, type LocalMatchConfig } from './components/PlayArena';
import { AnalysisView } from './components/AnalysisView';
import { RulesView } from './components/RulesView';
import { SavedGamesView } from './components/SavedGamesView';
import { GameStyleModal } from './components/GameStyleModal';
import { OwnerStatsModal } from './components/OwnerStatsModal';
import { GoogleMark } from './components/GoogleMark';

const STORAGE_PLAYER_ID = 'gm_chess_player_id';
const STORAGE_PLAYER_NAME = 'gm_chess_player_name';
const STORAGE_LAST_ANALYSIS = 'gm_chess_last_analysis';

function getOrInitGuestIdentity(): { id: string; name: string } {
  let id = localStorage.getItem(STORAGE_PLAYER_ID);
  if (!id) {
    id = `player-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    localStorage.setItem(STORAGE_PLAYER_ID, id);
  }
  let name = localStorage.getItem(STORAGE_PLAYER_NAME);
  if (!name) {
    name = `Jugador ${id.slice(-4).toUpperCase()}`;
    localStorage.setItem(STORAGE_PLAYER_NAME, name);
  }
  return { id, name };
}

export default function App() {
  const guestIdentity = useRef(getOrInitGuestIdentity());
  const initialStyles = useRef(loadSavedGameStyles());

  const [activeTab, setActiveTab] = useState<AppTab>('play');
  const [gameStyle, setGameStyle] = useState<GameStyleId>(initialStyles.current.current);
  const [previousGameStyle, setPreviousGameStyle] = useState<GameStyleId | null>(
    initialStyles.current.previous
  );
  const [styleModalOpen, setStyleModalOpen] = useState(false);
  const [ownerStatsModalOpen, setOwnerStatsModalOpen] = useState(false);

  // Google Firebase Auth state
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [savedGames, setSavedGames] = useState<SavedGameRecord[]>([]);
  const [savedGamesLoading, setSavedGamesLoading] = useState(false);

  const [player, setPlayer] = useState<PlayerProfile>({
    id: guestIdentity.current.id,
    name: guestIdentity.current.name,
    elo: 1200,
    wins: 0,
    draws: 0,
    losses: 0,
    gamesPlayed: 0,
    lastDelta: 0,
    updatedAt: new Date().toISOString(),
  });

  const [lastAnalysis, setLastAnalysis] = useState<CompletedGameAnalysis | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LAST_ANALYSIS);
      return raw ? (JSON.parse(raw) as CompletedGameAnalysis) : null;
    } catch {
      return null;
    }
  });

  // Active Match State
  const [inActiveMatch, setInActiveMatch] = useState(false);
  const [activeMode, setActiveMode] = useState<GameMode>('ai');
  const [localMatchConfig, setLocalMatchConfig] = useState<LocalMatchConfig | null>(null);

  // WebSocket Multiplayer State
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [onlineRoom, setOnlineRoom] = useState<RoomState | null>(null);
  const [onlineSeat, setOnlineSeat] = useState<PieceColor | 'spectator'>('w');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const pendingRoomJoinRef = useRef<string | null>(null);

  // Refs for latest auth/player/style inside callbacks & WS handlers
  const activePlayerRef = useRef(player);
  activePlayerRef.current = player;
  const authUserRef = useRef(authUser);
  authUserRef.current = authUser;
  const gameStyleRef = useRef(gameStyle);
  gameStyleRef.current = gameStyle;
  const previousGameStyleRef = useRef(previousGameStyle);
  previousGameStyleRef.current = previousGameStyle;

  // Apply active visual style CSS variables to document root
  useEffect(() => {
    applyGameStyleToDocument(gameStyle);
  }, [gameStyle]);

  // Check URL query param `?room=CODE` on first mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      pendingRoomJoinRef.current = roomParam.trim().toUpperCase();
    }
  }, []);

  const syncPlayerProfileFromServer = useCallback(async () => {
    try {
      const res = await fetch('/api/leaderboard');
      if (res.ok) {
        const data = (await res.json()) as { players: PlayerProfile[] };
        const currentUid = auth.currentUser?.uid;
        const targetId = currentUid ? `user:${currentUid}` : guestIdentity.current.id;
        const me = (data.players || []).find((p) => p.id === targetId);
        if (me) {
          setPlayer((prev) => {
            if (currentUid && me.gamesPlayed > prev.gamesPlayed) {
              void syncEloToFirestore(currentUid, me).catch(() => {});
              return me;
            }
            if (!currentUid) return me;
            return prev;
          });
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const registerPlayer = useCallback(
    async (
      id: string,
      name: string,
      stats?: {
        elo: number;
        wins: number;
        draws: number;
        losses: number;
        gamesPlayed: number;
        forceSync?: boolean;
      }
    ) => {
      try {
        const res = await fetch('/api/player/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, name, ...stats }),
        });
        if (res.ok) {
          const data = (await res.json()) as { player: PlayerProfile };
          if (data.player && !auth.currentUser) {
            setPlayer(data.player);
          }
        }
      } catch {
        // Ignore
      }
    },
    []
  );

  // Listen to Firebase Google Auth state & bind Firestore savedGames listener
  useEffect(() => {
    let unsubGames: (() => void) | null = null;
    let active = true;

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubGames) {
        unsubGames();
        unsubGames = null;
      }

      if (!active) return;

      if (fbUser) {
        setSavedGamesLoading(true);
        try {
          const { authUser: resolvedAuth, profile } = await ensureUserAndLeaderboard(fbUser);
          if (!active) return;
          setAuthUser(resolvedAuth);
          setPlayer(profile);
          authUserRef.current = resolvedAuth;
          activePlayerRef.current = profile;

          // Sync saved game style between Firestore and local preference
          if (resolvedAuth.gameStyle) {
            const nextPrev =
              resolvedAuth.previousGameStyle &&
              resolvedAuth.previousGameStyle !== resolvedAuth.gameStyle
                ? resolvedAuth.previousGameStyle
                : previousGameStyleRef.current &&
                  previousGameStyleRef.current !== resolvedAuth.gameStyle
                ? previousGameStyleRef.current
                : null;
            setGameStyle(resolvedAuth.gameStyle);
            setPreviousGameStyle(nextPrev);
            persistGameStylesLocally(resolvedAuth.gameStyle, nextPrev);
          } else {
            void updateUserGameStyleInFirestore(
              fbUser.uid,
              gameStyleRef.current,
              previousGameStyleRef.current
            ).catch(() => {});
          }

          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'identity',
                playerId: profile.id,
                playerName: profile.name,
              })
            );
          }

          await registerPlayer(profile.id, profile.name, {
            elo: profile.elo,
            wins: profile.wins,
            draws: profile.draws,
            losses: profile.losses,
            gamesPlayed: profile.gamesPlayed,
            forceSync: true,
          });
          await syncPlayerProfileFromServer();

          unsubGames = subscribeSavedGames(
            fbUser.uid,
            (games) => {
              if (!active) return;
              setSavedGames(games);
              setSavedGamesLoading(false);
              if (games.length > 0 && games[0].analysis) {
                setLastAnalysis((cur) => cur || games[0].analysis);
              }
            },
            () => {
              if (!active) return;
              setSavedGamesLoading(false);
              setErrorBanner('No se pudieron cargar las partidas guardadas desde Firestore.');
            }
          );
        } catch {
          if (!active) return;
          setSavedGamesLoading(false);
          setErrorBanner('Error al sincronizar tu perfil de Google.');
        }
      } else {
        setAuthUser(null);
        authUserRef.current = null;
        setSavedGames([]);
        setSavedGamesLoading(false);

        const guest = guestIdentity.current;
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'identity',
              playerId: guest.id,
              playerName: guest.name,
            })
          );
        }
        await registerPlayer(guest.id, guest.name);
        await syncPlayerProfileFromServer();
      }
    });

    return () => {
      active = false;
      if (unsubGames) unsubGames();
      unsubAuth();
    };
  }, [syncPlayerProfileFromServer, registerPlayer]);

  // WebSocket connection with automatic reconnect
  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        const curPlayer = activePlayerRef.current;
        ws.send(
          JSON.stringify({
            type: 'identity',
            playerId: curPlayer.id,
            playerName: curPlayer.name,
          })
        );
        ws.send(JSON.stringify({ type: 'lobby:subscribe' }));

        if (pendingRoomJoinRef.current) {
          const code = pendingRoomJoinRef.current;
          pendingRoomJoinRef.current = null;
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomId: code,
              playerId: curPlayer.id,
              playerName: curPlayer.name,
            })
          );
        }
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = String(msg.type || '');
        if (type === 'presence:count') {
          const count = Number(msg.count);
          if (Number.isFinite(count) && count >= 0) {
            setOnlineCount(Math.round(count));
          }
        } else if (type === 'lobby:rooms') {
          setPublicRooms((msg.rooms as RoomSummary[]) || []);
        } else if (type === 'room:joined') {
          const room = msg.room as RoomState;
          const seat = (msg.seat as PieceColor | 'spectator') || 'spectator';
          setOnlineRoom(room);
          setOnlineSeat(seat);
          setActiveMode('online');
          setInActiveMatch(true);
          setActiveTab('play');
          setErrorBanner(null);
        } else if (type === 'room:state') {
          const room = msg.room as RoomState;
          setOnlineRoom(room);
          if (room.status === 'finished') {
            syncPlayerProfileFromServer();
          }
        } else if (type === 'error') {
          setErrorBanner(String(msg.message || 'Error en la sala'));
          setTimeout(() => setErrorBanner(null), 4000);
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByUnmount) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      closedByUnmount = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [syncPlayerProfileFromServer]);

  const sendWs = (payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const handleSignInWithGoogle = async () => {
    setAuthBusy(true);
    setErrorBanner(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        // User closed popup manually
      } else if (code === 'auth/popup-blocked') {
        setErrorBanner(
          'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.'
        );
      } else {
        setErrorBanner('No se pudo iniciar sesión con Google. Inténtalo nuevamente.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {
      setErrorBanner('No se pudo cerrar la sesión.');
    }
  };

  const handleUpdatePlayerName = async (newName: string) => {
    const clean = newName.trim().slice(0, 24);
    if (!clean) return;
    const fbUser = auth.currentUser;
    if (!fbUser) {
      localStorage.setItem(STORAGE_PLAYER_NAME, clean);
      setPlayer((prev) => ({ ...prev, name: clean }));
    } else {
      try {
        const savedName = await updateUserDisplayNameInFirestore(
          fbUser.uid,
          clean,
          fbUser.photoURL
        );
        setAuthUser((prev) => (prev ? { ...prev, displayName: savedName } : prev));
        setPlayer((prev) => ({ ...prev, name: savedName }));
      } catch {
        setErrorBanner('No se pudo actualizar tu nombre en Firestore.');
        return;
      }
    }
    await registerPlayer(player.id, clean);
    sendWs({ type: 'identity', playerId: player.id, playerName: clean });
    syncPlayerProfileFromServer();
  };

  const handleUpdateOwnerStats = async (stats: EditableOwnerStats) => {
    const fbUser = auth.currentUser;
    const currentAuth = authUserRef.current;
    if (!fbUser || !isOwnerAccount(currentAuth) || !isOwnerAccount({ email: fbUser.email })) {
      throw new Error('Acceso denegado. Solo el correo Owner puede modificar estas estadísticas.');
    }

    const saved = await updateOwnerStatsInFirestore(fbUser.uid, fbUser.email, stats);
    const updatedAt = new Date().toISOString();

    setAuthUser((prev) =>
      prev
        ? {
            ...prev,
            elo: saved.elo,
            wins: saved.wins,
            draws: saved.draws,
            losses: saved.losses,
            gamesPlayed: saved.gamesPlayed,
          }
        : prev
    );
    setPlayer((prev) => ({
      ...prev,
      elo: saved.elo,
      wins: saved.wins,
      draws: saved.draws,
      losses: saved.losses,
      gamesPlayed: saved.gamesPlayed,
      lastDelta: 0,
      updatedAt,
    }));

    const playerId = `user:${fbUser.uid}`;
    const playerName = currentAuth?.displayName || activePlayerRef.current.name;
    await registerPlayer(playerId, playerName, {
      ...saved,
      forceSync: true,
    });
    sendWs({ type: 'identity', playerId, playerName });
  };

  const handleSelectGameStyle = useCallback(
    (nextStyle: GameStyleId) => {
      if (nextStyle === gameStyleRef.current) return;
      const prevStyle = gameStyleRef.current;
      setPreviousGameStyle(prevStyle);
      setGameStyle(nextStyle);
      persistGameStylesLocally(nextStyle, prevStyle);

      const fbUser = auth.currentUser;
      if (fbUser) {
        void updateUserGameStyleInFirestore(fbUser.uid, nextStyle, prevStyle).catch(() => {});
      }
    },
    []
  );

  const handleRestorePreviousStyle = useCallback(() => {
    const prev = previousGameStyleRef.current;
    if (!prev || prev === gameStyleRef.current) return;
    handleSelectGameStyle(prev);
  }, [handleSelectGameStyle]);

  const handleStartAI = (opts: {
    difficulty: AIDifficulty;
    colorPref: PieceColor | 'random';
    timeControlId: string;
  }) => {
    const tc = TIME_CONTROLS.find((t) => t.id === opts.timeControlId) || TIME_CONTROLS[1];
    const resolvedColor: PieceColor =
      opts.colorPref === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : opts.colorPref;

    setLocalMatchConfig({
      mode: 'ai',
      difficulty: opts.difficulty,
      playerColor: resolvedColor,
      timeControl: tc,
    });
    setActiveMode('ai');
    setInActiveMatch(true);
    setActiveTab('play');
  };

  const handleStartLocal = (opts: { timeControlId: string }) => {
    const tc = TIME_CONTROLS.find((t) => t.id === opts.timeControlId) || TIME_CONTROLS[2];
    setLocalMatchConfig({
      mode: 'local',
      playerColor: 'w',
      timeControl: tc,
    });
    setActiveMode('local');
    setInActiveMatch(true);
    setActiveTab('play');
  };

  const handleCreateOnlineRoom = (opts: {
    roomName: string;
    timeControlId: string;
    colorPref: PieceColor | 'random';
    rated: boolean;
  }) => {
    sendWs({
      type: 'room:create',
      playerId: player.id,
      playerName: player.name,
      roomName: opts.roomName,
      timeControlId: opts.timeControlId,
      colorPref: opts.colorPref,
      rated: opts.rated,
    });
  };

  const handleJoinOnlineRoom = (roomId: string) => {
    sendWs({
      type: 'room:join',
      roomId,
      playerId: player.id,
      playerName: player.name,
    });
  };

  const handleExitToLobby = () => {
    if (activeMode === 'online' && onlineRoom) {
      sendWs({ type: 'room:leave' });
      setOnlineRoom(null);
    }
    setInActiveMatch(false);
    setActiveTab('play');
    syncPlayerProfileFromServer();
  };

  const handleRecordAIMatch = async (payload: {
    playerColor: PieceColor;
    difficulty: AIDifficulty;
    winner: PieceColor | 'draw';
    reason: string;
    movesCount: number;
  }): Promise<number | null> => {
    try {
      const res = await fetch('/api/matches/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: player.id,
          playerName: player.name,
          ...payload,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { player: PlayerProfile; delta: number };
        if (data.player) {
          setPlayer(data.player);
          const fbUser = auth.currentUser;
          if (fbUser) {
            await syncEloToFirestore(fbUser.uid, data.player).catch(() => {});
          }
        }
        return data.delta ?? null;
      }
    } catch {
      // Ignore
    }
    return null;
  };

  const handleSaveGameAnalysis = useCallback(async (analysis: CompletedGameAnalysis) => {
    setLastAnalysis(analysis);
    try {
      localStorage.setItem(STORAGE_LAST_ANALYSIS, JSON.stringify(analysis));
    } catch {
      // Ignore quota errors
    }

    const fbUser = auth.currentUser;
    if (fbUser) {
      try {
        const saved = await saveGameToFirestore(fbUser.uid, analysis);
        setLastAnalysis(saved.analysis);
      } catch {
        setErrorBanner('No se pudo guardar la partida en tu cuenta de Google.');
      }
    }
  }, []);

  const handleDeleteSavedGame = useCallback(async (savedGameId: string) => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    try {
      await deleteSavedGameFromFirestore(fbUser.uid, savedGameId);
      setLastAnalysis((cur) => (cur?.savedGameId === savedGameId ? null : cur));
    } catch {
      setErrorBanner('No se pudo eliminar la partida guardada.');
    }
  }, []);

  const handleRestartLocalOrAI = () => {
    if (!localMatchConfig) return;
    setLocalMatchConfig({ ...localMatchConfig });
  };

  return (
    <GameStyleContext.Provider value={gameStyle}>
      <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col bg-[var(--gm-bg)] text-[var(--gm-text)] transition-colors duration-200">
        {/* Strict 3-Zone Top Bar Contract */}
        <header className="sticky top-0 z-30 bg-[var(--gm-header-bg)] backdrop-blur-sm border-b border-[var(--gm-border)]">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-6">
            {/* Zone 1: Brand Wordmark */}
            <a
              href="#jugar"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('play');
              }}
              className="text-lg sm:text-2xl font-display font-bold tracking-tight gm-brand-glow whitespace-nowrap shrink-0"
            >
              JaqueNova
            </a>

            {/* Zone 2: Concise single-line navigation links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => setActiveTab('play')}
                className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
                  activeTab === 'play'
                    ? 'text-[var(--gm-text)] border-[var(--gm-accent)]'
                    : 'text-[var(--gm-text-muted)] border-transparent hover:text-[var(--gm-text)]'
                }`}
              >
                Jugar
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('saved')}
                className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
                  activeTab === 'saved'
                    ? 'text-[var(--gm-text)] border-[var(--gm-accent)]'
                    : 'text-[var(--gm-text-muted)] border-transparent hover:text-[var(--gm-text)]'
                }`}
              >
                Mis Partidas
              </button>
              <button
                type="button"
                onClick={() => setStyleModalOpen(true)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
                  styleModalOpen
                    ? 'text-[var(--gm-text)] border-[var(--gm-accent)]'
                    : 'text-[var(--gm-text-muted)] border-transparent hover:text-[var(--gm-text)]'
                }`}
              >
                <Palette className="w-3.5 h-3.5 text-[var(--gm-accent)]" />
                <span>Estilos</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('analysis')}
                className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
                  activeTab === 'analysis'
                    ? 'text-[var(--gm-text)] border-[var(--gm-accent)]'
                    : 'text-[var(--gm-text-muted)] border-transparent hover:text-[var(--gm-text)]'
                }`}
              >
                Análisis Anterior
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('rules')}
                className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
                  activeTab === 'rules'
                    ? 'text-[var(--gm-text)] border-[var(--gm-accent)]'
                    : 'text-[var(--gm-text-muted)] border-transparent hover:text-[var(--gm-text)]'
                }`}
              >
                Reglas
              </button>
            </nav>

            {/* Zone 3: Connected Players & Primary Action */}
            <div className="flex items-center gap-2 sm:gap-4 min-w-0 shrink-0">
              <div
                className="inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-sm font-bold whitespace-nowrap shrink-0"
                title={
                  wsConnected
                    ? `${onlineCount} ${onlineCount === 1 ? 'jugador conectado' : 'jugadores conectados'} en tiempo real`
                    : 'Conectando al servidor...'
                }
              >
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0 ${
                    wsConnected
                      ? 'bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.75)]'
                      : 'bg-[var(--gm-text-dim)]'
                  }`}
                />
                <Users className="hidden xs:inline-block sm:inline-block w-3.5 h-3.5 text-[var(--gm-accent)] shrink-0" />
                <span className="gm-brand-glow font-bold font-mono-tabular">
                  {onlineCount} {onlineCount === 1 ? 'conectado' : 'conectados'}
                </span>
              </div>

              {!authUser ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleSignInWithGoogle}
                  className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-[var(--gm-surface-2)] hover:bg-[var(--gm-surface-hover)] disabled:opacity-60 text-[var(--gm-text)] border border-[var(--gm-border-strong)] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <GoogleMark className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{authBusy ? 'Conectando...' : 'Iniciar con Google'}</span>
                  <span className="sm:hidden">{authBusy ? 'Conectando...' : 'Google'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (inActiveMatch) {
                      handleExitToLobby();
                    } else {
                      setActiveTab('play');
                    }
                  }}
                  className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Nueva Partida
                </button>
              )}
            </div>
          </div>

          {/* Mobile compact nav */}
          <div className="flex md:hidden items-center justify-between border-t border-[var(--gm-border-subtle)] px-2 py-1.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('play')}
              className={`px-2 py-1 rounded whitespace-nowrap ${
                activeTab === 'play' ? 'text-[var(--gm-accent)] font-semibold' : 'text-[var(--gm-text-muted)]'
              }`}
            >
              Jugar
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`px-2 py-1 rounded whitespace-nowrap ${
                activeTab === 'saved' ? 'text-[var(--gm-accent)] font-semibold' : 'text-[var(--gm-text-muted)]'
              }`}
            >
              Partidas
            </button>
            <button
              type="button"
              onClick={() => setStyleModalOpen(true)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded whitespace-nowrap ${
                styleModalOpen ? 'text-[var(--gm-accent)] font-semibold' : 'text-[var(--gm-text-muted)]'
              }`}
            >
              <Palette className="w-3 h-3" />
              <span>Estilos</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('analysis')}
              className={`px-2 py-1 rounded whitespace-nowrap ${
                activeTab === 'analysis' ? 'text-[var(--gm-accent)] font-semibold' : 'text-[var(--gm-text-muted)]'
              }`}
            >
              Errores
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rules')}
              className={`px-2 py-1 rounded whitespace-nowrap ${
                activeTab === 'rules' ? 'text-[var(--gm-accent)] font-semibold' : 'text-[var(--gm-text-muted)]'
              }`}
            >
              Reglas
            </button>
          </div>
        </header>

        {/* Error Banner */}
        {errorBanner && (
          <div className="max-w-6xl mx-auto w-full px-3 sm:px-6 pt-3 sm:pt-4">
            <div className="rounded-lg bg-[var(--gm-danger-bg)] border border-[var(--gm-danger-border)] px-3 sm:px-4 py-2.5 text-xs sm:text-sm text-[var(--gm-danger-text)] flex items-center justify-between gap-3">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-xs text-[var(--gm-text)] underline shrink-0"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 w-full px-3 sm:px-6 py-4 sm:py-8">
          {activeTab === 'play' && !inActiveMatch && (
            <LobbyPanel
              player={player}
              authUser={authUser}
              authBusy={authBusy}
              savedGamesCount={savedGames.length}
              onSignInWithGoogle={handleSignInWithGoogle}
              onLogout={handleLogout}
              onOpenSavedGames={() => setActiveTab('saved')}
              onUpdatePlayerName={handleUpdatePlayerName}
              gameStyle={gameStyle}
              previousGameStyle={previousGameStyle}
              onOpenStylePicker={() => setStyleModalOpen(true)}
              onRestorePreviousStyle={handleRestorePreviousStyle}
              wsConnected={wsConnected}
              publicRooms={publicRooms}
              lastAnalysis={lastAnalysis}
              onStartAI={handleStartAI}
              onStartLocal={handleStartLocal}
              onCreateOnlineRoom={handleCreateOnlineRoom}
              onJoinOnlineRoom={handleJoinOnlineRoom}
              onOpenAnalysis={() => setActiveTab('analysis')}
              onOpenOwnerStatsEditor={() => {
                if (isOwnerAccount(authUserRef.current)) {
                  setOwnerStatsModalOpen(true);
                }
              }}
            />
          )}

          {activeTab === 'play' && inActiveMatch && (
            <PlayArena
              mode={activeMode}
              player={player}
              boardTheme={gameStyle}
              onOpenStylePicker={() => setStyleModalOpen(true)}
              localConfig={localMatchConfig}
              onlineRoom={onlineRoom}
              onlineSeat={onlineSeat}
              onOnlineMove={(from, to, promotion) =>
                sendWs({ type: 'room:move', from, to, promotion })
              }
              onOnlineResign={() => sendWs({ type: 'room:resign' })}
              onOnlineDrawOffer={() => sendWs({ type: 'room:draw_offer' })}
              onOnlineDrawAccept={() => sendWs({ type: 'room:draw_accept' })}
              onOnlineDrawDecline={() => sendWs({ type: 'room:draw_decline' })}
              onOnlineRematch={() => sendWs({ type: 'room:rematch' })}
              onOnlineChat={(text) => sendWs({ type: 'room:chat', text })}
              onRecordAIMatch={handleRecordAIMatch}
              onSaveGameAnalysis={handleSaveGameAnalysis}
              onOpenAnalysis={() => {
                if (activeMode === 'online' && onlineRoom) {
                  sendWs({ type: 'room:leave' });
                  setOnlineRoom(null);
                }
                setInActiveMatch(false);
                setActiveTab('analysis');
              }}
              onRestartLocalOrAI={handleRestartLocalOrAI}
              onExitToLobby={handleExitToLobby}
            />
          )}

          {activeTab === 'saved' && (
            <SavedGamesView
              authUser={authUser}
              authBusy={authBusy}
              games={savedGames}
              loading={savedGamesLoading}
              onSignInWithGoogle={handleSignInWithGoogle}
              onInspectGame={(game) => {
                setLastAnalysis(game.analysis);
                setActiveTab('analysis');
              }}
              onDeleteGame={handleDeleteSavedGame}
              onStartPlaying={() => setActiveTab('play')}
            />
          )}

          {activeTab === 'analysis' && (
            <AnalysisView
              analysis={lastAnalysis}
              theme={gameStyle}
              onBackToPlay={() => setActiveTab('play')}
              onDeleteSavedGame={authUser ? handleDeleteSavedGame : undefined}
            />
          )}

          {activeTab === 'rules' && (
            <RulesView onStartPlaying={() => setActiveTab('play')} />
          )}
        </main>

        <footer className="border-t border-[var(--gm-border-subtle)] py-4 px-4 sm:px-6 text-xs text-[var(--gm-text-dim)]">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>JaqueNova · Club de Ajedrez en Línea y Análisis Táctico</span>
            <p className="sm:text-right text-center">
              <span className="gm-brand-glow">Proyecto desarrollado por </span>
              <span className="gm-vip-gold">Aldo</span>
              <span className="gm-brand-glow"> (</span>
              <span className="gm-owner-badge">OWNER</span>
              <span className="gm-brand-glow">)</span>
              <span
                aria-hidden="true"
                className="ml-1 inline-block drop-shadow-[0_0_6px_rgba(245,180,40,0.45)]"
              >
                👑
              </span>
            </p>
          </div>
        </footer>

        <GameStyleModal
          isOpen={styleModalOpen}
          currentStyle={gameStyle}
          previousStyle={previousGameStyle}
          onSelectStyle={handleSelectGameStyle}
          onRestorePrevious={handleRestorePreviousStyle}
          onClose={() => setStyleModalOpen(false)}
        />

        <OwnerStatsModal
          isOpen={ownerStatsModalOpen && isOwnerAccount(authUser)}
          player={player}
          userEmail={authUser?.email}
          isAuthorizedOwner={isOwnerAccount(authUser)}
          onSave={handleUpdateOwnerStats}
          onClose={() => setOwnerStatsModalOpen(false)}
        />
      </div>
    </GameStyleContext.Provider>
  );
}

import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { isValidGameStyleId, type GameStyleId } from '../styles/gameStyles';
import type {
  AuthUser,
  CompletedGameAnalysis,
  GameMode,
  MoveRecord,
  PieceColor,
  PlayerProfile,
  SavedGameRecord,
} from '../types/chess';

export const OWNER_EMAIL = 'esquivelmauricio075@gmail.com';

export function isOwnerEmail(email: string | null | undefined): boolean {
  return typeof email === 'string' && email.trim().toLowerCase() === OWNER_EMAIL;
}

export function isOwnerAccount(authUser: { email?: string | null } | null | undefined): boolean {
  return isOwnerEmail(authUser?.email);
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeDisplayName(raw: string | null | undefined, email?: string | null): string {
  const candidate = (raw || email?.split('@')[0] || 'Jugador').trim().slice(0, 40);
  return candidate.length >= 1 ? candidate : 'Jugador';
}

function sanitizePhotoURL(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return undefined;
  return trimmed;
}

export async function ensureUserAndLeaderboard(user: User): Promise<{
  authUser: AuthUser;
  profile: PlayerProfile;
}> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const lbPath = `leaderboard/${uid}`;
  const fallbackName = sanitizeDisplayName(user.displayName, user.email);
  const photoURL = sanitizePhotoURL(user.photoURL);

  let data: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      data = snap.data() as Record<string, unknown>;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (!data) {
    const initialUserDoc: Record<string, unknown> = {
      uid,
      displayName: fallbackName,
      elo: 1200,
      wins: 0,
      draws: 0,
      losses: 0,
      gamesPlayed: 0,
      lastDelta: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (photoURL) {
      initialUserDoc.photoURL = photoURL;
    }

    try {
      await setDoc(doc(db, 'users', uid), initialUserDoc);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }

    const initialLbDoc = {
      uid,
      displayName: fallbackName,
      elo: 1200,
      wins: 0,
      draws: 0,
      losses: 0,
      gamesPlayed: 0,
      lastDelta: 0,
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'leaderboard', uid), initialLbDoc);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, lbPath);
    }

    data = initialUserDoc;
  } else {
    // Ensure leaderboard entry exists even if created earlier
    try {
      const lbSnap = await getDoc(doc(db, 'leaderboard', uid));
      if (!lbSnap.exists()) {
        await setDoc(doc(db, 'leaderboard', uid), {
          uid,
          displayName: sanitizeDisplayName(String(data.displayName || fallbackName), user.email),
          elo: Number(data.elo ?? 1200),
          wins: Number(data.wins ?? 0),
          draws: Number(data.draws ?? 0),
          losses: Number(data.losses ?? 0),
          gamesPlayed: Number(data.gamesPlayed ?? 0),
          lastDelta: Number(data.lastDelta ?? 0),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, lbPath);
    }
  }

  const displayName = sanitizeDisplayName(String(data.displayName || fallbackName), user.email);
  const elo = Number(data.elo ?? 1200);
  const wins = Number(data.wins ?? 0);
  const draws = Number(data.draws ?? 0);
  const losses = Number(data.losses ?? 0);
  const gamesPlayed = Number(data.gamesPlayed ?? 0);
  const lastDelta = Number(data.lastDelta ?? 0);
  const gameStyle = isValidGameStyleId(data.gameStyle) ? data.gameStyle : undefined;
  const previousGameStyle = isValidGameStyleId(data.previousGameStyle)
    ? data.previousGameStyle
    : undefined;
  const playerId = `user:${uid}`;

  return {
    authUser: {
      id: uid,
      username: user.email || displayName,
      displayName,
      email: user.email,
      photoURL: photoURL || (typeof data.photoURL === 'string' ? data.photoURL : null),
      playerId,
      elo,
      wins,
      draws,
      losses,
      gamesPlayed,
      gameStyle,
      previousGameStyle,
    },
    profile: {
      id: playerId,
      name: displayName,
      elo,
      wins,
      draws,
      losses,
      gamesPlayed,
      lastDelta,
      updatedAt: new Date().toISOString(),
    },
  };
}

export async function updateUserGameStyleInFirestore(
  uid: string,
  gameStyle: GameStyleId,
  previousGameStyle?: GameStyleId | null
): Promise<void> {
  const userPath = `users/${uid}`;
  const payload: Record<string, unknown> = {
    gameStyle,
    updatedAt: serverTimestamp(),
  };
  if (previousGameStyle && isValidGameStyleId(previousGameStyle)) {
    payload.previousGameStyle = previousGameStyle;
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
}

export async function updateUserDisplayNameInFirestore(
  uid: string,
  newName: string,
  photoURL?: string | null
): Promise<string> {
  const cleanName = sanitizeDisplayName(newName);
  const userPath = `users/${uid}`;
  const lbPath = `leaderboard/${uid}`;

  const userUpdate: Record<string, unknown> = {
    displayName: cleanName,
    updatedAt: serverTimestamp(),
  };
  const safePhoto = sanitizePhotoURL(photoURL);
  if (safePhoto) {
    userUpdate.photoURL = safePhoto;
  }

  try {
    await updateDoc(doc(db, 'users', uid), userUpdate);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }

  try {
    await updateDoc(doc(db, 'leaderboard', uid), {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, lbPath);
  }

  return cleanName;
}

export async function syncEloToFirestore(
  uid: string,
  stats: {
    elo: number;
    wins: number;
    draws: number;
    losses: number;
    gamesPlayed: number;
    lastDelta: number;
  }
): Promise<void> {
  const safePayload = {
    elo: Math.min(9999, Math.max(100, Math.round(stats.elo))),
    wins: Math.min(1000000, Math.max(0, Math.round(stats.wins))),
    draws: Math.min(1000000, Math.max(0, Math.round(stats.draws))),
    losses: Math.min(1000000, Math.max(0, Math.round(stats.losses))),
    gamesPlayed: Math.min(3000000, Math.max(0, Math.round(stats.gamesPlayed))),
    lastDelta: Math.min(200, Math.max(-200, Math.round(stats.lastDelta))),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'users', uid), safePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }

  try {
    await updateDoc(doc(db, 'leaderboard', uid), safePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `leaderboard/${uid}`);
  }
}

export interface EditableOwnerStats {
  elo: number;
  wins: number;
  draws: number;
  losses: number;
  gamesPlayed: number;
}

export async function updateOwnerStatsInFirestore(
  uid: string,
  userEmail: string | null | undefined,
  stats: EditableOwnerStats
): Promise<EditableOwnerStats> {
  if (!isOwnerEmail(userEmail)) {
    throw new Error('Solo la cuenta Owner autorizada puede editar estas estadísticas.');
  }

  const sanitized: EditableOwnerStats = {
    elo: Math.min(9999, Math.max(100, Math.round(Number.isFinite(stats.elo) ? stats.elo : 1200))),
    wins: Math.min(1000000, Math.max(0, Math.round(Number.isFinite(stats.wins) ? stats.wins : 0))),
    draws: Math.min(1000000, Math.max(0, Math.round(Number.isFinite(stats.draws) ? stats.draws : 0))),
    losses: Math.min(1000000, Math.max(0, Math.round(Number.isFinite(stats.losses) ? stats.losses : 0))),
    gamesPlayed: Math.min(
      3000000,
      Math.max(0, Math.round(Number.isFinite(stats.gamesPlayed) ? stats.gamesPlayed : 0))
    ),
  };

  const userPayload = {
    ...sanitized,
    lastDelta: 0,
    ownerEditedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'users', uid), userPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }

  const lbPayload = {
    ...sanitized,
    lastDelta: 0,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'leaderboard', uid), lbPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `leaderboard/${uid}`);
  }

  return sanitized;
}

export function subscribeSavedGames(
  uid: string,
  onData: (games: SavedGameRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const colPath = `users/${uid}/savedGames`;
  const q = query(collection(db, 'users', uid, 'savedGames'), where('userId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SavedGameRecord[] = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: String(raw.id || d.id),
          userId: String(raw.userId || uid),
          playedAt: String(raw.playedAt || new Date().toISOString()),
          mode: (raw.mode as GameMode) || 'ai',
          playerColor: (raw.playerColor as PieceColor) || 'w',
          opponentName: String(raw.opponentName || 'Rival'),
          result: (raw.result as PieceColor | 'draw') || 'draw',
          reason: String(raw.reason || 'Partida finalizada'),
          moves: Array.isArray(raw.moves) ? (raw.moves as MoveRecord[]) : [],
          analysis: raw.analysis as CompletedGameAnalysis,
        };
      });
      list.sort((a, b) => b.playedAt.localeCompare(a.playedAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        } else {
          throw wrapped;
        }
      }
    }
  );
}

export async function saveGameToFirestore(
  uid: string,
  analysis: CompletedGameAnalysis
): Promise<SavedGameRecord> {
  const rawBaseId = (analysis.gameId || `${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
  const gameId = `game-${rawBaseId}`.slice(0, 120);
  const docPath = `users/${uid}/savedGames/${gameId}`;

  const safePlayedAt = (analysis.playedAt || new Date().toISOString()).slice(0, 48);
  const safeOpponent = (analysis.opponentName || 'Rival').trim().slice(0, 60) || 'Rival';
  const safeReason = (analysis.reason || 'Partida finalizada').trim().slice(0, 100) || 'Partida finalizada';
  const safeMoves = stripUndefined(analysis.moves.slice(0, 500));
  const cleanAnalysis = stripUndefined<CompletedGameAnalysis>({
    ...analysis,
    savedGameId: gameId,
    playedAt: safePlayedAt,
    opponentName: safeOpponent,
    reason: safeReason,
    moves: safeMoves,
  });

  const payload = {
    id: gameId,
    userId: uid,
    playedAt: safePlayedAt,
    mode: analysis.mode,
    playerColor: analysis.playerColor,
    opponentName: safeOpponent,
    result: analysis.result,
    reason: safeReason,
    moves: safeMoves,
    analysis: cleanAnalysis,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'savedGames', gameId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docPath);
  }

  return {
    id: gameId,
    userId: uid,
    playedAt: safePlayedAt,
    mode: analysis.mode,
    playerColor: analysis.playerColor,
    opponentName: safeOpponent,
    result: analysis.result,
    reason: safeReason,
    moves: safeMoves,
    analysis: cleanAnalysis,
  };
}

export async function deleteSavedGameFromFirestore(uid: string, gameId: string): Promise<void> {
  const docPath = `users/${uid}/savedGames/${gameId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedGames', gameId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

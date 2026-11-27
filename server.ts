import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import { Chess } from 'chess.js';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  AIDifficulty,
  AuthUser,
  CompletedGameAnalysis,
  GameMode,
  MatchSummaryRecord,
  MoveRecord,
  PieceColor,
  PieceSymbol,
  PlayerProfile,
  RoomChatMessage,
  RoomPlayer,
  RoomState,
  RoomSummary,
  SavedGameRecord,
  TimeControl,
} from './src/types/chess.ts';
import { AI_TIERS, TIME_CONTROLS } from './src/types/chess.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'chess-store.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE_NAME = 'gm_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface StoredAccount {
  id: string;
  username: string;
  displayName: string;
  playerId: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface StoreData {
  players: Record<string, PlayerProfile>;
  matches: MatchSummaryRecord[];
  accounts: Record<string, StoredAccount>;
  savedGames: Record<string, SavedGameRecord[]>;
}

function defaultAIPlayers(): Record<string, PlayerProfile> {
  const now = new Date().toISOString();
  return {
    'ai:beginner': {
      id: 'ai:beginner',
      name: `Motor ${AI_TIERS.beginner.name}`,
      elo: AI_TIERS.beginner.elo,
      wins: 0,
      draws: 0,
      losses: 0,
      gamesPlayed: 0,
      lastDelta: 0,
      isAI: true,
      updatedAt: now,
    },
    'ai:club': {
      id: 'ai:club',
      name: `Motor ${AI_TIERS.club.name}`,
      elo: AI_TIERS.club.elo,
      wins: 0,
      draws: 0,
      losses: 0,
      gamesPlayed: 0,
      lastDelta: 0,
      isAI: true,
      updatedAt: now,
    },
    'ai:master': {
      id: 'ai:master',
      name: `Motor ${AI_TIERS.master.name}`,
      elo: AI_TIERS.master.elo,
      wins: 0,
      draws: 0,
      losses: 0,
      gamesPlayed: 0,
      lastDelta: 0,
      isAI: true,
      updatedAt: now,
    },
  };
}

function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = {
      players: defaultAIPlayers(),
      matches: [],
      accounts: {},
      savedGames: {},
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const players = parsed.players || {};
    const defaults = defaultAIPlayers();
    for (const [k, def] of Object.entries(defaults)) {
      if (!players[k]) {
        players[k] = def;
      } else {
        players[k].name = def.name;
        players[k].elo = def.elo;
      }
    }
    return {
      players,
      matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      accounts: parsed.accounts || {},
      savedGames: parsed.savedGames || {},
    };
  } catch {
    return {
      players: defaultAIPlayers(),
      matches: [],
      accounts: {},
      savedGames: {},
    };
  }
}

let store: StoreData = ensureStore();

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function createSessionToken(accountId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: accountId, exp: Date.now() + SESSION_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) result[k] = decodeURIComponent(v);
  }
  return result;
}

function isHttpsRequest(req: express.Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || xfProto === 'https';
}

function setSessionCookie(req: express.Request, res: express.Response, token: string) {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttpsRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function getAuthAccount(req: express.Request): { account: StoredAccount; viaBearer: boolean } | null {
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const uid = verifySessionToken(token);
    if (uid && store.accounts[uid]) {
      return { account: store.accounts[uid], viaBearer: true };
    }
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const uid = verifySessionToken(cookieToken);
    if (uid && store.accounts[uid]) {
      return { account: store.accounts[uid], viaBearer: false };
    }
  }
  return null;
}

function isSafeCookieOrigin(req: express.Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

function serializeAuthUser(account: StoredAccount): AuthUser {
  const profile = getOrCreatePlayer(account.playerId, account.displayName);
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    playerId: account.playerId,
    elo: profile.elo,
    wins: profile.wins,
    draws: profile.draws,
    losses: profile.losses,
    gamesPlayed: profile.gamesPlayed,
  };
}

function saveStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Error guardando datos:', err);
  }
}

function getOrCreatePlayer(id: string, name: string): PlayerProfile {
  const cleanId = id.trim() || `guest-${Date.now()}`;
  const cleanName = (name || 'Jugador').trim().slice(0, 28) || 'Jugador';
  const existing = store.players[cleanId];
  if (existing) {
    if (existing.name !== cleanName && !existing.isAI) {
      existing.name = cleanName;
      existing.updatedAt = new Date().toISOString();
      saveStore();
    }
    return existing;
  }
  const created: PlayerProfile = {
    id: cleanId,
    name: cleanName,
    elo: 1200,
    wins: 0,
    draws: 0,
    losses: 0,
    gamesPlayed: 0,
    lastDelta: 0,
    isAI: false,
    updatedAt: new Date().toISOString(),
  };
  store.players[cleanId] = created;
  saveStore();
  return created;
}

function calculateEloDelta(ratingA: number, ratingB: number, scoreA: number, k = 32): number {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  return Math.round(k * (scoreA - expectedA));
}

function applyMatchElo(
  whiteId: string,
  whiteName: string,
  blackId: string,
  blackName: string,
  winner: PieceColor | 'draw',
  mode: 'ai' | 'online' | 'local',
  reason: string,
  movesCount: number
): { whiteDelta: number; blackDelta: number; whiteElo: number; blackElo: number } {
  const white = getOrCreatePlayer(whiteId, whiteName);
  const black = getOrCreatePlayer(blackId, blackName);

  const scoreW = winner === 'w' ? 1 : winner === 'draw' ? 0.5 : 0;
  const scoreB = 1 - scoreW;

  const whiteDelta = calculateEloDelta(white.elo, black.elo, scoreW);
  const blackDelta = calculateEloDelta(black.elo, white.elo, scoreB);

  if (!white.isAI) {
    white.elo = Math.max(400, white.elo + whiteDelta);
    white.lastDelta = whiteDelta;
  } else {
    white.lastDelta = 0;
  }
  white.gamesPlayed += 1;
  if (winner === 'w') white.wins += 1;
  else if (winner === 'draw') white.draws += 1;
  else white.losses += 1;
  white.updatedAt = new Date().toISOString();

  if (!black.isAI) {
    black.elo = Math.max(400, black.elo + blackDelta);
    black.lastDelta = blackDelta;
  } else {
    black.lastDelta = 0;
  }
  black.gamesPlayed += 1;
  if (winner === 'b') black.wins += 1;
  else if (winner === 'draw') black.draws += 1;
  else black.losses += 1;
  black.updatedAt = new Date().toISOString();

  const summary: MatchSummaryRecord = {
    id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mode,
    whiteName: white.name,
    blackName: black.name,
    whiteElo: white.elo,
    blackElo: black.elo,
    winner,
    reason,
    movesCount,
    playedAt: new Date().toISOString(),
  };

  store.matches.unshift(summary);
  if (store.matches.length > 50) {
    store.matches = store.matches.slice(0, 50);
  }
  saveStore();

  return {
    whiteDelta: white.isAI ? 0 : whiteDelta,
    blackDelta: black.isAI ? 0 : blackDelta,
    whiteElo: white.elo,
    blackElo: black.elo,
  };
}

// ============================================================================
// Server-Authoritative Multiplayer Chess Rooms
// ============================================================================

interface InternalRoom {
  id: string;
  name: string;
  timeControl: TimeControl;
  rated: boolean;
  white: RoomPlayer | null;
  black: RoomPlayer | null;
  chess: Chess;
  moves: MoveRecord[];
  status: 'waiting' | 'playing' | 'finished';
  result: RoomState['result'];
  clocks: {
    w: number;
    b: number;
    lastTickAt: number | null;
  };
  drawOfferBy: PieceColor | null;
  rematchVotes: { w: boolean; b: boolean };
  chat: RoomChatMessage[];
  clients: Set<WebSocket>;
  createdAt: string;
}

const rooms = new Map<string, InternalRoom>();
const lobbySubscribers = new Set<WebSocket>();
const socketMeta = new Map<WebSocket, { playerId: string; playerName: string; roomId: string | null }>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'GM';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getLiveClocks(room: InternalRoom): { w: number; b: number; lastTickAt: number | null } {
  if (room.timeControl.baseSeconds === 0 || room.status !== 'playing' || !room.clocks.lastTickAt) {
    return { ...room.clocks };
  }
  const now = Date.now();
  const elapsedSec = Math.max(0, (now - room.clocks.lastTickAt) / 1000);
  const turn = room.chess.turn() as PieceColor;
  return {
    w: turn === 'w' ? Math.max(0, room.clocks.w - elapsedSec) : room.clocks.w,
    b: turn === 'b' ? Math.max(0, room.clocks.b - elapsedSec) : room.clocks.b,
    lastTickAt: now,
  };
}

function serializeRoom(room: InternalRoom): RoomState {
  const clocks = getLiveClocks(room);
  const occupiedSockets = room.clients.size;
  let playerSockets = 0;
  for (const ws of room.clients) {
    const meta = socketMeta.get(ws);
    if (meta && (meta.playerId === room.white?.id || meta.playerId === room.black?.id)) {
      playerSockets++;
    }
  }
  return {
    id: room.id,
    name: room.name,
    timeControl: room.timeControl,
    rated: room.rated,
    white: room.white,
    black: room.black,
    spectators: Math.max(0, occupiedSockets - playerSockets),
    fen: room.chess.fen(),
    moves: room.moves,
    status: room.status,
    turn: room.chess.turn() as PieceColor,
    inCheck: room.chess.inCheck(),
    result: room.result,
    clocks,
    drawOfferBy: room.drawOfferBy,
    rematchVotes: room.rematchVotes,
    chat: room.chat.slice(-40),
  };
}

function getLobbyList(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.status === 'waiting' || room.status === 'playing') {
      list.push({
        id: room.id,
        name: room.name,
        timeControl: room.timeControl,
        rated: room.rated,
        white: room.white,
        black: room.black,
        status: room.status,
        spectators: Math.max(0, room.clients.size - (room.white ? 1 : 0) - (room.black ? 1 : 0)),
        createdAt: room.createdAt,
      });
    }
  }
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: InternalRoom) {
  const state = serializeRoom(room);
  for (const client of room.clients) {
    sendJson(client, { type: 'room:state', room: state });
  }
}

function broadcastLobby() {
  const list = getLobbyList();
  for (const client of lobbySubscribers) {
    sendJson(client, { type: 'lobby:rooms', rooms: list });
  }
}

function getOnlinePlayerCount(): number {
  const uniqueIds = new Set<string>();
  for (const [client, meta] of socketMeta.entries()) {
    if (client.readyState === WebSocket.OPEN) {
      uniqueIds.add(meta.playerId);
    }
  }
  return uniqueIds.size;
}

function broadcastPresence() {
  const count = getOnlinePlayerCount();
  for (const client of socketMeta.keys()) {
    sendJson(client, { type: 'presence:count', count });
  }
}

function finalizeRoomGame(room: InternalRoom, winner: PieceColor | 'draw', reason: string) {
  if (room.status === 'finished') return;

  // Snapshot clocks before finishing
  const live = getLiveClocks(room);
  room.clocks = { w: live.w, b: live.b, lastTickAt: null };
  room.status = 'finished';
  room.drawOfferBy = null;

  let whiteDelta = 0;
  let blackDelta = 0;

  if (room.rated && room.white && room.black && room.moves.length >= 2) {
    const eloRes = applyMatchElo(
      room.white.id,
      room.white.name,
      room.black.id,
      room.black.name,
      winner,
      'online',
      reason,
      room.moves.length
    );
    whiteDelta = eloRes.whiteDelta;
    blackDelta = eloRes.blackDelta;
    room.white.elo = eloRes.whiteElo;
    room.black.elo = eloRes.blackElo;
  }

  room.result = {
    winner,
    reason,
    whiteDelta,
    blackDelta,
  };
  broadcastRoom(room);
  broadcastLobby();
}

// Periodically check active room clocks for timeouts
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.status === 'playing' && room.timeControl.baseSeconds > 0 && room.clocks.lastTickAt) {
      const live = getLiveClocks(room);
      const turn = room.chess.turn() as PieceColor;
      if (turn === 'w' && live.w <= 0) {
        room.clocks.w = 0;
        finalizeRoomGame(room, 'b', 'Tiempo agotado para las blancas');
      } else if (turn === 'b' && live.b <= 0) {
        room.clocks.b = 0;
        finalizeRoomGame(room, 'w', 'Tiempo agotado para las negras');
      }
    }
  }
}, 500);

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // ============================================================================
  // Authentication & Account Routes
  // ============================================================================

  app.get('/api/auth/me', (req, res) => {
    const auth = getAuthAccount(req);
    if (!auth) {
      res.json({ user: null });
      return;
    }
    res.json({ user: serializeAuthUser(auth.account) });
  });

  app.post('/api/auth/register', (req, res) => {
    const { username, displayName, password } = req.body as {
      username?: string;
      displayName?: string;
      password?: string;
    };

    const normalizedUser = String(username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._@-]/g, '');
    const cleanDisplay =
      String(displayName || username || '')
        .trim()
        .slice(0, 28) || 'Jugador';
    const rawPass = String(password || '');

    if (normalizedUser.length < 3 || normalizedUser.length > 48) {
      res.status(400).json({ error: 'El usuario debe tener entre 3 y 48 caracteres válidos.' });
      return;
    }
    if (rawPass.length < 6 || rawPass.length > 128) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    const exists = Object.values(store.accounts).some((acc) => acc.username === normalizedUser);
    if (exists) {
      res.status(409).json({ error: 'Ese nombre de usuario o correo ya está registrado.' });
      return;
    }

    const accountId = `acc-${crypto.randomUUID()}`;
    const playerId = `user:${accountId}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(rawPass, salt);

    const account: StoredAccount = {
      id: accountId,
      username: normalizedUser,
      displayName: cleanDisplay,
      playerId,
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    store.accounts[accountId] = account;
    store.savedGames[accountId] = [];
    getOrCreatePlayer(playerId, cleanDisplay);
    saveStore();

    const token = createSessionToken(accountId);
    setSessionCookie(req, res, token);

    res.status(201).json({
      user: serializeAuthUser(account),
      token,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    const normalizedUser = String(username || '')
      .trim()
      .toLowerCase();
    const rawPass = String(password || '');

    if (!normalizedUser || !rawPass) {
      res.status(400).json({ error: 'Ingresa tu usuario y contraseña.' });
      return;
    }

    const account = Object.values(store.accounts).find((acc) => acc.username === normalizedUser);
    if (!account || !verifyPassword(rawPass, account.salt, account.passwordHash)) {
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    const token = createSessionToken(account.id);
    setSessionCookie(req, res, token);

    res.json({
      user: serializeAuthUser(account),
      token,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // ============================================================================
  // Saved Games Routes (Authenticated & Ownership Enforced)
  // ============================================================================

  app.get('/api/games', (req, res) => {
    const auth = getAuthAccount(req);
    if (!auth) {
      res.status(401).json({ error: 'Debes iniciar sesión para ver tus partidas guardadas.' });
      return;
    }
    const games = store.savedGames[auth.account.id] || [];
    res.json({ games });
  });

  app.post('/api/games', (req, res) => {
    const auth = getAuthAccount(req);
    if (!auth) {
      res.status(401).json({ error: 'Debes iniciar sesión para guardar partidas en tu cuenta.' });
      return;
    }
    if (!auth.viaBearer && !isSafeCookieOrigin(req)) {
      res.status(403).json({ error: 'Origen no autorizado.' });
      return;
    }

    const body = req.body as {
      mode?: GameMode;
      playerColor?: PieceColor;
      opponentName?: string;
      result?: PieceColor | 'draw';
      reason?: string;
      moves?: MoveRecord[];
      analysis?: CompletedGameAnalysis;
    };

    if (
      !body.mode ||
      (body.playerColor !== 'w' && body.playerColor !== 'b') ||
      !body.opponentName ||
      !body.result ||
      !Array.isArray(body.moves) ||
      !body.analysis
    ) {
      res.status(400).json({ error: 'Datos de la partida incompletos.' });
      return;
    }

    const accountId = auth.account.id;
    if (!store.savedGames[accountId]) {
      store.savedGames[accountId] = [];
    }

    const existing = store.savedGames[accountId].find(
      (g) => g.analysis?.gameId && g.analysis.gameId === body.analysis!.gameId
    );
    if (existing) {
      res.json({ game: existing });
      return;
    }

    const savedId = `game-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const cleanAnalysis: CompletedGameAnalysis = {
      ...body.analysis,
      savedGameId: savedId,
    };

    const record: SavedGameRecord = {
      id: savedId,
      userId: accountId,
      playedAt: body.analysis.playedAt || new Date().toISOString(),
      mode: body.mode,
      playerColor: body.playerColor,
      opponentName: String(body.opponentName).trim().slice(0, 48),
      result: body.result,
      reason: String(body.reason || 'Partida finalizada').trim().slice(0, 80),
      moves: body.moves.slice(0, 500),
      analysis: cleanAnalysis,
    };

    store.savedGames[accountId].unshift(record);
    if (store.savedGames[accountId].length > 100) {
      store.savedGames[accountId] = store.savedGames[accountId].slice(0, 100);
    }
    saveStore();

    res.status(201).json({ game: record });
  });

  app.delete('/api/games/:gameId', (req, res) => {
    const auth = getAuthAccount(req);
    if (!auth) {
      res.status(401).json({ error: 'Debes iniciar sesión para eliminar partidas.' });
      return;
    }
    if (!auth.viaBearer && !isSafeCookieOrigin(req)) {
      res.status(403).json({ error: 'Origen no autorizado.' });
      return;
    }

    const gameId = String(req.params.gameId || '').trim();
    const list = store.savedGames[auth.account.id] || [];
    const idx = list.findIndex((g) => g.id === gameId && g.userId === auth.account.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Partida no encontrada en tu cuenta.' });
      return;
    }

    list.splice(idx, 1);
    store.savedGames[auth.account.id] = list;
    saveStore();

    res.json({ deletedId: gameId });
  });

  // ============================================================================
  // Leaderboard & Match Endpoints
  // ============================================================================

  app.get('/api/leaderboard', (_req, res) => {
    const list = Object.values(store.players).sort((a, b) => b.elo - a.elo);
    res.json({
      players: list,
      matches: store.matches.slice(0, 25),
    });
  });

  app.post('/api/player/register', (req, res) => {
    const auth = getAuthAccount(req);
    const { id, name, elo, wins, draws, losses, gamesPlayed, forceSync } = req.body as {
      id?: string;
      name?: string;
      elo?: number;
      wins?: number;
      draws?: number;
      losses?: number;
      gamesPlayed?: number;
      forceSync?: boolean;
    };

    if (auth) {
      const cleanName = (name || auth.account.displayName).trim().slice(0, 28);
      if (cleanName) {
        auth.account.displayName = cleanName;
      }
      const profile = getOrCreatePlayer(auth.account.playerId, auth.account.displayName);
      saveStore();
      res.json({ player: profile });
      return;
    }

    if (!id || !name) {
      res.status(400).json({ error: 'Se requiere identificador y nombre de jugador' });
      return;
    }
    const profile = getOrCreatePlayer(id, name);
    const canSyncStats =
      typeof elo === 'number' &&
      Number.isFinite(elo) &&
      typeof gamesPlayed === 'number' &&
      Number.isFinite(gamesPlayed) &&
      !profile.isAI &&
      (gamesPlayed >= profile.gamesPlayed || (forceSync === true && id.startsWith('user:')));

    if (canSyncStats) {
      profile.elo = Math.min(9999, Math.max(100, Math.round(elo)));
      if (typeof wins === 'number' && Number.isFinite(wins)) {
        profile.wins = Math.min(1000000, Math.max(0, Math.round(wins)));
      }
      if (typeof draws === 'number' && Number.isFinite(draws)) {
        profile.draws = Math.min(1000000, Math.max(0, Math.round(draws)));
      }
      if (typeof losses === 'number' && Number.isFinite(losses)) {
        profile.losses = Math.min(1000000, Math.max(0, Math.round(losses)));
      }
      profile.gamesPlayed = Math.min(3000000, Math.max(0, Math.round(gamesPlayed)));
      profile.updatedAt = new Date().toISOString();
      saveStore();
    }
    res.json({ player: profile });
  });

  app.post('/api/matches/ai', (req, res) => {
    const auth = getAuthAccount(req);
    const {
      playerId,
      playerName,
      playerColor,
      difficulty,
      winner,
      reason,
      movesCount,
    } = req.body as {
      playerId: string;
      playerName: string;
      playerColor: PieceColor;
      difficulty: AIDifficulty;
      winner: PieceColor | 'draw';
      reason: string;
      movesCount: number;
    };

    const effectivePlayerId = auth ? auth.account.playerId : playerId;
    const effectivePlayerName = auth ? auth.account.displayName : playerName;

    if (!effectivePlayerId || !effectivePlayerName || !difficulty || !winner) {
      res.status(400).json({ error: 'Datos de partida incompletos' });
      return;
    }

    const aiTier = AI_TIERS[difficulty] || AI_TIERS.club;
    const aiId = `ai:${aiTier.id}`;
    const aiName = `Motor ${aiTier.name}`;

    const whiteId = playerColor === 'w' ? effectivePlayerId : aiId;
    const whiteName = playerColor === 'w' ? effectivePlayerName : aiName;
    const blackId = playerColor === 'b' ? effectivePlayerId : aiId;
    const blackName = playerColor === 'b' ? effectivePlayerName : aiName;

    const result = applyMatchElo(
      whiteId,
      whiteName,
      blackId,
      blackName,
      winner,
      'ai',
      reason || 'Partida finalizada',
      Number(movesCount) || 0
    );

    const updatedPlayer = store.players[effectivePlayerId];
    const delta = playerColor === 'w' ? result.whiteDelta : result.blackDelta;

    res.json({
      player: updatedPlayer,
      delta,
    });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getLobbyList() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    socketMeta.set(ws, {
      playerId: `anon-${Math.random().toString(36).slice(2, 8)}`,
      playerName: 'Invitado',
      roomId: null,
    });
    broadcastPresence();

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;

      const type = String(msg.type || '');

      if (type === 'identity') {
        const pid = String(msg.playerId || meta.playerId);
        const pname = String(msg.playerName || meta.playerName).trim().slice(0, 28) || 'Jugador';
        meta.playerId = pid;
        meta.playerName = pname;
        getOrCreatePlayer(pid, pname);
        broadcastPresence();
        return;
      }

      if (type === 'lobby:subscribe') {
        lobbySubscribers.add(ws);
        sendJson(ws, { type: 'lobby:rooms', rooms: getLobbyList() });
        return;
      }

      if (type === 'lobby:unsubscribe') {
        lobbySubscribers.delete(ws);
        return;
      }

      if (type === 'room:create') {
        const pid = String(msg.playerId || meta.playerId);
        const pname = String(msg.playerName || meta.playerName).trim().slice(0, 28) || 'Jugador';
        meta.playerId = pid;
        meta.playerName = pname;
        const profile = getOrCreatePlayer(pid, pname);

        const tcId = String(msg.timeControlId || 'blitz-5-3');
        const tc = TIME_CONTROLS.find((t) => t.id === tcId) || TIME_CONTROLS[1];
        const colorPref = (msg.colorPref as 'w' | 'b' | 'random') || 'random';
        const rated = msg.rated !== false;
        const roomName = String(msg.roomName || `Mesa de ${profile.name}`).trim().slice(0, 42);

        const assignedColor: PieceColor =
          colorPref === 'w' ? 'w' : colorPref === 'b' ? 'b' : Math.random() < 0.5 ? 'w' : 'b';

        const code = generateRoomCode();
        const playerSeat: RoomPlayer = {
          id: profile.id,
          name: profile.name,
          elo: profile.elo,
          connected: true,
        };

        const room: InternalRoom = {
          id: code,
          name: roomName,
          timeControl: tc,
          rated,
          white: assignedColor === 'w' ? playerSeat : null,
          black: assignedColor === 'b' ? playerSeat : null,
          chess: new Chess(),
          moves: [],
          status: 'waiting',
          result: null,
          clocks: {
            w: tc.baseSeconds,
            b: tc.baseSeconds,
            lastTickAt: null,
          },
          drawOfferBy: null,
          rematchVotes: { w: false, b: false },
          chat: [
            {
              id: `sys-${Date.now()}`,
              senderName: 'Árbitro',
              text: `Sala ${code} creada. Esperando oponente...`,
              timestamp: new Date().toISOString(),
            },
          ],
          clients: new Set([ws]),
          createdAt: new Date().toISOString(),
        };

        // Leave previous room if any
        if (meta.roomId && rooms.has(meta.roomId)) {
          const prev = rooms.get(meta.roomId)!;
          prev.clients.delete(ws);
        }

        rooms.set(code, room);
        meta.roomId = code;

        sendJson(ws, { type: 'room:joined', room: serializeRoom(room), seat: assignedColor });
        broadcastLobby();
        return;
      }

      if (type === 'room:join') {
        const roomId = String(msg.roomId || '').trim().toUpperCase();
        const room = rooms.get(roomId);
        if (!room) {
          sendJson(ws, { type: 'error', message: `No se encontró la sala "${roomId}".` });
          return;
        }

        const pid = String(msg.playerId || meta.playerId);
        const pname = String(msg.playerName || meta.playerName).trim().slice(0, 28) || 'Jugador';
        meta.playerId = pid;
        meta.playerName = pname;
        const profile = getOrCreatePlayer(pid, pname);

        if (meta.roomId && meta.roomId !== roomId && rooms.has(meta.roomId)) {
          rooms.get(meta.roomId)!.clients.delete(ws);
        }

        room.clients.add(ws);
        meta.roomId = roomId;

        let seat: PieceColor | 'spectator' = 'spectator';

        if (room.white && room.white.id === profile.id) {
          room.white.connected = true;
          room.white.name = profile.name;
          room.white.elo = profile.elo;
          seat = 'w';
        } else if (room.black && room.black.id === profile.id) {
          room.black.connected = true;
          room.black.name = profile.name;
          room.black.elo = profile.elo;
          seat = 'b';
        } else if (!room.white) {
          room.white = { id: profile.id, name: profile.name, elo: profile.elo, connected: true };
          seat = 'w';
        } else if (!room.black) {
          room.black = { id: profile.id, name: profile.name, elo: profile.elo, connected: true };
          seat = 'b';
        }

        // Start match when both seats are filled
        if (room.white && room.black && room.status === 'waiting') {
          room.status = 'playing';
          room.clocks.lastTickAt = room.timeControl.baseSeconds > 0 ? Date.now() : null;
          room.chat.push({
            id: `sys-${Date.now()}`,
            senderName: 'Árbitro',
            text: `Partida iniciada: ${room.white.name} (${room.white.elo}) vs ${room.black.name} (${room.black.elo}).`,
            timestamp: new Date().toISOString(),
          });
        }

        sendJson(ws, { type: 'room:joined', room: serializeRoom(room), seat });
        broadcastRoom(room);
        broadcastLobby();
        return;
      }

      if (type === 'room:leave') {
        if (meta.roomId && rooms.has(meta.roomId)) {
          const room = rooms.get(meta.roomId)!;
          room.clients.delete(ws);
          if (room.white?.id === meta.playerId) room.white.connected = false;
          if (room.black?.id === meta.playerId) room.black.connected = false;
          if (room.status === 'waiting' && room.clients.size === 0) {
            rooms.delete(room.id);
          } else {
            broadcastRoom(room);
          }
          meta.roomId = null;
          broadcastLobby();
        }
        return;
      }

      if (type === 'room:move') {
        const roomId = meta.roomId;
        if (!roomId || !rooms.has(roomId)) return;
        const room = rooms.get(roomId)!;
        if (room.status !== 'playing') return;

        const turn = room.chess.turn() as PieceColor;
        const expectedPlayer = turn === 'w' ? room.white : room.black;
        if (!expectedPlayer || expectedPlayer.id !== meta.playerId) {
          sendJson(ws, { type: 'error', message: 'No es tu turno.' });
          return;
        }

        // Deduct elapsed time for current mover
        const now = Date.now();
        if (room.timeControl.baseSeconds > 0 && room.clocks.lastTickAt) {
          const elapsed = Math.max(0, (now - room.clocks.lastTickAt) / 1000);
          room.clocks[turn] = Math.max(0, room.clocks[turn] - elapsed);
          if (room.clocks[turn] <= 0) {
            finalizeRoomGame(
              room,
              turn === 'w' ? 'b' : 'w',
              turn === 'w' ? 'Tiempo agotado para las blancas' : 'Tiempo agotado para las negras'
            );
            return;
          }
        }

        const from = String(msg.from || '');
        const to = String(msg.to || '');
        const promotion = msg.promotion ? (String(msg.promotion) as PieceSymbol) : undefined;

        try {
          const move = room.chess.move({ from, to, promotion: promotion || 'q' });
          if (!move) {
            sendJson(ws, { type: 'error', message: 'Jugada ilegal.' });
            return;
          }

          if (room.timeControl.baseSeconds > 0) {
            room.clocks[turn] += room.timeControl.incrementSeconds;
            room.clocks.lastTickAt = now;
          }

          room.moves.push({
            from: move.from,
            to: move.to,
            san: move.san,
            piece: move.piece as PieceSymbol,
            color: move.color as PieceColor,
            captured: move.captured as PieceSymbol | undefined,
            promotion: move.promotion as PieceSymbol | undefined,
            flags: move.flags,
            fenAfter: room.chess.fen(),
          });
          room.drawOfferBy = null;

          if (room.chess.isCheckmate()) {
            const winner: PieceColor = move.color as PieceColor;
            finalizeRoomGame(room, winner, 'Jaque mate');
          } else if (room.chess.isStalemate()) {
            finalizeRoomGame(room, 'draw', 'Tablas por ahogado');
          } else if (room.chess.isThreefoldRepetition()) {
            finalizeRoomGame(room, 'draw', 'Tablas por triple repetición');
          } else if (room.chess.isInsufficientMaterial()) {
            finalizeRoomGame(room, 'draw', 'Tablas por material insuficiente');
          } else if (room.chess.isDraw()) {
            finalizeRoomGame(room, 'draw', 'Tablas por regla de 50 movimientos');
          } else {
            broadcastRoom(room);
          }
        } catch {
          sendJson(ws, { type: 'error', message: 'Jugada inválida.' });
        }
        return;
      }

      if (type === 'room:resign') {
        const roomId = meta.roomId;
        if (!roomId || !rooms.has(roomId)) return;
        const room = rooms.get(roomId)!;
        if (room.status !== 'playing') return;

        if (room.white?.id === meta.playerId) {
          finalizeRoomGame(room, 'b', `${room.white.name} se rindió`);
        } else if (room.black?.id === meta.playerId) {
          finalizeRoomGame(room, 'w', `${room.black.name} se rindió`);
        }
        return;
      }

      if (type === 'room:draw_offer') {
        const roomId = meta.roomId;
        if (!roomId || !rooms.has(roomId)) return;
        const room = rooms.get(roomId)!;
        if (room.status !== 'playing') return;

        const side: PieceColor | null =
          room.white?.id === meta.playerId ? 'w' : room.black?.id === meta.playerId ? 'b' : null;
        if (!side) return;
        room.drawOfferBy = side;
        broadcastRoom(room);
        return;
      }

      if (type === 'room:draw_accept') {
        const roomId = meta.roomId;
        if (!roomId || !rooms.has(roomId)) return;
        const room = rooms.get(roomId)!;
        if (room.status !== 'playing' || !room.drawOfferBy) return;

        const side: PieceColor | null =
          room.white?.id === meta.playerId ? 'w' : room.black?.id === meta.playerId ? 'b' : null;
        if (side && side !== room.drawOfferBy) {
          finalizeRoomGame(room, 'draw', 'Tablas por mutuo acuerdo');
        }
        return;
      }

      if (type === 'room:draw_decline') {
        const roomId = meta.roomId;
        if (!roomId || !rooms.has(roomId)) return;
        const room = rooms.get(roomId)!;
        room.drawOfferBy = null;
        broadcastRoom(room);
        return;
      }

      if (type === 'room:rematch') {
        const roomId = meta.roomId;
        if (!roomId || !rooms.has(roomId)) return;
        const room = rooms.get(roomId)!;
        if (room.status !== 'finished') return;

        if (room.white?.id === meta.playerId) room.rematchVotes.w = true;
        if (room.black?.id === meta.playerId) room.rematchVotes.b = true;

        if (room.rematchVotes.w && room.rematchVotes.b) {
          // Swap colors for fair rematch
          const prevWhite = room.white;
          room.white = room.black;
          room.black = prevWhite;
          room.chess = new Chess();
          room.moves = [];
          room.status = 'playing';
          room.result = null;
          room.drawOfferBy = null;
          room.rematchVotes = { w: false, b: false };
          room.clocks = {
            w: room.timeControl.baseSeconds,
            b: room.timeControl.baseSeconds,
            lastTickAt: room.timeControl.baseSeconds > 0 ? Date.now() : null,
          };
          room.chat.push({
            id: `sys-${Date.now()}`,
            senderName: 'Árbitro',
            text: 'Revancha iniciada con colores invertidos.',
            timestamp: new Date().toISOString(),
          });
        }
        broadcastRoom(room);
        broadcastLobby();
        return;
      }

      if (type === 'room:chat') {
        const roomId = meta.roomId;
        if (!roomId || !rooms.has(roomId)) return;
        const room = rooms.get(roomId)!;
        const text = String(msg.text || '').trim().slice(0, 180);
        if (!text) return;
        room.chat.push({
          id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          senderName: meta.playerName,
          text,
          timestamp: new Date().toISOString(),
        });
        broadcastRoom(room);
      }
    });

    ws.on('close', () => {
      lobbySubscribers.delete(ws);
      const meta = socketMeta.get(ws);
      if (meta && meta.roomId && rooms.has(meta.roomId)) {
        const room = rooms.get(meta.roomId)!;
        room.clients.delete(ws);
        if (room.white?.id === meta.playerId) room.white.connected = false;
        if (room.black?.id === meta.playerId) room.black.connected = false;
        if (room.status === 'waiting' && room.clients.size === 0) {
          rooms.delete(room.id);
        } else {
          broadcastRoom(room);
        }
        broadcastLobby();
      }
      socketMeta.delete(ws);
      broadcastPresence();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor de Gran Maestro escuchando en http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Error iniciando servidor:', err);
  process.exit(1);
});

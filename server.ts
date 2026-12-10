import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth as FirebaseAdminAuth } from 'firebase-admin/auth';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  BUILDING_MATERIALS,
  BUILD_ACTION_COSTS,
  BUSINESS_TYPES,
  CITIES,
  FURNITURE_STYLE_META,
  JOBS,
  MISSIONS,
  PROPERTIES,
  RIDE_TIERS,
  SHIFT_DURATION_MS,
  SHOP_ITEMS,
  SKY_CHARTER_ROUTES,
  TENANT_NAMES,
  VEHICLES,
  calculateRideFare,
  createDefaultHouseDesign,
  formatDuration,
  formatShiftHour,
  formatWorkDaysLabel,
  getAcceptedWorkBuildings,
  getClientCalendarInfo,
  getLandmarkEntranceCoords,
  getRealTimeOfDay,
} from './src/shared/gameData';
import {
  MAX_FOOTBALL_STAKE_CDF,
  MIN_FOOTBALL_STAKE_CDF,
  getClubById,
} from './src/shared/footballData';
import {
  GAME_UPDATE_SUMMARY,
  GAME_VERSION,
} from './src/shared/gameVersion';
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  migratePlayerProfile,
} from './src/shared/saveMigration';
import type {
  ActiveRideRequest,
  ArcadeGameType,
  ArcadeMatchRecord,
  ArcadeStats,
  BuildingMaterialId,
  BuildingType,
  CalendarAppointment,
  CharacterCustomization,
  ChatMessage,
  CityId,
  CustomHouseDesign,
  EmergencyReport,
  FloorMaterialId,
  FoodDeliveryOrder,
  FootballPickType,
  FootballPredictionEntry,
  GardenElementType,
  GistCategory,
  GistPost,
  GistReactionKey,
  HousePartyInvite,
  InventoryItem,
  NpcMessageEntry,
  OwnedBusiness,
  PhonePhoto,
  PhoneWallpaperId,
  PlayerNotification,
  PlayerProfile,
  RideTierId,
  RoofStyleId,
  TradeOffer,
  WallMaterialId,
  WalletTransaction,
} from './src/shared/types';
import { isValidCity, store } from './server/store';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

let firebaseAdminAuth: FirebaseAdminAuth | null = null;
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    if (cfg?.projectId && !cfg.projectId.startsWith('your_')) {
      const adminApp = getApps().length ? getApp() : initializeApp({ projectId: cfg.projectId });
      firebaseAdminAuth = getAuth(adminApp);
    }
  }
} catch (err) {
  console.warn('Firebase Admin Auth initialization skipped:', err);
}

interface TokenPayload {
  sub: string;
  iat: number;
  admin?: boolean;
}

function signToken(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string | undefined): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as TokenPayload;
  } catch {
    return null;
  }
}

const PRIMARY_OWNER_EMAIL = 'chijiokemagnusokorie@gmail.com';

function getOwnerEmail(): string {
  if (store.state.ownerEmail) {
    return store.state.ownerEmail.trim().toLowerCase();
  }
  const envOwner = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (envOwner && envOwner.includes('@') && !envOwner.startsWith('my_')) {
    return envOwner;
  }
  return PRIMARY_OWNER_EMAIL;
}

function isOwnerAccount(player: Pick<PlayerProfile, 'email'>): boolean {
  const email = player.email.trim().toLowerCase();
  if (!email) return false;
  return email === PRIMARY_OWNER_EMAIL || email === getOwnerEmail();
}

function generateRecoveryKey(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `CL-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function generateSingleUseResetCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let raw = '';
  for (let i = 0; i < 6; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return raw;
}

async function sendResetEmailIfConfigured(
  toEmail: string,
  username: string,
  code: string,
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'CONGO LIFE <onboarding@resend.dev>';
  if (!apiKey) return false;
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject: 'CONGO LIFE — Password Reset Code',
        text: `Mbote ${username},\n\nYour CONGO LIFE password reset code is: ${code}\nThis code expires in 15 minutes.\n\nIf you did not request a password reset, please ignore this email.`,
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

interface AuthedRequest extends Request {
  playerId?: string;
  isAdminSession?: boolean;
  isOwner?: boolean;
}

const SESSION_COOKIE = 'congo_session';
const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string') {
    return xfProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return Boolean(req.secure);
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const attrs = isHttpsRequest(req)
    ? 'HttpOnly; Secure; SameSite=None; Partitioned'
    : 'HttpOnly';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_MAX_AGE_SEC}; ${attrs}`,
  );
}

function clearSessionCookie(req: Request, res: Response): void {
  const attrs = isHttpsRequest(req)
    ? 'HttpOnly; Secure; SameSite=None; Partitioned'
    : 'HttpOnly';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; Max-Age=0; ${attrs}`,
  );
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'CongoLife') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const cookieToken = !bearerToken ? parseCookies(req.headers.cookie)[SESSION_COOKIE] : undefined;
  const token = bearerToken || cookieToken;
  const payload = verifyToken(token);
  if (!payload || !store.state.accounts[payload.sub]) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  if (
    !bearerToken &&
    cookieToken &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
    !isSameOriginOrCustomHeader(req)
  ) {
    res.status(403).json({ error: 'Cross-origin request blocked' });
    return;
  }
  const acc = store.state.accounts[payload.sub];
  if (acc.player.banned) {
    res.status(403).json({ error: 'Account suspended by administrator' });
    return;
  }
  const owner = isOwnerAccount(acc.player);
  acc.player.role = owner ? 'admin' : 'player';
  acc.player.lastActiveAt = Date.now();
  req.playerId = payload.sub;
  req.isOwner = owner;
  req.isAdminSession = owner && Boolean(payload.admin);
  next();
}

function requireOwner(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.isOwner) {
    res.status(403).json({ error: 'Access denied: Owner account required.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.isOwner || !req.isAdminSession) {
    res.status(403).json({ error: 'Administrator verification required' });
    return;
  }
  next();
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function positiveInt(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n);
}

const VALID_WALLPAPERS: PhoneWallpaperId[] = [
  'congo_emerald',
  'kinshasa_gold',
  'fleuve_night',
  'lava_kivu',
];

function ensurePhoneDefaults(p: PlayerProfile): void {
  if (!Array.isArray(p.walletTransactions)) p.walletTransactions = [];
  if (!Array.isArray(p.phonePhotos)) p.phonePhotos = [];
  if (!Array.isArray(p.foodOrders)) p.foodOrders = [];
  if (!Array.isArray(p.calendarAppointments)) p.calendarAppointments = [];
  if (!Array.isArray(p.npcMessages)) p.npcMessages = [];
  if (!Array.isArray(p.emergencyReports)) p.emergencyReports = [];
  if (!p.phoneWallpaper || !VALID_WALLPAPERS.includes(p.phoneWallpaper)) {
    p.phoneWallpaper = 'congo_emerald';
  }
  ensureArcadeDefaults(p);
}

function ensureArcadeDefaults(p: PlayerProfile): void {
  if (!Array.isArray(p.arcadeHistory)) p.arcadeHistory = [];
  if (!p.arcadeStats || typeof p.arcadeStats !== 'object') {
    p.arcadeStats = {
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      totalWageredCDF: 0,
      totalWonCDF: 0,
    };
  }
}

function recordArcadeMatch(
  p: PlayerProfile,
  gameType: ArcadeGameType,
  stakeCDF: number,
  payoutCDF: number,
  result: 'win' | 'loss' | 'forfeit',
  summary: string,
): ArcadeMatchRecord {
  ensureArcadeDefaults(p);
  const entry: ArcadeMatchRecord = {
    id: `arc_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    gameType,
    stakeCDF: Math.round(stakeCDF),
    payoutCDF: Math.round(payoutCDF),
    result,
    summary: summary.slice(0, 96),
    createdAt: Date.now(),
  };
  p.arcadeHistory!.unshift(entry);
  if (p.arcadeHistory!.length > 40) p.arcadeHistory!.length = 40;
  const st = p.arcadeStats!;
  st.matchesPlayed = (st.matchesPlayed || 0) + 1;
  if (result === 'win') st.wins = (st.wins || 0) + 1;
  else st.losses = (st.losses || 0) + 1;
  st.totalWageredCDF = (st.totalWageredCDF || 0) + Math.round(stakeCDF);
  st.totalWonCDF = (st.totalWonCDF || 0) + Math.round(payoutCDF);
  return entry;
}

function recordWalletTx(
  p: PlayerProfile,
  kind: WalletTransaction['kind'],
  direction: 'in' | 'out',
  label: string,
  amountCDF: number,
  counterparty?: string,
): void {
  if (!Number.isFinite(amountCDF) || amountCDF <= 0) return;
  ensurePhoneDefaults(p);
  const tx: WalletTransaction = {
    id: `tx_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    kind,
    direction,
    label: label.slice(0, 64),
    amountCDF: Math.round(amountCDF),
    counterparty: counterparty ? counterparty.slice(0, 40) : undefined,
    createdAt: Date.now(),
  };
  p.walletTransactions!.unshift(tx);
  if (p.walletTransactions!.length > 50) {
    p.walletTransactions!.length = 50;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  // Active WS clients by playerId
  const onlineSockets = new Map<string, Set<WebSocket>>();

  function getOnlineIds(): Set<string> {
    return new Set(onlineSockets.keys());
  }

  function broadcastAll(event: string, data: unknown) {
    const msg = JSON.stringify({ event, data });
    for (const sockets of onlineSockets.values()) {
      for (const ws of sockets) {
        if (ws.readyState === ws.OPEN) ws.send(msg);
      }
    }
  }

  function sendToPlayer(playerId: string, event: string, data: unknown) {
    const sockets = onlineSockets.get(playerId);
    if (!sockets) return;
    const msg = JSON.stringify({ event, data });
    for (const ws of sockets) {
      if (ws.readyState === ws.OPEN) ws.send(msg);
    }
  }

  function broadcastPresence() {
    const onlineSet = getOnlineIds();
    const list = Object.values(store.state.accounts).map((acc) =>
      store.toPublicSummary(acc.player, onlineSet),
    );
    broadcastAll('presence:list', list);
  }

  function getWorldWithVersion() {
    return {
      ...store.state.world,
      gameVersion: GAME_VERSION,
      updateSummary: GAME_UPDATE_SUMMARY,
    };
  }

  function ensureUpdateNotification(playerId: string) {
    const acc = store.state.accounts[playerId];
    if (!acc) return;
    const alreadyNotified = acc.notifications.some(
      (n) => n.titleKey === 'notif.game_updated_title' && n.vars?.version === GAME_VERSION,
    );
    if (!alreadyNotified) {
      store.pushNotification(
        playerId,
        '🆕',
        'notif.game_updated_title',
        'notif.game_updated_body',
        {
          version: GAME_VERSION,
          summary: GAME_UPDATE_SUMMARY,
        },
      );
    }
  }

  // Ensure every saved citizen receives the latest game update notification & synced owner role
  for (const acc of Object.values(store.state.accounts)) {
    acc.player.role = isOwnerAccount(acc.player) ? 'admin' : 'player';
    ensureUpdateNotification(acc.player.id);
  }

  wss.on('connection', (ws) => {
    let authedPlayerId: string | null = null;

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as { event: string; data?: any };
        if (parsed.event === 'auth') {
          const payload = verifyToken(parsed.data?.token);
          if (!payload || !store.state.accounts[payload.sub]) {
            ws.send(JSON.stringify({ event: 'auth:error', data: 'Invalid token' }));
            return;
          }
          authedPlayerId = payload.sub;
          if (!onlineSockets.has(authedPlayerId)) {
            onlineSockets.set(authedPlayerId, new Set());
          }
          onlineSockets.get(authedPlayerId)!.add(ws);

          ws.send(
            JSON.stringify({
              event: 'init',
              data: {
                world: getWorldWithVersion(),
                chatMessages: store.state.chatMessages.slice(-60),
                gists: store.state.gists.slice(0, 120),
              },
            }),
          );
          broadcastPresence();
          return;
        }

        if (!authedPlayerId) return;
        const acc = store.state.accounts[authedPlayerId];
        if (!acc || acc.player.banned) return;

        if (parsed.event === 'player:move') {
          const d = parsed.data || {};
          const x = Number(d.x);
          const y = Number(d.y);
          const z = Number(d.z);
          const yaw = Number(d.yaw);
          if ([x, y, z, yaw].every(Number.isFinite)) {
            acc.player.position = {
              x: Math.max(-165, Math.min(165, x)),
              y: Math.max(-1, Math.min(55, y)),
              z: Math.max(-170, Math.min(145, z)),
              yaw,
            };
            acc.player.lastActiveAt = Date.now();
            // Broadcast delta movement to others in same city
            const msg = JSON.stringify({
              event: 'player:moved',
              data: {
                id: acc.player.id,
                cityId: acc.player.cityId,
                position: acc.player.position,
                activeVehicleModelId:
                  acc.player.vehicles.find((v) => v.id === acc.player.activeVehicleId)?.modelId ??
                  null,
              },
            });
            for (const [pid, sockets] of onlineSockets.entries()) {
              if (pid === authedPlayerId) continue;
              for (const s of sockets) {
                if (s.readyState === s.OPEN) s.send(msg);
              }
            }
          }
        } else if (parsed.event === 'chat:send') {
          const text = cleanText(parsed.data?.text, 280);
          if (!text) return;
          const channel = parsed.data?.channel === 'private' ? 'private' : 'global';
          const toId = typeof parsed.data?.toId === 'string' ? parsed.data.toId : undefined;
          const msgObj: ChatMessage = {
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            channel,
            fromId: acc.player.id,
            fromName: acc.player.character.name || acc.player.username,
            toId,
            cityId: acc.player.cityId,
            text,
            createdAt: Date.now(),
          };
          store.state.chatMessages.push(msgObj);
          if (store.state.chatMessages.length > 200) {
            store.state.chatMessages = store.state.chatMessages.slice(-200);
          }
          store.scheduleSave();
          if (channel === 'private' && toId) {
            sendToPlayer(toId, 'chat:message', msgObj);
            sendToPlayer(acc.player.id, 'chat:message', msgObj);
          } else {
            broadcastAll('chat:message', msgObj);
          }
        } else if (parsed.event === 'player:wave') {
          const targetId = cleanText(parsed.data?.targetId, 40);
          if (targetId && store.state.accounts[targetId]) {
            sendToPlayer(targetId, 'player:waved', {
              fromId: acc.player.id,
              fromName: acc.player.character.name,
            });
          }
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      if (authedPlayerId) {
        const set = onlineSockets.get(authedPlayerId);
        if (set) {
          set.delete(ws);
          if (set.size === 0) {
            onlineSockets.delete(authedPlayerId);
          }
        }
        store.scheduleSave();
        broadcastPresence();
      }
    });
  });

  // Periodic world & business profit tick (5s)
  setInterval(() => {
    const { updatedOwnerIds } = store.tickWorldAndBusinesses();
    broadcastAll('world:update', getWorldWithVersion());
    for (const ownerId of updatedOwnerIds) {
      const acc = store.state.accounts[ownerId];
      if (acc) {
        sendToPlayer(ownerId, 'player:sync', {
          player: acc.player,
          notifications: acc.notifications,
        });
      }
    }
  }, 5000);

  // ---------------- PUBLIC ROUTES ----------------
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, playersOnline: onlineSockets.size, gameVersion: GAME_VERSION });
  });

  app.get('/api/translations', (_req, res) => {
    res.json({
      languages: store.getAllLanguages(),
      overrides: store.state.translationOverrides,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const username = cleanText(req.body?.username, 24);
    const email = cleanText(req.body?.email, 80).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const language = cleanText(req.body?.language, 12) || 'en';

    if (username.length < 3 || !/^[a-zA-Z0-9_\s-]+$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3-24 characters (letters, numbers, spaces).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length < 5) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be 6-128 characters.' });
      return;
    }
    if (store.isUsernameRegistered(username)) {
      res.status(409).json({ error: 'Username is already taken. Please choose another or sign in.' });
      return;
    }
    if (store.isEmailRegistered(email)) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
      return;
    }

    const account = store.createPlayer(username, email, password, language);
    const owner = isOwnerAccount(account.player);
    account.player.role = owner ? 'admin' : 'player';
    const recoveryKey = generateRecoveryKey();
    const { hash: recHash, salt: recSalt } = store.hashPassword(recoveryKey);
    account.recoveryHash = recHash;
    account.recoverySalt = recSalt;
    ensureUpdateNotification(account.player.id);
    store.saveNow();
    const token = signToken({ sub: account.player.id, iat: Date.now(), admin: owner });
    setSessionCookie(req, res, token);
    broadcastPresence();
    res.json({
      token,
      player: account.player,
      notifications: account.notifications,
      world: getWorldWithVersion(),
      recoveryKey,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const rawId = req.body?.identifier ?? req.body?.email ?? req.body?.username;
    const identifier = cleanText(rawId, 80).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      res.status(400).json({ error: 'Please enter your email/username and password.' });
      return;
    }

    const acc = store.findAccountByIdentifier(identifier);
    if (!acc || !store.verifyPassword(password, acc.passwordHash, acc.passwordSalt)) {
      res.status(401).json({ error: 'Incorrect email/username or password. Please check your credentials and try again.' });
      return;
    }
    if (acc.player.banned) {
      res.status(403).json({ error: 'Account suspended.' });
      return;
    }
    const owner = isOwnerAccount(acc.player);
    acc.player.role = owner ? 'admin' : 'player';
    acc.player.lastActiveAt = Date.now();
    store.ensureHousingDefaults(acc.player);
    store.completeActiveShiftIfReady(acc);
    ensureUpdateNotification(acc.player.id);
    store.saveNow();
    const token = signToken({
      sub: acc.player.id,
      iat: Date.now(),
      admin: owner,
    });
    setSessionCookie(req, res, token);
    res.json({
      token,
      player: acc.player,
      notifications: acc.notifications,
      world: getWorldWithVersion(),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post('/api/auth/firebase-google', async (req, res) => {
    if (!firebaseAdminAuth) {
      res.status(503).json({ error: 'Cloud authentication service is not configured yet.' });
      return;
    }
    const bodyToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    const authHeader = req.headers.authorization;
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const idToken = bodyToken || headerToken;
    if (!idToken) {
      res.status(400).json({ error: 'Missing Google sign-in token.' });
      return;
    }

    try {
      const decoded = await firebaseAdminAuth.verifyIdToken(idToken);
      const uid = decoded.uid;
      const email = (decoded.email || '').trim().toLowerCase();
      if (!email || decoded.email_verified !== true) {
        res.status(401).json({ error: 'A verified email address is required for cloud accounts.' });
        return;
      }

      const cloudSave =
        req.body?.cloudSave && typeof req.body.cloudSave === 'object'
          ? (req.body.cloudSave as Partial<PlayerProfile>)
          : null;
      const cloudNotifications = Array.isArray(req.body?.cloudNotifications)
        ? (req.body.cloudNotifications as PlayerNotification[])
        : undefined;

      let acc = store.findByFirebaseUid(uid) || store.findAccountByIdentifier(email);
      let isNewCitizen = false;
      let recoveryKey: string | undefined;

      if (acc) {
        if (acc.player.banned) {
          res.status(403).json({ error: 'Account suspended.' });
          return;
        }
        if (!acc.player.firebaseUid) {
          acc.player.firebaseUid = uid;
        }
        // Only hydrate from cloud snapshot if it belongs to this user and is strictly newer
        // than the server copy (e.g., player played on another container/device).
        if (
          cloudSave &&
          (!cloudSave.email || cloudSave.email.trim().toLowerCase() === email) &&
          typeof cloudSave.lastActiveAt === 'number' &&
          cloudSave.lastActiveAt > (acc.player.lastActiveAt || 0) + 15_000
        ) {
          const preservedId = acc.player.id;
          const preservedRole = acc.player.role;
          const preservedBanned = acc.player.banned;
          const preservedEmail = acc.player.email;
          const hydrated = migratePlayerProfile(
            {
              ...acc.player,
              ...cloudSave,
              id: preservedId,
              email: preservedEmail,
              firebaseUid: uid,
              role: preservedRole,
              banned: preservedBanned,
            },
            GAME_VERSION,
          ).player;
          acc.player = hydrated;
        }
      } else if (
        cloudSave &&
        (!cloudSave.email || cloudSave.email.trim().toLowerCase() === email)
      ) {
        acc = store.restoreCloudAccount(cloudSave, email, uid, cloudNotifications);
      } else {
        const rawBase = (decoded.name || email.split('@')[0] || 'Citizen')
          .replace(/[^a-zA-Z0-9_\s-]/g, '')
          .trim()
          .slice(0, 20);
        let username = rawBase.length >= 3 ? rawBase : `Citizen_${crypto.randomBytes(2).toString('hex')}`;
        while (store.isUsernameRegistered(username)) {
          username = `${username.slice(0, 17)}_${crypto.randomBytes(2).toString('hex')}`;
        }
        const lang = cleanText(req.body?.language, 12) || 'en';
        const internalSecret = crypto.randomBytes(32).toString('hex');
        acc = store.createPlayer(username, email, internalSecret, lang, uid);
        recoveryKey = generateRecoveryKey();
        const rec = store.hashPassword(recoveryKey);
        acc.recoveryHash = rec.hash;
        acc.recoverySalt = rec.salt;
        isNewCitizen = true;
      }

      const owner = isOwnerAccount(acc.player);
      acc.player.role = owner ? 'admin' : 'player';
      acc.player.lastActiveAt = Date.now();
      acc.player.lastCloudSyncAt = Date.now();
      acc.player = migratePlayerProfile(acc.player, GAME_VERSION).player;
      store.ensureHousingDefaults(acc.player);
      store.completeActiveShiftIfReady(acc);
      ensureUpdateNotification(acc.player.id);
      store.rebuildIndexes();
      store.saveNow();

      const token = signToken({
        sub: acc.player.id,
        iat: Date.now(),
        admin: owner,
      });
      setSessionCookie(req, res, token);
      broadcastPresence();
      res.json({
        token,
        player: acc.player,
        notifications: acc.notifications,
        world: getWorldWithVersion(),
        isNewCitizen,
        ...(recoveryKey ? { recoveryKey } : {}),
      });
    } catch (err) {
      console.error('Firebase token verification failed:', err);
      res.status(401).json({ error: 'Could not verify Google account. Please sign in again.' });
    }
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    const rawId = req.body?.identifier ?? req.body?.email ?? req.body?.username;
    const identifier = cleanText(rawId, 80).toLowerCase();
    if (!identifier) {
      res.status(400).json({ error: 'Enter your email address or username.' });
      return;
    }

    const emailEnabled = Boolean(process.env.RESEND_API_KEY?.trim());
    if (!emailEnabled) {
      res.json({
        ok: true,
        emailSent: false,
        message:
          'Enter your Personal Recovery Key (CL-...) or a one-time Reset Code from an Admin (owner accounts can also use the Admin Passcode).',
      });
      return;
    }

    const acc = store.findAccountByIdentifier(identifier);
    if (acc && !acc.player.banned) {
      const otp = String(crypto.randomInt(100000, 1000000));
      const { hash, salt } = store.hashPassword(otp);
      acc.resetCodeHash = hash;
      acc.resetCodeSalt = salt;
      acc.resetExpiresAt = Date.now() + 15 * 60 * 1000;
      acc.resetAttempts = 0;
      store.saveNow();
      await sendResetEmailIfConfigured(acc.player.email, acc.player.username, otp);
    }

    res.json({
      ok: true,
      emailSent: true,
      message: 'If an account matches that email, a 6-digit reset code has been sent.',
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const rawId = req.body?.identifier ?? req.body?.email ?? req.body?.username;
    const identifier = cleanText(rawId, 80).toLowerCase();
    const rawCode = typeof req.body?.resetCode === 'string' ? req.body.resetCode.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!identifier || !rawCode) {
      res.status(400).json({ error: 'Email/username and recovery key or reset code are required.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be 6-128 characters.' });
      return;
    }

    const acc = store.findAccountByIdentifier(identifier);
    if (!acc) {
      res.status(403).json({ error: 'Invalid or expired reset code / recovery key.' });
      return;
    }
    if (acc.player.banned) {
      res.status(403).json({ error: 'Account suspended.' });
      return;
    }
    if (acc.resetLockUntil && acc.resetLockUntil > Date.now()) {
      res.status(429).json({ error: 'Too many failed reset attempts. Try again in 15 minutes.' });
      return;
    }

    const normalizedUpper = rawCode.toUpperCase();
    let verified = false;
    let usedRecoveryKey = false;

    if (
      acc.resetCodeHash &&
      acc.resetCodeSalt &&
      acc.resetExpiresAt &&
      acc.resetExpiresAt > Date.now()
    ) {
      if (
        store.verifyPassword(rawCode, acc.resetCodeHash, acc.resetCodeSalt) ||
        store.verifyPassword(normalizedUpper, acc.resetCodeHash, acc.resetCodeSalt)
      ) {
        verified = true;
      }
    }

    if (!verified && acc.recoveryHash && acc.recoverySalt) {
      if (store.verifyPassword(normalizedUpper, acc.recoveryHash, acc.recoverySalt)) {
        verified = true;
        usedRecoveryKey = true;
      }
    }

    if (!verified && isOwnerAccount(acc.player)) {
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (envPasscode) {
        const a = Buffer.from(rawCode);
        const b = Buffer.from(envPasscode);
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          verified = true;
        }
      } else if (store.state.adminClaimHash && store.state.adminClaimSalt) {
        if (store.verifyPassword(rawCode, store.state.adminClaimHash, store.state.adminClaimSalt)) {
          verified = true;
        }
      }
    }

    if (!verified) {
      acc.resetAttempts = (acc.resetAttempts || 0) + 1;
      if (acc.resetAttempts >= 5) {
        acc.resetLockUntil = Date.now() + 15 * 60 * 1000;
        acc.resetAttempts = 0;
      }
      store.saveNow();
      res.status(403).json({ error: 'Invalid or expired reset code / recovery key.' });
      return;
    }

    const { hash, salt } = store.hashPassword(newPassword);
    acc.passwordHash = hash;
    acc.passwordSalt = salt;
    acc.resetCodeHash = null;
    acc.resetCodeSalt = null;
    acc.resetExpiresAt = null;
    acc.resetAttempts = 0;
    acc.resetLockUntil = 0;

    let newRecoveryKey: string | undefined;
    if (usedRecoveryKey || !acc.recoveryHash) {
      newRecoveryKey = generateRecoveryKey();
      const rec = store.hashPassword(newRecoveryKey);
      acc.recoveryHash = rec.hash;
      acc.recoverySalt = rec.salt;
    }

    const owner = isOwnerAccount(acc.player);
    acc.player.role = owner ? 'admin' : 'player';
    acc.player.lastActiveAt = Date.now();
    store.ensureHousingDefaults(acc.player);
    ensureUpdateNotification(acc.player.id);
    store.saveNow();

    const token = signToken({ sub: acc.player.id, iat: Date.now(), admin: owner });
    setSessionCookie(req, res, token);
    res.json({
      ok: true,
      token,
      player: acc.player,
      notifications: acc.notifications,
      world: getWorldWithVersion(),
      ...(newRecoveryKey ? { recoveryKey: newRecoveryKey } : {}),
    });
  });

  // ---------------- AUTHENTICATED PLAYER ROUTES ----------------
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    store.ensureHousingDefaults(acc.player);
    if (store.completeActiveShiftIfReady(acc)) {
      store.saveNow();
    }
    ensureUpdateNotification(acc.player.id);
    const refreshedToken = signToken({
      sub: acc.player.id,
      iat: Date.now(),
      admin: Boolean(req.isOwner && req.isAdminSession),
    });
    setSessionCookie(req, res, refreshedToken);
    res.json({
      token: refreshedToken,
      player: acc.player,
      notifications: acc.notifications,
      world: getWorldWithVersion(),
      isAdmin: Boolean(req.isOwner && req.isAdminSession),
    });
  });

  app.post('/api/profile/save', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const pos = req.body?.position;
    if (pos && typeof pos === 'object') {
      const x = Number(pos.x);
      const y = Number(pos.y);
      const z = Number(pos.z);
      const yaw = Number(pos.yaw);
      if ([x, y, z, yaw].every(Number.isFinite)) {
        acc.player.position = {
          x: Math.max(-170, Math.min(170, x)),
          y: Math.max(0, Math.min(20, y)),
          z: Math.max(-170, Math.min(170, z)),
          yaw,
        };
      }
    }
    acc.player.lastActiveAt = Date.now();
    acc.player.saveSchemaVersion = CURRENT_SAVE_SCHEMA_VERSION;
    acc.player.lastMigratedVersion = GAME_VERSION;
    store.saveNow();
    res.json({ ok: true, savedAt: acc.player.lastActiveAt, player: acc.player });
  });

  app.post('/api/profile/link-firebase', requireAuth, async (req: AuthedRequest, res) => {
    if (!firebaseAdminAuth) {
      res.status(503).json({ error: 'Cloud authentication service is not configured.' });
      return;
    }
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Missing Google ID token.' });
      return;
    }
    try {
      const decoded = await firebaseAdminAuth.verifyIdToken(idToken);
      if (!decoded.uid || decoded.email_verified !== true) {
        res.status(401).json({ error: 'Verified Google account required.' });
        return;
      }
      const linked = store.linkFirebaseUid(req.playerId!, decoded.uid);
      if (!linked.ok) {
        res.status(409).json({ error: linked.error || 'Could not link Google account.' });
        return;
      }
      const acc = store.state.accounts[req.playerId!];
      res.json({ ok: true, player: acc.player });
    } catch {
      res.status(401).json({ error: 'Invalid Google verification token.' });
    }
  });

  app.get('/api/profile/backups', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    res.json({
      ok: true,
      ...store.getBackupSummary(),
      playerId: acc.player.id,
      firebaseUid: acc.player.firebaseUid || null,
      saveSchemaVersion: acc.player.saveSchemaVersion || CURRENT_SAVE_SCHEMA_VERSION,
      lastActiveAt: acc.player.lastActiveAt,
      lastCloudSyncAt: acc.player.lastCloudSyncAt || null,
    });
  });

  app.post('/api/profile/backup', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const reason = cleanText(req.body?.reason, 24) || 'manual';
    acc.player.lastActiveAt = Date.now();
    acc.player.lastCloudSyncAt = Date.now();
    acc.player.saveSchemaVersion = CURRENT_SAVE_SCHEMA_VERSION;
    acc.player.lastMigratedVersion = GAME_VERSION;
    const backup = store.createBackupSnapshot(reason);
    res.json({
      ok: true,
      backup,
      summary: store.getBackupSummary(),
      player: acc.player,
    });
  });

  app.post('/api/profile/password', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || !store.verifyPassword(currentPassword, acc.passwordHash, acc.passwordSalt)) {
      res.status(403).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be 6-128 characters.' });
      return;
    }

    const { hash, salt } = store.hashPassword(newPassword);
    acc.passwordHash = hash;
    acc.passwordSalt = salt;
    acc.player.lastActiveAt = Date.now();
    store.saveNow();

    const refreshedToken = signToken({
      sub: acc.player.id,
      iat: Date.now(),
      admin: Boolean(req.isOwner && req.isAdminSession),
    });
    setSessionCookie(req, res, refreshedToken);
    res.json({ ok: true, token: refreshedToken });
  });

  app.post('/api/profile/recovery-key', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    if (!currentPassword || !store.verifyPassword(currentPassword, acc.passwordHash, acc.passwordSalt)) {
      res.status(403).json({ error: 'Current password is incorrect.' });
      return;
    }
    const recoveryKey = generateRecoveryKey();
    const { hash, salt } = store.hashPassword(recoveryKey);
    acc.recoveryHash = hash;
    acc.recoverySalt = salt;
    store.saveNow();
    res.json({ ok: true, recoveryKey });
  });

  const handleDeleteProfile = (req: AuthedRequest, res: Response) => {
    const acc = store.state.accounts[req.playerId!];
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || !store.verifyPassword(password, acc.passwordHash, acc.passwordSalt)) {
      res.status(403).json({ error: 'Incorrect password. Profile was not deleted.' });
      return;
    }

    const pid = req.playerId!;
    const sockets = onlineSockets.get(pid);
    if (sockets) {
      for (const ws of sockets) {
        try {
          ws.close();
        } catch {
          // ignore close errors
        }
      }
      onlineSockets.delete(pid);
    }

    store.deletePlayer(pid);
    clearSessionCookie(req, res);
    broadcastPresence();
    res.json({ ok: true, deleted: true });
  };

  app.post('/api/profile/delete', requireAuth, handleDeleteProfile);
  app.delete('/api/profile', requireAuth, handleDeleteProfile);

  app.post('/api/player/character', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    ensurePhoneDefaults(p);
    const body = req.body as Partial<CharacterCustomization> & {
      phoneWallpaper?: PhoneWallpaperId;
    };
    const c = p.character;
    if (body.name) c.name = cleanText(body.name, 24) || c.name;
    if (body.gender === 'masculine' || body.gender === 'feminine' || body.gender === 'neutral') {
      c.gender = body.gender;
    }
    if (typeof body.skinTone === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.skinTone)) {
      c.skinTone = body.skinTone;
    }
    if (
      body.hairStyle &&
      ['short_fade', 'braids', 'afro', 'locs', 'waves', 'bun'].includes(body.hairStyle)
    ) {
      c.hairStyle = body.hairStyle;
    }
    if (typeof body.hairColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.hairColor)) {
      c.hairColor = body.hairColor;
    }
    if (
      body.faceStyle &&
      ['classic', 'warm', 'sharp', 'bearded'].includes(body.faceStyle)
    ) {
      c.faceStyle = body.faceStyle;
    }
    if (body.outfit) {
      const ownsOutfit =
        body.outfit === 'basic_tee' ||
        c.outfit === body.outfit ||
        p.inventory.some(
          (inv) =>
            inv.quantity > 0 &&
            SHOP_ITEMS.some((s) => s.id === inv.itemId && s.outfitKey === body.outfit),
        );
      if (ownsOutfit) c.outfit = body.outfit;
    }
    if (body.shoes) {
      const ownsShoes =
        body.shoes === 'basic_sandals' ||
        c.shoes === body.shoes ||
        p.inventory.some(
          (inv) =>
            inv.quantity > 0 &&
            SHOP_ITEMS.some((s) => s.id === inv.itemId && s.shoeKey === body.shoes),
        );
      if (ownsShoes) c.shoes = body.shoes;
    }
    if (body.accessory) {
      const ownsAcc =
        body.accessory === 'none' ||
        c.accessory === body.accessory ||
        p.inventory.some(
          (inv) =>
            inv.quantity > 0 &&
            SHOP_ITEMS.some((s) => s.id === inv.itemId && s.accessoryKey === body.accessory),
        );
      if (ownsAcc) c.accessory = body.accessory;
    }
    if (body.phoneWallpaper && VALID_WALLPAPERS.includes(body.phoneWallpaper)) {
      p.phoneWallpaper = body.phoneWallpaper;
    }
    store.saveNow();
    broadcastPresence();
    res.json({ player: p });
  });

  app.post('/api/player/language', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const lang = cleanText(req.body?.language, 12);
    if (!store.getAllLanguages().some((l) => l.code === lang)) {
      res.status(400).json({ error: 'Unsupported language code' });
      return;
    }
    acc.player.language = lang;
    store.saveNow();
    res.json({ player: acc.player });
  });

  app.post('/api/notifications/read', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    for (const n of acc.notifications) n.read = true;
    store.scheduleSave();
    res.json({ notifications: acc.notifications });
  });

  // ---------------- JOBS ----------------
  app.post('/api/jobs/apply', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    store.completeActiveShiftIfReady(acc);
    const jobId = cleanText(req.body?.jobId, 40);
    const jobDef = JOBS.find((j) => j.id === jobId);
    if (!jobDef) {
      res.status(400).json({ error: 'Job not found' });
      return;
    }
    if (acc.player.job?.activeShift && acc.player.job.jobId !== jobId) {
      res.status(400).json({
        error: `Finish your current work shift (${formatDuration(acc.player.job.activeShift.endsAt - Date.now())} left) before switching jobs.`,
      });
      return;
    }
    const prev = acc.player.jobHistory[jobId] || { xp: 0, level: 1, shifts: 0 };
    const overallRank = Math.max(
      1,
      Object.values(acc.player.jobHistory).reduce((max, h) => Math.max(max, h.level), 1),
    );
    if (overallRank < jobDef.minLevel) {
      res.status(400).json({ error: `Requires Career Rank ${jobDef.minLevel}+` });
      return;
    }
    acc.player.job = {
      jobId,
      xp: prev.xp,
      level: prev.level,
      shiftsCompleted: prev.shifts,
      lastWorkedAt: acc.player.job?.lastWorkedAt || 0,
      lastShiftDate: acc.player.lastShiftDate || acc.player.job?.lastShiftDate || '',
      activeShift: acc.player.job?.jobId === jobId ? acc.player.job.activeShift || null : null,
    };
    store.scheduleSave();
    broadcastPresence();
    res.json({ player: acc.player });
  });

  function isPlayerAtWorkplace(
    locBuilding: BuildingType,
    reqBody: Record<string, unknown>,
  ): { ok: boolean; workplaceId?: string; workplaceBuilding?: BuildingType } {
    const accepted = getAcceptedWorkBuildings(locBuilding);
    const insideType = cleanText(reqBody?.insideBuildingType, 40) as BuildingType;
    if (insideType && accepted.includes(insideType)) {
      return {
        ok: true,
        workplaceId: cleanText(reqBody?.workplaceId, 48) || insideType,
        workplaceBuilding: insideType,
      };
    }
    return { ok: false };
  }

  function startShiftForPlayer(
    req: AuthedRequest,
    res: Response,
  ): void {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    if (!p.job) {
      res.status(400).json({ error: 'Apply for a job first' });
      return;
    }
    const jobDef = JOBS.find((j) => j.id === p.job!.jobId);
    if (!jobDef) {
      res.status(400).json({ error: 'Invalid job' });
      return;
    }

    const now = Date.now();
    const completed = store.completeActiveShiftIfReady(acc, now);
    if (completed) {
      store.scheduleSave();
      broadcastPresence();
      res.json({
        player: p,
        notifications: acc.notifications,
        completed: true,
        earnedCDF: completed.earnedCDF,
        taxCDF: completed.taxCDF,
      });
      return;
    }

    if (p.job.activeShift) {
      res.status(400).json({
        error: `Already clocked in (${p.job.activeShift.tasksCompleted ?? 0}/${p.job.activeShift.totalTasks ?? 3} tasks done)`,
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const atWork = isPlayerAtWorkplace(jobDef.locationBuilding, body);
    if (!atWork.ok) {
      res.status(400).json({
        error: 'Travel to your workplace and enter inside to Clock In!',
        requiresTravel: true,
        workplaceBuilding: jobDef.locationBuilding,
      });
      return;
    }

    if (p.energy < Math.min(12, jobDef.energyCost)) {
      res.status(400).json({ error: 'Not enough energy. Eat food or rest at home!' });
      return;
    }

    const clientHour =
      store.state.world.timeMode !== 'manual' &&
      typeof body.clientHour === 'number' &&
      body.clientHour >= 0 &&
      body.clientHour <= 24
        ? body.clientHour
        : store.state.world.timeOfDay;

    const kinCal = getClientCalendarInfo('kinshasa', new Date(now));
    let effectiveDateKey = kinCal.dateKey;
    let effectiveDay = kinCal.dayOfWeek;
    if (
      store.state.world.timeMode !== 'manual' &&
      typeof body.clientDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(body.clientDate)
    ) {
      const parsedMs = Date.parse(`${body.clientDate}T12:00:00Z`);
      if (!Number.isNaN(parsedMs) && Math.abs(parsedMs - now) <= 36 * 3600_000) {
        effectiveDateKey = body.clientDate;
        effectiveDay = new Date(parsedMs).getUTCDay();
      }
    }

    if (!jobDef.workDays.includes(effectiveDay)) {
      res.status(400).json({
        error: `Rest day today! This job runs ${formatWorkDaysLabel(jobDef.workDays)}.`,
      });
      return;
    }

    const lastDate = p.lastShiftDate || p.job.lastShiftDate || '';
    if (lastDate === effectiveDateKey) {
      res.status(400).json({
        error: 'You already worked your daily shift today! Rest until tomorrow.',
      });
      return;
    }

    const { start, end } = jobDef.workingHours;
    if (clientHour < start || clientHour >= end) {
      res.status(400).json({
        error: `You can only work during your scheduled shift (${formatShiftHour(start)} – ${formatShiftHour(end)}).`,
      });
      return;
    }

    const levelBonus = 1 + (p.job.level - 1) * 0.25;
    const grossPay = Math.round(jobDef.baseSalaryCDF * levelBonus * store.state.world.salaryMultiplier);
    const tax = Math.round(grossPay * store.state.world.taxRate);
    const netPay = grossPay - tax;

    p.lastShiftDate = effectiveDateKey;
    p.job.lastShiftDate = effectiveDateKey;
    p.job.activeShift = {
      jobId: p.job.jobId,
      startedAt: now,
      endsAt: now + SHIFT_DURATION_MS,
      grossPayCDF: grossPay,
      taxCDF: tax,
      netPayCDF: netPay,
      shiftDateKey: effectiveDateKey,
      tasksCompleted: 0,
      totalTasks: 3,
      breakTaken: false,
      currentTaskIndex: 0,
      workplaceId: atWork.workplaceId,
      workplaceBuilding: atWork.workplaceBuilding || jobDef.locationBuilding,
      scheduledStartHour: start,
      scheduledEndHour: end,
    };

    store.scheduleSave();
    broadcastPresence();
    res.json({
      player: p,
      shiftStarted: true,
      endsAt: p.job.activeShift.endsAt,
      netPayCDF: netPay,
    });
  }

  app.post('/api/jobs/work', requireAuth, startShiftForPlayer);
  app.post('/api/jobs/clock-in', requireAuth, startShiftForPlayer);

  app.post('/api/jobs/task', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    if (!p.job?.activeShift) {
      res.status(400).json({ error: 'Clock in at your workplace first!' });
      return;
    }
    const jobDef = JOBS.find((j) => j.id === p.job!.jobId);
    if (!jobDef) {
      res.status(400).json({ error: 'Invalid job' });
      return;
    }
    const shift = p.job.activeShift;
    const total = shift.totalTasks ?? 3;
    const done = shift.tasksCompleted ?? 0;
    if (done >= total) {
      res.json({ player: p, tasksCompleted: done, totalTasks: total, readyToComplete: true });
      return;
    }
    const taskDrain = Math.max(3, Math.ceil(jobDef.energyCost / 3));
    if (p.energy < taskDrain) {
      res.status(400).json({ error: 'Too tired for this task! Take a break or eat food.' });
      return;
    }
    p.energy = Math.max(0, p.energy - taskDrain);
    p.hunger = Math.max(0, p.hunger - 3);
    shift.tasksCompleted = done + 1;
    shift.totalTasks = total;
    shift.currentTaskIndex = Math.min(total - 1, shift.tasksCompleted);

    p.job.xp += 12;
    if (p.job.xp >= 100 && p.job.level < 4) {
      p.job.xp -= 100;
      p.job.level += 1;
    }
    p.jobHistory[p.job.jobId] = {
      xp: p.job.xp,
      level: p.job.level,
      shifts: p.job.shiftsCompleted,
    };

    store.scheduleSave();
    broadcastPresence();
    res.json({
      player: p,
      tasksCompleted: shift.tasksCompleted,
      totalTasks: total,
      readyToComplete: shift.tasksCompleted >= total,
    });
  });

  app.post('/api/jobs/break', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    if (!p.job?.activeShift) {
      res.status(400).json({ error: 'No active work shift' });
      return;
    }
    if (p.job.activeShift.breakTaken) {
      res.status(400).json({ error: 'Break already taken on this shift' });
      return;
    }
    p.job.activeShift.breakTaken = true;
    p.energy = Math.min(100, p.energy + 18);
    p.hunger = Math.min(100, p.hunger + 5);
    store.scheduleSave();
    res.json({ player: p, breakTaken: true });
  });

  app.post('/api/jobs/complete', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const shift = p.job?.activeShift;
    if (!p.job || !shift) {
      res.status(400).json({ error: 'No active shift to complete' });
      return;
    }
    const done = shift.tasksCompleted ?? 0;
    const total = shift.totalTasks ?? 3;
    if (Date.now() < shift.endsAt) {
      res.status(400).json({
        error: `Keep working until your shift ends (${formatDuration(shift.endsAt - Date.now())} left) — salary pays automatically!`,
      });
      return;
    }

    const now = Date.now();
    p.balanceCDF += shift.netPayCDF;
    p.totalEarnedCDF += shift.netPayCDF;
    recordWalletTx(p, 'salary', 'in', `Salary (${shift.jobId})`, shift.netPayCDF);
    p.reputation += 4;
    p.job.xp += 15;
    p.job.shiftsCompleted += 1;
    p.job.lastWorkedAt = now;
    if (p.job.xp >= 100 && p.job.level < 4) {
      p.job.xp -= 100;
      p.job.level += 1;
    }
    p.jobHistory[p.job.jobId] = {
      xp: p.job.xp,
      level: p.job.level,
      shifts: p.job.shiftsCompleted,
    };
    if (!Array.isArray(p.salaryHistory)) p.salaryHistory = [];
    p.salaryHistory.unshift({
      id: `sal_${now}_${Math.random().toString(36).slice(2, 6)}`,
      jobId: shift.jobId,
      grossPayCDF: shift.grossPayCDF,
      taxCDF: shift.taxCDF,
      netPayCDF: shift.netPayCDF,
      tasksCompleted: Math.max(done, total),
      paidAt: now,
    });
    if (p.salaryHistory.length > 30) p.salaryHistory.length = 30;
    p.job.activeShift = null;

    const jobDef = JOBS.find((j) => j.id === shift.jobId);
    acc.notifications.unshift({
      id: `notif_shift_${now}_${Math.random().toString(36).slice(2, 6)}`,
      emoji: jobDef?.emoji || '💼',
      titleKey: 'notif.shift_complete_title',
      bodyKey: 'notif.shift_complete_body',
      vars: { amount: shift.netPayCDF.toLocaleString('en-US') },
      createdAt: now,
      read: false,
    });
    if (acc.notifications.length > 40) acc.notifications = acc.notifications.slice(0, 40);

    store.saveNow();
    broadcastPresence();
    res.json({
      player: p,
      notifications: acc.notifications,
      completed: true,
      earnedCDF: shift.netPayCDF,
      taxCDF: shift.taxCDF,
    });
  });

  // ---------------- BUSINESSES ----------------
  app.post('/api/businesses/create', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const typeId = cleanText(req.body?.typeId, 40);
    const name = cleanText(req.body?.name, 36);
    const isCoop = Boolean(req.body?.isCoop);
    const def = BUSINESS_TYPES.find((b) => b.id === typeId);
    if (!def) {
      res.status(400).json({ error: 'Invalid business type' });
      return;
    }
    const price = Math.round(def.purchasePriceCDF * store.state.world.priceMultiplier);
    if (p.balanceCDF < price) {
      res.status(400).json({ error: 'Insufficient CDF balance' });
      return;
    }

    p.balanceCDF -= price;
    recordWalletTx(p, 'property', 'out', `Launch ${name || typeId}`, price);
    const biz: OwnedBusiness = {
      id: `biz_${crypto.randomUUID().slice(0, 8)}`,
      typeId,
      name: name || `${p.character.name}'s ${typeId.replace('_', ' ')}`,
      cityId: p.cityId,
      level: 1,
      employees: 1,
      stock: 100,
      customerSatisfaction: 80,
      totalRevenue: 0,
      totalExpenses: 0,
      pendingProfit: Math.round(def.baseIncomePerCycleCDF * 0.2),
      branches: [p.cityId],
      isCoop,
      partners: [{ playerId: p.id, playerName: p.character.name, sharePct: 100 }],
      lastCollectedAt: Date.now(),
      createdAt: Date.now(),
    };
    p.businesses.push(biz);
    p.reputation += 15;
    store.saveNow();
    broadcastPresence();
    res.json({ player: p, business: biz });
  });

  app.post('/api/businesses/collect', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const bizId = cleanText(req.body?.businessId, 40);
    const biz = acc.player.businesses.find((b) => b.id === bizId);
    if (!biz) {
      res.status(404).json({ error: 'Business not found' });
      return;
    }
    const payout = biz.pendingProfit;
    if (payout <= 0) {
      res.status(400).json({ error: 'No pending profits yet' });
      return;
    }
    biz.pendingProfit = 0;
    acc.player.balanceCDF += payout;
    acc.player.totalEarnedCDF += payout;
    recordWalletTx(acc.player, 'salary', 'in', `Profit (${biz.name})`, payout);
    store.saveNow();
    res.json({ player: acc.player, collectedCDF: payout });
  });

  app.post('/api/businesses/action', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const bizId = cleanText(req.body?.businessId, 40);
    const action = cleanText(req.body?.action, 20);
    const targetCity = cleanText(req.body?.cityId, 20);
    const biz = p.businesses.find((b) => b.id === bizId);
    if (!biz) {
      res.status(404).json({ error: 'Business not found' });
      return;
    }
    const def = BUSINESS_TYPES.find((b) => b.id === biz.typeId)!;

    if (action === 'hire') {
      if (biz.employees >= def.maxEmployees) {
        res.status(400).json({ error: 'Maximum staff reached' });
        return;
      }
      const fee = def.employeeWageCDF * 2;
      if (p.balanceCDF < fee) {
        res.status(400).json({ error: 'Insufficient CDF' });
        return;
      }
      p.balanceCDF -= fee;
      biz.employees += 1;
    } else if (action === 'restock') {
      if (p.balanceCDF < def.restockCostCDF) {
        res.status(400).json({ error: 'Insufficient CDF' });
        return;
      }
      p.balanceCDF -= def.restockCostCDF;
      biz.stock = 100;
    } else if (action === 'upgrade') {
      if (biz.level >= 5) {
        res.status(400).json({ error: 'Already maximum level 5' });
        return;
      }
      const cost = Math.round(def.purchasePriceCDF * 0.55 * biz.level);
      if (p.balanceCDF < cost) {
        res.status(400).json({ error: 'Insufficient CDF' });
        return;
      }
      p.balanceCDF -= cost;
      biz.level += 1;
      p.reputation += 10;
    } else if (action === 'expand') {
      if (!isValidCity(targetCity) || biz.branches.includes(targetCity)) {
        res.status(400).json({ error: 'Invalid or existing branch city' });
        return;
      }
      const cost = Math.round(def.purchasePriceCDF * 0.7);
      if (p.balanceCDF < cost) {
        res.status(400).json({ error: 'Insufficient CDF' });
        return;
      }
      p.balanceCDF -= cost;
      biz.branches.push(targetCity);
      p.reputation += 12;
    } else {
      res.status(400).json({ error: 'Unknown business action' });
      return;
    }

    store.scheduleSave();
    res.json({ player: p });
  });

  app.post('/api/businesses/join-coop', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const ownerId = cleanText(req.body?.ownerId, 40);
    const bizId = cleanText(req.body?.businessId, 40);
    const ownerAcc = store.state.accounts[ownerId];
    if (!ownerAcc || ownerId === acc.player.id) {
      res.status(404).json({ error: 'Cooperative business not found' });
      return;
    }
    const biz = ownerAcc.player.businesses.find((b) => b.id === bizId && b.isCoop);
    if (!biz) {
      res.status(404).json({ error: 'Cooperative business not found' });
      return;
    }
    const def = BUSINESS_TYPES.find((b) => b.id === biz.typeId)!;
    const buyIn = Math.round(def.purchasePriceCDF * 0.35);
    if (acc.player.balanceCDF < buyIn) {
      res.status(400).json({ error: 'Insufficient CDF to co-invest' });
      return;
    }
    if (biz.partners.some((pt) => pt.playerId === acc.player.id)) {
      res.status(400).json({ error: 'Already a partner in this co-op' });
      return;
    }
    acc.player.balanceCDF -= buyIn;
    ownerAcc.player.balanceCDF += Math.round(buyIn * 0.5);
    biz.stock = 100;
    biz.partners.push({
      playerId: acc.player.id,
      playerName: acc.player.character.name,
      sharePct: 25,
    });
    acc.player.reputation += 10;
    store.scheduleSave();
    sendToPlayer(ownerId, 'player:sync', {
      player: ownerAcc.player,
      notifications: ownerAcc.notifications,
    });
    res.json({ player: acc.player });
  });

  // ---------------- HOUSING & CUSTOM HOUSE DESIGNER ----------------
  function sanitizeColor(val: unknown, fallback = '#f1f5f9'): string {
    if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
      return val.trim().toLowerCase();
    }
    return fallback;
  }

  function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
  }

  const VALID_WALL_MATS: WallMaterialId[] = ['concrete', 'bricks', 'stucco', 'wood_panel', 'marble'];
  const VALID_FLOOR_MATS: FloorMaterialId[] = ['tiles', 'wooden_floors', 'marble_tiles', 'terracotta_tiles', 'polished_concrete'];
  const VALID_ROOF_STYLES: RoofStyleId[] = ['modern_flat', 'hip_tile', 'gable_metal', 'villa_terrace'];
  const VALID_GARDEN_TYPES: GardenElementType[] = [
    'fence',
    'gate',
    'palm_tree',
    'flower_bed',
    'pathway',
    'fountain',
    'outdoor_lamp',
    'lawn_patch',
  ];

  function sanitizeCustomDesign(
    propId: string,
    raw: unknown,
    p: PlayerProfile,
  ): { design: CustomHouseDesign | null; error?: string } {
    if (!raw || typeof raw !== 'object') {
      return { design: null, error: 'Invalid house design payload' };
    }
    const r = raw as Record<string, unknown>;
    const base = createDefaultHouseDesign(propId, p.housing);

    const roomsRaw = Array.isArray(r.rooms) ? r.rooms.slice(0, 48) : base.rooms;
    const rooms = roomsRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((rm, idx) => ({
        id: cleanText(rm.id, 40) || `room_${idx}`,
        name: cleanText(rm.name, 40) || `Room ${idx + 1}`,
        x: clampNum(rm.x, -14, 14, 0),
        z: clampNum(rm.z, -14, 14, 0),
        width: clampNum(rm.width, 2, 18, 4),
        depth: clampNum(rm.depth, 2, 18, 4),
        height: clampNum(rm.height, 2.5, 5.5, 3.2),
        wallMaterial: VALID_WALL_MATS.includes(rm.wallMaterial as WallMaterialId)
          ? (rm.wallMaterial as WallMaterialId)
          : base.exteriorWallMaterial,
        wallColor: sanitizeColor(rm.wallColor, base.exteriorWallColor),
        floorMaterial: VALID_FLOOR_MATS.includes(rm.floorMaterial as FloorMaterialId)
          ? (rm.floorMaterial as FloorMaterialId)
          : base.floorMaterial,
        floorColor: sanitizeColor(rm.floorColor, base.floorColor),
      }));

    const wallsRaw = Array.isArray(r.walls) ? r.walls.slice(0, 140) : base.walls;
    const walls = wallsRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((w, idx) => ({
        id: cleanText(w.id, 40) || `wall_${idx}`,
        x1: clampNum(w.x1, -15, 15, 0),
        z1: clampNum(w.z1, -15, 15, 0),
        x2: clampNum(w.x2, -15, 15, 2),
        z2: clampNum(w.z2, -15, 15, 0),
        height: clampNum(w.height, 2.4, 5.5, 3.2),
        material: VALID_WALL_MATS.includes(w.material as WallMaterialId)
          ? (w.material as WallMaterialId)
          : base.exteriorWallMaterial,
        color: sanitizeColor(w.color, base.exteriorWallColor),
      }));

    const openingsRaw = Array.isArray(r.openings) ? r.openings.slice(0, 60) : base.openings;
    const openings = openingsRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((o, idx) => ({
        id: cleanText(o.id, 40) || `open_${idx}`,
        type: (o.type === 'window' || o.type === 'stairs' ? o.type : 'door') as 'door' | 'window' | 'stairs',
        x: clampNum(o.x, -15, 15, 0),
        z: clampNum(o.z, -15, 15, 0),
        rotY: clampNum(o.rotY, -6.3, 6.3, 0),
        style: cleanText(o.style, 32) || 'modern_wood',
        color: sanitizeColor(o.color, '#78350f'),
        isOpen: Boolean(o.isOpen),
      }));

    const extRaw = Array.isArray(r.extensions) ? r.extensions.slice(0, 24) : base.extensions;
    const extensions = extRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((ex, idx) => ({
        id: cleanText(ex.id, 40) || `ext_${idx}`,
        type: (['porch', 'balcony', 'garage', 'upper_floor', 'patio'].includes(String(ex.type))
          ? ex.type
          : 'porch') as 'porch' | 'balcony' | 'garage' | 'upper_floor' | 'patio',
        x: clampNum(ex.x, -16, 16, 0),
        z: clampNum(ex.z, -16, 16, 4),
        width: clampNum(ex.width, 1.5, 12, 3.2),
        depth: clampNum(ex.depth, 1.5, 12, 2.4),
        rotY: clampNum(ex.rotY, -6.3, 6.3, 0),
        color: sanitizeColor(ex.color, '#e2e8f0'),
      }));

    const gardenRaw = Array.isArray(r.garden) ? r.garden.slice(0, 96) : base.garden;
    const garden = gardenRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((g, idx) => ({
        id: cleanText(g.id, 40) || `garden_${idx}`,
        type: VALID_GARDEN_TYPES.includes(g.type as GardenElementType)
          ? (g.type as GardenElementType)
          : 'flower_bed',
        x: clampNum(g.x, -18, 18, 0),
        z: clampNum(g.z, -18, 18, 6),
        rotY: clampNum(g.rotY, -6.3, 6.3, 0),
        color: sanitizeColor(g.color, '#16a34a'),
        isOpen: Boolean(g.isOpen),
      }));

    const furnRaw = Array.isArray(r.furniture) ? r.furniture.slice(0, 120) : base.furniture;
    const placedCounts: Record<string, number> = {};
    const furniture = furnRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((f, idx) => {
        const itemId = cleanText(f.itemId, 40);
        const meta = FURNITURE_STYLE_META[itemId];
        if (!meta) return null;
        placedCounts[itemId] = (placedCounts[itemId] || 0) + 1;
        return {
          id: cleanText(f.id, 48) || `furn_${idx}`,
          itemId,
          x: clampNum(f.x, -15, 15, 0),
          y: clampNum(f.y, 0, 4.5, 0),
          z: clampNum(f.z, -15, 15, 0),
          rotY: clampNum(f.rotY, -6.3, 6.3, 0),
          color: sanitizeColor(f.color, meta.colors[0] || '#78350f'),
          style: cleanText(f.style, 32) || meta.styles[0] || 'standard',
          isOn: f.isOn !== false,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    // Enforce strict CDF economy: cannot save more furniture pieces than owned
    for (const [itemId, count] of Object.entries(placedCounts)) {
      const owned =
        p.housing.ownedFurnitureCounts?.[itemId] ??
        (p.housing.furnitureIds.includes(itemId) ? 1 : 0);
      if (count > owned) {
        return {
          design: null,
          error: `Purchase additional ${itemId.replace('furn_', '')} in CDF before placing ${count}`,
        };
      }
    }

    return {
      design: {
        propertyId: propId,
        updatedAt: Date.now(),
        exteriorWallMaterial: VALID_WALL_MATS.includes(r.exteriorWallMaterial as WallMaterialId)
          ? (r.exteriorWallMaterial as WallMaterialId)
          : base.exteriorWallMaterial,
        exteriorWallColor: sanitizeColor(r.exteriorWallColor, base.exteriorWallColor),
        floorMaterial: VALID_FLOOR_MATS.includes(r.floorMaterial as FloorMaterialId)
          ? (r.floorMaterial as FloorMaterialId)
          : base.floorMaterial,
        floorColor: sanitizeColor(r.floorColor, base.floorColor),
        roofStyle: VALID_ROOF_STYLES.includes(r.roofStyle as RoofStyleId)
          ? (r.roofStyle as RoofStyleId)
          : base.roofStyle,
        roofColor: sanitizeColor(r.roofColor, base.roofColor),
        porchColor: sanitizeColor(r.porchColor, base.porchColor),
        rooms,
        walls,
        openings,
        extensions,
        garden,
        furniture,
      },
    };
  }

  app.post('/api/housing/rent', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const propId = cleanText(req.body?.propertyId, 40);
    const prop = PROPERTIES.find((x) => x.id === propId);
    if (!prop) {
      res.status(400).json({ error: 'Property not found' });
      return;
    }
    const rent = Math.round(prop.rentPerCycleCDF * store.state.world.priceMultiplier);
    if (p.balanceCDF < rent) {
      res.status(400).json({ error: 'Insufficient CDF for rent' });
      return;
    }
    p.balanceCDF -= rent;
    recordWalletTx(p, 'bill', 'out', `House Rent (${prop.id})`, rent);
    p.housing.rentedPropertyId = prop.id;
    p.housing.activePropertyId = prop.id;
    p.housing.electricityBillDue += prop.electricityBaseCDF;
    p.housing.waterBillDue += prop.waterBaseCDF;
    p.housing.rentDueAt = Date.now() + 600_000;
    if (!p.housing.customDesigns![prop.id]) {
      p.housing.customDesigns![prop.id] = createDefaultHouseDesign(prop.id, p.housing);
    }
    p.reputation += 5;
    store.saveNow();
    res.json({ player: p });
  });

  app.post('/api/housing/buy', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const propId = cleanText(req.body?.propertyId, 40);
    const prop = PROPERTIES.find((x) => x.id === propId);
    if (!prop) {
      res.status(400).json({ error: 'Property not found' });
      return;
    }
    if (p.housing.ownedPropertyIds.includes(prop.id)) {
      p.housing.activePropertyId = prop.id;
      if (!p.housing.customDesigns![prop.id]) {
        p.housing.customDesigns![prop.id] = createDefaultHouseDesign(prop.id, p.housing);
      }
      store.saveNow();
      res.json({ player: p });
      return;
    }
    const price = Math.round(prop.buyPriceCDF * store.state.world.priceMultiplier);
    if (p.balanceCDF < price) {
      res.status(400).json({ error: 'Insufficient CDF to buy property' });
      return;
    }
    p.balanceCDF -= price;
    recordWalletTx(p, 'property', 'out', `Buy Property (${prop.id})`, price);
    p.housing.ownedPropertyIds.push(prop.id);
    p.housing.activePropertyId = prop.id;
    p.housing.electricityBillDue += prop.electricityBaseCDF;
    p.housing.waterBillDue += prop.waterBaseCDF;
    if (!p.housing.customDesigns![prop.id]) {
      p.housing.customDesigns![prop.id] = createDefaultHouseDesign(prop.id, p.housing);
    }
    p.reputation += 25;
    store.saveNow();
    broadcastPresence();
    res.json({ player: p });
  });

  app.post('/api/housing/sell', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const propId = cleanText(req.body?.propertyId, 40);
    if (!p.housing.ownedPropertyIds.includes(propId)) {
      res.status(404).json({ error: 'You do not own this property' });
      return;
    }
    const prop = PROPERTIES.find((x) => x.id === propId);
    if (!prop) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }
    const upgradeLv = Math.max(1, p.housing.houseUpgrades?.[propId] || 1);
    const soldCDF =
      Math.round(prop.buyPriceCDF * 0.72 * store.state.world.priceMultiplier) +
      (upgradeLv - 1) * 18_000;
    p.housing.ownedPropertyIds = p.housing.ownedPropertyIds.filter((id) => id !== propId);
    if (p.housing.rentedOutProperties?.[propId]) {
      delete p.housing.rentedOutProperties[propId];
    }
    if (p.housing.activePropertyId === propId) {
      p.housing.activePropertyId =
        p.housing.ownedPropertyIds[0] || p.housing.rentedPropertyId || null;
    }
    p.balanceCDF += soldCDF;
    recordWalletTx(p, 'property', 'in', `Sold Property (${prop.id})`, soldCDF);
    store.saveNow();
    broadcastPresence();
    res.json({ player: p, soldCDF });
  });

  app.post('/api/housing/buy-material', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const materialId = cleanText(req.body?.materialId, 40) as BuildingMaterialId;
    const qty = Math.max(1, Math.min(20, positiveInt(req.body?.quantity) || 1));
    const mat = BUILDING_MATERIALS.find((m) => m.id === materialId);
    if (!mat) {
      res.status(400).json({ error: 'Building material not found' });
      return;
    }
    const totalCost = Math.round(mat.priceCDF * qty * store.state.world.priceMultiplier);
    if (p.balanceCDF < totalCost) {
      res.status(400).json({ error: `Insufficient CDF (Need ${totalCost.toLocaleString('en-US')} CDF)` });
      return;
    }
    p.balanceCDF -= totalCost;
    p.housing.materialsInventory![mat.id] =
      (p.housing.materialsInventory![mat.id] || 0) + mat.unitPack * qty;
    p.reputation += 2 * qty;
    store.saveNow();
    res.json({ player: p, chargedCDF: totalCost });
  });

  app.post('/api/housing/build-action', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const propId = cleanText(req.body?.propertyId, 40) || p.housing.activePropertyId || '';
    const hasAccess =
      p.housing.ownedPropertyIds.includes(propId) || p.housing.rentedPropertyId === propId;
    if (!hasAccess) {
      res.status(403).json({ error: 'Rent or buy this house before building on it' });
      return;
    }

    if (!p.housing.customDesigns![propId]) {
      p.housing.customDesigns![propId] = createDefaultHouseDesign(propId, p.housing);
    }
    const design = p.housing.customDesigns![propId];
    const actionType = cleanText(req.body?.actionType, 40);
    const payload = (req.body?.payload || {}) as Record<string, unknown>;
    const mult = store.state.world.priceMultiplier;

    const consumeOrCharge = (matId: BuildingMaterialId, cdfBase: number): { ok: boolean; chargedCDF: number; usedMaterial: string | null } => {
      const inv = p.housing.materialsInventory!;
      if ((inv[matId] || 0) >= 1) {
        inv[matId] -= 1;
        return { ok: true, chargedCDF: 0, usedMaterial: matId };
      }
      const cost = Math.round(cdfBase * mult);
      if (p.balanceCDF < cost) {
        return { ok: false, chargedCDF: cost, usedMaterial: null };
      }
      p.balanceCDF -= cost;
      return { ok: true, chargedCDF: cost, usedMaterial: null };
    };

    let chargedCDF = 0;
    let usedMaterial: string | null = null;

    if (actionType === 'buy_and_place_furniture') {
      const itemId = cleanText(payload.itemId, 40);
      const shopItem = SHOP_ITEMS.find((i) => i.id === itemId && i.category === 'furniture');
      const meta = FURNITURE_STYLE_META[itemId];
      if (!shopItem || !meta) {
        res.status(400).json({ error: 'Furniture item not found' });
        return;
      }
      const ownedCount =
        p.housing.ownedFurnitureCounts![itemId] ?? (p.housing.furnitureIds.includes(itemId) ? 1 : 0);
      const placedCount = design.furniture.filter((f) => f.itemId === itemId).length;
      if (placedCount >= ownedCount) {
        const price = Math.round(shopItem.priceCDF * mult);
        if (p.balanceCDF < price) {
          res.status(400).json({ error: `Insufficient CDF (Need ${price.toLocaleString('en-US')} CDF)` });
          return;
        }
        p.balanceCDF -= price;
        chargedCDF = price;
        p.housing.ownedFurnitureCounts![itemId] = ownedCount + 1;
        if (!p.housing.furnitureIds.includes(itemId)) {
          p.housing.furnitureIds.push(itemId);
        }
      }
      design.furniture.push({
        id: cleanText(payload.id, 48) || `placed_${itemId}_${Date.now().toString(36)}`,
        itemId,
        x: clampNum(payload.x, -14, 14, 0),
        y: clampNum(payload.y, 0, 4.2, 0),
        z: clampNum(payload.z, -14, 14, 0),
        rotY: clampNum(payload.rotY, -6.3, 6.3, 0),
        color: sanitizeColor(payload.color, meta.colors[0] || '#78350f'),
        style: cleanText(payload.style, 32) || meta.styles[0] || 'standard',
        isOn: true,
      });
    } else if (actionType === 'wall') {
      const bill = consumeOrCharge(BUILD_ACTION_COSTS.wall.materialId, BUILD_ACTION_COSTS.wall.cdf);
      if (!bill.ok) {
        res.status(400).json({ error: `Insufficient CDF (Need ${bill.chargedCDF.toLocaleString('en-US')} CDF)` });
        return;
      }
      chargedCDF = bill.chargedCDF;
      usedMaterial = bill.usedMaterial;
      design.walls.push({
        id: `wall_${Date.now().toString(36)}`,
        x1: clampNum(payload.x1, -14, 14, -2),
        z1: clampNum(payload.z1, -14, 14, 0),
        x2: clampNum(payload.x2, -14, 14, 2),
        z2: clampNum(payload.z2, -14, 14, 0),
        height: clampNum(payload.height, 2.6, 4.8, 3.3),
        material: VALID_WALL_MATS.includes(payload.material as WallMaterialId)
          ? (payload.material as WallMaterialId)
          : design.exteriorWallMaterial,
        color: sanitizeColor(payload.color, design.exteriorWallColor),
      });
    } else if (actionType === 'room') {
      const bill = consumeOrCharge(BUILD_ACTION_COSTS.room.materialId, BUILD_ACTION_COSTS.room.cdf);
      if (!bill.ok) {
        res.status(400).json({ error: `Insufficient CDF (Need ${bill.chargedCDF.toLocaleString('en-US')} CDF)` });
        return;
      }
      chargedCDF = bill.chargedCDF;
      usedMaterial = bill.usedMaterial;
      design.rooms.push({
        id: `room_${Date.now().toString(36)}`,
        name: cleanText(payload.name, 36) || `Room ${design.rooms.length + 1}`,
        x: clampNum(payload.x, -12, 12, 0),
        z: clampNum(payload.z, -12, 12, 0),
        width: clampNum(payload.width, 3, 12, 4.5),
        depth: clampNum(payload.depth, 3, 12, 4.5),
        height: clampNum(payload.height, 2.8, 4.5, 3.3),
        wallMaterial: VALID_WALL_MATS.includes(payload.wallMaterial as WallMaterialId)
          ? (payload.wallMaterial as WallMaterialId)
          : design.exteriorWallMaterial,
        wallColor: sanitizeColor(payload.wallColor, design.exteriorWallColor),
        floorMaterial: VALID_FLOOR_MATS.includes(payload.floorMaterial as FloorMaterialId)
          ? (payload.floorMaterial as FloorMaterialId)
          : design.floorMaterial,
        floorColor: sanitizeColor(payload.floorColor, design.floorColor),
      });
    } else if (actionType === 'resize_room') {
      const roomId = cleanText(payload.roomId, 40);
      const room = design.rooms.find((rm) => rm.id === roomId);
      if (!room) {
        res.status(404).json({ error: 'Room not found' });
        return;
      }
      const bill = consumeOrCharge(BUILD_ACTION_COSTS.resize_room.materialId, BUILD_ACTION_COSTS.resize_room.cdf);
      if (!bill.ok) {
        res.status(400).json({ error: `Insufficient CDF (Need ${bill.chargedCDF.toLocaleString('en-US')} CDF)` });
        return;
      }
      chargedCDF = bill.chargedCDF;
      usedMaterial = bill.usedMaterial;
      room.width = clampNum(payload.width, 3, 16, room.width);
      room.depth = clampNum(payload.depth, 3, 16, room.depth);
      room.x = clampNum(payload.x, -12, 12, room.x);
      room.z = clampNum(payload.z, -12, 12, room.z);
    } else if (actionType === 'door' || actionType === 'window' || actionType === 'stairs') {
      const cfg = BUILD_ACTION_COSTS[actionType];
      const bill = consumeOrCharge(cfg.materialId, cfg.cdf);
      if (!bill.ok) {
        res.status(400).json({ error: `Insufficient CDF (Need ${bill.chargedCDF.toLocaleString('en-US')} CDF)` });
        return;
      }
      chargedCDF = bill.chargedCDF;
      usedMaterial = bill.usedMaterial;
      design.openings.push({
        id: `${actionType}_${Date.now().toString(36)}`,
        type: actionType,
        x: clampNum(payload.x, -14, 14, 0),
        z: clampNum(payload.z, -14, 14, 0),
        rotY: clampNum(payload.rotY, -6.3, 6.3, 0),
        style: cleanText(payload.style, 32) || 'modern_wood',
        color: sanitizeColor(payload.color, '#78350f'),
        isOpen: false,
      });
    } else if (actionType === 'extension') {
      const bill = consumeOrCharge(BUILD_ACTION_COSTS.extension.materialId, BUILD_ACTION_COSTS.extension.cdf);
      if (!bill.ok) {
        res.status(400).json({ error: `Insufficient CDF (Need ${bill.chargedCDF.toLocaleString('en-US')} CDF)` });
        return;
      }
      chargedCDF = bill.chargedCDF;
      usedMaterial = bill.usedMaterial;
      design.extensions.push({
        id: `ext_${Date.now().toString(36)}`,
        type: (['porch', 'balcony', 'garage', 'upper_floor', 'patio'].includes(String(payload.type))
          ? payload.type
          : 'porch') as 'porch' | 'balcony' | 'garage' | 'upper_floor' | 'patio',
        x: clampNum(payload.x, -15, 15, 0),
        z: clampNum(payload.z, -15, 15, 5),
        width: clampNum(payload.width, 2, 10, 3.6),
        depth: clampNum(payload.depth, 2, 10, 2.5),
        rotY: clampNum(payload.rotY, -6.3, 6.3, 0),
        color: sanitizeColor(payload.color, '#e2e8f0'),
      });
    } else if (actionType === 'garden') {
      const gType = VALID_GARDEN_TYPES.includes(payload.type as GardenElementType)
        ? (payload.type as GardenElementType)
        : 'flower_bed';
      const cfg = BUILD_ACTION_COSTS.garden[gType];
      const bill = consumeOrCharge(cfg.materialId, cfg.cdf);
      if (!bill.ok) {
        res.status(400).json({ error: `Insufficient CDF (Need ${bill.chargedCDF.toLocaleString('en-US')} CDF)` });
        return;
      }
      chargedCDF = bill.chargedCDF;
      usedMaterial = bill.usedMaterial;
      design.garden.push({
        id: `g_${gType}_${Date.now().toString(36)}`,
        type: gType,
        x: clampNum(payload.x, -16, 16, 0),
        z: clampNum(payload.z, -16, 16, 6),
        rotY: clampNum(payload.rotY, -6.3, 6.3, 0),
        color: sanitizeColor(payload.color, '#16a34a'),
        isOpen: false,
      });
    } else if (actionType === 'roof') {
      const bill = consumeOrCharge(BUILD_ACTION_COSTS.roof.materialId, BUILD_ACTION_COSTS.roof.cdf);
      if (!bill.ok) {
        res.status(400).json({ error: `Insufficient CDF (Need ${bill.chargedCDF.toLocaleString('en-US')} CDF)` });
        return;
      }
      chargedCDF = bill.chargedCDF;
      usedMaterial = bill.usedMaterial;
      if (VALID_ROOF_STYLES.includes(payload.roofStyle as RoofStyleId)) {
        design.roofStyle = payload.roofStyle as RoofStyleId;
      }
      if (payload.roofColor) {
        design.roofColor = sanitizeColor(payload.roofColor, design.roofColor);
      }
    } else if (actionType === 'floor') {
      const mat = VALID_FLOOR_MATS.includes(payload.floorMaterial as FloorMaterialId)
        ? (payload.floorMaterial as FloorMaterialId)
        : 'tiles';
      const bill = consumeOrCharge(
        mat === 'wooden_floors' ? 'wooden_floors' : 'tiles',
        BUILD_ACTION_COSTS.floor.cdf,
      );
      if (!bill.ok) {
        res.status(400).json({ error: `Insufficient CDF (Need ${bill.chargedCDF.toLocaleString('en-US')} CDF)` });
        return;
      }
      chargedCDF = bill.chargedCDF;
      usedMaterial = bill.usedMaterial;
      design.floorMaterial = mat;
      if (payload.floorColor) design.floorColor = sanitizeColor(payload.floorColor, design.floorColor);
      design.rooms.forEach((rm) => {
        rm.floorMaterial = mat;
        if (payload.floorColor) rm.floorColor = design.floorColor;
      });
    } else if (actionType === 'paint') {
      const bill = consumeOrCharge(BUILD_ACTION_COSTS.paint.materialId, BUILD_ACTION_COSTS.paint.cdf);
      if (!bill.ok) {
        res.status(400).json({ error: `Insufficient CDF (Need ${bill.chargedCDF.toLocaleString('en-US')} CDF)` });
        return;
      }
      chargedCDF = bill.chargedCDF;
      usedMaterial = bill.usedMaterial;
      if (VALID_WALL_MATS.includes(payload.wallMaterial as WallMaterialId)) {
        design.exteriorWallMaterial = payload.wallMaterial as WallMaterialId;
      }
      if (payload.wallColor) {
        design.exteriorWallColor = sanitizeColor(payload.wallColor, design.exteriorWallColor);
      }
      design.rooms.forEach((rm) => {
        rm.wallMaterial = design.exteriorWallMaterial;
        rm.wallColor = design.exteriorWallColor;
      });
    } else {
      res.status(400).json({ error: 'Unknown build action' });
      return;
    }

    design.updatedAt = Date.now();
    p.reputation += 2;
    store.scheduleSave();
    broadcastPresence();
    res.json({ player: p, design, chargedCDF, usedMaterial });
  });

  app.post('/api/housing/design/save', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const propId = cleanText(req.body?.propertyId, 40) || p.housing.activePropertyId || '';
    const hasAccess =
      p.housing.ownedPropertyIds.includes(propId) || p.housing.rentedPropertyId === propId;
    if (!hasAccess) {
      res.status(403).json({ error: 'Rent or buy this house first' });
      return;
    }
    const { design, error } = sanitizeCustomDesign(propId, req.body?.design, p);
    if (!design) {
      res.status(400).json({ error: error || 'Invalid design' });
      return;
    }
    p.housing.customDesigns![propId] = design;
    if (req.body?.saveSnapshot) {
      p.housing.savedDesignSlots![propId] = JSON.parse(JSON.stringify(design)) as CustomHouseDesign;
    }
    store.saveNow();
    broadcastPresence();
    res.json({ player: p, design });
  });

  app.post('/api/housing/design/load', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const propId = cleanText(req.body?.propertyId, 40) || p.housing.activePropertyId || '';
    const hasAccess =
      p.housing.ownedPropertyIds.includes(propId) || p.housing.rentedPropertyId === propId;
    if (!hasAccess) {
      res.status(403).json({ error: 'Rent or buy this house first' });
      return;
    }
    const snapshot = p.housing.savedDesignSlots?.[propId];
    if (snapshot) {
      p.housing.customDesigns![propId] = JSON.parse(JSON.stringify(snapshot)) as CustomHouseDesign;
      p.housing.customDesigns![propId].updatedAt = Date.now();
      store.scheduleSave();
    } else if (!p.housing.customDesigns![propId]) {
      p.housing.customDesigns![propId] = createDefaultHouseDesign(propId, p.housing);
      store.scheduleSave();
    }
    res.json({ player: p, design: p.housing.customDesigns![propId], hadSnapshot: Boolean(snapshot) });
  });

  app.post('/api/housing/interact', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const propId = cleanText(req.body?.propertyId, 40) || p.housing.activePropertyId || '';
    const interactionType = cleanText(req.body?.interactionType, 32);
    const targetId = cleanText(req.body?.targetId, 48);

    const design = propId ? p.housing.customDesigns?.[propId] : undefined;
    if (interactionType === 'sleep') {
      const activeProp = PROPERTIES.find((x) => x.id === propId);
      const upgradeLv = propId ? p.housing.houseUpgrades?.[propId] || 1 : 1;
      const furnBonus = Math.min(25, p.housing.furnitureIds.length * 4);
      const gain = activeProp ? activeProp.energyRestoreBonus + furnBonus + (upgradeLv - 1) * 10 : 35;
      p.energy = Math.min(100, p.energy + gain);
    } else if (interactionType === 'sit') {
      p.energy = Math.min(100, p.energy + 10);
    } else if (interactionType === 'cook') {
      p.hunger = Math.min(100, p.hunger + 22);
      p.energy = Math.min(100, p.energy + 10);
    } else if (interactionType === 'bathroom') {
      p.energy = Math.min(100, p.energy + 16);
    } else if (interactionType === 'toggle_door' && design && targetId) {
      const op = design.openings.find((o) => o.id === targetId);
      if (op) op.isOpen = !op.isOpen;
    } else if (interactionType === 'toggle_gate' && design && targetId) {
      const g = design.garden.find((x) => x.id === targetId);
      if (g) g.isOpen = !g.isOpen;
    } else if ((interactionType === 'toggle_lamp' || interactionType === 'watch_tv') && design && targetId) {
      const f = design.furniture.find((x) => x.id === targetId);
      if (f) f.isOn = f.isOn === false ? true : false;
    }
    store.scheduleSave();
    res.json({ player: p });
  });

  app.post('/api/housing/rest', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const activeProp = PROPERTIES.find((x) => x.id === p.housing.activePropertyId);
    const upgradeLv = p.housing.activePropertyId
      ? p.housing.houseUpgrades?.[p.housing.activePropertyId] || 1
      : 1;
    const upgradeBonus = (upgradeLv - 1) * 10;
    const furnBonus = Math.min(25, p.housing.furnitureIds.length * 5);
    const gain = activeProp ? activeProp.energyRestoreBonus + furnBonus + upgradeBonus : 25;
    p.energy = Math.min(100, p.energy + gain);
    store.scheduleSave();
    res.json({ player: p });
  });

  app.post('/api/housing/upgrade', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const propId = cleanText(req.body?.propertyId, 40) || p.housing.activePropertyId || '';
    const prop = PROPERTIES.find((x) => x.id === propId);
    if (!prop) {
      res.status(400).json({ error: 'Property not found' });
      return;
    }
    const hasAccess =
      p.housing.ownedPropertyIds.includes(prop.id) || p.housing.rentedPropertyId === prop.id;
    if (!hasAccess) {
      res.status(400).json({ error: 'Rent or buy this house before upgrading it' });
      return;
    }
    if (!p.housing.houseUpgrades) p.housing.houseUpgrades = {};
    const currentLv = p.housing.houseUpgrades[prop.id] || 1;
    if (currentLv >= 3) {
      res.status(400).json({ error: 'House is already at maximum Level 3' });
      return;
    }
    const cost = Math.max(
      45_000,
      Math.round(prop.buyPriceCDF * 0.25 * currentLv * store.state.world.priceMultiplier),
    );
    if (p.balanceCDF < cost) {
      res.status(400).json({ error: 'Insufficient CDF to upgrade house' });
      return;
    }
    p.balanceCDF -= cost;
    p.housing.houseUpgrades[prop.id] = currentLv + 1;
    p.reputation += 12;
    store.saveNow();
    broadcastPresence();
    res.json({ player: p });
  });

  app.post('/api/housing/pay-bills', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const total = p.housing.electricityBillDue + p.housing.waterBillDue;
    if (total <= 0) {
      res.status(400).json({ error: 'No utility bills due' });
      return;
    }
    if (p.balanceCDF < total) {
      res.status(400).json({ error: 'Insufficient CDF' });
      return;
    }
    p.balanceCDF -= total;
    recordWalletTx(p, 'bill', 'out', 'Electricity & Water Bills', total);
    p.housing.electricityBillDue = 0;
    p.housing.waterBillDue = 0;
    p.reputation += 4;
    store.saveNow();
    res.json({ player: p });
  });

  app.post('/api/housing/customize', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const theme = req.body?.interiorTheme;
    if (
      theme === 'warm_terracotta' ||
      theme === 'modern_kinshasa' ||
      theme === 'royal_emerald'
    ) {
      acc.player.housing.interiorTheme = theme;
      store.saveNow();
    }
    res.json({ player: acc.player });
  });

  // ---------------- VEHICLES ----------------
  app.post('/api/vehicles/buy', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const modelId = cleanText(req.body?.modelId, 40);
    const color = cleanText(req.body?.color, 12);
    const def = VEHICLES.find((v) => v.id === modelId);
    if (!def) {
      res.status(400).json({ error: 'Vehicle model not found' });
      return;
    }
    const price = Math.round(def.priceCDF * store.state.world.priceMultiplier);
    if (p.balanceCDF < price) {
      res.status(400).json({ error: 'Insufficient CDF' });
      return;
    }
    p.balanceCDF -= price;
    recordWalletTx(p, 'vehicle', 'out', `Buy Vehicle (${def.id})`, price);
    const newVeh = {
      id: `veh_${crypto.randomUUID().slice(0, 8)}`,
      modelId: def.id,
      customName: def.id,
      color: def.colorOptions.includes(color) ? color : def.colorOptions[0],
      fuel: 100,
      condition: 100,
      cityId: p.cityId,
      x: p.position.x + 3,
      z: p.position.z,
      purchasedAt: Date.now(),
    };
    p.vehicles.push(newVeh);
    p.activeVehicleId = newVeh.id;
    p.reputation += 15;
    store.saveNow();
    broadcastPresence();
    res.json({ player: p, vehicle: newVeh });
  });

  app.post('/api/vehicles/active', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const vehicleId = req.body?.vehicleId ? cleanText(req.body.vehicleId, 40) : null;
    if (vehicleId && !acc.player.vehicles.some((v) => v.id === vehicleId)) {
      res.status(404).json({ error: 'Vehicle not owned' });
      return;
    }
    acc.player.activeVehicleId = vehicleId;
    store.scheduleSave();
    broadcastPresence();
    res.json({ player: acc.player });
  });

  app.post('/api/vehicles/service', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const vehicleId = cleanText(req.body?.vehicleId, 40);
    const service = cleanText(req.body?.service, 20);
    const veh = p.vehicles.find((v) => v.id === vehicleId);
    if (!veh) {
      res.status(404).json({ error: 'Vehicle not found' });
      return;
    }
    if (service === 'refuel') {
      const missing = Math.max(0, 100 - veh.fuel);
      const cost = Math.max(2_000, Math.round(missing * 250));
      if (p.balanceCDF < cost) {
        res.status(400).json({ error: 'Insufficient CDF for fuel' });
        return;
      }
      p.balanceCDF -= cost;
      recordWalletTx(p, 'vehicle', 'out', `Fuel Refill (${veh.customName})`, cost);
      veh.fuel = 100;
    } else if (service === 'repair') {
      const missing = Math.max(0, 100 - veh.condition);
      const cost = Math.max(3_000, Math.round(missing * 400));
      if (p.balanceCDF < cost) {
        res.status(400).json({ error: 'Insufficient CDF for repair' });
        return;
      }
      p.balanceCDF -= cost;
      recordWalletTx(p, 'vehicle', 'out', `Garage Repair (${veh.customName})`, cost);
      veh.condition = 100;
    }
    store.scheduleSave();
    res.json({ player: p });
  });

  app.post('/api/vehicles/customize', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const vehicleId = cleanText(req.body?.vehicleId, 40);
    const veh = p.vehicles.find((v) => v.id === vehicleId);
    if (!veh) {
      res.status(404).json({ error: 'Vehicle not found' });
      return;
    }
    const nextColor = typeof req.body?.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.color)
      ? req.body.color
      : veh.color;
    const nextName = cleanText(req.body?.customName, 28);
    if (nextColor !== veh.color) {
      const paintCost = 2_000;
      if (p.balanceCDF < paintCost) {
        res.status(400).json({ error: 'Need 2,000 CDF for paint respray' });
        return;
      }
      p.balanceCDF -= paintCost;
      veh.color = nextColor;
      recordWalletTx(p, 'vehicle', 'out', `Vehicle Respray (${veh.customName})`, paintCost);
    }
    if (nextName) {
      veh.customName = nextName;
    }
    store.saveNow();
    broadcastPresence();
    res.json({ player: p, vehicle: veh });
  });

  app.post('/api/vehicles/sell', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const vehicleId = cleanText(req.body?.vehicleId, 40);
    const idx = p.vehicles.findIndex((v) => v.id === vehicleId);
    if (idx === -1) {
      res.status(404).json({ error: 'Vehicle not found' });
      return;
    }
    const veh = p.vehicles[idx];
    const def = VEHICLES.find((v) => v.id === veh.modelId);
    const soldCDF = Math.max(
      10_000,
      Math.round((def?.priceCDF || 50_000) * 0.65 * (0.5 + 0.5 * (veh.condition / 100))),
    );
    p.vehicles.splice(idx, 1);
    if (p.activeVehicleId === veh.id) {
      p.activeVehicleId = p.vehicles[0]?.id || null;
    }
    p.balanceCDF += soldCDF;
    recordWalletTx(p, 'vehicle', 'in', `Sold Vehicle (${veh.customName})`, soldCDF);
    store.saveNow();
    broadcastPresence();
    res.json({ player: p, soldCDF });
  });

  function getEffectiveShopPriceMultiplier(): number {
    return store.state.world.priceMultiplier;
  }

  // ---------------- SHOP, INVENTORY, BANK, TRAVEL, MISSIONS ----------------
  app.post('/api/shop/buy', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const itemId = cleanText(req.body?.itemId, 40);
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) {
      res.status(400).json({ error: 'Item not found' });
      return;
    }
    const price = Math.round(item.priceCDF * getEffectiveShopPriceMultiplier());
    if (p.balanceCDF < price) {
      res.status(400).json({ error: 'Insufficient CDF' });
      return;
    }
    p.balanceCDF -= price;
    recordWalletTx(
      p,
      item.category === 'fashion'
        ? 'fashion'
        : item.category === 'food' || item.category === 'drink'
          ? 'food'
          : item.category === 'vehicle_supply'
            ? 'vehicle'
            : 'market',
      'out',
      `Shop (${item.id})`,
      price,
    );
    store.ensureHousingDefaults(p);
    if (item.category === 'furniture') {
      if (!p.housing.furnitureIds.includes(item.id)) {
        p.housing.furnitureIds.push(item.id);
      }
      p.housing.ownedFurnitureCounts![item.id] = (p.housing.ownedFurnitureCounts![item.id] || 0) + 1;
    } else {
      const existing = p.inventory.find((x) => x.itemId === item.id);
      if (existing) existing.quantity += 1;
      else p.inventory.push({ itemId: item.id, quantity: 1 });
    }
    store.saveNow();
    res.json({ player: p });
  });

  app.post('/api/shop/checkout', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const rawItems = Array.isArray(req.body?.items) ? req.body.items.slice(0, 30) : [];
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Shopping bag is empty' });
      return;
    }
    const mult = getEffectiveShopPriceMultiplier();
    const validated: { item: (typeof SHOP_ITEMS)[number]; qty: number; lineCost: number }[] = [];
    let totalCost = 0;
    for (const entry of rawItems) {
      if (!entry || typeof entry !== 'object') continue;
      const itemId = cleanText((entry as { itemId?: unknown }).itemId, 40);
      const qty = Math.max(1, Math.min(20, positiveInt((entry as { quantity?: unknown }).quantity) || 1));
      const item = SHOP_ITEMS.find((i) => i.id === itemId);
      if (!item) {
        res.status(400).json({ error: `Unknown item: ${itemId}` });
        return;
      }
      const lineCost = Math.round(item.priceCDF * qty * mult);
      totalCost += lineCost;
      validated.push({ item, qty, lineCost });
    }
    if (validated.length === 0 || p.balanceCDF < totalCost) {
      res.status(400).json({ error: `Insufficient CDF (Need ${totalCost.toLocaleString('en-US')} CDF)` });
      return;
    }

    p.balanceCDF -= totalCost;
    recordWalletTx(p, 'market', 'out', `Congo Market (${validated.length} items)`, totalCost);
    p.reputation += Math.min(10, validated.length * 2);
    for (const { item, qty } of validated) {
      if (item.category === 'furniture') {
        if (!p.housing.furnitureIds.includes(item.id)) {
          p.housing.furnitureIds.push(item.id);
        }
        p.housing.ownedFurnitureCounts![item.id] =
          (p.housing.ownedFurnitureCounts![item.id] || 0) + qty;
      } else {
        const existing = p.inventory.find((x) => x.itemId === item.id);
        if (existing) existing.quantity += qty;
        else p.inventory.push({ itemId: item.id, quantity: qty });
      }
    }
    store.saveNow();
    broadcastPresence();
    res.json({ player: p, totalCostCDF: totalCost });
  });

  app.post('/api/party/action', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const action = cleanText(req.body?.action, 32);

    if (action === 'host_house_party') {
      const propId = cleanText(req.body?.propertyId, 40) || p.housing.activePropertyId || '';
      const hasHome =
        Boolean(propId) &&
        (p.housing.ownedPropertyIds.includes(propId) || p.housing.rentedPropertyId === propId);
      if (!hasHome) {
        res.status(403).json({ error: 'Own or rent a house first to host a party!' });
        return;
      }
      const cost = Math.round(12_000 * store.state.world.priceMultiplier);
      if (p.balanceCDF < cost) {
        res.status(400).json({ error: `Need ${cost.toLocaleString('en-US')} CDF for catering & DJ setup` });
        return;
      }
      p.balanceCDF -= cost;
      p.reputation += 15;
      store.scheduleSave();
      broadcastPresence();
      res.json({ player: p, hosted: true, costCDF: cost });
      return;
    }

    if (action === 'dance') {
      p.energy = Math.max(0, p.energy - 2);
      p.reputation += 2;
    } else if (action === 'socialize') {
      p.reputation += 3;
      p.energy = Math.min(100, p.energy + 4);
    } else if (action === 'celebrate') {
      const toastCost = Math.round(3_500 * store.state.world.priceMultiplier);
      if (p.balanceCDF < toastCost) {
        res.status(400).json({ error: `Need ${toastCost.toLocaleString('en-US')} CDF for party drinks & cake` });
        return;
      }
      p.balanceCDF -= toastCost;
      p.energy = Math.min(100, p.energy + 22);
      p.hunger = Math.min(100, p.hunger + 25);
      p.reputation += 4;
    } else if (action === 'sit') {
      p.energy = Math.min(100, p.energy + 10);
    } else {
      res.status(400).json({ error: 'Unknown party action' });
      return;
    }
    store.scheduleSave();
    broadcastPresence();
    res.json({ player: p });
  });

  app.post('/api/life/activity', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const activity = cleanText(req.body?.activity, 24);
    if (activity === 'shower') {
      p.energy = Math.min(100, p.energy + 16);
      p.reputation += 2;
    } else if (activity === 'clean') {
      p.energy = Math.max(0, p.energy - 4);
      p.reputation += 4;
    } else if (activity === 'cook') {
      p.hunger = Math.min(100, p.hunger + 22);
      p.energy = Math.min(100, p.energy + 8);
    } else if (activity === 'eat') {
      p.hunger = Math.min(100, p.hunger + 25);
      p.energy = Math.min(100, p.energy + 14);
    } else if (activity === 'drink') {
      p.hunger = Math.min(100, p.hunger + 10);
      p.energy = Math.min(100, p.energy + 10);
    } else if (activity === 'sit') {
      p.energy = Math.min(100, p.energy + 10);
    } else if (activity === 'sleep') {
      p.energy = Math.min(100, p.energy + 50);
    } else {
      res.status(400).json({ error: 'Unknown daily activity' });
      return;
    }
    store.scheduleSave();
    res.json({ player: p });
  });

  app.post('/api/inventory/use', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const itemId = cleanText(req.body?.itemId, 40);
    const inv = p.inventory.find((x) => x.itemId === itemId);
    const def = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!inv || inv.quantity <= 0 || !def) {
      res.status(400).json({ error: 'Item not in inventory' });
      return;
    }

    if (def.category === 'food' || def.category === 'drink' || def.category === 'electronics') {
      p.energy = Math.min(100, p.energy + (def.energyGain || 8));
      p.hunger = Math.min(100, p.hunger + (def.hungerGain || 0));
      if (def.category !== 'electronics') {
        inv.quantity -= 1;
      } else {
        p.reputation += 2;
      }
      if (def.accessoryKey) p.character.accessory = def.accessoryKey;
    } else if (def.category === 'fashion') {
      if (def.outfitKey) p.character.outfit = def.outfitKey;
      if (def.shoeKey) p.character.shoes = def.shoeKey;
      if (def.accessoryKey) p.character.accessory = def.accessoryKey;
    } else if (def.category === 'vehicle_supply') {
      const veh = p.vehicles.find((v) => v.id === p.activeVehicleId) || p.vehicles[0];
      if (!veh) {
        res.status(400).json({ error: 'No vehicle to apply supply to' });
        return;
      }
      if (def.id === 'supply_fuel') veh.fuel = Math.min(100, veh.fuel + 60);
      if (def.id === 'supply_repair') veh.condition = Math.min(100, veh.condition + 60);
      inv.quantity -= 1;
    }

    p.inventory = p.inventory.filter((x) => x.quantity > 0);
    store.scheduleSave();
    broadcastPresence();
    res.json({ player: p });
  });

  app.post('/api/bank/transfer', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const direction = req.body?.direction;
    const amount = positiveInt(req.body?.amount);
    if (amount <= 0) {
      res.status(400).json({ error: 'Enter a valid amount' });
      return;
    }
    if (direction === 'deposit') {
      if (p.balanceCDF < amount) {
        res.status(400).json({ error: 'Insufficient cash' });
        return;
      }
      p.balanceCDF -= amount;
      p.bankSavingsCDF += amount;
      recordWalletTx(p, 'bank', 'out', 'Saved to Rawbank', amount);
    } else if (direction === 'withdraw') {
      if (p.bankSavingsCDF < amount) {
        res.status(400).json({ error: 'Insufficient bank savings' });
        return;
      }
      p.bankSavingsCDF -= amount;
      p.balanceCDF += amount;
      recordWalletTx(p, 'bank', 'in', 'Withdrew from Rawbank', amount);
    } else {
      res.status(400).json({ error: 'Invalid bank direction' });
      return;
    }
    store.saveNow();
    res.json({ player: p });
  });

  app.post('/api/city/travel', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const cityId = cleanText(req.body?.cityId, 24);
    if (!isValidCity(cityId)) {
      res.status(400).json({ error: 'Invalid DRC city' });
      return;
    }
    if (p.cityId === cityId) {
      res.json({ player: p });
      return;
    }
    const cityDef = CITIES.find((c) => c.id === cityId)!;
    const hasJet = p.vehicles.some((v) => v.modelId === 'private_jet');
    const ticket = hasJet ? 0 : p.activeVehicleId ? Math.round(cityDef.travelCostCDF * 0.4) : cityDef.travelCostCDF;
    if (p.balanceCDF < ticket) {
      res.status(400).json({ error: `Need ${ticket.toLocaleString()} CDF for travel` });
      return;
    }
    p.balanceCDF -= ticket;
    if (ticket > 0) recordWalletTx(p, 'taxi', 'out', `Travel (${cityDef.id})`, ticket);
    p.cityId = cityId;
    p.position = hasJet ? { x: 0, y: 0, z: 68, yaw: Math.PI } : { x: 0, y: 0, z: 18, yaw: Math.PI };
    if (!p.visitedCities.includes(cityId)) {
      p.visitedCities.push(cityId);
      p.reputation += 10;
    }
    store.scheduleSave();
    broadcastPresence();
    res.json({ player: p });
  });

  app.post('/api/rides/book', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const tierId = cleanText(req.body?.tierId, 24) as RideTierId;
    const destId = cleanText(req.body?.destId, 48);
    const tier = RIDE_TIERS.find((r) => r.id === tierId);
    if (!tier) {
      res.status(400).json({ error: 'Invalid ride service tier' });
      return;
    }
    const city = CITIES.find((c) => c.id === p.cityId) || CITIES[0];
    const landmark = city.landmarks.find((lm) => lm.id === destId);
    if (!landmark) {
      res.status(404).json({ error: 'Destination not found in current city' });
      return;
    }

    const rawFromX = Number(req.body?.fromX);
    const rawFromZ = Number(req.body?.fromZ);
    const fromX = Number.isFinite(rawFromX) ? Math.max(-86, Math.min(86, rawFromX)) : p.position.x;
    const fromZ = Number.isFinite(rawFromZ) ? Math.max(-76, Math.min(124, rawFromZ)) : p.position.z;
    const dest = getLandmarkEntranceCoords(landmark);
    const fareCDF = calculateRideFare(
      tier.id,
      fromX,
      fromZ,
      dest.x,
      dest.z,
      store.state.world.priceMultiplier,
    );

    if (p.balanceCDF < fareCDF) {
      res.status(400).json({ error: `Need ${fareCDF.toLocaleString()} CDF for this ride` });
      return;
    }

    p.balanceCDF -= fareCDF;
    recordWalletTx(p, 'taxi', 'out', `Congo Taxi (${tier.id})`, fareCDF);
    p.reputation += 1;
    p.position.x = fromX;
    p.position.z = fromZ;
    p.position.y = 0;

    const ride: ActiveRideRequest = {
      id: `ride_${crypto.randomUUID().slice(0, 8)}`,
      cityId: p.cityId,
      tierId: tier.id,
      modelId: tier.modelId,
      color: tier.color,
      destId: landmark.id,
      destEmoji: landmark.emoji,
      destLabelKey: landmark.labelKey,
      fromX,
      fromZ,
      toX: dest.x,
      toZ: dest.z,
      fareCDF,
      startedAt: Date.now(),
    };

    store.scheduleSave();
    res.json({ player: p, ride });
  });

  app.post('/api/missions/claim', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const missionId = cleanText(req.body?.missionId, 40);
    const def = MISSIONS.find((m) => m.id === missionId);
    if (!def) {
      res.status(404).json({ error: 'Mission not found' });
      return;
    }
    if (!store.checkMissionEligibility(p, missionId)) {
      res.status(400).json({ error: 'Mission requirement not completed yet' });
      return;
    }
    p.completedMissionIds.push(missionId);
    p.balanceCDF += def.rewardCDF;
    p.totalEarnedCDF += def.rewardCDF;
    p.reputation += def.rewardRep;
    store.saveNow();
    broadcastPresence();
    res.json({ player: p, rewardCDF: def.rewardCDF });
  });

  // ---------------- MULTIPLAYER SOCIAL, RANKINGS & CO-OPS ----------------
  app.get('/api/rankings', requireAuth, (req: AuthedRequest, res) => {
    const onlineSet = getOnlineIds();
    const rankings = Object.values(store.state.accounts)
      .filter((a) => !a.player.banned)
      .map((a) => store.toPublicSummary(a.player, onlineSet))
      .sort((a, b) => b.netWorthCDF - a.netWorthCDF);
    res.json({ rankings, myId: req.playerId, updatedAt: Date.now() });
  });

  app.get('/api/multiplayer/directory', requireAuth, (_req: AuthedRequest, res) => {
    const onlineSet = getOnlineIds();
    const players = Object.values(store.state.accounts).map((a) =>
      store.toPublicSummary(a.player, onlineSet),
    );
    const coops: { ownerId: string; ownerName: string; business: OwnedBusiness }[] = [];
    for (const a of Object.values(store.state.accounts)) {
      for (const b of a.player.businesses) {
        if (b.isCoop) {
          coops.push({
            ownerId: a.player.id,
            ownerName: a.player.character.name,
            business: b,
          });
        }
      }
    }
    res.json({ players, coops });
  });

  app.post('/api/friends/request', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const targetId = cleanText(req.body?.targetId, 40);
    const targetAcc = store.state.accounts[targetId];
    if (!targetAcc || targetId === acc.player.id) {
      res.status(404).json({ error: 'Player not found' });
      return;
    }
    if (acc.player.friends.includes(targetId)) {
      res.status(400).json({ error: 'Already friends' });
      return;
    }
    if (!targetAcc.player.friendRequestsIn.includes(acc.player.id)) {
      targetAcc.player.friendRequestsIn.push(acc.player.id);
    }
    if (!acc.player.friendRequestsOut.includes(targetId)) {
      acc.player.friendRequestsOut.push(targetId);
    }
    store.scheduleSave();
    sendToPlayer(targetId, 'player:sync', {
      player: targetAcc.player,
      notifications: targetAcc.notifications,
    });
    res.json({ player: acc.player });
  });

  app.post('/api/friends/accept', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const fromId = cleanText(req.body?.fromId, 40);
    const fromAcc = store.state.accounts[fromId];
    if (!fromAcc) {
      res.status(404).json({ error: 'Player not found' });
      return;
    }
    acc.player.friendRequestsIn = acc.player.friendRequestsIn.filter((id) => id !== fromId);
    fromAcc.player.friendRequestsOut = fromAcc.player.friendRequestsOut.filter(
      (id) => id !== acc.player.id,
    );
    if (!acc.player.friends.includes(fromId)) acc.player.friends.push(fromId);
    if (!fromAcc.player.friends.includes(acc.player.id)) fromAcc.player.friends.push(acc.player.id);
    store.scheduleSave();
    sendToPlayer(fromId, 'player:sync', {
      player: fromAcc.player,
      notifications: fromAcc.notifications,
    });
    res.json({ player: acc.player });
  });

  app.post('/api/players/gift', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const targetId = cleanText(req.body?.targetId, 40);
    const rawAmount = Number(req.body?.amount);
    const amount = Number.isFinite(rawAmount) ? Math.floor(rawAmount) : 0;
    const targetAcc = store.state.accounts[targetId];
    if (
      !targetAcc ||
      targetId === acc.player.id ||
      amount <= 0 ||
      !Number.isSafeInteger(amount)
    ) {
      res.status(400).json({ error: 'Invalid money transfer amount or recipient' });
      return;
    }
    if (acc.player.balanceCDF < amount) {
      res.status(400).json({ error: 'Insufficient CDF' });
      return;
    }
    if (!Number.isSafeInteger(targetAcc.player.balanceCDF + amount)) {
      res.status(400).json({ error: 'Recipient balance limit reached' });
      return;
    }
    acc.player.balanceCDF -= amount;
    targetAcc.player.balanceCDF += amount;
    const senderName = acc.player.character?.name || acc.player.username;
    const recipientName = targetAcc.player.character?.name || targetAcc.player.username;
    recordWalletTx(acc.player, 'transfer_out', 'out', `Mobile Money to ${recipientName}`, amount, recipientName);
    recordWalletTx(targetAcc.player, 'transfer_in', 'in', `Mobile Money from ${senderName}`, amount, senderName);
    if (amount >= 1000) {
      acc.player.reputation += 2;
    }
    store.pushNotification(
      targetId,
      '💸',
      'mp.money_received_title',
      'mp.money_received_body',
      { name: senderName, amount: amount.toLocaleString('en-US') },
    );
    store.saveNow();
    sendToPlayer(targetId, 'player:sync', {
      player: targetAcc.player,
      notifications: targetAcc.notifications,
    });
    sendToPlayer(targetId, 'player:money_received', {
      fromId: acc.player.id,
      fromName: senderName,
      amount,
    });
    res.json({ player: acc.player });
  });

  // ---------------- LANDLORD LEASING & PASSIVE RENT ----------------
  app.post('/api/housing/lease', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const propId = cleanText(req.body?.propertyId, 48);
    const action = req.body?.action === 'end' ? 'end' : 'start';
    if (!p.housing.ownedPropertyIds.includes(propId)) {
      res.status(403).json({ error: 'Only owned properties can be leased to tenants.' });
      return;
    }
    const propDef = PROPERTIES.find((pr) => pr.id === propId);
    if (!propDef) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }
    if (!p.housing.rentedOutProperties) p.housing.rentedOutProperties = {};

    if (action === 'end') {
      delete p.housing.rentedOutProperties[propId];
      store.saveNow();
      res.json({ player: p });
      return;
    }

    const otherHome =
      p.housing.ownedPropertyIds.find((id) => id !== propId && !p.housing.rentedOutProperties?.[id]) ||
      (p.housing.rentedPropertyId && p.housing.rentedPropertyId !== propId ? p.housing.rentedPropertyId : null);
    if (p.housing.activePropertyId === propId) {
      if (!otherHome) {
        res.status(400).json({ error: 'Buy or rent another home first before leasing out your only residence!' });
        return;
      }
      p.housing.activePropertyId = otherHome;
    }

    const upgLevel = Math.max(1, p.housing.houseUpgrades?.[propId] || 1);
    const rentPerCycleCDF = Math.round(propDef.rentPerCycleCDF * 1.15 * (1 + (upgLevel - 1) * 0.25));
    const tenantName = TENANT_NAMES[Math.floor(Math.random() * TENANT_NAMES.length)];
    const now = Date.now();
    p.housing.rentedOutProperties[propId] = {
      propertyId: propId,
      tenantName,
      rentPerCycleCDF,
      leasedAt: now,
      lastCollectedAt: now,
    };
    p.reputation += 4;
    store.saveNow();
    res.json({ player: p, lease: p.housing.rentedOutProperties[propId] });
  });

  app.post('/api/housing/collect-rent', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const leases = p.housing.rentedOutProperties || {};
    const now = Date.now();
    let collectedCDF = 0;

    for (const lease of Object.values(leases)) {
      const elapsedCycles = Math.min(20, Math.floor((now - lease.lastCollectedAt) / 60_000));
      if (elapsedCycles >= 1) {
        collectedCDF += elapsedCycles * lease.rentPerCycleCDF;
        lease.lastCollectedAt = now;
      }
    }

    if (collectedCDF <= 0) {
      res.status(400).json({ error: 'No tenant rent cycle ready yet — check back in 1 minute!' });
      return;
    }

    p.balanceCDF += collectedCDF;
    p.totalEarnedCDF += collectedCDF;
    recordWalletTx(p, 'property', 'in', 'Collected Tenant Rent', collectedCDF);
    p.reputation += 3;
    store.saveNow();
    broadcastPresence();
    res.json({ player: p, collectedCDF });
  });

  // ---------------- VIP SKY CHARTERS (PRIVATE JET) ----------------
  app.post('/api/airport/charter', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const hasJet = p.vehicles.some((v) => v.modelId === 'private_jet');
    if (!hasJet) {
      res.status(403).json({ error: 'Own a Private Jet (10B CDF) to fly VIP Sky Charters.' });
      return;
    }
    const contractId = cleanText(req.body?.contractId, 40);
    const contract = SKY_CHARTER_ROUTES.find((c) => c.id === contractId);
    if (!contract) {
      res.status(404).json({ error: 'Charter contract not found' });
      return;
    }
    const now = Date.now();
    const lastFlight = p.charterStats?.lastCharterAt || 0;
    if (now - lastFlight < 15_000) {
      const waitSec = Math.ceil((15_000 - (now - lastFlight)) / 1000);
      res.status(429).json({ error: `Refueling jet on apron — ready in ${waitSec}s` });
      return;
    }
    const staminaDiscount = Math.floor((p.sportsStats?.staminaBonus || 0) / 5);
    const energyNeeded = Math.max(4, contract.energyCost - staminaDiscount);
    if (p.energy < energyNeeded) {
      res.status(400).json({ error: 'Too tired for takeoff! Rest or grab a meal first.' });
      return;
    }

    p.energy = Math.max(0, p.energy - energyNeeded);
    const earnedCDF = Math.round(contract.payoutCDF * store.state.world.salaryMultiplier);
    p.balanceCDF += earnedCDF;
    p.totalEarnedCDF += earnedCDF;
    p.reputation += contract.repGain;
    p.cityId = contract.toCityId;
    p.position = { x: 0, y: 0, z: 68, yaw: Math.PI };
    if (!p.visitedCities.includes(contract.toCityId)) {
      p.visitedCities.push(contract.toCityId);
    }
    p.charterStats = {
      completedFlights: (p.charterStats?.completedFlights || 0) + 1,
      totalCharterEarnedCDF: (p.charterStats?.totalCharterEarnedCDF || 0) + earnedCDF,
      lastCharterAt: now,
    };
    store.saveNow();
    broadcastPresence();
    res.json({ player: p, earnedCDF, contract });
  });

  // ---------------- STADIUM, GYM & PENALTY SHOOTOUT ----------------
  const penaltyCooldowns = new Map<string, number>();

  app.post('/api/stadium/action', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const action = cleanText(req.body?.action, 24);
    const now = Date.now();

    if (action === 'train_gym') {
      const last = p.sportsStats?.lastWorkoutAt || 0;
      if (now - last < 10_000) {
        res.status(429).json({ error: 'Catch your breath between gym sets (10s)!' });
        return;
      }
      p.energy = Math.min(100, p.energy + 20);
      p.reputation += 3;
      p.sportsStats = {
        goalsScored: p.sportsStats?.goalsScored || 0,
        matchesWon: p.sportsStats?.matchesWon || 0,
        gymWorkouts: (p.sportsStats?.gymWorkouts || 0) + 1,
        totalPrizeCDF: p.sportsStats?.totalPrizeCDF || 0,
        staminaBonus: Math.min(25, (p.sportsStats?.staminaBonus || 0) + 3),
        lastWorkoutAt: now,
      };
      store.saveNow();
      res.json({ player: p });
      return;
    }

    if (action === 'penalty_result') {
      const lastPenalty = penaltyCooldowns.get(p.id) || 0;
      if (now - lastPenalty < 8_000) {
        res.status(429).json({ error: 'Next shootout match starts in a few seconds!' });
        return;
      }
      penaltyCooldowns.set(p.id, now);
      const goals = Math.max(0, Math.min(5, Math.floor(Number(req.body?.goals) || 0)));
      const won = goals >= 3;
      const prizeCDF = Math.round(((won ? 28_000 : 8_000) + goals * 4_500) * store.state.world.salaryMultiplier);
      p.balanceCDF += prizeCDF;
      p.totalEarnedCDF += prizeCDF;
      p.reputation += won ? 8 : 2;
      p.energy = Math.max(5, p.energy - 6);
      p.sportsStats = {
        goalsScored: (p.sportsStats?.goalsScored || 0) + goals,
        matchesWon: (p.sportsStats?.matchesWon || 0) + (won ? 1 : 0),
        gymWorkouts: p.sportsStats?.gymWorkouts || 0,
        totalPrizeCDF: (p.sportsStats?.totalPrizeCDF || 0) + prizeCDF,
        staminaBonus: p.sportsStats?.staminaBonus || 0,
        lastWorkoutAt: p.sportsStats?.lastWorkoutAt || 0,
      };
      store.saveNow();
      broadcastPresence();
      res.json({ player: p, prizeCDF, won, goals });
      return;
    }

    res.status(400).json({ error: 'Unknown stadium action' });
  });

  // ---------------- FOOTBALL PREDICTIONS MOBILE PHONE APP ----------------
  const footballSimCooldowns = new Map<string, number>();

  app.get('/api/football/state', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    store.ensureHousingDefaults(acc.player);
    const { settledCount, updatedPlayerIds } = store.resolveFootballFixtures(false);
    const league = store.ensureFootballLeague();
    if (settledCount > 0) {
      for (const pid of updatedPlayerIds) {
        const targetAcc = store.state.accounts[pid];
        if (targetAcc) {
          sendToPlayer(pid, 'player:sync', {
            player: targetAcc.player,
            notifications: targetAcc.notifications,
          });
        }
      }
      broadcastAll('football:update', league);
    }
    res.json({
      league,
      player: acc.player,
      notifications: acc.notifications,
    });
  });

  app.post('/api/football/predict', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);

    const fixtureId = cleanText(req.body?.fixtureId, 64);
    const pick = cleanText(req.body?.pick, 16) as FootballPickType;
    const rawStake = Number(req.body?.stakeCDF);
    const stakeCDF = Number.isFinite(rawStake) ? Math.floor(rawStake) : 0;

    if (!['home', 'draw', 'away', 'over25'].includes(pick)) {
      res.status(400).json({ error: 'Invalid prediction selection' });
      return;
    }
    if (stakeCDF < MIN_FOOTBALL_STAKE_CDF || stakeCDF > MAX_FOOTBALL_STAKE_CDF) {
      res.status(400).json({
        error: `Virtual stake must be between ${MIN_FOOTBALL_STAKE_CDF.toLocaleString('en-US')} and ${MAX_FOOTBALL_STAKE_CDF.toLocaleString('en-US')} CDF`,
      });
      return;
    }
    if (p.balanceCDF < stakeCDF) {
      res.status(400).json({ error: 'Not enough virtual CDF balance for this prediction' });
      return;
    }

    const league = store.ensureFootballLeague();
    const fixture = league.fixtures.find((f) => f.id === fixtureId);
    if (!fixture) {
      res.status(404).json({ error: 'Fixture not found' });
      return;
    }
    if (fixture.status !== 'scheduled') {
      res.status(400).json({ error: 'This match has already kicked off and finished' });
      return;
    }

    const homeClub = getClubById(fixture.homeClubId);
    const awayClub = getClubById(fixture.awayClubId);
    const odds = fixture.odds[pick];
    const pickLabel =
      pick === 'home'
        ? `${homeClub.name} Win`
        : pick === 'away'
          ? `${awayClub.name} Win`
          : pick === 'draw'
            ? 'Draw (X)'
            : 'Over 2.5 Goals';

    const now = Date.now();
    const potentialPayoutCDF = Math.round(stakeCDF * odds);
    const prediction: FootballPredictionEntry = {
      id: `pred_${now}_${crypto.randomBytes(3).toString('hex')}`,
      fixtureId: fixture.id,
      matchday: fixture.matchday,
      leagueLabel: fixture.leagueLabel,
      homeClubId: fixture.homeClubId,
      awayClubId: fixture.awayClubId,
      homeName: homeClub.name,
      awayName: awayClub.name,
      pick,
      pickLabel,
      odds,
      stakeCDF,
      potentialPayoutCDF,
      status: 'pending',
      payoutCDF: 0,
      placedAt: now,
    };

    p.balanceCDF -= stakeCDF;
    recordWalletTx(p, 'football', 'out', `Football Pick (${pickLabel})`, stakeCDF);
    p.footballPredictions = [prediction, ...(p.footballPredictions || [])].slice(0, 60);
    p.footballStats = {
      totalPredictions: (p.footballStats?.totalPredictions || 0) + 1,
      wins: p.footballStats?.wins || 0,
      losses: p.footballStats?.losses || 0,
      totalStakedCDF: (p.footballStats?.totalStakedCDF || 0) + stakeCDF,
      totalWonCDF: p.footballStats?.totalWonCDF || 0,
      currentStreak: p.footballStats?.currentStreak || 0,
    };

    store.saveNow();
    broadcastPresence();
    res.json({
      player: p,
      prediction,
      league,
    });
  });

  app.post('/api/football/simulate', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    store.ensureHousingDefaults(acc.player);
    const now = Date.now();
    const lastSim = footballSimCooldowns.get(acc.player.id) || 0;
    if (now - lastSim < 2_500) {
      res.status(429).json({ error: 'Matchday simulation is wrapping up — wait a moment!' });
      return;
    }
    footballSimCooldowns.set(acc.player.id, now);

    const { settledCount, updatedPlayerIds } = store.resolveFootballFixtures(true, now);
    const league = store.ensureFootballLeague(now);

    for (const pid of updatedPlayerIds) {
      const targetAcc = store.state.accounts[pid];
      if (targetAcc) {
        sendToPlayer(pid, 'player:sync', {
          player: targetAcc.player,
          notifications: targetAcc.notifications,
        });
      }
    }
    broadcastAll('football:update', league);
    broadcastPresence();

    res.json({
      settledCount,
      league,
      player: acc.player,
      notifications: acc.notifications,
    });
  });

  // ---------------- COMPLETE SMARTPHONE APPS SUITE ----------------
  const PHONE_RESTAURANT_MENU = [
    {
      id: 'fd_pondu_royal',
      restaurantName: 'Mama Makemba Kitchen',
      itemName: 'Fufu & Pondu Saka-Saka Royal',
      emoji: '🍲',
      priceCDF: 9_500,
      energyGain: 34,
      hungerGain: 72,
      etaMs: 10_000,
    },
    {
      id: 'fd_brochette_plate',
      restaurantName: 'Chez Ntemba Grill',
      itemName: 'Kinshasa Beef Brochettes & Makemba',
      emoji: '🍢',
      priceCDF: 13_500,
      energyGain: 40,
      hungerGain: 82,
      etaMs: 12_000,
    },
    {
      id: 'fd_liboke_fish',
      restaurantName: 'Fleuve Congo Bistro',
      itemName: 'Liboke ya Mbisi & Chikwangue',
      emoji: '🐟',
      priceCDF: 15_000,
      energyGain: 42,
      hungerGain: 86,
      etaMs: 14_000,
    },
    {
      id: 'fd_poulet_mayo',
      restaurantName: 'Matonge Express',
      itemName: 'Poulet Mayo & Alloco Platter',
      emoji: '🍗',
      priceCDF: 14_000,
      energyGain: 38,
      hungerGain: 80,
      etaMs: 11_000,
    },
    {
      id: 'fd_mango_smoothie',
      restaurantName: 'Gombe Fresh Bar',
      itemName: 'Tropical Mango & Tangawisi Combo',
      emoji: '🥭',
      priceCDF: 5_500,
      energyGain: 26,
      hungerGain: 38,
      etaMs: 7_000,
    },
  ];

  const PHONE_NPC_REPLIES: Record<string, { name: string; role: string; replies: string[] }> = {
    mama_solange: {
      name: 'Mama Solange',
      role: 'Family',
      replies: [
        'Mbote mwana na ngai! Did you eat well today? Come home and rest in your bed whenever energy runs low.',
        'I saved fresh saka-saka for you! Stay focused on your work shifts and bills.',
        'Remember to keep some CDF in Rawbank savings for rainy days in Kinshasa!',
      ],
    },
    tonton_koffi: {
      name: 'Tonton Koffi',
      role: 'Mentor & Real Estate',
      replies: [
        'Smart citizens buy a second house and lease it out to earn passive rent every minute!',
        'Want fast wealth? Upgrade your shops to Level 5 and open branches across Lubumbashi and Goma.',
        'Check Congo News and Football Predictions before matchday kicks off!',
      ],
    },
    coach_kabongo: {
      name: 'Coach Kabongo',
      role: 'Stadium & Sports',
      replies: [
        'Hit the Martyrs Stadium gym to boost stamina and collect instant CDF energy gains!',
        'Watch AS Vita Club vs TP Mazembe odds carefully inside Football Predictions.',
        'Consistent training keeps your energy strong for longer delivery and construction shifts!',
      ],
    },
    inspecteur_ilunga: {
      name: 'Inspecteur Ilunga',
      role: '112 Traffic & Safety',
      replies: [
        'Drive safely on Avenue du 30 Juin! Keep speed under the limit past radar cameras to avoid tickets.',
        'Need emergency assistance or roadside towing? Use the 112 Police & Emergency app anytime.',
        'Everything is calm across Gombe and Matonge tonight.',
      ],
    },
    agent_mbemba: {
      name: 'Agent Mbemba',
      role: 'Jobs & Career',
      replies: [
        'Work shifts match your clock schedule—tap Go to Workplace in the Jobs app to take a taxi straight there!',
        'Hospital and Airport shifts pay strong CDF salaries as your job level climbs.',
        'Show up at your assigned building and complete tasks to boost your level!',
      ],
    },
  };

  app.post('/api/phone/photos', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    ensurePhoneDefaults(p);
    const action = cleanText(req.body?.action, 16) || 'save';
    if (action === 'delete') {
      const photoId = cleanText(req.body?.photoId, 64);
      p.phonePhotos = p.phonePhotos!.filter((ph) => ph.id !== photoId);
      store.scheduleSave();
      res.json({ player: p });
      return;
    }
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
    if (
      (!dataUrl.startsWith('data:image/jpeg;base64,') &&
        !dataUrl.startsWith('data:image/png;base64,')) ||
      dataUrl.length > 180_000
    ) {
      res.status(400).json({ error: 'Invalid or oversized photo capture' });
      return;
    }
    const caption = cleanText(req.body?.caption, 80) || `${p.cityId} Snapshot`;
    const photo: PhonePhoto = {
      id: `pic_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      cityId: p.cityId,
      caption,
      dataUrl,
      createdAt: Date.now(),
    };
    p.phonePhotos!.unshift(photo);
    if (p.phonePhotos!.length > 18) p.phonePhotos!.length = 18;
    p.reputation += 1;
    store.saveNow();
    res.json({ player: p, photo });
  });

  app.post('/api/phone/calendar', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    ensurePhoneDefaults(p);
    const action = cleanText(req.body?.action, 16) || 'add';
    if (action === 'delete') {
      const appointmentId = cleanText(req.body?.appointmentId, 64);
      p.calendarAppointments = p.calendarAppointments!.filter((a) => a.id !== appointmentId);
      store.scheduleSave();
      res.json({ player: p });
      return;
    }
    const title = cleanText(req.body?.title, 60);
    if (!title) {
      res.status(400).json({ error: 'Enter an appointment title' });
      return;
    }
    const dateLabel =
      cleanText(req.body?.dateLabel || req.body?.dateKey, 20) ||
      getClientCalendarInfo('kinshasa').dateKey;
    const timeLabel = cleanText(req.body?.timeLabel, 10) || '12:00';
    const rawCat = cleanText(req.body?.category, 16);
    const category: CalendarAppointment['category'] =
      rawCat === 'work' || rawCat === 'social' ? rawCat : 'personal';
    const appt: CalendarAppointment = {
      id: `cal_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      title,
      dateLabel,
      timeLabel,
      category,
      createdAt: Date.now(),
    };
    p.calendarAppointments!.unshift(appt);
    if (p.calendarAppointments!.length > 30) p.calendarAppointments!.length = 30;
    store.saveNow();
    res.json({ player: p, appointment: appt });
  });

  app.post('/api/phone/food-delivery', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    ensurePhoneDefaults(p);
    store.ensureHousingDefaults(p);
    const menuId = cleanText(req.body?.menuId, 40);
    const qty = Math.max(1, Math.min(5, positiveInt(req.body?.quantity) || 1));
    const meal = PHONE_RESTAURANT_MENU.find((m) => m.id === menuId);
    if (!meal) {
      res.status(404).json({ error: 'Dish not found on restaurant menu' });
      return;
    }
    const totalCDF = Math.round(meal.priceCDF * qty * store.state.world.priceMultiplier);
    if (p.balanceCDF < totalCDF) {
      res.status(400).json({ error: `Need ${totalCDF.toLocaleString('en-US')} CDF for delivery` });
      return;
    }
    const now = Date.now();
    p.balanceCDF -= totalCDF;
    recordWalletTx(p, 'food', 'out', `${meal.restaurantName} (${qty}x)`, totalCDF);
    const order: FoodDeliveryOrder = {
      id: `fd_${now.toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      restaurantName: meal.restaurantName,
      itemId: meal.id,
      itemTitleKey: qty > 1 ? `${qty}x ${meal.itemName}` : meal.itemName,
      emoji: meal.emoji,
      totalCDF,
      energyGain: meal.energyGain * qty,
      hungerGain: meal.hungerGain * qty,
      status: 'delivering',
      orderedAt: now,
      etaAt: now + meal.etaMs,
    };
    p.foodOrders!.unshift(order);
    if (p.foodOrders!.length > 20) p.foodOrders!.length = 20;
    store.pushNotification(
      p.id,
      '🛵',
      'phone.notif_food_title',
      'phone.notif_food_body',
      { restaurant: meal.restaurantName, item: meal.itemName },
    );
    store.saveNow();
    res.json({ player: p, order, notifications: acc.notifications });
  });

  app.post('/api/phone/food-delivery/claim', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    ensurePhoneDefaults(p);
    const orderId = cleanText(req.body?.orderId, 64);
    const order = p.foodOrders!.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Delivery order not found' });
      return;
    }
    if (order.status === 'claimed') {
      res.status(400).json({ error: 'Meal already delivered & enjoyed' });
      return;
    }
    if (Date.now() < order.etaAt) {
      const waitSec = Math.ceil((order.etaAt - Date.now()) / 1000);
      res.status(400).json({ error: `Courier is arriving at your house in ${waitSec}s` });
      return;
    }
    order.status = 'claimed';
    p.energy = Math.min(100, p.energy + order.energyGain);
    p.hunger = Math.min(100, p.hunger + order.hungerGain);
    p.reputation += 2;
    store.saveNow();
    res.json({ player: p, order });
  });

  app.post('/api/phone/npc-message', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    ensurePhoneDefaults(p);
    const npcId = cleanText(req.body?.npcId, 40);
    const text = cleanText(req.body?.text, 220);
    const npc = PHONE_NPC_REPLIES[npcId];
    if (!npc || !text) {
      res.status(400).json({ error: 'Select a contact and enter a message' });
      return;
    }
    const now = Date.now();
    const playerMsg: NpcMessageEntry = {
      id: `nmsg_${now.toString(36)}_p`,
      npcId,
      from: 'player',
      text,
      createdAt: now,
    };
    const replyPool = npc.replies;
    const replyText = replyPool[(p.npcMessages!.length + Math.floor(Math.random() * replyPool.length)) % replyPool.length];
    const npcReply: NpcMessageEntry = {
      id: `nmsg_${(now + 1).toString(36)}_n`,
      npcId,
      from: 'npc',
      text: replyText,
      createdAt: now + 1,
    };
    p.npcMessages!.push(playerMsg, npcReply);
    if (p.npcMessages!.length > 80) {
      p.npcMessages = p.npcMessages!.slice(-80);
    }
    store.scheduleSave();
    res.json({ player: p, messages: [playerMsg, npcReply] });
  });

  app.post('/api/phone/emergency', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    ensurePhoneDefaults(p);
    const service = cleanText(req.body?.service, 20) as EmergencyReport['service'];
    const note = cleanText(req.body?.note, 140) || 'Citizen 112 request';
    if (service !== 'police' && service !== 'ambulance' && service !== 'roadside') {
      res.status(400).json({ error: 'Unknown emergency service' });
      return;
    }
    let feeCDF = 0;
    let outcome = '';
    if (service === 'police') {
      outcome = 'Kinshasa 112 Patrol logged your report and increased district patrols.';
      p.reputation += 2;
    } else if (service === 'ambulance') {
      feeCDF = p.balanceCDF >= 5_000 ? 5_000 : 0;
      if (feeCDF > 0) {
        p.balanceCDF -= feeCDF;
        recordWalletTx(p, 'emergency', 'out', '112 Medical Response', feeCDF);
      }
      p.energy = Math.min(100, Math.max(p.energy + 45, 75));
      p.hunger = Math.min(100, p.hunger + 15);
      outcome =
        feeCDF > 0
          ? 'Paramedics treated you on scene (+45% Energy, 5,000 CDF fee).'
          : 'Emergency clinic treated you free of charge (+45% Energy).';
    } else {
      const veh = p.vehicles.find((v) => v.id === p.activeVehicleId) || p.vehicles[0];
      if (!veh) {
        res.status(400).json({ error: 'No owned vehicle requires roadside recovery' });
        return;
      }
      feeCDF = p.balanceCDF >= 4_000 ? 4_000 : 0;
      if (feeCDF > 0) {
        p.balanceCDF -= feeCDF;
        recordWalletTx(p, 'emergency', 'out', '112 Roadside Tow & Repair', feeCDF);
      }
      veh.condition = 100;
      veh.fuel = Math.min(100, veh.fuel + 45);
      outcome = `Roadside crew repaired ${veh.customName} (100% Condition, +45% Fuel).`;
    }
    const report: EmergencyReport = {
      id: `em_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      service,
      cityId: p.cityId,
      note,
      outcome,
      feeCDF,
      createdAt: Date.now(),
    };
    p.emergencyReports!.unshift(report);
    if (p.emergencyReports!.length > 25) p.emergencyReports!.length = 25;
    store.pushNotification(
      p.id,
      service === 'police' ? '🚓' : service === 'ambulance' ? '🚑' : '🧰',
      'phone.notif_emergency_title',
      'phone.notif_emergency_body',
      { outcome },
    );
    store.saveNow();
    res.json({ player: p, report, notifications: acc.notifications });
  });

  // ---------------- CONGO GAMES SMARTPHONE APP (WHOT, LUDO, DICE, PENALTY) ----------------
  const MIN_ARCADE_STAKE = 500;
  const MAX_ARCADE_STAKE = 250_000;
  const activeArcadeSessions = new Map<
    string,
    {
      id: string;
      playerId: string;
      gameType: 'whot' | 'ludo';
      stakeCDF: number;
      createdAt: number;
      settled: boolean;
    }
  >();

  const arcadeLabel = (g: ArcadeGameType): string => {
    if (g === 'whot') return 'Whot!';
    if (g === 'ludo') return 'Ludo';
    if (g === 'dice') return 'Matonge Dice 7';
    return 'Stadium Penalty';
  };

  app.post('/api/games/start', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    if (!acc) {
      res.status(401).json({ error: 'Account not found' });
      return;
    }
    const p = acc.player;
    ensureArcadeDefaults(p);

    const gameType = cleanText(req.body?.gameType, 16);
    if (gameType !== 'whot' && gameType !== 'ludo') {
      res.status(400).json({ error: 'Unsupported table game' });
      return;
    }
    const rawStake = Number(req.body?.stakeCDF);
    const stakeCDF = Number.isFinite(rawStake) ? Math.floor(rawStake) : 0;
    if (stakeCDF < MIN_ARCADE_STAKE || stakeCDF > MAX_ARCADE_STAKE) {
      res.status(400).json({ error: `Virtual bet must be between ${MIN_ARCADE_STAKE} and ${MAX_ARCADE_STAKE} CDF` });
      return;
    }
    if (p.balanceCDF < stakeCDF) {
      res.status(400).json({ error: 'Not enough virtual CDF coins for this bet' });
      return;
    }

    // Prune stale sessions older than 2 hours
    const now = Date.now();
    for (const [sid, s] of activeArcadeSessions.entries()) {
      if (s.settled || now - s.createdAt > 2 * 60 * 60 * 1000) {
        activeArcadeSessions.delete(sid);
      }
    }

    p.balanceCDF -= stakeCDF;
    recordWalletTx(p, 'arcade', 'out', `Congo Games: ${arcadeLabel(gameType)} Bet`, stakeCDF);

    const sessionId = `gms_${now.toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    activeArcadeSessions.set(sessionId, {
      id: sessionId,
      playerId: p.id,
      gameType,
      stakeCDF,
      createdAt: now,
      settled: false,
    });

    store.saveNow();
    broadcastPresence();
    res.json({ sessionId, gameType, stakeCDF, player: p, notifications: acc.notifications });
  });

  app.post('/api/games/settle', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    if (!acc) {
      res.status(401).json({ error: 'Account not found' });
      return;
    }
    const p = acc.player;
    ensureArcadeDefaults(p);

    const sessionId = cleanText(req.body?.sessionId, 64);
    const result = cleanText(req.body?.result, 16);
    const summary = cleanText(req.body?.summary, 96) || 'Match finished';

    if (result !== 'win' && result !== 'loss' && result !== 'forfeit') {
      res.status(400).json({ error: 'Invalid match outcome' });
      return;
    }
    const session = activeArcadeSessions.get(sessionId);
    if (!session || session.playerId !== p.id) {
      res.status(404).json({ error: 'Match session not found' });
      return;
    }
    if (session.settled) {
      res.status(409).json({ error: 'Match already settled' });
      return;
    }
    session.settled = true;
    activeArcadeSessions.delete(sessionId);

    let payoutCDF = 0;
    if (result === 'win') {
      payoutCDF = Math.round(session.stakeCDF * 1.9);
      p.balanceCDF += payoutCDF;
      p.totalEarnedCDF += payoutCDF;
      p.reputation += 3;
      recordWalletTx(p, 'arcade', 'in', `Congo Games: ${arcadeLabel(session.gameType)} Win`, payoutCDF);
      store.pushNotification(
        p.id,
        session.gameType === 'whot' ? '🃏' : '🎲',
        'phone.notif_arcade_title',
        'phone.notif_arcade_body',
        { amount: payoutCDF, game: arcadeLabel(session.gameType) },
      );
    }

    const record = recordArcadeMatch(p, session.gameType, session.stakeCDF, payoutCDF, result, summary);
    store.saveNow();
    broadcastPresence();
    res.json({
      player: p,
      record,
      payoutCDF,
      notifications: acc.notifications,
    });
  });

  app.post('/api/games/dice', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    if (!acc) {
      res.status(401).json({ error: 'Account not found' });
      return;
    }
    const p = acc.player;
    ensureArcadeDefaults(p);

    const pick = cleanText(req.body?.pick, 16);
    if (pick !== 'under' && pick !== 'seven' && pick !== 'over') {
      res.status(400).json({ error: 'Choose Under 7, Lucky 7, or Over 7' });
      return;
    }
    const rawStake = Number(req.body?.stakeCDF);
    const stakeCDF = Number.isFinite(rawStake) ? Math.floor(rawStake) : 0;
    if (stakeCDF < MIN_ARCADE_STAKE || stakeCDF > MAX_ARCADE_STAKE) {
      res.status(400).json({ error: `Virtual bet must be between ${MIN_ARCADE_STAKE} and ${MAX_ARCADE_STAKE} CDF` });
      return;
    }
    if (p.balanceCDF < stakeCDF) {
      res.status(400).json({ error: 'Not enough virtual CDF coins for this bet' });
      return;
    }

    p.balanceCDF -= stakeCDF;
    recordWalletTx(p, 'arcade', 'out', 'Congo Games: Matonge Dice 7 Bet', stakeCDF);

    const die1 = crypto.randomInt(1, 7);
    const die2 = crypto.randomInt(1, 7);
    const total = die1 + die2;
    const won =
      (pick === 'under' && total < 7) ||
      (pick === 'seven' && total === 7) ||
      (pick === 'over' && total > 7);

    const multiplier = pick === 'seven' ? 4.5 : 1.9;
    const payoutCDF = won ? Math.round(stakeCDF * multiplier) : 0;

    if (won && payoutCDF > 0) {
      p.balanceCDF += payoutCDF;
      p.totalEarnedCDF += payoutCDF;
      p.reputation += 2;
      recordWalletTx(p, 'arcade', 'in', 'Congo Games: Matonge Dice 7 Win', payoutCDF);
      store.pushNotification(
        p.id,
        '🎯',
        'phone.notif_arcade_title',
        'phone.notif_arcade_body',
        { amount: payoutCDF, game: 'Matonge Dice 7' },
      );
    }

    const summary = `Rolled ${die1} + ${die2} = ${total} (${pick.toUpperCase()})`;
    const record = recordArcadeMatch(p, 'dice', stakeCDF, payoutCDF, won ? 'win' : 'loss', summary);
    store.saveNow();
    broadcastPresence();
    res.json({
      player: p,
      die1,
      die2,
      total,
      won,
      payoutCDF,
      record,
      notifications: acc.notifications,
    });
  });

  app.post('/api/games/penalty', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    if (!acc) {
      res.status(401).json({ error: 'Account not found' });
      return;
    }
    const p = acc.player;
    ensureArcadeDefaults(p);

    const rawDirs = Array.isArray(req.body?.directions) ? req.body.directions : [];
    const directions = rawDirs
      .slice(0, 3)
      .map((d: unknown) => cleanText(d, 10))
      .filter((d: string) => d === 'left' || d === 'center' || d === 'right');

    if (directions.length !== 3) {
      res.status(400).json({ error: 'Pick 3 penalty shot directions' });
      return;
    }
    const rawStake = Number(req.body?.stakeCDF);
    const stakeCDF = Number.isFinite(rawStake) ? Math.floor(rawStake) : 0;
    if (stakeCDF < MIN_ARCADE_STAKE || stakeCDF > MAX_ARCADE_STAKE) {
      res.status(400).json({ error: `Virtual bet must be between ${MIN_ARCADE_STAKE} and ${MAX_ARCADE_STAKE} CDF` });
      return;
    }
    if (p.balanceCDF < stakeCDF) {
      res.status(400).json({ error: 'Not enough virtual CDF coins for this bet' });
      return;
    }

    p.balanceCDF -= stakeCDF;
    recordWalletTx(p, 'arcade', 'out', 'Congo Games: Stadium Penalty Bet', stakeCDF);

    const choices: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
    const kicks = directions.map((shot: 'left' | 'center' | 'right') => {
      const keeper = choices[crypto.randomInt(0, 3)];
      const scored = shot !== keeper;
      return { shot, keeper, scored };
    });

    const goals = kicks.filter((k: { scored: boolean }) => k.scored).length;
    const won = goals >= 2;
    const multiplier = goals === 3 ? 2.6 : goals === 2 ? 1.85 : 0;
    const payoutCDF = won ? Math.round(stakeCDF * multiplier) : 0;

    if (won && payoutCDF > 0) {
      p.balanceCDF += payoutCDF;
      p.totalEarnedCDF += payoutCDF;
      p.reputation += 2;
      recordWalletTx(p, 'arcade', 'in', 'Congo Games: Stadium Penalty Win', payoutCDF);
      store.pushNotification(
        p.id,
        '🥅',
        'phone.notif_arcade_title',
        'phone.notif_arcade_body',
        { amount: payoutCDF, game: 'Stadium Penalty' },
      );
    }

    const summary = `Scored ${goals}/3 penalties`;
    const record = recordArcadeMatch(p, 'penalty', stakeCDF, payoutCDF, won ? 'win' : 'loss', summary);
    store.saveNow();
    broadcastPresence();
    res.json({
      player: p,
      kicks,
      goals,
      won,
      payoutCDF,
      record,
      notifications: acc.notifications,
    });
  });

  // ---------------- CONGO RIVER MARINA & ISLAND RESORT ----------------
  const resortCooldowns = new Map<string, number>();

  app.post('/api/marina/action', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const action = cleanText(req.body?.action, 24);
    const now = Date.now();
    if (action === 'relax') {
      const last = resortCooldowns.get(p.id) || 0;
      if (now - last < 10_000) {
        res.status(429).json({ error: 'Enjoying the river breeze — try again shortly.' });
        return;
      }
      resortCooldowns.set(p.id, now);
      p.energy = Math.min(100, p.energy + 35);
      p.reputation += 5;
      store.scheduleSave();
      res.json({ player: p });
      return;
    }
    if (action === 'drinks') {
      const cost = Math.round(6_000 * getEffectiveShopPriceMultiplier());
      if (p.balanceCDF < cost) {
        res.status(400).json({ error: `Need ${cost.toLocaleString()} CDF for sunset island drinks` });
        return;
      }
      p.balanceCDF -= cost;
      p.energy = 100;
      p.hunger = Math.min(100, p.hunger + 35);
      p.reputation += 6;
      store.scheduleSave();
      res.json({ player: p, costCDF: cost });
      return;
    }
    res.status(400).json({ error: 'Unknown marina action' });
  });

  // ---------------- PLAYER-TO-PLAYER TRADING ----------------
  app.get('/api/trades', requireAuth, (req: AuthedRequest, res) => {
    const pid = req.playerId!;
    const trades = (store.state.trades || [])
      .filter((t) => t.fromId === pid || t.toId === pid)
      .slice(-40)
      .reverse();
    res.json({ trades });
  });

  app.post('/api/trades/create', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const targetId = cleanText(req.body?.targetId, 40);
    const targetAcc = store.state.accounts[targetId];
    if (!targetAcc || targetId === p.id) {
      res.status(404).json({ error: 'Recipient citizen not found' });
      return;
    }

    const rawOfferCdf = positiveInt(req.body?.offerCdf);
    const rawRequestCdf = positiveInt(req.body?.requestCdf);
    const offerCdf = Number.isSafeInteger(rawOfferCdf) ? rawOfferCdf : 0;
    const requestCdf = Number.isSafeInteger(rawRequestCdf) ? rawRequestCdf : 0;
    const itemId = cleanText(req.body?.offerItemId, 40);
    const vehicleId = cleanText(req.body?.offerVehicleId, 40);

    if (offerCdf > p.balanceCDF) {
      res.status(400).json({ error: 'Insufficient CDF for trade offer' });
      return;
    }

    const items: InventoryItem[] = [];
    if (itemId) {
      const invItem = p.inventory.find((i) => i.itemId === itemId && i.quantity >= 1);
      if (!invItem) {
        res.status(400).json({ error: 'Selected item not in your bag' });
        return;
      }
      items.push({ itemId, quantity: 1 });
    }

    const vehicleIds: string[] = [];
    if (vehicleId) {
      if (!p.vehicles.some((v) => v.id === vehicleId)) {
        res.status(400).json({ error: 'Selected vehicle not owned by you' });
        return;
      }
      vehicleIds.push(vehicleId);
    }

    if (offerCdf === 0 && items.length === 0 && vehicleIds.length === 0 && requestCdf === 0) {
      res.status(400).json({ error: 'Include CDF, an item, or a vehicle in your trade' });
      return;
    }

    const trade: TradeOffer = {
      id: `trd_${crypto.randomUUID().slice(0, 8)}`,
      fromId: p.id,
      fromName: p.character.name || p.username,
      toId: targetAcc.player.id,
      toName: targetAcc.player.character.name || targetAcc.player.username,
      offer: { cdf: offerCdf, items, vehicleIds },
      request: { cdf: requestCdf },
      status: 'pending',
      createdAt: Date.now(),
    };
    if (!store.state.trades) store.state.trades = [];
    store.state.trades.push(trade);
    if (store.state.trades.length > 150) {
      store.state.trades = store.state.trades.slice(-150);
    }
    store.pushNotification(
      targetId,
      '🤝',
      'trade.title',
      'trade.sent_toast',
      { name: p.character.name || p.username },
    );
    store.saveNow();
    sendToPlayer(targetId, 'trade:update', trade);
    sendToPlayer(p.id, 'trade:update', trade);
    res.json({ trade });
  });

  app.post('/api/trades/respond', requireAuth, (req: AuthedRequest, res) => {
    const pid = req.playerId!;
    const tradeId = cleanText(req.body?.tradeId, 40);
    const decision = cleanText(req.body?.decision, 16);
    const trade = (store.state.trades || []).find((t) => t.id === tradeId);
    if (!trade || trade.status !== 'pending') {
      res.status(404).json({ error: 'Trade offer is no longer active' });
      return;
    }

    if (decision === 'cancel') {
      if (trade.fromId !== pid) {
        res.status(403).json({ error: 'Only the sender can cancel this trade' });
        return;
      }
      trade.status = 'cancelled';
      store.saveNow();
      sendToPlayer(trade.toId, 'trade:update', trade);
      sendToPlayer(trade.fromId, 'trade:update', trade);
      res.json({ trade, player: store.state.accounts[pid].player });
      return;
    }

    if (decision === 'decline') {
      if (trade.toId !== pid) {
        res.status(403).json({ error: 'Only the recipient can decline this trade' });
        return;
      }
      trade.status = 'declined';
      store.saveNow();
      sendToPlayer(trade.fromId, 'trade:update', trade);
      sendToPlayer(trade.toId, 'trade:update', trade);
      res.json({ trade, player: store.state.accounts[pid].player });
      return;
    }

    if (decision !== 'accept' || trade.toId !== pid) {
      res.status(403).json({ error: 'Invalid trade response' });
      return;
    }

    const fromAcc = store.state.accounts[trade.fromId];
    const toAcc = store.state.accounts[trade.toId];
    if (!fromAcc || !toAcc) {
      trade.status = 'cancelled';
      store.saveNow();
      res.status(404).json({ error: 'Trader account no longer available' });
      return;
    }
    const sender = fromAcc.player;
    const recipient = toAcc.player;

    // Atomic verification BEFORE swapping any assets
    if (sender.balanceCDF < trade.offer.cdf) {
      res.status(400).json({ error: 'Sender no longer has enough CDF' });
      return;
    }
    if (recipient.balanceCDF < trade.request.cdf) {
      res.status(400).json({ error: 'You do not have enough CDF to accept this trade' });
      return;
    }
    for (const item of trade.offer.items) {
      const inv = sender.inventory.find((i) => i.itemId === item.itemId);
      if (!inv || inv.quantity < item.quantity) {
        res.status(400).json({ error: 'Sender no longer holds the offered item' });
        return;
      }
    }
    for (const vid of trade.offer.vehicleIds) {
      if (!sender.vehicles.some((v) => v.id === vid)) {
        res.status(400).json({ error: 'Sender no longer owns the offered vehicle' });
        return;
      }
    }

    // Perform atomic swap
    sender.balanceCDF -= trade.offer.cdf;
    recipient.balanceCDF += trade.offer.cdf;

    recipient.balanceCDF -= trade.request.cdf;
    sender.balanceCDF += trade.request.cdf;

    for (const item of trade.offer.items) {
      const sInv = sender.inventory.find((i) => i.itemId === item.itemId)!;
      sInv.quantity -= item.quantity;
      const rInv = recipient.inventory.find((i) => i.itemId === item.itemId);
      if (rInv) rInv.quantity += item.quantity;
      else recipient.inventory.push({ itemId: item.itemId, quantity: item.quantity });
    }
    sender.inventory = sender.inventory.filter((i) => i.quantity > 0);

    for (const vid of trade.offer.vehicleIds) {
      const idx = sender.vehicles.findIndex((v) => v.id === vid);
      if (idx >= 0) {
        const [veh] = sender.vehicles.splice(idx, 1);
        if (sender.activeVehicleId === vid) sender.activeVehicleId = null;
        veh.cityId = recipient.cityId;
        recipient.vehicles.push(veh);
      }
    }

    sender.reputation += 3;
    recipient.reputation += 3;
    trade.status = 'accepted';
    store.saveNow();

    sendToPlayer(sender.id, 'player:sync', { player: sender, notifications: fromAcc.notifications });
    sendToPlayer(sender.id, 'trade:update', trade);
    sendToPlayer(recipient.id, 'trade:update', trade);
    broadcastPresence();
    res.json({ trade, player: recipient });
  });

  // ---------------- LIVE HOUSE PARTY INVITES ----------------
  app.post('/api/party/invite', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    store.ensureHousingDefaults(p);
    const propId = cleanText(req.body?.propertyId, 48) || p.housing.activePropertyId || '';
    const hasHome =
      Boolean(propId) &&
      (p.housing.ownedPropertyIds.includes(propId) || p.housing.rentedPropertyId === propId);
    if (!hasHome) {
      res.status(403).json({ error: 'Own or rent a house first to invite guests!' });
      return;
    }
    const propDef = PROPERTIES.find((x) => x.id === propId);
    const now = Date.now();
    const invite: HousePartyInvite = {
      id: `pinv_${crypto.randomUUID().slice(0, 8)}`,
      hostId: p.id,
      hostName: p.character.name || p.username,
      hostCityId: p.cityId,
      propertyId: propId,
      propertyTitleKey: propDef?.titleKey || 'house.small_room.title',
      createdAt: now,
      expiresAt: now + 15 * 60_000,
    };
    if (!store.state.partyInvites) store.state.partyInvites = [];
    store.state.partyInvites.push(invite);

    let sentCount = 0;
    for (const [targetId] of onlineSockets.entries()) {
      if (targetId === p.id) continue;
      sendToPlayer(targetId, 'party:invite', invite);
      sentCount += 1;
    }
    for (const fid of p.friends) {
      if (!onlineSockets.has(fid)) {
        store.pushNotification(
          fid,
          '🎉',
          'party.incoming_title',
          'party.incoming_body',
          { host: invite.hostName, house: propId },
        );
      }
    }
    store.scheduleSave();
    res.json({ invite, sentCount });
  });

  app.post('/api/party/join-invite', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const inviteId = cleanText(req.body?.inviteId, 40);
    const invite = (store.state.partyInvites || []).find(
      (i) => i.id === inviteId && i.expiresAt > Date.now(),
    );
    if (!invite) {
      res.status(404).json({ error: 'House party invite expired or ended' });
      return;
    }
    const hostAcc = store.state.accounts[invite.hostId];
    if (!hostAcc) {
      res.status(404).json({ error: 'Host player not found' });
      return;
    }
    store.ensureHousingDefaults(hostAcc.player);
    const customDesign =
      hostAcc.player.housing.customDesigns?.[invite.propertyId] ||
      createDefaultHouseDesign(invite.propertyId, hostAcc.player.housing);

    p.cityId = invite.hostCityId;
    p.reputation += 2;
    store.scheduleSave();
    broadcastPresence();
    res.json({
      player: p,
      invite,
      customDesign,
    });
  });

  // ---------------- POLICE PATROLS ----------------
  const policeTicketCooldowns = new Map<string, number>();

  app.post('/api/police/speeding', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const now = Date.now();
    const last = policeTicketCooldowns.get(p.id) || 0;
    if (now - last < 20_000) {
      res.json({ player: p, fineCDF: 0 });
      return;
    }
    policeTicketCooldowns.set(p.id, now);
    const fineCDF = Math.min(p.balanceCDF, 5_000);
    p.balanceCDF -= fineCDF;
    store.scheduleSave();
    res.json({ player: p, fineCDF });
  });

  // ---------------- CONGO GIST SOCIAL MEDIA ----------------
  const VALID_GIST_CATS: Exclude<GistCategory, 'all'>[] = [
    'street',
    'music',
    'sports',
    'hustle',
    'love',
    'city_watch',
  ];
  const VALID_GIST_REACTIONS: GistReactionKey[] = ['fire', 'laugh', 'love', 'shock'];

  function extractHashtags(text: string): string[] {
    const matches = text.match(/#[A-Za-z0-9_À-ÿ]{2,28}/g) || [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of matches) {
      const tag = raw.slice(1);
      const lower = tag.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        out.push(tag);
      }
      if (out.length >= 6) break;
    }
    return out;
  }

  app.get('/api/gist/public', (_req, res) => {
    const onlineSet = getOnlineIds();
    const profiles = Object.values(store.state.accounts).map((acc) =>
      store.toPublicSummary(acc.player, onlineSet),
    );
    res.json({
      gists: store.state.gists.slice(0, 120),
      profiles,
    });
  });

  app.get('/api/gist/feed', requireAuth, (_req, res) => {
    const onlineSet = getOnlineIds();
    const profiles = Object.values(store.state.accounts).map((acc) =>
      store.toPublicSummary(acc.player, onlineSet),
    );
    res.json({
      gists: store.state.gists.slice(0, 150),
      profiles,
    });
  });

  app.post('/api/gist/create', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const text = cleanText(req.body?.text, 420);
    if (text.length < 2) {
      res.status(400).json({ error: 'Write at least 2 characters to post a gist.' });
      return;
    }

    const rawCat = cleanText(req.body?.category, 20) as Exclude<GistCategory, 'all'>;
    const category = VALID_GIST_CATS.includes(rawCat) ? rawCat : 'street';
    const rawCity = cleanText(req.body?.cityId, 24);
    const cityId: CityId = isValidCity(rawCity) ? rawCity : p.cityId;
    const vibe = cleanText(req.body?.vibe, 30) || undefined;

    let imageDataUrl: string | undefined;
    if (typeof req.body?.imageDataUrl === 'string') {
      const img = req.body.imageDataUrl.trim();
      if (
        img.length > 0 &&
        img.length <= 280_000 &&
        /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img)
      ) {
        imageDataUrl = img;
      }
    }

    let poll: GistPost['poll'] | undefined;
    if (req.body?.poll && typeof req.body.poll === 'object') {
      const q = cleanText(req.body.poll.question, 140);
      const rawOpts = Array.isArray(req.body.poll.options) ? req.body.poll.options : [];
      const cleanOpts = rawOpts
        .map((o: unknown) => cleanText(o, 60))
        .filter((o: string) => o.length > 0)
        .slice(0, 4);
      if (q.length >= 3 && cleanOpts.length >= 2) {
        poll = {
          question: q,
          options: cleanOpts.map((optText: string, idx: number) => ({
            id: `opt_${Date.now()}_${idx}`,
            text: optText,
            voterIds: [],
          })),
        };
      }
    }

    const gist: GistPost = {
      id: `gist_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      authorId: p.id,
      authorName: p.character.name || p.username,
      authorUsername: p.username,
      authorCharacter: p.character,
      authorVerified: p.role === 'admin' || p.reputation >= 40,
      cityId,
      category,
      vibe,
      text,
      hashtags: extractHashtags(text),
      imageDataUrl,
      poll,
      reactions: { fire: [], laugh: [], love: [], shock: [] },
      repostedBy: [],
      replies: [],
      createdAt: Date.now(),
    };

    store.state.gists.unshift(gist);
    if (store.state.gists.length > 250) {
      store.state.gists.length = 250;
    }
    p.reputation += 1;
    store.scheduleSave();
    broadcastAll('gist:created', gist);
    res.json({ gist, player: p });
  });

  app.post('/api/gist/react', requireAuth, (req: AuthedRequest, res) => {
    const gistId = cleanText(req.body?.gistId, 48);
    const key = cleanText(req.body?.reaction, 16) as GistReactionKey;
    if (!VALID_GIST_REACTIONS.includes(key)) {
      res.status(400).json({ error: 'Invalid reaction' });
      return;
    }
    const gist = store.state.gists.find((g) => g.id === gistId);
    if (!gist) {
      res.status(404).json({ error: 'Gist not found' });
      return;
    }
    const pid = req.playerId!;
    const list = gist.reactions[key] || [];
    const idx = list.indexOf(pid);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(pid);
    }
    gist.reactions[key] = list;
    store.scheduleSave();
    broadcastAll('gist:updated', gist);
    res.json({ gist });
  });

  app.post('/api/gist/reply', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const gistId = cleanText(req.body?.gistId, 48);
    const text = cleanText(req.body?.text, 280);
    if (text.length < 1) {
      res.status(400).json({ error: 'Reply cannot be empty' });
      return;
    }
    const gist = store.state.gists.find((g) => g.id === gistId);
    if (!gist) {
      res.status(404).json({ error: 'Gist not found' });
      return;
    }

    gist.replies.push({
      id: `rep_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      authorId: p.id,
      authorName: p.character.name || p.username,
      authorUsername: p.username,
      authorCharacter: p.character,
      cityId: p.cityId,
      text,
      likedBy: [],
      createdAt: Date.now(),
    });
    if (gist.replies.length > 80) {
      gist.replies = gist.replies.slice(-80);
    }

    if (gist.authorId !== p.id && store.state.accounts[gist.authorId]) {
      const targetAcc = store.state.accounts[gist.authorId];
      sendToPlayer(gist.authorId, 'player:sync', {
        player: targetAcc.player,
        notifications: targetAcc.notifications,
      });
    }

    store.scheduleSave();
    broadcastAll('gist:updated', gist);
    res.json({ gist });
  });

  app.post('/api/gist/reply-like', requireAuth, (req: AuthedRequest, res) => {
    const gistId = cleanText(req.body?.gistId, 48);
    const replyId = cleanText(req.body?.replyId, 48);
    const gist = store.state.gists.find((g) => g.id === gistId);
    if (!gist) {
      res.status(404).json({ error: 'Gist not found' });
      return;
    }
    const reply = gist.replies.find((r) => r.id === replyId);
    if (!reply) {
      res.status(404).json({ error: 'Reply not found' });
      return;
    }
    const pid = req.playerId!;
    const idx = reply.likedBy.indexOf(pid);
    if (idx >= 0) reply.likedBy.splice(idx, 1);
    else reply.likedBy.push(pid);
    store.scheduleSave();
    broadcastAll('gist:updated', gist);
    res.json({ gist });
  });

  app.post('/api/gist/vote', requireAuth, (req: AuthedRequest, res) => {
    const gistId = cleanText(req.body?.gistId, 48);
    const optionId = cleanText(req.body?.optionId, 48);
    const gist = store.state.gists.find((g) => g.id === gistId);
    if (!gist || !gist.poll) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }
    const pid = req.playerId!;
    const targetOpt = gist.poll.options.find((o) => o.id === optionId);
    if (!targetOpt) {
      res.status(400).json({ error: 'Option not found' });
      return;
    }
    for (const opt of gist.poll.options) {
      opt.voterIds = opt.voterIds.filter((id) => id !== pid);
    }
    targetOpt.voterIds.push(pid);
    store.scheduleSave();
    broadcastAll('gist:updated', gist);
    res.json({ gist });
  });

  app.post('/api/gist/repost', requireAuth, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const p = acc.player;
    const gistId = cleanText(req.body?.gistId, 48);
    const orig = store.state.gists.find((g) => g.id === gistId);
    if (!orig) {
      res.status(404).json({ error: 'Gist not found' });
      return;
    }
    if (orig.repostedBy.includes(p.id)) {
      res.status(400).json({ error: 'You already reposted this gist' });
      return;
    }
    orig.repostedBy.push(p.id);

    const repost: GistPost = {
      id: `gist_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      authorId: p.id,
      authorName: p.character.name || p.username,
      authorUsername: p.username,
      authorCharacter: p.character,
      authorVerified: p.role === 'admin' || p.reputation >= 40,
      cityId: p.cityId,
      category: orig.category,
      vibe: 'Reposted 🔁',
      text: orig.text,
      hashtags: orig.hashtags,
      repostOf: {
        id: orig.id,
        authorName: orig.authorName,
        authorUsername: orig.authorUsername,
        text: orig.text,
        cityId: orig.cityId,
      },
      reactions: { fire: [], laugh: [], love: [], shock: [] },
      repostedBy: [],
      replies: [],
      createdAt: Date.now(),
    };

    store.state.gists.unshift(repost);
    if (store.state.gists.length > 250) {
      store.state.gists.length = 250;
    }
    store.scheduleSave();
    broadcastAll('gist:updated', orig);
    broadcastAll('gist:created', repost);
    res.json({ gist: repost, original: orig });
  });

  app.post('/api/gist/bookmark', requireAuth, (req: AuthedRequest, res) => {
    const p = store.state.accounts[req.playerId!].player;
    const gistId = cleanText(req.body?.gistId, 48);
    if (!p.savedGistIds) p.savedGistIds = [];
    const idx = p.savedGistIds.indexOf(gistId);
    let saved = false;
    if (idx >= 0) {
      p.savedGistIds.splice(idx, 1);
      saved = false;
    } else {
      p.savedGistIds.unshift(gistId);
      if (p.savedGistIds.length > 100) p.savedGistIds.length = 100;
      saved = true;
    }
    store.scheduleSave();
    res.json({ player: p, saved });
  });

  app.post('/api/gist/follow', requireAuth, (req: AuthedRequest, res) => {
    const p = store.state.accounts[req.playerId!].player;
    const targetId = cleanText(req.body?.targetId, 48);
    if (!targetId || targetId === p.id) {
      res.status(400).json({ error: 'Cannot follow yourself' });
      return;
    }
    if (!p.followingIds) p.followingIds = [];
    const idx = p.followingIds.indexOf(targetId);
    let following = false;
    if (idx >= 0) {
      p.followingIds.splice(idx, 1);
      following = false;
    } else {
      p.followingIds.push(targetId);
      following = true;
    }
    store.scheduleSave();
    broadcastPresence();
    res.json({ player: p, following });
  });

  app.post('/api/gist/bio', requireAuth, (req: AuthedRequest, res) => {
    const p = store.state.accounts[req.playerId!].player;
    p.gistBio = cleanText(req.body?.bio, 160);
    store.scheduleSave();
    broadcastPresence();
    res.json({ player: p });
  });

  app.post('/api/gist/delete', requireAuth, (req: AuthedRequest, res) => {
    const p = store.state.accounts[req.playerId!].player;
    const gistId = cleanText(req.body?.gistId, 48);
    const idx = store.state.gists.findIndex((g) => g.id === gistId);
    if (idx < 0) {
      res.status(404).json({ error: 'Gist not found' });
      return;
    }
    const gist = store.state.gists[idx];
    if (gist.authorId !== p.id && p.role !== 'admin') {
      res.status(403).json({ error: 'You can only delete your own gists.' });
      return;
    }
    store.state.gists.splice(idx, 1);
    store.scheduleSave();
    broadcastAll('gist:deleted', { id: gistId });
    res.json({ deletedId: gistId });
  });

  app.post('/api/gist/report', requireAuth, (req: AuthedRequest, res) => {
    const gistId = cleanText(req.body?.gistId, 48);
    const gist = store.state.gists.find((g) => g.id === gistId);
    if (!gist) {
      res.status(404).json({ error: 'Gist not found' });
      return;
    }
    store.state.reports.unshift({
      id: `rep_${Date.now()}`,
      reporterId: req.playerId!,
      targetId: gist.authorId,
      reason: `Congo Gist (${gistId}): ${cleanText(req.body?.reason, 120) || 'Inappropriate content'}`,
      createdAt: Date.now(),
    });
    if (store.state.reports.length > 100) store.state.reports.length = 100;
    store.scheduleSave();
    res.json({ ok: true });
  });

  // ---------------- ADMIN SYSTEM (OWNER-ONLY + SERVER-SIDE AUTH) ----------------
  app.get('/api/admin/status', requireAuth, requireOwner, (req: AuthedRequest, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    res.json({
      unlocked: Boolean(req.isOwner && req.isAdminSession),
      needsClaim: !envPasscode && !store.state.adminClaimHash,
      envPasscodeLocked: Boolean(envPasscode),
      ownerEmail: getOwnerEmail(),
    });
  });

  app.post('/api/admin/claim', requireAuth, requireOwner, (req: AuthedRequest, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      res.status(403).json({ error: 'Server passcode already configured via environment secret.' });
      return;
    }
    if (store.state.adminClaimHash) {
      res.status(409).json({ error: 'Administrator passcode already claimed.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6) {
      res.status(400).json({ error: 'Passcode must be at least 6 characters.' });
      return;
    }
    const { hash, salt } = store.hashPassword(passcode);
    store.state.adminClaimHash = hash;
    store.state.adminClaimSalt = salt;
    const acc = store.state.accounts[req.playerId!];
    acc.player.role = 'admin';
    store.saveNow();

    const adminToken = signToken({ sub: acc.player.id, iat: Date.now(), admin: true });
    setSessionCookie(req, res, adminToken);
    res.json({ token: adminToken, player: acc.player, unlocked: true });
  });

  app.post('/api/admin/verify', requireAuth, requireOwner, (req: AuthedRequest, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    let valid = false;
    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (store.state.adminClaimHash && store.state.adminClaimSalt) {
      valid = store.verifyPassword(passcode, store.state.adminClaimHash, store.state.adminClaimSalt);
    }

    if (!valid) {
      res.status(403).json({ error: 'Invalid administrator passcode' });
      return;
    }
    const acc = store.state.accounts[req.playerId!];
    acc.player.role = 'admin';
    store.saveNow();
    const adminToken = signToken({ sub: acc.player.id, iat: Date.now(), admin: true });
    setSessionCookie(req, res, adminToken);
    res.json({ token: adminToken, player: acc.player, unlocked: true });
  });

  app.post('/api/admin/credentials', requireAuth, requireOwner, requireAdmin, (req: AuthedRequest, res) => {
    const acc = store.state.accounts[req.playerId!];
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const rawNewEmail = typeof req.body?.newEmail === 'string' ? req.body.newEmail.trim().toLowerCase() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const newPasscode = typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';

    if (!currentPassword || !store.verifyPassword(currentPassword, acc.passwordHash, acc.passwordSalt)) {
      res.status(403).json({ error: 'Current account password is incorrect.' });
      return;
    }

    if (!rawNewEmail && !newPassword && !newPasscode) {
      res.status(400).json({ error: 'Enter a new email, password, or admin passcode to update.' });
      return;
    }

    if (rawNewEmail) {
      const normalizedEmail = rawNewEmail.slice(0, 80);
      if (normalizedEmail.length < 5 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        res.status(400).json({ error: 'Please enter a valid admin email address.' });
        return;
      }
      const existingOwner = store.state.emailIndex[normalizedEmail];
      if (existingOwner && existingOwner !== acc.player.id) {
        res.status(409).json({ error: 'That email is already registered to another citizen account.' });
        return;
      }
      const oldEmail = acc.player.email.trim().toLowerCase();
      if (oldEmail && store.state.emailIndex[oldEmail] === acc.player.id) {
        delete store.state.emailIndex[oldEmail];
      }
      acc.player.email = normalizedEmail;
      store.state.emailIndex[normalizedEmail] = acc.player.id;
      store.state.ownerEmail = normalizedEmail;
      acc.player.role = 'admin';
    }

    if (newPassword) {
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'New account password must be 6-128 characters.' });
        return;
      }
      const { hash, salt } = store.hashPassword(newPassword);
      acc.passwordHash = hash;
      acc.passwordSalt = salt;
    }

    if (newPasscode) {
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (envPasscode) {
        res.status(400).json({
          error: 'Dashboard passcode is controlled by the server environment secret.',
        });
        return;
      }
      if (newPasscode.length < 6 || newPasscode.length > 128) {
        res.status(400).json({ error: 'New admin passcode must be 6-128 characters.' });
        return;
      }
      const { hash, salt } = store.hashPassword(newPasscode);
      store.state.adminClaimHash = hash;
      store.state.adminClaimSalt = salt;
    }

    store.saveNow();
    const adminToken = signToken({ sub: acc.player.id, iat: Date.now(), admin: true });
    setSessionCookie(req, res, adminToken);
    res.json({
      ok: true,
      token: adminToken,
      player: acc.player,
      ownerEmail: getOwnerEmail(),
      updated: {
        email: Boolean(rawNewEmail),
        password: Boolean(newPassword),
        passcode: Boolean(newPasscode),
      },
    });
  });

  app.get('/api/admin/overview', requireAuth, requireOwner, requireAdmin, (_req: AuthedRequest, res) => {
    const accounts = Object.values(store.state.accounts).map((a) => a.player);
    const totalMoneyCDF = accounts.reduce(
      (sum, p) => sum + p.balanceCDF + p.bankSavingsCDF,
      0,
    );
    const totalBusinesses = accounts.reduce((sum, p) => sum + p.businesses.length, 0);
    const totalProperties = accounts.reduce(
      (sum, p) => sum + p.housing.ownedPropertyIds.length,
      0,
    );
    const totalVehicles = accounts.reduce((sum, p) => sum + p.vehicles.length, 0);
    res.json({
      players: accounts,
      onlineCount: onlineSockets.size,
      world: store.state.world,
      analytics: {
        totalPlayers: accounts.length,
        totalMoneyCDF,
        totalBusinesses,
        totalProperties,
        totalVehicles,
        totalMessages: store.state.chatMessages.length,
        totalGists: store.state.gists.length,
      },
      ownerEmail: getOwnerEmail(),
      reports: store.state.reports,
      languages: store.getAllLanguages(),
      translationOverrides: store.state.translationOverrides,
    });
  });

  app.post('/api/admin/player-action', requireAuth, requireOwner, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = cleanText(req.body?.targetId, 40);
    const action = cleanText(req.body?.action, 24);
    const targetAcc = store.state.accounts[targetId];
    if (!targetAcc) {
      res.status(404).json({ error: 'Player not found' });
      return;
    }
    if (action === 'grant_50k') {
      targetAcc.player.balanceCDF += 50_000;
    } else if (action === 'deduct_50k') {
      targetAcc.player.balanceCDF = Math.max(0, targetAcc.player.balanceCDF - 50_000);
    } else if (action === 'toggle_ban') {
      targetAcc.player.banned = !targetAcc.player.banned;
    }
    store.scheduleSave();
    sendToPlayer(targetId, 'player:sync', {
      player: targetAcc.player,
      notifications: targetAcc.notifications,
    });
    res.json({ player: targetAcc.player });
  });

  app.post('/api/admin/player-reset-code', requireAuth, requireOwner, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = cleanText(req.body?.targetId, 40);
    const targetAcc = store.state.accounts[targetId];
    if (!targetAcc) {
      res.status(404).json({ error: 'Player not found' });
      return;
    }
    const resetCode = generateSingleUseResetCode();
    const { hash, salt } = store.hashPassword(resetCode);
    targetAcc.resetCodeHash = hash;
    targetAcc.resetCodeSalt = salt;
    targetAcc.resetExpiresAt = Date.now() + 15 * 60 * 1000;
    targetAcc.resetAttempts = 0;
    targetAcc.resetLockUntil = 0;
    store.saveNow();
    res.json({
      ok: true,
      resetCode,
      username: targetAcc.player.username,
      email: targetAcc.player.email,
      expiresInMinutes: 15,
    });
  });

  app.post('/api/admin/world', requireAuth, requireOwner, requireAdmin, (req: AuthedRequest, res) => {
    const w = req.body || {};
    if (typeof w.taxRate === 'number' && w.taxRate >= 0 && w.taxRate <= 0.5) {
      store.state.world.taxRate = w.taxRate;
    }
    if (
      typeof w.salaryMultiplier === 'number' &&
      w.salaryMultiplier >= 0.25 &&
      w.salaryMultiplier <= 5
    ) {
      store.state.world.salaryMultiplier = w.salaryMultiplier;
    }
    if (
      typeof w.priceMultiplier === 'number' &&
      w.priceMultiplier >= 0.25 &&
      w.priceMultiplier <= 5
    ) {
      store.state.world.priceMultiplier = w.priceMultiplier;
    }
    if (w.weather === 'sunny' || w.weather === 'cloudy' || w.weather === 'rain') {
      store.state.world.weather = w.weather;
    }
    if (w.timeMode === 'realtime') {
      store.state.world.timeMode = 'realtime';
      store.state.world.timeOfDay = getRealTimeOfDay('kinshasa');
    } else if (typeof w.timeOfDay === 'number' && w.timeOfDay >= 0 && w.timeOfDay <= 24) {
      store.state.world.timeMode = 'manual';
      store.state.world.timeOfDay = w.timeOfDay;
    }
    if (typeof w.announcement === 'string') {
      store.state.world.announcement = cleanText(w.announcement, 180);
    }
    store.saveNow();
    broadcastAll('world:update', store.state.world);
    res.json({ world: store.state.world });
  });

  app.post('/api/admin/translations', requireAuth, requireOwner, requireAdmin, (req: AuthedRequest, res) => {
    const langCode = cleanText(req.body?.langCode, 12).toLowerCase();
    const nativeName = cleanText(req.body?.nativeName, 32);
    const key = cleanText(req.body?.key, 80);
    const value = cleanText(req.body?.value, 400);
    const rtl = Boolean(req.body?.rtl);

    if (!langCode) {
      res.status(400).json({ error: 'Language code required' });
      return;
    }

    if (nativeName && !store.getAllLanguages().some((l) => l.code === langCode)) {
      store.state.customLanguages.push({
        code: langCode,
        name: nativeName,
        nativeName,
        rtl,
        flag: '🌐',
      });
    }

    if (key && value) {
      if (!store.state.translationOverrides[langCode]) {
        store.state.translationOverrides[langCode] = {};
      }
      store.state.translationOverrides[langCode][key] = value;
    }

    store.saveNow();
    broadcastAll('translations:update', {
      languages: store.getAllLanguages(),
      overrides: store.state.translationOverrides,
    });
    res.json({
      languages: store.getAllLanguages(),
      overrides: store.state.translationOverrides,
    });
  });

  // ---------------- VITE / STATIC SERVING ----------------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-vite-hmr-client-ws',
          enforce: 'post',
          transform(code, id) {
            if (
              id.replace(/\\/g, '/').endsWith('vite/dist/client/client.mjs') &&
              code.includes('createWebSocketModuleRunnerTransport')
            ) {
              const patched = code.replace(
                /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
                `const transport = normalizeModuleRunnerTransport({\n  connect() {},\n  disconnect() {},\n  send() {},\n});`,
              );
              if (patched !== code) {
                return { code: patched, map: null };
              }
            }
            return null;
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CONGO LIFE server running at http://localhost:${PORT}`);
  });
}

startServer();

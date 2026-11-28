import crypto from 'crypto';
import { fileURLToPath } from 'url';
import type express from 'express';
import {
  isMongoConnected,
  BlockedClientModel,
  SecurityEventModel,
  AdminConfigModel,
} from '../db/mongodb.js';
import {
  isRedisConnected,
  redisGetClient,
  redisSetClient,
  redisGetClientsForIdentity,
  redisGetAllClients,
  redisPushEvent,
  redisGetEvents,
  redisGetAdminHash,
  redisSetAdminHash,
  redisConsumeRateLimit,
  redisDelRateLimit,
} from '../db/redis.js';

const __filename = fileURLToPath(import.meta.url);

export interface ClientIdentity {
  ip: string;
  deviceId: string;
  clientKey: string;
  userAgent: string;
}

export interface SessionPayload {
  userId: string;
  name: string;
  role: 'admin' | 'teacher';
  mobile: string;
  departments?: string[];
  assignedYears?: string[];
  iat: number;
  exp: number;
}

export interface BlockRecord {
  clientKey: string;
  ip: string;
  deviceId: string;
  failedAttempts: number;
  suspicionScore: number;
  offenseCount: number;
  isBlocked: boolean;
  blockedAt: string | null;
  blockedUntil: string | null;
  blockDurationHours: number;
  reason: string;
  lastAttemptAt: string;
  lastRoute: string;
  userAgent: string;
  unblockedBy: string;
  unblockedAt: string | null;
}

export interface SecurityEventItem {
  id: string;
  timestamp: string;
  eventType:
    | 'LOGIN_FAILED'
    | 'LOGIN_SUCCESS'
    | 'CLIENT_BLOCKED'
    | 'SUSPICIOUS_ACTIVITY'
    | 'RATE_LIMIT_EXCEEDED'
    | 'CLIENT_UNBLOCKED'
    | 'MASS_ASSIGNMENT_ATTEMPT'
    | 'UNAUTHORIZED_ACCESS';
  severity: 'info' | 'warning' | 'critical';
  ip: string;
  deviceId: string;
  route: string;
  details: string;
  offenseCount: number;
}

export const SESSION_COOKIE_NAME = 'ams_session';
export const MAX_LOGIN_ATTEMPTS = 3;
export const BASE_BLOCK_HOURS = 24;

// Ephemeral fallback secret generated once per server boot if SESSION_SECRET env is absent (never hardcoded)
const EPHEMERAL_BOOT_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return (process.env.SESSION_SECRET || '').trim() || EPHEMERAL_BOOT_SECRET;
}

// In-memory mirrors (local cache) + Redis-backed shared state for multi-instance deployments.
// Redis is the source of truth so identical copies behind a load balancer share
// security blocks, rate limits, and audit events. Memory is a read-through cache
// for low-latency local reads; when Redis is unavailable the app falls back to
// memory-only operation.
const memoryClients = new Map<string, BlockRecord>();
const memoryEvents: SecurityEventItem[] = [];
let memoryAdminHash: { salt: string; hash: string } | null = null;
const memoryRateBuckets = new Map<string, number[]>();
const rateLimiterCleaners: Array<(clientKey: string) => void> = [];

// Load bounded security metadata at startup; client records are fetched by identity.
export async function syncSecurityStateFromRedis(): Promise<void> {
  if (!isRedisConnected()) return;
  const [events, adminHash] = await Promise.all([
    redisGetEvents(),
    redisGetAdminHash(),
  ]);
  memoryEvents.splice(0, memoryEvents.length, ...events.slice(0, 250));
  if (adminHash) memoryAdminHash = adminHash;
}

// Persist in-memory cache to Redis (non-blocking)
function persistSecurityStateToRedis(): void {
  if (!isRedisConnected()) return;
  (async () => {
    try {
      if (memoryAdminHash) {
        await redisSetAdminHash(memoryAdminHash);
      }
    } catch (error: any) {
      console.warn('Unable to persist shared security configuration to Redis:', error?.message || String(error));
    }
  })();
}

export function clearRateLimitsForClient(clientKey: string) {
  for (const cleaner of rateLimiterCleaners) {
    try {
      cleaner(clientKey);
    } catch {
      // ignore
    }
  }
}

// --- Identity & Cookie Helpers ---

function normalizeIp(rawIp: string): string {
  const cleaned = rawIp.split(',')[0].trim().replace(/^::ffff:/, '');
  if (!cleaned || cleaned === '::1') return '127.0.0.1';
  return cleaned.slice(0, 64);
}

export function getClientIdentity(req: express.Request): ClientIdentity {
  const forwarded = typeof req.headers['x-forwarded-for'] === 'string' ? req.headers['x-forwarded-for'] : '';
  const rawIp = forwarded || req.ip || req.socket?.remoteAddress || '127.0.0.1';
  const ip = normalizeIp(rawIp);

  const rawDevice = typeof req.headers['x-device-id'] === 'string' ? req.headers['x-device-id'] : '';
  const deviceId = rawDevice.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'browser-anonymous';
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 200);

  return {
    ip,
    deviceId,
    clientKey: `${ip}::${deviceId}`,
    userAgent,
  };
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) {
    // Perform dummy comparison to avoid length-based timing leak
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPasscode(passcode: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasscodeHash(passcode: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return safeEqualStrings(derived, storedHash);
}

export async function getAdminCredentialState(): Promise<{
  source: 'env' | 'db' | 'memory' | 'unconfigured';
  setupRequired: boolean;
}> {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass.length > 0) {
    return { source: 'env', setupRequired: false };
  }

  if (isMongoConnected()) {
    try {
      const doc = await AdminConfigModel.findOne({ key: 'principal_passcode' }).lean();
      if (doc && doc.hash && doc.salt) {
        return { source: 'db', setupRequired: false };
      }
    } catch {
      // ignore
    }
  }

  if (memoryAdminHash) {
    return { source: 'memory', setupRequired: false };
  }

  return { source: 'unconfigured', setupRequired: true };
}

export async function verifyAdminPasscode(passcode: string): Promise<boolean> {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass.length > 0) {
    return safeEqualStrings(passcode, envPass);
  }

  if (isMongoConnected()) {
    try {
      const doc = await AdminConfigModel.findOne({ key: 'principal_passcode' }).lean();
      if (doc && doc.hash && doc.salt) {
        return verifyPasscodeHash(passcode, doc.salt, doc.hash);
      }
    } catch {
      // fall through to memory check
    }
  }

  if (memoryAdminHash) {
    return verifyPasscodeHash(passcode, memoryAdminHash.salt, memoryAdminHash.hash);
  }

  return false;
}

export async function initializeAdminPasscode(passcode: string): Promise<{ ok: boolean; error?: string }> {
  const state = await getAdminCredentialState();
  if (!state.setupRequired) {
    return { ok: false, error: 'Principal passcode is already configured.' };
  }
  if (passcode.trim().length < 6) {
    return { ok: false, error: 'Principal passcode must be at least 6 characters long.' };
  }

  const { salt, hash } = hashPasscode(passcode.trim());
  memoryAdminHash = { salt, hash };
  persistSecurityStateToRedis();

  if (isMongoConnected()) {
    await AdminConfigModel.findOneAndUpdate(
      { key: 'principal_passcode' },
      { $set: { key: 'principal_passcode', salt, hash, updatedAt: new Date() } },
      { upsert: true }
    );
  }

  return { ok: true };
}

// --- Session Signing (HMAC-SHA256 HttpOnly Cookie) ---

function parseCookies(req: express.Request): Record<string, string> {
  const header = req.headers.cookie || '';
  const result: Record<string, string> = {};
  header.split(';').forEach(pair => {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  });
  return result;
}

export function createSessionToken(payload: Omit<SessionPayload, 'iat' | 'exp'>, ttlSeconds = 12 * 3600): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: SessionPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(req: express.Request): SessionPayload | null {
  const cookies = parseCookies(req);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const parsed = verifySessionToken(cookieToken);
    if (parsed) return parsed;
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return verifySessionToken(authHeader.slice(7).trim());
  }

  return null;
}

function isHttpsRequest(req: express.Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (proto.includes('https')) return true;
  const origin = String(req.headers.origin || '').toLowerCase();
  return origin.startsWith('https://');
}

export function setSessionCookie(req: express.Request, res: express.Response, token: string) {
  const isHttps = isHttpsRequest(req);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    maxAge: 12 * 3600 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(req: express.Request, res: express.Response) {
  const isHttps = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    path: '/',
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
  });
}

// --- Security Event Logging & Client Block Engine ---

function toBlockRecord(doc: any): BlockRecord {
  return {
    clientKey: String(doc.clientKey || ''),
    ip: String(doc.ip || ''),
    deviceId: String(doc.deviceId || 'unknown'),
    failedAttempts: Number(doc.failedAttempts || 0),
    suspicionScore: Number(doc.suspicionScore || 0),
    offenseCount: Number(doc.offenseCount || 0),
    isBlocked: Boolean(doc.isBlocked),
    blockedAt: doc.blockedAt ? new Date(doc.blockedAt).toISOString() : null,
    blockedUntil: doc.blockedUntil ? new Date(doc.blockedUntil).toISOString() : null,
    blockDurationHours: Number(doc.blockDurationHours || BASE_BLOCK_HOURS),
    reason: String(doc.reason || ''),
    lastAttemptAt: doc.lastAttemptAt ? new Date(doc.lastAttemptAt).toISOString() : new Date().toISOString(),
    lastRoute: String(doc.lastRoute || ''),
    userAgent: String(doc.userAgent || ''),
    unblockedBy: String(doc.unblockedBy || ''),
    unblockedAt: doc.unblockedAt ? new Date(doc.unblockedAt).toISOString() : null,
  };
}

export async function logSecurityEvent(
  eventType: SecurityEventItem['eventType'],
  severity: SecurityEventItem['severity'],
  identity: ClientIdentity,
  route: string,
  details: string,
  offenseCount = 0
): Promise<void> {
  const evt: SecurityEventItem = {
    id: `sec-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    eventType,
    severity,
    ip: identity.ip,
    deviceId: identity.deviceId,
    route: route.slice(0, 120),
    details: details.slice(0, 350),
    offenseCount,
  };

  memoryEvents.unshift(evt);
  if (memoryEvents.length > 250) {
    memoryEvents.length = 250;
  }
  if (isRedisConnected()) {
    try {
      await redisPushEvent(evt);
    } catch (error: any) {
      console.warn('Unable to persist security event to Redis:', error?.message || String(error));
    }
  }
  persistSecurityStateToRedis();

  if (isMongoConnected()) {
    try {
      await SecurityEventModel.create({
        ...evt,
        timestamp: new Date(evt.timestamp),
      });
    } catch {
      // Keep non-fatal if DB write fails
    }
  }
}

async function getOrCreateClientDoc(identity: ClientIdentity): Promise<BlockRecord> {
  const existingMem = memoryClients.get(identity.clientKey);

  if (isRedisConnected()) {
    try {
      const redisRec = await redisGetClient(identity.clientKey);
      if (redisRec) {
        const rec = toBlockRecord(redisRec);
        memoryClients.set(identity.clientKey, rec);
        return rec;
      }
    } catch {
      // fall through
    }
  }

  if (isMongoConnected()) {
    try {
      const doc = await BlockedClientModel.findOne({ clientKey: identity.clientKey }).lean();
      if (doc) {
        const rec = toBlockRecord(doc);
        memoryClients.set(identity.clientKey, rec);
        return rec;
      }
    } catch {
      // fall through
    }
  }

  if (existingMem) return existingMem;

  const fresh: BlockRecord = {
    clientKey: identity.clientKey,
    ip: identity.ip,
    deviceId: identity.deviceId,
    failedAttempts: 0,
    suspicionScore: 0,
    offenseCount: 0,
    isBlocked: false,
    blockedAt: null,
    blockedUntil: null,
    blockDurationHours: BASE_BLOCK_HOURS,
    reason: '',
    lastAttemptAt: new Date().toISOString(),
    lastRoute: '',
    userAgent: identity.userAgent,
    unblockedBy: '',
    unblockedAt: null,
  };
  memoryClients.set(identity.clientKey, fresh);
  return fresh;
}

async function persistClientRecord(rec: BlockRecord): Promise<void> {
  memoryClients.set(rec.clientKey, rec);
  if (isRedisConnected()) {
    try {
      await redisSetClient(rec.clientKey, rec);
    } catch (error: any) {
      console.warn('Unable to persist client security state to Redis:', error?.message || String(error));
    }
  }
  if (isMongoConnected()) {
    try {
      await BlockedClientModel.findOneAndUpdate(
        { clientKey: rec.clientKey },
        {
          $set: {
            ...rec,
            blockedAt: rec.blockedAt ? new Date(rec.blockedAt) : null,
            blockedUntil: rec.blockedUntil ? new Date(rec.blockedUntil) : null,
            lastAttemptAt: new Date(rec.lastAttemptAt),
            unblockedAt: rec.unblockedAt ? new Date(rec.unblockedAt) : null,
          },
        },
        { upsert: true }
      );
    } catch {
      // Non-fatal fallback
    }
  }
}

/**
 * Checks whether the caller's IP OR Device ID is currently actively blocked.
 * Automatically expires blocks whose blockedUntil timestamp has elapsed while retaining offenseCount.
 */
export async function getActiveBlockForClient(identity: ClientIdentity): Promise<BlockRecord | null> {
  const now = Date.now();
  const candidates: BlockRecord[] = [];

  const exactMemoryRecord = memoryClients.get(identity.clientKey);
  if (exactMemoryRecord?.isBlocked) {
    candidates.push(exactMemoryRecord);
  }

  if (isRedisConnected()) {
    try {
      const redisRecords = await redisGetClientsForIdentity(identity.ip, identity.deviceId);
      for (const raw of redisRecords) {
        const mapped = toBlockRecord(raw);
        memoryClients.set(mapped.clientKey, mapped);
        if (mapped.isBlocked && !candidates.some(record => record.clientKey === mapped.clientKey)) {
          candidates.push(mapped);
        }
      }
    } catch (error: any) {
      console.warn('Unable to read shared client block state from Redis:', error?.message || String(error));
    }
  }

  if (isMongoConnected()) {
    try {
      const queryOr: any[] = [{ ip: identity.ip }];
      if (identity.deviceId !== 'browser-anonymous') {
        queryOr.push({ deviceId: identity.deviceId });
      }
      const docs = await BlockedClientModel.find({
        isBlocked: true,
        $or: queryOr,
      }).lean();

      for (const d of docs) {
        const mapped = toBlockRecord(d);
        memoryClients.set(mapped.clientKey, mapped);
        if (!candidates.some(m => m.clientKey === mapped.clientKey)) {
          candidates.push(mapped);
        }
      }
    } catch (error: any) {
      console.warn('Unable to read client block state from MongoDB:', error?.message || String(error));
    }
  }

  const activeCandidates: BlockRecord[] = [];
  for (const rec of candidates) {
    if (rec.blockedUntil) {
      const expiryMs = new Date(rec.blockedUntil).getTime();
      if (expiryMs <= now) {
        const updated: BlockRecord = {
          ...rec,
          isBlocked: false,
          failedAttempts: 0,
        };
        await persistClientRecord(updated);
        continue;
      }
      activeCandidates.push(rec);
    }
  }

  if (activeCandidates.length === 0) return null;

  // 1. Exact device fingerprint lock (follows device across IP changes)
  if (identity.deviceId !== 'browser-anonymous') {
    const deviceMatch = activeCandidates.find(r => r.deviceId === identity.deviceId);
    if (deviceMatch) return deviceMatch;
  } else {
    // 2. Anonymous script/curl without device fingerprint: lock any active block on this IP
    const ipMatch = activeCandidates.find(r => r.ip === identity.ip);
    if (ipMatch) return ipMatch;
  }

  // 3. Evasion protection: if 2+ distinct devices from the same IP are actively blocked, lock the IP
  const activeSameIpBlocks = activeCandidates.filter(r => r.ip === identity.ip);
  if (activeSameIpBlocks.length >= 2) {
    return activeSameIpBlocks[0];
  }

  return null;
}

/**
 * Blocks a client (IP + Device ID) starting at 24h and multiplying by 2^(offenseCount - 1) on repeat offenses.
 */
export async function blockClient(
  identity: ClientIdentity,
  reason: string,
  route: string
): Promise<BlockRecord> {
  const existing = await getOrCreateClientDoc(identity);
  const nextOffenseCount = existing.offenseCount + 1;
  const durationHours = BASE_BLOCK_HOURS * Math.pow(2, nextOffenseCount - 1);
  const now = new Date();
  const blockedUntil = new Date(now.getTime() + durationHours * 3600 * 1000);

  const updated: BlockRecord = {
    ...existing,
    ip: identity.ip,
    deviceId: identity.deviceId,
    offenseCount: nextOffenseCount,
    isBlocked: true,
    blockedAt: now.toISOString(),
    blockedUntil: blockedUntil.toISOString(),
    blockDurationHours: durationHours,
    reason,
    lastAttemptAt: now.toISOString(),
    lastRoute: route,
    userAgent: identity.userAgent || existing.userAgent,
  };

  await persistClientRecord(updated);
  await logSecurityEvent(
    'CLIENT_BLOCKED',
    'critical',
    identity,
    route,
    `${reason}. Locked for ${durationHours} hours (Offense #${nextOffenseCount}).`,
    nextOffenseCount
  );

  return updated;
}

export async function recordLoginFailure(
  identity: ClientIdentity,
  route: string,
  detail: string
): Promise<{
  blocked: boolean;
  failedAttempts: number;
  attemptsRemaining: number;
  blockRecord?: BlockRecord;
}> {
  const rec = await getOrCreateClientDoc(identity);
  const nextFailed = rec.failedAttempts + 1;

  if (nextFailed >= MAX_LOGIN_ATTEMPTS) {
    const blockedRec = await blockClient(
      { ...identity },
      `${MAX_LOGIN_ATTEMPTS} consecutive wrong login attempts (${detail})`,
      route
    );
    // Persist failedAttempts = MAX_LOGIN_ATTEMPTS
    blockedRec.failedAttempts = MAX_LOGIN_ATTEMPTS;
    await persistClientRecord(blockedRec);
    return {
      blocked: true,
      failedAttempts: MAX_LOGIN_ATTEMPTS,
      attemptsRemaining: 0,
      blockRecord: blockedRec,
    };
  }

  const updated: BlockRecord = {
    ...rec,
    failedAttempts: nextFailed,
    lastAttemptAt: new Date().toISOString(),
    lastRoute: route,
    userAgent: identity.userAgent || rec.userAgent,
  };
  await persistClientRecord(updated);

  const remaining = MAX_LOGIN_ATTEMPTS - nextFailed;
  await logSecurityEvent(
    'LOGIN_FAILED',
    'warning',
    identity,
    route,
    `${detail}. Attempt ${nextFailed}/${MAX_LOGIN_ATTEMPTS} (${remaining} remaining).`,
    rec.offenseCount
  );

  return {
    blocked: false,
    failedAttempts: nextFailed,
    attemptsRemaining: remaining,
  };
}

export async function resetLoginFailures(identity: ClientIdentity, route: string, who: string): Promise<void> {
  const rec = await getOrCreateClientDoc(identity);
  const updated: BlockRecord = {
    ...rec,
    failedAttempts: 0,
    lastAttemptAt: new Date().toISOString(),
    lastRoute: route,
  };
  await persistClientRecord(updated);
  await logSecurityEvent('LOGIN_SUCCESS', 'info', identity, route, `Authenticated as ${who}`, rec.offenseCount);
}

export async function unblockClientByAdmin(
  clientKey: string,
  adminName: string,
  resetOffenses = false
): Promise<BlockRecord | null> {
  let rec = memoryClients.get(clientKey) || null;

  if (isMongoConnected()) {
    const doc = await BlockedClientModel.findOne({ clientKey }).lean();
    if (doc) {
      rec = toBlockRecord(doc);
    }
  }

  if (!rec) return null;

  const updated: BlockRecord = {
    ...rec,
    isBlocked: false,
    failedAttempts: 0,
    suspicionScore: 0,
    offenseCount: resetOffenses ? 0 : rec.offenseCount,
    blockedUntil: null,
    unblockedBy: adminName,
    unblockedAt: new Date().toISOString(),
  };

  await persistClientRecord(updated);
  clearRateLimitsForClient(updated.clientKey);
  await logSecurityEvent(
    'CLIENT_UNBLOCKED',
    'info',
    { ip: updated.ip, deviceId: updated.deviceId, clientKey: updated.clientKey, userAgent: updated.userAgent },
    '/api/admin/security/unblock',
    `Manually unblocked by ${adminName}${resetOffenses ? ' (offense history reset)' : ''}.`,
    updated.offenseCount
  );

  return updated;
}

export async function getSecurityOverview(): Promise<{
  clients: BlockRecord[];
  events: SecurityEventItem[];
  stats: {
    activeBlocks: number;
    totalRecordedClients: number;
    repeatOffenders: number;
    failedLoginsCount: number;
    suspiciousEventsCount: number;
  };
}> {
  const clientMap = new Map<string, BlockRecord>(memoryClients.entries());
  const eventMap = new Map<string, SecurityEventItem>();
  for (const e of memoryEvents) {
    eventMap.set(e.id, e);
  }

  // Pull from Redis so data from other load-balancer instances is visible
  if (isRedisConnected()) {
    try {
      const [redisClients, redisEvents] = await Promise.all([
        redisGetAllClients(),
        redisGetEvents(),
      ]);
      for (const d of redisClients) {
        const mapped = toBlockRecord(d);
        const existing = clientMap.get(mapped.clientKey);
        if (!existing || new Date(mapped.lastAttemptAt).getTime() >= new Date(existing.lastAttemptAt).getTime()) {
          clientMap.set(mapped.clientKey, mapped);
          memoryClients.set(mapped.clientKey, mapped);
        }
      }
      for (const e of redisEvents) {
        const item: SecurityEventItem = {
          id: String(e.id),
          timestamp: new Date(e.timestamp).toISOString(),
          eventType: e.eventType,
          severity: e.severity,
          ip: String(e.ip),
          deviceId: String(e.deviceId || 'unknown'),
          route: String(e.route || ''),
          details: String(e.details || ''),
          offenseCount: Number(e.offenseCount || 0),
        };
        eventMap.set(item.id, item);
      }
    } catch {
      // Use memory/disk mirror
    }
  }

  if (isMongoConnected()) {
    try {
      const [dbClients, dbEvents] = await Promise.all([
        BlockedClientModel.find({}).sort({ lastAttemptAt: -1 }).limit(150).lean(),
        SecurityEventModel.find({}).sort({ timestamp: -1 }).limit(150).lean(),
      ]);
      for (const d of dbClients) {
        const mapped = toBlockRecord(d);
        const existing = clientMap.get(mapped.clientKey);
        if (!existing || new Date(mapped.lastAttemptAt).getTime() >= new Date(existing.lastAttemptAt).getTime()) {
          clientMap.set(mapped.clientKey, mapped);
          memoryClients.set(mapped.clientKey, mapped);
        }
      }
      for (const e of dbEvents) {
        const item: SecurityEventItem = {
          id: String(e.id),
          timestamp: new Date(e.timestamp).toISOString(),
          eventType: e.eventType,
          severity: e.severity,
          ip: String(e.ip),
          deviceId: String(e.deviceId || 'unknown'),
          route: String(e.route || ''),
          details: String(e.details || ''),
          offenseCount: Number(e.offenseCount || 0),
        };
        eventMap.set(item.id, item);
      }
    } catch {
      // Use memory/disk mirror
    }
  }

  const now = Date.now();
  // Auto-mark expired blocks visually in overview
  const clients = Array.from(clientMap.values()).map(c => {
    if (c.isBlocked && c.blockedUntil && new Date(c.blockedUntil).getTime() <= now) {
      return { ...c, isBlocked: false };
    }
    return c;
  });

  // Sort active blocked entries first, then newest activity
  clients.sort((a, b) => {
    if (a.isBlocked !== b.isBlocked) return a.isBlocked ? -1 : 1;
    return new Date(b.lastAttemptAt).getTime() - new Date(a.lastAttemptAt).getTime();
  });

  const events = Array.from(eventMap.values()).sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const activeBlocks = clients.filter(c => c.isBlocked).length;
  const repeatOffenders = clients.filter(c => c.offenseCount >= 2).length;
  const failedLoginsCount = events.filter(e => e.eventType === 'LOGIN_FAILED').length;
  const suspiciousEventsCount = events.filter(
    e => e.eventType === 'SUSPICIOUS_ACTIVITY' || e.eventType === 'MASS_ASSIGNMENT_ATTEMPT'
  ).length;

  return {
    clients,
    events,
    stats: {
      activeBlocks,
      totalRecordedClients: clients.length,
      repeatOffenders,
      failedLoginsCount,
      suspiciousEventsCount,
    },
  };
}

// --- Express Middleware Stack ---

export function securityHeadersMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-XSS-Protection', '0');

  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  // Content Security Policy allowing Vite/React execution + AI Studio iframe preview
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https: ws: wss:",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'self' https://aistudio.google.com https://*.aistudio.google.com https://*.google.com",
  ].join('; ');

  res.setHeader('Content-Security-Policy', csp);
  next();
}

export function originGuardMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return next();
  }

  const origin = req.headers.origin;
  if (!origin) return next();

  const host = req.headers.host;
  const allowedEnv = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  try {
    const originHost = new URL(origin).host;
    if (
      originHost === host ||
      allowedEnv.includes(origin) ||
      originHost.endsWith('.run.app') ||
      originHost.endsWith('.aistudio.google.com')
    ) {
      return next();
    }
  } catch {
    // malformed origin
  }

  return res.status(403).json({
    success: false,
    error: 'Cross-origin mutation request rejected by security policy.',
  });
}

/**
 * Blocks any client whose IP or Device ID has an active security lock.
 */
export async function blocklistGateMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  // Always let /api/auth/session, /api/db-status, and authenticated admin unblock routes run cleanly
  if (req.path === '/auth/session' || req.path === '/db-status' || req.path.startsWith('/admin/security')) {
    return next();
  }

  const identity = getClientIdentity(req);
  const activeBlock = await getActiveBlockForClient(identity);

  if (activeBlock) {
    return res.status(403).json({
      success: false,
      blocked: true,
      error: `Access blocked for ${activeBlock.blockDurationHours} hours due to ${activeBlock.reason}.`,
      reason: activeBlock.reason,
      offenseCount: activeBlock.offenseCount,
      blockDurationHours: activeBlock.blockDurationHours,
      blockedUntil: activeBlock.blockedUntil,
      ip: activeBlock.ip,
      deviceId: activeBlock.deviceId,
    });
  }

  return next();
}

// --- Suspicious Activity / Attack Pattern Detection ---

const XSS_PATTERN = /<\s*script\b|javascript\s*:|on(?:error|load|click|mouseover|focus)\s*=|<\s*iframe\b/i;
const PATH_TRAVERSAL_PATTERN = /(\.\.[/\\]){2,}|\/etc\/passwd/i;

function inspectForMaliciousInput(val: unknown, depth = 0): string | null {
  if (depth > 8 || val === null || val === undefined) return null;

  if (typeof val === 'string') {
    if (XSS_PATTERN.test(val)) return 'XSS script injection payload';
    if (PATH_TRAVERSAL_PATTERN.test(val)) return 'Directory traversal probe';
    return null;
  }

  if (Array.isArray(val)) {
    for (let i = 0; i < Math.min(val.length, 300); i++) {
      const hit = inspectForMaliciousInput(val[i], depth + 1);
      if (hit) return hit;
    }
    return null;
  }

  if (typeof val === 'object') {
    for (const key of Object.keys(val as Record<string, unknown>)) {
      if (key.startsWith('$')) {
        return `NoSQL operator injection (${key})`;
      }
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return `Prototype pollution key (${key})`;
      }
      const hit = inspectForMaliciousInput((val as Record<string, unknown>)[key], depth + 1);
      if (hit) return hit;
    }
  }

  return null;
}

export async function suspiciousPayloadGuard(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const identity = getClientIdentity(req);
  const route = req.originalUrl || req.path;

  const urlCheck = inspectForMaliciousInput(decodeSafe(route));
  const queryCheck = inspectForMaliciousInput(req.query);
  const bodyCheck = inspectForMaliciousInput(req.body);
  const detected = urlCheck || queryCheck || bodyCheck;

  if (detected) {
    await logSecurityEvent(
      'SUSPICIOUS_ACTIVITY',
      'critical',
      identity,
      route,
      `Blocked request containing suspicious input: ${detected}`
    );
    const blockRec = await blockClient(identity, `Suspicious activity (${detected})`, route);
    return res.status(403).json({
      success: false,
      blocked: true,
      error: `Suspicious activity detected (${detected}). Device and IP blocked for ${blockRec.blockDurationHours} hours.`,
      reason: blockRec.reason,
      offenseCount: blockRec.offenseCount,
      blockDurationHours: blockRec.blockDurationHours,
      blockedUntil: blockRec.blockedUntil,
    });
  }

  return next();
}

function decodeSafe(str: string): string {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

// --- Sliding-Window Rate Limiter (Redis-backed for multi-instance consistency) ---

export function createRateLimiter(options: {
  name: string;
  windowMs: number;
  maxRequests: number;
  blockOnAbuseMultiplier?: number;
  skip?: (req: express.Request) => boolean;
}) {
  const windowSecs = Math.ceil(options.windowMs / 1000);
  const abuseLimit = options.maxRequests * (options.blockOnAbuseMultiplier ?? 2);
  const maxTrackedRequests = abuseLimit + 1;
  rateLimiterCleaners.push((clientKey: string) => {
    const bucketKey = `${options.name}:${clientKey}`;
    memoryRateBuckets.delete(bucketKey);
    if (isRedisConnected()) {
      (async () => {
        try {
          await redisDelRateLimit(bucketKey);
        } catch (error: any) {
          console.warn('Unable to clear Redis rate-limit bucket:', error?.message || String(error));
        }
      })();
    }
  });

  return async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (options.skip && options.skip(req)) {
      return next();
    }

    const identity = getClientIdentity(req);
    const now = Date.now();
    const bucketKey = `${options.name}:${identity.clientKey}`;
    let requestCount: number | null = null;
    if (isRedisConnected()) {
      try {
        requestCount = await redisConsumeRateLimit(
          bucketKey,
          now,
          options.windowMs,
          windowSecs,
          maxTrackedRequests,
        );
      } catch (error: any) {
        console.warn('Redis rate limiter unavailable; using instance-local fallback:', error?.message || String(error));
      }
    }

    if (requestCount === null) {
      const recentRequests = (memoryRateBuckets.get(bucketKey) || [])
        .filter(timestamp => now - timestamp < options.windowMs);
      recentRequests.push(now);
      if (recentRequests.length > maxTrackedRequests) {
        recentRequests.splice(0, recentRequests.length - maxTrackedRequests);
      }
      memoryRateBuckets.set(bucketKey, recentRequests);
      requestCount = recentRequests.length;
    }

    const remaining = Math.max(0, options.maxRequests - requestCount);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (requestCount > abuseLimit) {
      const blockedRec = await blockClient(
        identity,
        `Automated flooding / severe rate abuse on ${options.name}`,
        req.originalUrl
      );
      return res.status(403).json({
        success: false,
        blocked: true,
        error: `Severe traffic abuse detected. Device blocked for ${blockedRec.blockDurationHours} hours.`,
        reason: blockedRec.reason,
        offenseCount: blockedRec.offenseCount,
        blockDurationHours: blockedRec.blockDurationHours,
        blockedUntil: blockedRec.blockedUntil,
      });
    }

    if (requestCount > options.maxRequests) {
      await logSecurityEvent(
        'RATE_LIMIT_EXCEEDED',
        'warning',
        identity,
        req.originalUrl,
        `Exceeded ${options.maxRequests} requests in ${Math.round(options.windowMs / 1000)}s (${options.name}).`
      );
      return res.status(429).json({
        success: false,
        error: `Too many requests to ${options.name}. Please wait briefly before trying again.`,
      });
    }

    return next();
  };
}

// --- Route Authorization Guards ---

export async function requireStaff(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const session = getSessionFromRequest(req);
  if (!session || (session.role !== 'admin' && session.role !== 'teacher')) {
    const identity = getClientIdentity(req);
    await logSecurityEvent(
      'UNAUTHORIZED_ACCESS',
      'warning',
      identity,
      req.originalUrl,
      'Unauthenticated attempt to invoke a staff/faculty protected API.'
    );
    return res.status(401).json({
      success: false,
      authRequired: true,
      error: 'Authentication required. Please sign in as Faculty or Principal Admin to perform this action.',
    });
  }
  (req as any).sessionUser = session;
  return next();
}

export async function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const session = getSessionFromRequest(req);
  if (!session) {
    const identity = getClientIdentity(req);
    await logSecurityEvent(
      'UNAUTHORIZED_ACCESS',
      'warning',
      identity,
      req.originalUrl,
      'Unauthenticated attempt to invoke an Administrator endpoint.'
    );
    return res.status(401).json({
      success: false,
      authRequired: true,
      error: 'Administrator authentication required.',
    });
  }
  if (session.role !== 'admin') {
    const identity = getClientIdentity(req);
    await logSecurityEvent(
      'UNAUTHORIZED_ACCESS',
      'warning',
      identity,
      req.originalUrl,
      `Role "${session.role}" attempted Administrator-only operation.`
    );
    return res.status(403).json({
      success: false,
      error: 'Principal Administrator privileges required for this action.',
    });
  }
  (req as any).sessionUser = session;
  return next();
}

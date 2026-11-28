import Redis from 'ioredis';
import { randomBytes } from 'node:crypto';

let redisClient: Redis | null = null;
let isConnected = false;
let connectPromise: Promise<void> | null = null;

const REDIS_KEY_PREFIX = 'ams:security:';

function keyFor(kind: string, id: string): string {
  return `${REDIS_KEY_PREFIX}${kind}:${id}`;
}

function indexedKey(kind: string, value: string): string {
  return keyFor(kind, encodeURIComponent(value));
}

export async function connectRedis(): Promise<void> {
  if (isConnected && redisClient) return;
  if (connectPromise) return connectPromise;

  const url = (process.env.REDIS_URL || '').trim();
  if (!url) {
    console.log('ℹ️ REDIS_URL not configured. Running without Redis (single-instance memory mode).');
    isConnected = false;
    return;
  }

  connectPromise = (async () => {
    try {
      redisClient = new Redis(url, {
        maxRetriesPerRequest: 3,
        lazyConnect: true,
        connectTimeout: 10000,
      });
      redisClient.on('connect', () => {
        isConnected = true;
        console.log('🎉 Connected to Redis.');
      });
      redisClient.on('error', (err) => {
        console.warn('Redis error:', err.message);
        isConnected = false;
      });
      redisClient.on('close', () => {
        isConnected = false;
      });
      await redisClient.connect();
    } catch (err: any) {
      console.warn('ℹ️ Redis connection failed:', err?.message || String(err));
      isConnected = false;
      redisClient = null;
    }
  })();

  return connectPromise;
}

export function getRedisClient(): Redis | null {
  return redisClient;
}

export function isRedisConnected(): boolean {
  return isConnected && redisClient !== null && redisClient.status === 'ready';
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch {
      try {
        await redisClient.disconnect();
      } catch {
        /* ignore */
      }
    }
    redisClient = null;
  }
  isConnected = false;
}

// ---------------------------------------------------------------------------
// Client block records
// ---------------------------------------------------------------------------

export async function redisGetClient(clientKey: string): Promise<any | null> {
  if (!isRedisConnected()) return null;
  const raw = await redisClient!.get(keyFor('client', clientKey));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function redisSetClient(clientKey: string, record: any, ttlSeconds?: number): Promise<void> {
  if (!isRedisConnected()) return;
  const key = keyFor('client', clientKey);
  const previous = await redisGetClient(clientKey);
  const transaction = redisClient!.multi();
  if (previous?.ip && previous.ip !== record.ip) {
    transaction.srem(indexedKey('client-ip', previous.ip), clientKey);
  }
  if (previous?.deviceId && previous.deviceId !== record.deviceId) {
    transaction.srem(indexedKey('client-device', previous.deviceId), clientKey);
  }
  transaction.set(key, JSON.stringify(record));
  if (record.ip) transaction.sadd(indexedKey('client-ip', record.ip), clientKey);
  if (record.deviceId) transaction.sadd(indexedKey('client-device', record.deviceId), clientKey);
  if (ttlSeconds && ttlSeconds > 0) {
    transaction.expire(key, ttlSeconds);
  }
  const results = await transaction.exec();
  const failed = results?.find(([error]) => error);
  if (!results || failed) throw failed?.[0] || new Error('Redis client record update did not complete.');
}

export async function redisDelClient(clientKey: string): Promise<void> {
  if (!isRedisConnected()) return;
  const previous = await redisGetClient(clientKey);
  const transaction = redisClient!.multi().del(keyFor('client', clientKey));
  if (previous?.ip) transaction.srem(indexedKey('client-ip', previous.ip), clientKey);
  if (previous?.deviceId) transaction.srem(indexedKey('client-device', previous.deviceId), clientKey);
  const results = await transaction.exec();
  const failed = results?.find(([error]) => error);
  if (!results || failed) throw failed?.[0] || new Error('Redis client record deletion did not complete.');
}

export async function redisGetClientsForIdentity(ip: string, deviceId: string): Promise<any[]> {
  if (!isRedisConnected()) return [];
  const [ipKeys, deviceKeys] = await Promise.all([
    redisClient!.smembers(indexedKey('client-ip', ip)),
    deviceId && deviceId !== 'browser-anonymous'
      ? redisClient!.smembers(indexedKey('client-device', deviceId))
      : Promise.resolve([]),
  ]);
  const clientKeys = [...new Set([...ipKeys, ...deviceKeys])];
  if (clientKeys.length === 0) return [];

  const values = await redisClient!.mget(clientKeys.map(clientKey => keyFor('client', clientKey)));
  const result: any[] = [];
  for (const raw of values) {
    if (!raw) continue;
    try {
      result.push(JSON.parse(raw));
    } catch {
      console.warn('Skipping a malformed Redis security client record.');
    }
  }
  return result;
}

export async function redisGetAllClients(): Promise<any[]> {
  if (!isRedisConnected()) return [];
  const result: any[] = [];
  let cursor = '0';
  do {
    const [nextCursor, keys] = await redisClient!.scan(
      cursor,
      'MATCH',
      `${REDIS_KEY_PREFIX}client:*`,
      'COUNT',
      200,
    );
    cursor = nextCursor;
    if (keys.length === 0) continue;

    const values = await redisClient!.mget(keys);
    for (const raw of values) {
      if (!raw) continue;
      try {
        result.push(JSON.parse(raw));
      } catch {
        console.warn('Skipping a malformed Redis security client record.');
      }
    }
  } while (cursor !== '0');
  return result;
}

// ---------------------------------------------------------------------------
// Security events
// ---------------------------------------------------------------------------

export async function redisPushEvent(event: any): Promise<void> {
  if (!isRedisConnected()) return;
  await redisClient!.lpush(keyFor('events', 'list'), JSON.stringify(event));
  await redisClient!.ltrim(keyFor('events', 'list'), 0, 249); // keep last 250
}

export async function redisGetEvents(): Promise<any[]> {
  if (!isRedisConnected()) return [];
  const raw = await redisClient!.lrange(keyFor('events', 'list'), 0, 249);
  const result: any[] = [];
  for (const item of raw) {
    if (!item) continue;
    try {
      result.push(JSON.parse(item));
    } catch {
      // skip corrupt entries
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Admin passcode hash
// ---------------------------------------------------------------------------

export async function redisGetAdminHash(): Promise<{ salt: string; hash: string } | null> {
  if (!isRedisConnected()) return null;
  const raw = await redisClient!.get(keyFor('admin', 'hash'));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function redisSetAdminHash(hash: { salt: string; hash: string }): Promise<void> {
  if (!isRedisConnected()) return;
  await redisClient!.set(keyFor('admin', 'hash'), JSON.stringify(hash));
}

// ---------------------------------------------------------------------------
// Rate limiter buckets
// ---------------------------------------------------------------------------

export async function redisGetRateLimit(bucketKey: string): Promise<number[] | null> {
  if (!isRedisConnected()) return null;
  const raw = await redisClient!.get(keyFor('ratelimit', bucketKey));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function redisSetRateLimit(bucketKey: string, timestamps: number[], ttlSeconds: number): Promise<void> {
  if (!isRedisConnected()) return;
  const key = keyFor('ratelimit', bucketKey);
  await redisClient!.set(key, JSON.stringify(timestamps));
  await redisClient!.expire(key, ttlSeconds);
}

export async function redisConsumeRateLimit(
  bucketKey: string,
  now: number,
  windowMs: number,
  ttlSeconds: number,
  maxEntries: number,
): Promise<number | null> {
  if (!isRedisConnected()) return null;

  const result = await redisClient!.eval(
    `
      redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[2])
      redis.call('ZADD', KEYS[1], ARGV[1], ARGV[3])
      local count = redis.call('ZCARD', KEYS[1])
      local maxEntries = tonumber(ARGV[5])
      if count > maxEntries then
        redis.call('ZREMRANGEBYRANK', KEYS[1], 0, count - maxEntries - 1)
        count = maxEntries
      end
      redis.call('EXPIRE', KEYS[1], ARGV[4])
      return count
    `,
    1,
    keyFor('ratelimit', bucketKey),
    now,
    now - windowMs,
    `${now}:${randomBytes(8).toString('hex')}`,
    ttlSeconds,
    maxEntries,
  );
  return Number(result);
}

export async function redisDelRateLimit(bucketKey: string): Promise<void> {
  if (!isRedisConnected()) return;
  await redisClient!.del(keyFor('ratelimit', bucketKey));
}

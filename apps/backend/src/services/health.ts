import { sql } from 'drizzle-orm';
import { db } from '../db';
import redis from '../db/redis';

export interface ReadinessSnapshot {
  status: 'ok' | 'degraded';
  ts: string;
  uptimeS: number;
  dependencies: {
    database: 'ok' | 'error';
    redis: 'ok' | 'unavailable' | 'not_configured';
  };
}

export async function getReadinessSnapshot(): Promise<ReadinessSnapshot> {
  let database: 'ok' | 'error' = 'error';
  try {
    await db.execute(sql`select 1`);
    database = 'ok';
  } catch {
    database = 'error';
  }

  let redisStatus: 'ok' | 'unavailable' | 'not_configured' = redis ? 'unavailable' : 'not_configured';
  if (redis) {
    try {
      const pong = await Promise.race([
        redis.ping(),
        new Promise<string>((_res, rej) => setTimeout(() => rej(new Error('timeout')), 1500)),
      ]);
      if (pong === 'PONG') redisStatus = 'ok';
    } catch {
      redisStatus = 'unavailable';
    }
  }

  return {
    status: database === 'ok' ? 'ok' : 'degraded',
    ts: new Date().toISOString(),
    uptimeS: Math.floor(process.uptime()),
    dependencies: {
      database,
      redis: redisStatus,
    },
  };
}

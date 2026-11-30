import dotenv from 'dotenv';
import path from 'path';
import net from 'net';
import dns from 'dns';

// Disable autoSelectFamily and prefer IPv4. In containerized / bridge environments,
// Node Happy Eyeballs attempts IPv6 on dual-stack hosts (like Neon AWS) which stalls and times out.
if (typeof (net as any).setDefaultAutoSelectFamily === 'function') {
  (net as any).setDefaultAutoSelectFamily(false);
}
if (typeof (dns as any).setDefaultResultOrder === 'function') {
  (dns as any).setDefaultResultOrder('ipv4first');
}

// Loaded as the very first import in index.ts so that env vars are populated
// BEFORE any module that reads them at import time (e.g. db/index.ts calling
// neon(process.env.DATABASE_URL)). ES module imports are hoisted and run in
// order, so a side-effect-only import here guarantees dotenv runs first.
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

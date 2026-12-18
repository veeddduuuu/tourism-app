import { createHash } from 'node:crypto';

/** Give each owner's planning attempt a stable row ID without sharing keys across accounts. */
export function tripAttemptId(userId: string, attempt: string, request: unknown): string {
  const hex = createHash('sha256').update(JSON.stringify([userId, attempt.toLowerCase(), request])).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

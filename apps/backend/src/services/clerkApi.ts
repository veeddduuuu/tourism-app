// Minimal Clerk Backend API client (needs CLERK_SECRET_KEY). Used for the
// backend-assisted sign-up and to read a user's email on first sign-in, since
// default session tokens carry only the Clerk user id.

const CLERK_API = 'https://api.clerk.com/v1';

export class ClerkApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errors: { code?: string; message?: string; long_message?: string; meta?: unknown }[] = []
  ) {
    super(message);
    this.name = 'ClerkApiError';
  }
}

export interface ClerkProfile {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  imageUrl: string | null;
}

export function isClerkApiConfigured(): boolean {
  return Boolean(process.env.CLERK_SECRET_KEY?.trim());
}

interface ClerkUserBody {
  id: string;
  first_name: string | null;
  last_name: string | null;
  image_url?: string | null;
  primary_email_address_id: string | null;
  email_addresses?: {
    id: string;
    email_address: string;
    verification?: { status?: string } | null;
  }[];
}

function toProfile(u: ClerkUserBody): ClerkProfile {
  const primary =
    u.email_addresses?.find((e) => e.id === u.primary_email_address_id) ?? u.email_addresses?.[0];
  const verified = primary?.verification?.status === 'verified';
  return {
    id: u.id,
    email: primary && verified ? primary.email_address.toLowerCase() : null,
    firstName: u.first_name,
    lastName: u.last_name,
    imageUrl: u.image_url ?? null,
  };
}

async function clerkFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const secret = process.env.CLERK_SECRET_KEY?.trim();
  if (!secret) throw new ClerkApiError('CLERK_SECRET_KEY is not set', 503);

  const res = await fetch(`${CLERK_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
    signal: AbortSignal.timeout(8000),
  });
  const body = (await res.json().catch(() => null)) as
    | (T & { errors?: { code?: string; message?: string }[] })
    | null;
  if (!res.ok) {
    throw new ClerkApiError(`Clerk API ${res.status}`, res.status, body?.errors ?? []);
  }
  return body as T;
}

/** Profile for a Clerk user id; email is only returned once verified. */
export async function getClerkProfile(userId: string): Promise<ClerkProfile> {
  const u = await clerkFetch<ClerkUserBody>(`/users/${encodeURIComponent(userId)}`);
  return toProfile(u);
}

/** Creates a Clerk user with a password. Backend-created emails count as verified. */
export async function createClerkUser(email: string, password: string): Promise<ClerkProfile> {
  const u = await clerkFetch<ClerkUserBody>('/users', {
    method: 'POST',
    body: JSON.stringify({ email_address: [email], password }),
  });
  return toProfile(u);
}

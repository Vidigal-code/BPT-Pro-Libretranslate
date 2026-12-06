import { RATE_LIMIT } from '../shared/config';

export interface RateLimitOptions {
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
  timestamps: number[];
}

const STORAGE_KEY = 'requestTimestamps';
const MS_PER_SECOND = 1000;

/** Sliding-window rate limit: pure so it can be evaluated against any clock. */
export function evaluateRateLimit(
  timestamps: readonly number[],
  now: number,
  options: RateLimitOptions,
): RateLimitDecision {
  const active = timestamps.filter((timestamp) => now - timestamp < options.windowMs);
  const oldest = active[0];
  if (oldest === undefined || active.length < options.maxRequests) {
    return { allowed: true, retryAfterSeconds: 0, timestamps: [...active, now] };
  }
  const retryAfterSeconds = Math.ceil((options.windowMs - (now - oldest)) / MS_PER_SECOND);
  return { allowed: false, retryAfterSeconds, timestamps: active };
}

/**
 * Reserves a request slot. State lives in session storage because the service
 * worker is terminated when idle and would otherwise forget recent requests.
 */
export async function acquireRequestSlot(now: number = Date.now()): Promise<RateLimitDecision> {
  const stored = await chrome.storage.session.get(STORAGE_KEY);
  const raw: unknown = stored[STORAGE_KEY];
  const timestamps = Array.isArray(raw) ? raw.filter((value) => typeof value === 'number') : [];
  const decision = evaluateRateLimit(timestamps, now, RATE_LIMIT);
  await chrome.storage.session.set({ [STORAGE_KEY]: decision.timestamps });
  return decision;
}

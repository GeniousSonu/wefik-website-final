import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "../redis.js";

const inMemoryStore = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 10;

function cleanupInMemory() {
  const now = Date.now();
  for (const [key, record] of inMemoryStore.entries()) {
    if (now - record.timestamp > WINDOW_MS) {
      inMemoryStore.delete(key);
    }
  }
}

function checkInMemoryLimit(scopedKey) {
  cleanupInMemory();
  const now = Date.now();
  const record = inMemoryStore.get(scopedKey);

  if (!record || now - record.timestamp > WINDOW_MS) {
    inMemoryStore.set(scopedKey, { count: 1, timestamp: now });
    return { success: true, remaining: MAX_REQUESTS - 1 };
  }

  if (record.count >= MAX_REQUESTS) {
    return { success: false, remaining: 0 };
  }

  record.count += 1;
  return { success: true, remaining: MAX_REQUESTS - record.count };
}

const upstashLimiters = new Map();

function getUpstashLimiter(scope) {
  if (!upstashLimiters.has(scope)) {
    try {
      upstashLimiters.set(
        scope,
        new Ratelimit({
          redis: redis,
          limiter: Ratelimit.slidingWindow(MAX_REQUESTS, "60 s"),
          prefix: `wefik:${scope}:ratelimit`,
        })
      );
    } catch {
      upstashLimiters.set(scope, null);
    }
  }
  return upstashLimiters.get(scope);
}

export async function checkRateLimit(scope, identifier) {
  const scopedKey = `${scope}:${identifier}`;
  const limiter = getUpstashLimiter(scope);

  if (limiter) {
    try {
      return await limiter.limit(identifier);
    } catch {
      return checkInMemoryLimit(scopedKey);
    }
  }

  return checkInMemoryLimit(scopedKey);
}

export async function checkChatRateLimit(identifier) {
  return checkRateLimit("chat", identifier);
}

export async function checkSupportRateLimit(identifier) {
  return checkRateLimit("support", identifier);
}

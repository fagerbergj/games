import * as Sentry from "@sentry/node";
import { parseSentryDsn, SENTRY_NO_PII_DATA_COLLECTION } from "@games/sentry";

let initialized = false;

export function initGameServerSentry(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (initialized) return true;

  const parsed = parseSentryDsn(env.SENTRY_DSN);
  if (!parsed) return false;

  Sentry.init({
    dsn: parsed.raw,
    environment: env.SENTRY_ENVIRONMENT?.trim() || "production",
    release: env.SENTRY_RELEASE?.trim() || undefined,
    dataCollection: SENTRY_NO_PII_DATA_COLLECTION,
  });
  initialized = true;
  return true;
}

export function captureGameServerError(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (!initialized) return;
  try {
    Sentry.captureException(error, context ? { extra: context } : undefined);
  } catch {
    // Error reporting must never disrupt game server handling.
  }
}

export async function closeGameServerSentry(timeoutMs = 2000): Promise<boolean> {
  if (!initialized) return true;
  initialized = false;
  try {
    return await Sentry.close(timeoutMs);
  } catch {
    return false;
  }
}

export function resetGameServerSentryForTesting(): void {
  initialized = false;
}

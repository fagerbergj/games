import { SENTRY_NO_PII_DATA_COLLECTION } from "@games/sentry";

export type SentryClientConfig =
  | { enabled: false }
  | {
      enabled: true;
      dsn: string;
      tunnel: string;
      environment: string;
      release: string | null;
    };

type SentryBrowserModule = typeof import("@sentry/browser");

let initPromise: Promise<boolean> | null = null;
let sentryModule: SentryBrowserModule | null = null;

async function bootstrapWebSentry(): Promise<boolean> {
  try {
    const response = await fetch("/api/sentry/config", { cache: "no-store" });
    if (!response.ok) return false;

    const config = (await response.json()) as SentryClientConfig;
    if (!config || !config.enabled || !config.dsn) return false;

    const Sentry = await import("@sentry/browser");
    Sentry.init({
      dsn: config.dsn,
      tunnel: config.tunnel,
      environment: config.environment,
      release: config.release ?? undefined,
      dataCollection: SENTRY_NO_PII_DATA_COLLECTION,
    });
    sentryModule = Sentry;
    return true;
  } catch {
    return false;
  }
}

export function initWebSentry(): Promise<boolean> {
  if (!initPromise) {
    initPromise = bootstrapWebSentry();
  }
  return initPromise;
}

function sendException(
  Sentry: SentryBrowserModule,
  error: unknown,
  context?: Record<string, unknown>,
): void {
  try {
    Sentry.captureException(error, context ? { extra: context } : undefined);
  } catch {
    // Error reporting must never throw into application code.
  }
}

export function captureClientError(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (sentryModule) {
    sendException(sentryModule, error, context);
    return;
  }

  if (initPromise) {
    void initPromise.then((enabled) => {
      if (enabled && sentryModule) {
        sendException(sentryModule, error, context);
      }
    });
  }
}

export function resetWebSentryForTesting(): void {
  initPromise = null;
  sentryModule = null;
}

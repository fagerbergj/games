import type { Instrumentation } from "next";
import { parseSentryDsn, SENTRY_NO_PII_DATA_COLLECTION } from "@games/sentry";

type SentryNodeModule = typeof import("@sentry/node");

let initialized = false;
let sentryNode: SentryNodeModule | null = null;

function getServerDsn() {
  return parseSentryDsn(process.env.SENTRY_SERVER_DSN || process.env.SENTRY_WEB_DSN);
}

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (initialized) return;

  const parsed = getServerDsn();
  if (!parsed) return;

  const Sentry = await import("@sentry/node");
  Sentry.init({
    dsn: parsed.raw,
    environment: process.env.SENTRY_ENVIRONMENT?.trim() || "production",
    release: process.env.SENTRY_RELEASE?.trim() || undefined,
    dataCollection: SENTRY_NO_PII_DATA_COLLECTION,
  });
  sentryNode = Sentry;
  initialized = true;
}

export const onRequestError: Instrumentation.onRequestError = async (
  err,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (!initialized) {
    await register();
  }
  if (!sentryNode) return;

  sentryNode.captureException(err, {
    extra: {
      routerKind: context.routerKind,
      routePath: context.routePath,
      routeType: context.routeType,
      renderSource: context.renderSource,
      method: request.method,
      path: request.path,
    },
  });
};

export function resetInstrumentationForTesting(): void {
  initialized = false;
  sentryNode = null;
}

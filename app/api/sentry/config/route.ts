import { parseSentryDsn } from "@games/sentry";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const parsed = parseSentryDsn(process.env.SENTRY_WEB_DSN);
  const headers = { "Cache-Control": "no-store" };

  if (!parsed) {
    return Response.json({ enabled: false }, { headers });
  }

  return Response.json(
    {
      enabled: true,
      dsn: parsed.raw,
      tunnel: "/api/sentry/tunnel",
      environment: process.env.SENTRY_ENVIRONMENT?.trim() || "production",
      release: process.env.SENTRY_RELEASE?.trim() || null,
    },
    { headers },
  );
}

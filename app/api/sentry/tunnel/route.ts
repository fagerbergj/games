import { parseSentryDsn, validateEnvelopeDsn } from "@games/sentry";

export const dynamic = "force-dynamic";

const MAX_ENVELOPE_BYTES = 512 * 1024;
const UPSTREAM_TIMEOUT_MS = 10_000;
const NULL_BODY_STATUSES = new Set([204, 205, 304]);

async function readBodyWithLimit(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!request.body) return new Uint8Array(new ArrayBuffer(0));

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }

  const combined = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

export async function POST(request: Request): Promise<Response> {
  const expected = parseSentryDsn(process.env.SENTRY_WEB_DSN);
  if (!expected) {
    return new Response("Sentry tunnel disabled", { status: 404 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_ENVELOPE_BYTES) {
    return new Response("Envelope exceeds maximum size", { status: 413 });
  }

  const body = await readBodyWithLimit(request, MAX_ENVELOPE_BYTES);
  if (!body) {
    return new Response("Envelope exceeds maximum size", { status: 413 });
  }

  const validation = validateEnvelopeDsn(body, expected);
  if (!validation.ok) {
    const status = validation.reason === "mismatch" ? 403 : 400;
    return new Response(`Invalid envelope: ${validation.reason}`, { status });
  }

  try {
    const upstream = await fetch(expected.envelopeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${expected.publicKey}`,
      },
      body,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    const contentType = upstream.headers.get("content-type");
    const responseHeaders = contentType ? { "Content-Type": contentType } : undefined;
    if (NULL_BODY_STATUSES.has(upstream.status)) {
      return new Response(null, { status: upstream.status, headers: responseHeaders });
    }

    const upstreamBody = await upstream.arrayBuffer();
    return new Response(upstreamBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return new Response("Upstream Sentry unreachable", { status: 502 });
  }
}

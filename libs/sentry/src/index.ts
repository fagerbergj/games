export interface ParsedDsn {
  raw: string;
  origin: string;
  publicKey: string;
  projectId: string;
  envelopeUrl: string;
}

export type EnvelopeValidationResult =
  | { ok: true }
  | { ok: false; reason: "malformed" | "mismatch" };

/**
 * Sentry v11 defaults to collecting user info, cookies, headers, bodies, and query params.
 * Explicitly disable PII collection across browser and server runtimes.
 */
export const SENTRY_NO_PII_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [] as never[],
  urlQueryParams: false,
};

const PUBLIC_KEY_PATTERN = /^[a-zA-Z0-9_-]+$/;
const PROJECT_PATH_PATTERN = /^\/(\d+)$/;

/**
 * Validates and parses a Sentry/GlitchTip DSN of the form `http(s)://<publicKey>@<host[:port]>/<projectId>`.
 */
export function parseSentryDsn(raw: string | undefined | null): ParsedDsn | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.username || !PUBLIC_KEY_PATTERN.test(url.username)) return null;
  if (url.search || url.hash) return null;

  const pathMatch = PROJECT_PATH_PATTERN.exec(url.pathname);
  if (!pathMatch) return null;

  const projectId = pathMatch[1];
  return {
    raw: trimmed,
    origin: url.origin,
    publicKey: url.username,
    projectId,
    envelopeUrl: `${url.origin}/api/${projectId}/envelope/`,
  };
}

/**
 * Parses the first newline-delimited JSON header of a Sentry envelope and enforces
 * an exact match on origin, publicKey, and projectId to prevent SSRF / open relay abuse.
 */
export function validateEnvelopeDsn(
  body: Uint8Array,
  expected: ParsedDsn,
): EnvelopeValidationResult {
  if (body.byteLength === 0) return { ok: false, reason: "malformed" };

  const newlineIdx = body.indexOf(0x0a);
  const headerSlice = newlineIdx === -1 ? body : body.subarray(0, newlineIdx);

  let headerText: string;
  try {
    headerText = new TextDecoder("utf-8", { fatal: true }).decode(headerSlice);
  } catch {
    return { ok: false, reason: "malformed" };
  }

  let header: unknown;
  try {
    header = JSON.parse(headerText);
  } catch {
    return { ok: false, reason: "malformed" };
  }

  if (typeof header !== "object" || header === null || Array.isArray(header)) {
    return { ok: false, reason: "malformed" };
  }

  const dsnValue = (header as Record<string, unknown>).dsn;
  if (typeof dsnValue !== "string") return { ok: false, reason: "malformed" };

  const headerDsn = parseSentryDsn(dsnValue);
  if (!headerDsn) return { ok: false, reason: "malformed" };

  const matches =
    headerDsn.origin === expected.origin &&
    headerDsn.publicKey === expected.publicKey &&
    headerDsn.projectId === expected.projectId;

  return matches ? { ok: true } : { ok: false, reason: "mismatch" };
}

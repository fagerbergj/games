// @vitest-environment node
import { GET as getConfig } from "../config/route";
import { POST as postTunnel } from "../tunnel/route";

const VALID_DSN = "https://abc123@glitchtip.example.com/42";
const ENVELOPE_URL = "https://glitchtip.example.com/api/42/envelope/";

const envKeys = ["SENTRY_WEB_DSN", "SENTRY_ENVIRONMENT", "SENTRY_RELEASE"] as const;
let savedEnv: Record<string, string | undefined>;

beforeEach(() => {
  savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));
  for (const k of envKeys) delete process.env[k];
});

afterEach(() => {
  for (const k of envKeys) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
  vi.restoreAllMocks();
});

describe("GET /api/sentry/config", () => {
  test("returns disabled when SENTRY_WEB_DSN is unset", async () => {
    const res = await getConfig();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ enabled: false });
  });

  test("returns disabled when SENTRY_WEB_DSN is invalid", async () => {
    process.env.SENTRY_WEB_DSN = "not-a-valid-dsn";
    const res = await getConfig();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ enabled: false });
  });

  test("returns runtime config with defaults when SENTRY_WEB_DSN is valid", async () => {
    process.env.SENTRY_WEB_DSN = VALID_DSN;
    const res = await getConfig();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({
      enabled: true,
      dsn: VALID_DSN,
      tunnel: "/api/sentry/tunnel",
      environment: "production",
      release: null,
    });
  });

  test("includes configured environment and release", async () => {
    process.env.SENTRY_WEB_DSN = VALID_DSN;
    process.env.SENTRY_ENVIRONMENT = "staging";
    process.env.SENTRY_RELEASE = "games@1.2.3";
    const res = await getConfig();
    expect(await res.json()).toEqual({
      enabled: true,
      dsn: VALID_DSN,
      tunnel: "/api/sentry/tunnel",
      environment: "staging",
      release: "games@1.2.3",
    });
  });
});

describe("POST /api/sentry/tunnel", () => {
  const makeRequest = (body: BodyInit | null, headers?: HeadersInit) =>
    new Request("http://localhost/api/sentry/tunnel", {
      method: "POST",
      body,
      headers,
    });

  test("returns 404 when SENTRY_WEB_DSN is unset or invalid", async () => {
    const res1 = await postTunnel(makeRequest("{}\n"));
    expect(res1.status).toBe(404);

    process.env.SENTRY_WEB_DSN = "invalid";
    const res2 = await postTunnel(makeRequest("{}\n"));
    expect(res2.status).toBe(404);
  });

  test("returns 413 when Content-Length exceeds 512 KiB", async () => {
    process.env.SENTRY_WEB_DSN = VALID_DSN;
    const res = await postTunnel(
      makeRequest("small", { "content-length": String(512 * 1024 + 1) }),
    );
    expect(res.status).toBe(413);
  });

  test("returns 413 when actual streamed body exceeds 512 KiB", async () => {
    process.env.SENTRY_WEB_DSN = VALID_DSN;
    const oversized = new Uint8Array(512 * 1024 + 10);
    const res = await postTunnel(makeRequest(oversized));
    expect(res.status).toBe(413);
  });

  test("returns 400 for malformed envelope payload", async () => {
    process.env.SENTRY_WEB_DSN = VALID_DSN;
    const res = await postTunnel(makeRequest("not-json\n"));
    expect(res.status).toBe(400);
  });

  test("returns 403 when envelope DSN does not match configured SENTRY_WEB_DSN", async () => {
    process.env.SENTRY_WEB_DSN = VALID_DSN;
    const evilEnvelope = `${JSON.stringify({ dsn: "https://abc123@evil.attacker.test/42" })}\n{}`;
    const res = await postTunnel(makeRequest(evilEnvelope));
    expect(res.status).toBe(403);
  });

  test("relays valid envelope bytes and headers upstream and returns upstream response", async () => {
    process.env.SENTRY_WEB_DSN = VALID_DSN;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "evt-1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const rawEnvelope = `${JSON.stringify({ dsn: VALID_DSN, event_id: "evt-1" })}\n{"type":"event"}\n{"message":"boom"}`;
    const res = await postTunnel(makeRequest(rawEnvelope));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "evt-1" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [calledUrl, init] = fetchSpy.mock.calls[0];
    expect(calledUrl).toBe(ENVELOPE_URL);
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({
      "Content-Type": "application/x-sentry-envelope",
      "X-Sentry-Auth": "Sentry sentry_version=7, sentry_key=abc123",
    });
    expect(new TextDecoder().decode(init?.body as Uint8Array)).toBe(rawEnvelope);
  });

  test("handles 204 upstream response without throwing", async () => {
    process.env.SENTRY_WEB_DSN = VALID_DSN;
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 204 }));
    const rawEnvelope = `${JSON.stringify({ dsn: VALID_DSN })}\n`;
    const res = await postTunnel(makeRequest(rawEnvelope));
    expect(res.status).toBe(204);
  });

  test("returns 502 when upstream fetch fails", async () => {
    process.env.SENTRY_WEB_DSN = VALID_DSN;
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));
    const rawEnvelope = `${JSON.stringify({ dsn: VALID_DSN })}\n`;
    const res = await postTunnel(makeRequest(rawEnvelope));
    expect(res.status).toBe(502);
  });
});

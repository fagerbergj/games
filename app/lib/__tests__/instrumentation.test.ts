// @vitest-environment node
import { SENTRY_NO_PII_DATA_COLLECTION } from "@games/sentry";

const mockInit = vi.fn();
const mockCaptureException = vi.fn();

vi.mock("@sentry/node", () => ({
  init: mockInit,
  captureException: mockCaptureException,
}));

import { register, onRequestError, resetInstrumentationForTesting } from "../../../instrumentation";

const envKeys = [
  "NEXT_RUNTIME",
  "SENTRY_SERVER_DSN",
  "SENTRY_WEB_DSN",
  "SENTRY_ENVIRONMENT",
  "SENTRY_RELEASE",
] as const;

let savedEnv: Record<string, string | undefined>;

beforeEach(() => {
  savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));
  for (const k of envKeys) delete process.env[k];
  resetInstrumentationForTesting();
  mockInit.mockReset();
  mockCaptureException.mockReset();
});

afterEach(() => {
  for (const k of envKeys) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
});

describe("Next.js server instrumentation", () => {
  test("does nothing outside nodejs runtime or when no valid DSN is configured", async () => {
    process.env.SENTRY_SERVER_DSN = "https://key@glitchtip.example.com/1";
    process.env.NEXT_RUNTIME = "edge";
    await register();
    expect(mockInit).not.toHaveBeenCalled();

    process.env.NEXT_RUNTIME = "nodejs";
    delete process.env.SENTRY_SERVER_DSN;
    await register();
    expect(mockInit).not.toHaveBeenCalled();
  });

  test("initializes @sentry/node with SENTRY_SERVER_DSN or fallback SENTRY_WEB_DSN and captures request errors", async () => {
    process.env.NEXT_RUNTIME = "nodejs";
    process.env.SENTRY_WEB_DSN = "https://webkey@glitchtip.example.com/2";
    process.env.SENTRY_ENVIRONMENT = "production";
    process.env.SENTRY_RELEASE = "games@2.0.0";

    await register();
    expect(mockInit).toHaveBeenCalledTimes(1);
    expect(mockInit).toHaveBeenCalledWith({
      dsn: "https://webkey@glitchtip.example.com/2",
      environment: "production",
      release: "games@2.0.0",
      dataCollection: SENTRY_NO_PII_DATA_COLLECTION,
    });

    const err = Object.assign(new Error("RSC failure"), { digest: "dig-1" });
    await onRequestError(
      err,
      {
        path: "/games/blackjack",
        method: "GET",
        headers: { cookie: "secret=123", authorization: "Bearer secret" },
      },
      {
        routerKind: "App Router",
        routePath: "/games/blackjack",
        routeType: "render",
        renderSource: "react-server-components",
        revalidateReason: undefined,
      },
    );

    expect(mockCaptureException).toHaveBeenCalledWith(err, {
      extra: {
        routerKind: "App Router",
        routePath: "/games/blackjack",
        routeType: "render",
        renderSource: "react-server-components",
        method: "GET",
        path: "/games/blackjack",
      },
    });
  });

  test("prefers SENTRY_SERVER_DSN over SENTRY_WEB_DSN", async () => {
    process.env.NEXT_RUNTIME = "nodejs";
    process.env.SENTRY_SERVER_DSN = "https://srvkey@glitchtip.example.com/5";
    process.env.SENTRY_WEB_DSN = "https://webkey@glitchtip.example.com/2";

    await register();
    expect(mockInit).toHaveBeenCalledWith(
      expect.objectContaining({ dsn: "https://srvkey@glitchtip.example.com/5" }),
    );
  });
});

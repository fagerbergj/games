import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SENTRY_NO_PII_DATA_COLLECTION } from "@games/sentry";

const mockInit = vi.fn();
const mockCaptureException = vi.fn();

vi.mock("@sentry/browser", () => ({
  init: mockInit,
  captureException: mockCaptureException,
}));

import {
  initWebSentry,
  captureClientError,
  resetWebSentryForTesting,
} from "../sentry-client";
import SentryInit from "../../components/SentryInit";
import RouteError from "../../error";
import GlobalError from "../../global-error";

beforeEach(() => {
  resetWebSentryForTesting();
  mockInit.mockReset();
  mockCaptureException.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("sentry-client", () => {
  test("does not initialize when /api/sentry/config reports disabled", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ enabled: false }), { status: 200 }),
    );

    expect(await initWebSentry()).toBe(false);
    expect(fetchSpy).toHaveBeenCalledWith("/api/sentry/config", { cache: "no-store" });
    expect(mockInit).not.toHaveBeenCalled();
  });

  test("lazily imports and initializes @sentry/browser with PII disabled when enabled", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          enabled: true,
          dsn: "https://key@glitchtip.example.com/1",
          tunnel: "/api/sentry/tunnel",
          environment: "production",
          release: "games@1.0.0",
        }),
        { status: 200 },
      ),
    );

    const [first, second] = await Promise.all([initWebSentry(), initWebSentry()]);
    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(mockInit).toHaveBeenCalledTimes(1);
    expect(mockInit).toHaveBeenCalledWith({
      dsn: "https://key@glitchtip.example.com/1",
      tunnel: "/api/sentry/tunnel",
      environment: "production",
      release: "games@1.0.0",
      dataCollection: SENTRY_NO_PII_DATA_COLLECTION,
    });
  });

  test("swallows fetch failures silently", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    expect(await initWebSentry()).toBe(false);
    expect(mockInit).not.toHaveBeenCalled();
  });

  test("captureClientError is a no-op before initialization and captures after initialization", async () => {
    const err = new Error("boom");
    captureClientError(err, { boundary: "route" });
    expect(mockCaptureException).not.toHaveBeenCalled();

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          enabled: true,
          dsn: "https://key@glitchtip.example.com/1",
          tunnel: "/api/sentry/tunnel",
          environment: "production",
          release: null,
        }),
        { status: 200 },
      ),
    );

    await initWebSentry();
    captureClientError(err, { boundary: "route" });
    expect(mockCaptureException).toHaveBeenCalledWith(err, { extra: { boundary: "route" } });
  });

  test("SentryInit fetches config on mount and renders nothing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ enabled: false }), { status: 200 }),
    );
    const { container } = render(<SentryInit />);
    expect(container.firstChild).toBeNull();
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
  });

  test("RouteError captures the error and lets the user retry", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          enabled: true,
          dsn: "https://key@glitchtip.example.com/1",
          tunnel: "/api/sentry/tunnel",
          environment: "production",
          release: null,
        }),
        { status: 200 },
      ),
    );
    await initWebSentry();

    const reset = vi.fn();
    const err = Object.assign(new Error("page crashed"), { digest: "abc" });
    render(<RouteError error={err} reset={reset} />);

    expect(mockCaptureException).toHaveBeenCalledWith(err, {
      extra: { boundary: "route", digest: "abc" },
    });
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  test("GlobalError initializes Sentry if needed, captures error, and lets the user retry", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          enabled: true,
          dsn: "https://key@glitchtip.example.com/1",
          tunnel: "/api/sentry/tunnel",
          environment: "production",
          release: null,
        }),
        { status: 200 },
      ),
    );

    const reset = vi.fn();
    const err = Object.assign(new Error("layout crashed"), { digest: "xyz" });
    render(<GlobalError error={err} reset={reset} />);

    await waitFor(() =>
      expect(mockCaptureException).toHaveBeenCalledWith(err, {
        extra: { boundary: "global", digest: "xyz" },
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});

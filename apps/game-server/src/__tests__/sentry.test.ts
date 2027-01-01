// @vitest-environment node
import type { AddressInfo } from "node:net";
import type { ClientMessage, RoomSnapshot } from "@game-rules/blackjack/protocol";
import { SENTRY_NO_PII_DATA_COLLECTION } from "@games/sentry";

const { mockInit, mockCaptureException, mockClose } = vi.hoisted(() => ({
  mockInit: vi.fn(),
  mockCaptureException: vi.fn(),
  mockClose: vi.fn().mockResolvedValue(true),
}));

vi.mock("@sentry/node", () => ({
  init: mockInit,
  captureException: mockCaptureException,
  close: mockClose,
}));

import {
  initGameServerSentry,
  captureGameServerError,
  closeGameServerSentry,
  resetGameServerSentryForTesting,
} from "../sentry";
import { startGameServer } from "../server";
import { connect as connectAs } from "./ws-client";

const VALID_DSN = "https://serverkey@glitchtip.example.com/9";

beforeEach(() => {
  resetGameServerSentryForTesting();
  mockInit.mockReset();
  mockCaptureException.mockReset();
  mockClose.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("game-server sentry helper", () => {
  test("is a complete no-op when SENTRY_DSN is unset or invalid", async () => {
    expect(initGameServerSentry({})).toBe(false);
    expect(initGameServerSentry({ SENTRY_DSN: "not-a-dsn" })).toBe(false);
    expect(mockInit).not.toHaveBeenCalled();

    captureGameServerError(new Error("ignored"), { source: "test" });
    expect(mockCaptureException).not.toHaveBeenCalled();

    expect(await closeGameServerSentry(500)).toBe(true);
    expect(mockClose).not.toHaveBeenCalled();
  });

  test("initializes @sentry/node, captures errors, and flushes on close when SENTRY_DSN is valid", async () => {
    expect(
      initGameServerSentry({
        SENTRY_DSN: VALID_DSN,
        SENTRY_ENVIRONMENT: "staging",
        SENTRY_RELEASE: "game-server@1.2.3",
      }),
    ).toBe(true);

    // Second call is idempotent.
    expect(initGameServerSentry({ SENTRY_DSN: VALID_DSN })).toBe(true);
    expect(mockInit).toHaveBeenCalledTimes(1);
    expect(mockInit).toHaveBeenCalledWith({
      dsn: VALID_DSN,
      environment: "staging",
      release: "game-server@1.2.3",
      dataCollection: SENTRY_NO_PII_DATA_COLLECTION,
    });

    const err = new Error("unexpected ws boom");
    captureGameServerError(err, { source: "ws.message" });
    expect(mockCaptureException).toHaveBeenCalledWith(err, {
      extra: { source: "ws.message" },
    });

    expect(await closeGameServerSentry(2000)).toBe(true);
    expect(mockClose).toHaveBeenCalledWith(2000);

    // After closing, further captures are no-ops.
    mockCaptureException.mockReset();
    captureGameServerError(new Error("after close"));
    expect(mockCaptureException).not.toHaveBeenCalled();
  });

  test("captures unexpected errors thrown by room handlers during WebSocket message handling", async () => {
    initGameServerSentry({ SENTRY_DSN: VALID_DSN });
    vi.spyOn(console, "error").mockImplementation(() => {});

    const server = startGameServer({ port: 0, beatMs: 5 });
    try {
      await new Promise((resolve) => server.wss.once("listening", resolve));
      const url = `ws://127.0.0.1:${(server.wss.address() as AddressInfo).port}/ws`;
      const client = await connectAs<RoomSnapshot, ClientMessage>(url);
      client.send({ type: "create", name: "Ann" });
      const { code } = (await client.next((m) => m.type === "joined")) as { code: string };

      const room = server.rooms.get(code)!;
      const boom = new Error("room handler exploded");
      vi.spyOn(room, "receive").mockImplementation(() => {
        throw boom;
      });

      client.send({ type: "sit", seat: 0 });
      expect(await client.next((m) => m.type === "error")).toEqual({
        type: "error",
        message: "internal error",
      });
      expect(mockCaptureException).toHaveBeenCalledWith(boom, {
        extra: { source: "ws.message", game: "blackjack", roomCode: code },
      });
      client.ws.close();
    } finally {
      await server.close();
    }
  });
});

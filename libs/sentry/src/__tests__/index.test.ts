// @vitest-environment node
import { parseSentryDsn, validateEnvelopeDsn } from "../index";

const VALID_HTTPS_DSN = "https://abc123def456@glitchtip.example.com/42";
const VALID_HTTP_DSN = "http://pub_key-1@glitchtip.internal:8000/7";

describe("parseSentryDsn", () => {
  test("parses a valid https DSN", () => {
    expect(parseSentryDsn(VALID_HTTPS_DSN)).toEqual({
      raw: VALID_HTTPS_DSN,
      origin: "https://glitchtip.example.com",
      publicKey: "abc123def456",
      projectId: "42",
      envelopeUrl: "https://glitchtip.example.com/api/42/envelope/",
    });
  });

  test("parses a valid http DSN with custom port and trims whitespace", () => {
    expect(parseSentryDsn(`  ${VALID_HTTP_DSN}  `)).toEqual({
      raw: VALID_HTTP_DSN,
      origin: "http://glitchtip.internal:8000",
      publicKey: "pub_key-1",
      projectId: "7",
      envelopeUrl: "http://glitchtip.internal:8000/api/7/envelope/",
    });
  });

  test("normalizes default ports in origin", () => {
    const parsed = parseSentryDsn("https://abc123@glitchtip.example.com:443/1");
    expect(parsed?.origin).toBe("https://glitchtip.example.com");
    expect(parsed?.envelopeUrl).toBe("https://glitchtip.example.com/api/1/envelope/");
  });

  test.each([
    undefined,
    null,
    "",
    "   ",
    "not-a-url",
    "ftp://abc@glitchtip.example.com/1",
    "javascript:alert(1)",
    "file:///1",
    "https://glitchtip.example.com/1",
    "https://abc@glitchtip.example.com/",
    "https://abc@glitchtip.example.com",
    "https://abc@glitchtip.example.com/notanumber",
    "https://abc@glitchtip.example.com/1/2",
    "https://abc@glitchtip.example.com/prefix/1",
    "https://abc@glitchtip.example.com/1/",
    "https://abc@glitchtip.example.com/1?foo=bar",
    "https://abc@glitchtip.example.com/1#hash",
    "https://bad%20key@glitchtip.example.com/1",
  ])("rejects invalid DSN %j", (raw) => {
    expect(parseSentryDsn(raw)).toBeNull();
  });
});

describe("validateEnvelopeDsn", () => {
  const expected = parseSentryDsn(VALID_HTTPS_DSN)!;
  const encode = (text: string) => new TextEncoder().encode(text);

  test("accepts a multi-line envelope whose header DSN matches exactly", () => {
    const body = encode(
      `${JSON.stringify({ event_id: "1", dsn: VALID_HTTPS_DSN })}\n{"type":"event"}\n{"message":"boom"}\n`,
    );
    expect(validateEnvelopeDsn(body, expected)).toEqual({ ok: true });
  });

  test("accepts CRLF headers and arbitrary binary bytes after the first newline", () => {
    const header = encode(`${JSON.stringify({ dsn: VALID_HTTPS_DSN })}\r\n`);
    const binaryPayload = new Uint8Array([0xff, 0xfe, 0x00, 0x80]);
    const combined = new Uint8Array(header.length + binaryPayload.length);
    combined.set(header, 0);
    combined.set(binaryPayload, header.length);
    expect(validateEnvelopeDsn(combined, expected)).toEqual({ ok: true });
  });

  test("accepts a single-line header-only envelope with matching DSN", () => {
    const body = encode(JSON.stringify({ dsn: VALID_HTTPS_DSN }));
    expect(validateEnvelopeDsn(body, expected)).toEqual({ ok: true });
  });

  test("accepts equivalent default-port DSN representation", () => {
    const body = encode(
      `${JSON.stringify({ dsn: "https://abc123def456@glitchtip.example.com:443/42" })}\n`,
    );
    expect(validateEnvelopeDsn(body, expected)).toEqual({ ok: true });
  });

  test.each([
    ["empty body", new Uint8Array(0)],
    ["non-JSON header", encode("not json\n")],
    ["JSON array header", encode("[]\n")],
    ["JSON primitive header", encode('"hello"\n')],
    ["missing dsn field", encode('{"event_id":"1"}\n')],
    ["non-string dsn field", encode('{"dsn":123}\n')],
    ["unparseable dsn field", encode('{"dsn":"not-a-dsn"}\n')],
    ["invalid UTF-8 header", new Uint8Array([0xff, 0xfe, 0x0a])],
  ])("returns malformed for %s", (_label, body) => {
    expect(validateEnvelopeDsn(body, expected)).toEqual({ ok: false, reason: "malformed" });
  });

  test.each([
    ["different host", "https://abc123def456@evil.example.com/42"],
    ["different protocol", "http://abc123def456@glitchtip.example.com/42"],
    ["different port", "https://abc123def456@glitchtip.example.com:8443/42"],
    ["different publicKey", "https://otherkey@glitchtip.example.com/42"],
    ["different projectId", "https://abc123def456@glitchtip.example.com/99"],
  ])("returns mismatch for %s", (_label, dsn) => {
    const body = encode(`${JSON.stringify({ dsn })}\n`);
    expect(validateEnvelopeDsn(body, expected)).toEqual({ ok: false, reason: "mismatch" });
  });
});

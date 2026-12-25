import { afterEach, describe, expect, it, vi } from "vitest";
import { api, onSessionLost } from "./api";

const respond = (body: string | null, status: number) => {
  const mock = vi.fn<typeof fetch>(async () => new Response(body, { status }));
  vi.stubGlobal("fetch", mock);
  return mock;
};

afterEach(() => vi.unstubAllGlobals());

describe("api", () => {
  it("gövdeyi JSON olarak /api/v1 altına gönderir ve yanıtı döner", async () => {
    const mock = respond('{"id":"1"}', 200);
    await expect(api("/auth/login", { method: "POST", body: { email: "a" } })).resolves.toEqual({ id: "1" });
    const [url, init] = mock.mock.calls[0];
    expect(url).toBe("/api/v1/auth/login");
    expect(init).toMatchObject({ method: "POST", body: '{"email":"a"}', headers: { "Content-Type": "application/json" } });
  });

  it("204 yanıtında undefined döner", async () => {
    respond(null, 204);
    await expect(api("/auth/logout", { method: "POST" })).resolves.toBeUndefined();
  });

  it("hata yanıtını ApiError yapar", async () => {
    respond('{"statusCode":401,"code":"UNAUTHENTICATED","message":"x"}', 401);
    await expect(api("/auth/me")).rejects.toMatchObject({ status: 401, code: "UNAUTHENTICATED" });
  });

  it("oturum kapanmışsa haber verir; oturumu okuyan istekte ve başka hatalarda vermez", async () => {
    const lost = vi.fn();
    const stop = onSessionLost(lost);
    respond('{"code":"UNAUTHENTICATED"}', 401);
    await api("/auth/me").catch(() => {});
    expect(lost).not.toHaveBeenCalled();
    await expect(api("/me", { method: "PATCH", body: {} })).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    expect(lost).toHaveBeenCalledTimes(1);
    respond('{"code":"INVALID_CREDENTIALS"}', 401);
    await api("/auth/login", { method: "POST", body: {} }).catch(() => {});
    expect(lost).toHaveBeenCalledTimes(1);
    stop();
    respond('{"code":"UNAUTHENTICATED"}', 401);
    await api("/me").catch(() => {});
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it("JSON olmayan yanıtları ayırır", async () => {
    respond("Internal Server Error", 500);
    await expect(api("/auth/me")).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    respond("<html></html>", 200);
    await expect(api("/auth/me")).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
  });

  it("bağlantı yoksa NETWORK_ERROR verir, iptal edilen isteğe dokunmaz", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api("/auth/me")).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    const abort = new AbortController();
    abort.abort();
    await expect(api("/auth/me", { signal: abort.signal })).rejects.toBeInstanceOf(TypeError);
  });
});

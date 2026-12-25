import { ApiError, isApiError, toApiError } from "./api-errors";

/*
  Backend'e giden bütün istekler buradan geçer. Yalnızca tarayıcıda kullanılır.
  Adres sitenin kendisidir: next.config.ts /api/v1 yolunu backend'e aktarır. Böylece oturum
  cookie'si (httpOnly, SameSite=Lax) siteye ait olur ve backend'in Origin kontrolü geçer (plan 7.2.2).
*/
const BASE = "/api/v1";

type Options = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  /** JSON olarak gönderilir */
  body?: unknown;
  signal?: AbortSignal;
};

/** Oturumu okuyan uç; buradaki 401 "ziyaretçi" demektir, kapanmış oturum değil */
export const SESSION_PATH = "/auth/me";

const listeners = new Set<() => void>();

/** Bir istek oturumun kapandığını söyleyince çağrılır (ör. başka sekmede çıkış yapıldı). Aboneliği bitiren fonksiyonu döner. */
export function onSessionLost(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Başarılıysa gövdeyi döner (204'te undefined), değilse ApiError fırlatır. İptal edilen istek AbortError olarak kalır. */
export async function api<T = void>(path: string, { method = "GET", body, signal }: Options = {}): Promise<T> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(BASE + path, {
      method,
      signal,
      credentials: "same-origin",
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    text = await response.text();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "NETWORK_ERROR");
  }

  const data = parse(text);
  if (!response.ok) {
    const error = toApiError(response.status, data);
    if (path !== SESSION_PATH && isApiError(error, "UNAUTHENTICATED")) listeners.forEach((l) => l());
    throw error;
  }
  // Gövdesi olan başarılı yanıt JSON olmalı; değilse yanıt API'den gelmemiştir.
  if (text && data === undefined) throw new ApiError(response.status, "INTERNAL_ERROR");
  return data as T;
}

function parse(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

import { Injectable } from '@nestjs/common';

export const RATE_LIMIT_WINDOW_MS = 60_000;

interface Counter {
  count: number;
  /** Pencerenin bittiği an (ms). */
  resetAt: number;
}

/**
 * İstek sayaçları: her anahtar için bir dakikalık pencerede kaç istek geldiğini tutar.
 * Bellekte durur (tek sunucu); uygulama yeniden başlayınca sıfırlanır. Birden fazla sunucuya
 * geçilirse sayaçlar ortak bir depoya (ör. Redis) taşınmalıdır.
 */
@Injectable()
export class RateLimitStore {
  private readonly counters = new Map<string, Counter>();
  private lastSweep = 0;

  /**
   * İsteği sayar. Sınır aşılmadıysa 0, aşıldıysa pencerenin bitmesine kalan saniyeyi döner.
   * Pencere ilk istekle başlar ve `windowMs` sonra kapanır (varsayılan bir dakika);
   * kapanınca sayaç sıfırlanır.
   */
  hit(
    key: string,
    limit: number,
    now: number = Date.now(),
    windowMs: number = RATE_LIMIT_WINDOW_MS,
  ): number {
    this.sweep(now);

    let counter = this.counters.get(key);
    if (!counter || counter.resetAt <= now) {
      counter = { count: 0, resetAt: now + windowMs };
      this.counters.set(key, counter);
    }
    counter.count += 1;

    return counter.count > limit
      ? Math.max(1, Math.ceil((counter.resetAt - now) / 1000))
      : 0;
  }

  /**
   * `hitAt` anında sayılmış bir isteği sayaçtan geri düşer (ör. başarılı giriş, toplam
   * sayaca yazılmaz; plan 7.2.3). O isteğin sayıldığı pencere kapandıysa hiçbir şey yapmaz:
   * yeni pencerenin sayacı, eski pencerede sayılmış bir istek yüzünden azalmaz.
   */
  refund(
    key: string,
    hitAt: number,
    windowMs: number = RATE_LIMIT_WINDOW_MS,
  ): void {
    const counter = this.counters.get(key);
    if (!counter || counter.count === 0) return;
    const startedAt = counter.resetAt - windowMs;
    if (hitAt < startedAt || hitAt >= counter.resetAt) return;
    counter.count -= 1;
  }

  /** Süresi dolmuş sayaçları dakikada bir temizler; bellek sınırsız büyümez. */
  private sweep(now: number): void {
    if (now - this.lastSweep < RATE_LIMIT_WINDOW_MS) return;
    this.lastSweep = now;
    for (const [key, counter] of this.counters) {
      if (counter.resetAt <= now) this.counters.delete(key);
    }
  }

  /** Yalnızca testler için. */
  get size(): number {
    return this.counters.size;
  }
}

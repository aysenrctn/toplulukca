import { RATE_LIMIT_WINDOW_MS, RateLimitStore } from './rate-limit.store.js';

describe('RateLimitStore', () => {
  const start = 1_800_000_000_000;

  it('sınıra kadar 0 döner, aşılınca kalan saniyeyi döner', () => {
    const store = new RateLimitStore();

    expect(store.hit('a', 2, start)).toBe(0);
    expect(store.hit('a', 2, start + 1000)).toBe(0);
    expect(store.hit('a', 2, start + 15_000)).toBe(45);
  });

  it('anahtarlar birbirinden bağımsız sayılır', () => {
    const store = new RateLimitStore();

    store.hit('a', 1, start);
    expect(store.hit('a', 1, start)).toBeGreaterThan(0);
    expect(store.hit('b', 1, start)).toBe(0);
  });

  it('pencere bitince sayaç sıfırlanır', () => {
    const store = new RateLimitStore();
    store.hit('a', 1, start);
    expect(store.hit('a', 1, start + RATE_LIMIT_WINDOW_MS - 1)).toBe(1);

    expect(store.hit('a', 1, start + RATE_LIMIT_WINDOW_MS)).toBe(0);
  });

  it('engellenmişken gelen istekler pencereyi uzatmaz', () => {
    const store = new RateLimitStore();
    store.hit('a', 1, start);
    for (let i = 1; i <= 50; i++) store.hit('a', 1, start + i * 1000);

    expect(store.hit('a', 1, start + RATE_LIMIT_WINDOW_MS)).toBe(0);
  });

  it('daha uzun pencereyle de sayar (ör. saatlik sınır)', () => {
    const store = new RateLimitStore();
    const hour = 60 * 60 * 1000;
    store.hit('a', 1, start, hour);

    expect(store.hit('a', 1, start + 30 * 60 * 1000, hour)).toBe(30 * 60);
    expect(store.hit('a', 1, start + hour, hour)).toBe(0);
  });

  describe('refund', () => {
    it('sayılmış isteği geri düşer', () => {
      const store = new RateLimitStore();
      store.hit('a', 2, start);
      store.hit('a', 2, start + 1000);

      store.refund('a', start + 1000);

      expect(store.hit('a', 2, start + 2000)).toBe(0);
      expect(store.hit('a', 2, start + 3000)).toBeGreaterThan(0);
    });

    it('pencere kapandıysa yeni pencerenin sayacına dokunmaz', () => {
      const store = new RateLimitStore();
      store.hit('a', 1, start);
      // Yeni pencere: eski pencerede sayılan isteğin yanıtı bu sırada geldi.
      store.hit('a', 1, start + RATE_LIMIT_WINDOW_MS);

      store.refund('a', start);

      expect(
        store.hit('a', 1, start + RATE_LIMIT_WINDOW_MS + 1),
      ).toBeGreaterThan(0);
    });

    it('sayaç sıfırın altına inmez; olmayan anahtarda hata vermez', () => {
      const store = new RateLimitStore();
      store.refund('yok', start);
      store.hit('a', 1, start);
      store.refund('a', start);
      store.refund('a', start);

      expect(store.hit('a', 1, start + 1)).toBe(0);
      expect(store.hit('a', 1, start + 2)).toBeGreaterThan(0);
    });
  });

  it('süresi dolan sayaçlar temizlenir', () => {
    const store = new RateLimitStore();
    for (let i = 0; i < 100; i++) store.hit(`k${i}`, 5, start);
    expect(store.size).toBe(100);

    store.hit('yeni', 5, start + 2 * RATE_LIMIT_WINDOW_MS);

    expect(store.size).toBe(1);
  });
});

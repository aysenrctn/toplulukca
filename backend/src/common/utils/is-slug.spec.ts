import { isSlug, slugify } from './slugify.js';

describe('isSlug', () => {
  it.each(['a', 'kordon-doga', 'hsd-2026', 'a1-b2-c3'])(
    '"%s" geçerli bir slug',
    (value) => {
      expect(isSlug(value)).toBe(true);
    },
  );

  it.each([
    ['boş metin', ''],
    ['büyük harf', 'Kordon'],
    ['Türkçe karakter', 'doğa'],
    ['boşluk', 'kordon doga'],
    ['baştaki tire', '-kordon'],
    ['sondaki tire', 'kordon-'],
    ['çift tire', 'kordon--doga'],
    ['NUL karakteri', 'a\u0000b'],
    ['eğik çizgi', 'a/b'],
    ['çok uzun', 'a'.repeat(201)],
  ])('%s geçersiz', (_name, value) => {
    expect(isSlug(value)).toBe(false);
  });

  it('metin olmayan değeri reddeder', () => {
    expect(isSlug(undefined)).toBe(false);
    expect(isSlug(['kordon'])).toBe(false);
  });

  it('slugify çıktısını her zaman kabul eder', () => {
    for (const name of [
      'Kordon Doğa Yürüyüşleri',
      'HSD İzmir 2026',
      'Çiçek & Böcek',
    ]) {
      expect(isSlug(slugify(name))).toBe(true);
    }
  });
});

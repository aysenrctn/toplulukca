import { slugify } from './slugify.js';

describe('slugify', () => {
  it.each([
    ['Kordon Doğa Yürüyüşleri', 'kordon-doga-yuruyusleri'],
    ['IŞIK Çiçek Öğrenci Şöleni', 'isik-cicek-ogrenci-soleni'],
    ['İstanbul  &  İzmir!', 'istanbul-izmir'],
    ['  Açık Kaynak Katkı Günü #3  ', 'acik-kaynak-katki-gunu-3'],
    ['Kâğıt Café Zürich', 'kagit-cafe-zurich'],
    ['---', ''],
  ])('"%s" → "%s"', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('yalnızca a-z, 0-9 ve tire üretir', () => {
    expect(slugify('Ünîcödé ✓ 日本 test_42')).toMatch(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
    );
  });
});

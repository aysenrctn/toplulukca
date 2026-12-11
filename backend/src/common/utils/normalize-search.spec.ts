import { normalizeSearch } from './normalize-search.js';

describe('normalizeSearch', () => {
  it.each([
    ['ISPARTA', 'ısparta', 'isparta'],
    ['İstanbul', 'ISTANBUL', 'istanbul'],
    ['Çiçek', 'cicek', 'ÇİÇEK'],
  ])('"%s", "%s" ve "%s" aynı sonucu verir', (a, b, c) => {
    expect(normalizeSearch(a)).toBe(normalizeSearch(b));
    expect(normalizeSearch(b)).toBe(normalizeSearch(c));
  });

  it('Türkçe harfleri sadeleştirir', () => {
    expect(normalizeSearch('Şişli Gölcük Ödemiş Ağrı')).toBe(
      'sisli golcuk odemis agri',
    );
  });

  it('şapkalı harfleri sade hâline çevirir', () => {
    expect(normalizeSearch('Kâğıt Mîmar Kûr')).toBe('kagit mimar kur');
  });

  it('boşlukları temizler', () => {
    expect(normalizeSearch('  Kordon   Doğa \t Yürüyüşleri  ')).toBe(
      'kordon doga yuruyusleri',
    );
  });

  it('birleşik ve ayrık yazılmış harfleri aynı kabul eder (NFC)', () => {
    const composed = 'G\u00f6lc\u00fck \u00c7i\u00e7ek \u015eile \u0130zmir';
    const decomposed = composed.normalize('NFD');

    expect(decomposed).not.toBe(composed);
    expect(normalizeSearch(decomposed)).toBe(normalizeSearch(composed));
    expect(normalizeSearch(decomposed)).toBe('golcuk cicek sile izmir');
  });

  it('boş metni boş bırakır', () => {
    expect(normalizeSearch('   ')).toBe('');
  });
});

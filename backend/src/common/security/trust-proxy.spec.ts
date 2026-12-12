import { parseTrustProxy } from './trust-proxy.js';

describe('parseTrustProxy', () => {
  it('boş değerde başlığa güvenilmez', () => {
    expect(parseTrustProxy(undefined)).toBe(false);
    expect(parseTrustProxy('')).toBe(false);
    expect(parseTrustProxy('  ')).toBe(false);
  });

  it('sayıyı sunucu sayısı olarak okur', () => {
    expect(parseTrustProxy('1')).toBe(1);
    expect(parseTrustProxy('2')).toBe(2);
  });

  it('virgülle ayrılmış adresleri listeye çevirir', () => {
    expect(parseTrustProxy('10.0.0.5, 10.0.0.0/8')).toEqual([
      '10.0.0.5',
      '10.0.0.0/8',
    ]);
  });
});

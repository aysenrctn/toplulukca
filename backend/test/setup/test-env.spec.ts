import { assertTestDatabaseUrl } from './test-env.js';

describe('assertTestDatabaseUrl', () => {
  it('adı _test ile biten veritabanını kabul eder', () => {
    const url = 'postgres://user:pass@localhost:5432/toplulukca_test';

    expect(assertTestDatabaseUrl(url)).toBe(url);
  });

  it.each([
    ['geliştirme veritabanı', 'postgres://user:pass@localhost:5432/toplulukca'],
    [
      '_test ortada',
      'postgres://user:pass@localhost:5432/toplulukca_test_eski',
    ],
    [
      '_test yalnızca sunucu adında',
      'postgres://user:pass@db_test:5432/toplulukca',
    ],
    [
      '_test yalnızca sorgu parametresinde',
      'postgres://user:pass@localhost:5432/toplulukca?x=_test',
    ],
    ['veritabanı adı yok', 'postgres://user:pass@localhost:5432/'],
  ])('%s: reddeder', (_label, url) => {
    expect(() => assertTestDatabaseUrl(url)).toThrow(/_test ile bitmeli/);
  });

  it('adres tanımlı değilse hata verir', () => {
    expect(() => assertTestDatabaseUrl(undefined)).toThrow(/tanımlı değil/);
    expect(() => assertTestDatabaseUrl('')).toThrow(/tanımlı değil/);
  });
});

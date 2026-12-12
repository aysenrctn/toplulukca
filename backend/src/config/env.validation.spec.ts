import { NodeEnv, validateEnv } from './env.validation.js';

const validUrl = 'postgres://user:pass@localhost:5432/toplulukca';
const secret = 'test-icin-en-az-otuz-iki-karakterlik-anahtar';

describe('validateEnv', () => {
  it('geçerli değerleri kabul eder ve sayıları dönüştürür', () => {
    const env = validateEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      DATABASE_URL: validUrl,
      JWT_SECRET: secret,
    });

    expect(env.NODE_ENV).toBe(NodeEnv.Test);
    expect(env.PORT).toBe(4000);
    expect(env.DATABASE_URL).toBe(validUrl);
  });

  it('verilmeyen NODE_ENV ve PORT için varsayılanı kullanır', () => {
    const env = validateEnv({ DATABASE_URL: validUrl, JWT_SECRET: secret });

    expect(env.NODE_ENV).toBe(NodeEnv.Development);
    expect(env.PORT).toBe(3000);
  });

  it('DATABASE_URL yoksa hata verir', () => {
    expect(() => validateEnv({})).toThrow(/Ortam değişkenleri geçersiz/);
  });

  it('postgres olmayan bağlantı adresini reddeder', () => {
    expect(() =>
      validateEnv({
        DATABASE_URL: 'mysql://localhost/toplulukca',
        JWT_SECRET: secret,
      }),
    ).toThrow(/postgres/);
  });

  it('bilinmeyen NODE_ENV değerini reddeder', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'staging',
        DATABASE_URL: validUrl,
        JWT_SECRET: secret,
      }),
    ).toThrow();
  });

  it('JWT_SECRET yoksa ya da kısaysa hata verir', () => {
    expect(() => validateEnv({ DATABASE_URL: validUrl })).toThrow(/JWT_SECRET/);
    expect(() =>
      validateEnv({ DATABASE_URL: validUrl, JWT_SECRET: 'kisa' }),
    ).toThrow(/en az 32/);
  });

  it('canlıda örnek JWT_SECRET değerini reddeder', () => {
    const example = 'degistir-beni-en-az-32-karakter-uzunlugunda';

    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: validUrl,
        JWT_SECRET: example,
      }),
    ).toThrow(/örnek değerle/);
    expect(
      validateEnv({
        NODE_ENV: 'development',
        DATABASE_URL: validUrl,
        JWT_SECRET: example,
      }).JWT_SECRET,
    ).toBe(example);
  });
});

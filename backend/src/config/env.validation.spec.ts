import { MailTransportKind, NodeEnv, validateEnv } from './env.validation.js';

const validUrl = 'postgres://user:pass@localhost:5432/toplulukca';
const secret = 'test-icin-en-az-otuz-iki-karakterlik-anahtar';
const appUrl = 'http://localhost:3001';

describe('validateEnv', () => {
  it('geçerli değerleri kabul eder ve sayıları dönüştürür', () => {
    const env = validateEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      DATABASE_URL: validUrl,
      JWT_SECRET: secret,
      APP_URL: appUrl,
      MAIL_TRANSPORT: 'console',
    });

    expect(env.NODE_ENV).toBe(NodeEnv.Test);
    expect(env.PORT).toBe(4000);
    expect(env.DATABASE_URL).toBe(validUrl);
  });

  it('verilmeyen NODE_ENV ve PORT için varsayılanı kullanır', () => {
    const env = validateEnv({
      DATABASE_URL: validUrl,
      JWT_SECRET: secret,
      APP_URL: appUrl,
      MAIL_TRANSPORT: 'console',
    });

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
        APP_URL: appUrl,
        MAIL_TRANSPORT: 'console',
      }),
    ).toThrow(/postgres/);
  });

  it('bilinmeyen NODE_ENV değerini reddeder', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'staging',
        DATABASE_URL: validUrl,
        JWT_SECRET: secret,
        APP_URL: appUrl,
      }),
    ).toThrow();
  });

  it('JWT_SECRET yoksa ya da kısaysa hata verir', () => {
    expect(() => validateEnv({ DATABASE_URL: validUrl })).toThrow(/JWT_SECRET/);
    expect(() =>
      validateEnv({ DATABASE_URL: validUrl, JWT_SECRET: 'kisa' }),
    ).toThrow(/en az 32/);
    // .env.example'da anahtar boş durur; boş değerle uygulama açılmamalı.
    expect(() =>
      validateEnv({ DATABASE_URL: validUrl, JWT_SECRET: '' }),
    ).toThrow(/JWT_SECRET/);
  });

  it('APP_URL yoksa ya da adres değilse hata verir', () => {
    expect(() =>
      validateEnv({ DATABASE_URL: validUrl, JWT_SECRET: secret }),
    ).toThrow(/APP_URL/);
    expect(() =>
      validateEnv({
        DATABASE_URL: validUrl,
        JWT_SECRET: secret,
        APP_URL: 'localhost:3001',
      }),
    ).toThrow(/APP_URL/);
  });

  it('TRUST_PROXY: sayı ve adres listesi kabul edilir, "true" reddedilir', () => {
    const base = {
      DATABASE_URL: validUrl,
      JWT_SECRET: secret,
      APP_URL: appUrl,
      MAIL_TRANSPORT: 'console',
    };

    expect(validateEnv({ ...base, TRUST_PROXY: '1' }).TRUST_PROXY).toBe('1');
    expect(
      validateEnv({ ...base, TRUST_PROXY: '10.0.0.5, 10.0.0.0/8' }).TRUST_PROXY,
    ).toBe('10.0.0.5, 10.0.0.0/8');
    expect(
      validateEnv({ ...base, TRUST_PROXY: '' }).TRUST_PROXY,
    ).toBeUndefined();
    expect(() => validateEnv({ ...base, TRUST_PROXY: 'true' })).toThrow(
      /TRUST_PROXY/,
    );
  });

  it('SWAGGER_ENABLED: verilmezse kapalı (NODE_ENV unutulsa bile), yalnızca "true" açar', () => {
    const base = {
      DATABASE_URL: validUrl,
      JWT_SECRET: secret,
      APP_URL: appUrl,
      MAIL_TRANSPORT: 'console',
    };

    expect(validateEnv(base).SWAGGER_ENABLED).toBe('false');
    expect(validateEnv({ ...base, SWAGGER_ENABLED: '' }).SWAGGER_ENABLED).toBe(
      'false',
    );
    expect(
      validateEnv({ ...base, SWAGGER_ENABLED: 'true' }).SWAGGER_ENABLED,
    ).toBe('true');
    expect(
      validateEnv({ ...base, SWAGGER_ENABLED: 'false' }).SWAGGER_ENABLED,
    ).toBe('false');
    expect(() => validateEnv({ ...base, SWAGGER_ENABLED: 'evet' })).toThrow(
      /SWAGGER_ENABLED/,
    );
  });

  it('istek sınırları: verilmezse plandaki varsayılanlar, verilirse sayıya çevrilir', () => {
    const base = {
      DATABASE_URL: validUrl,
      JWT_SECRET: secret,
      APP_URL: appUrl,
      MAIL_TRANSPORT: 'console',
    };

    expect(validateEnv(base)).toMatchObject({
      RATE_LIMIT_LOGIN: 10,
      RATE_LIMIT_REGISTER: 5,
      RATE_LIMIT_FORGOT_PASSWORD: 3,
      RATE_LIMIT_FORGOT_PASSWORD_PER_EMAIL_HOURLY: 5,
      RATE_LIMIT_RESET_PASSWORD: 20,
      RATE_LIMIT_AUTH_IP: 300,
      RATE_LIMIT_USER: 120,
      RATE_LIMIT_IP: 3000,
    });
    expect(
      validateEnv({ ...base, RATE_LIMIT_LOGIN: '50' }).RATE_LIMIT_LOGIN,
    ).toBe(50);
    expect(() => validateEnv({ ...base, RATE_LIMIT_LOGIN: '0' })).toThrow();
  });

  describe('e-posta ayarları', () => {
    const base = {
      DATABASE_URL: validUrl,
      JWT_SECRET: secret,
      APP_URL: appUrl,
    };

    it('varsayılan SMTP: SMTP_HOST yoksa uygulama açılmaz ve ne yapılacağını söyler', () => {
      expect(() => validateEnv(base)).toThrow(/SMTP_HOST boş/);
      expect(() => validateEnv(base)).toThrow(/MAIL_TRANSPORT=console/);
      // NODE_ENV unutulsa (varsayılan development) da konsola kendiliğinden geçilmez.
      expect(() => validateEnv({ ...base, SMTP_HOST: '' })).toThrow(
        /SMTP_HOST boş/,
      );
    });

    it('konsol aktarımı yalnızca açıkça seçilirse kullanılır', () => {
      const env = validateEnv({ ...base, MAIL_TRANSPORT: 'console' });

      expect(env.MAIL_TRANSPORT).toBe(MailTransportKind.Console);
      expect(env.SMTP_HOST).toBeUndefined();
      expect(env.MAIL_FROM).toContain('@');
    });

    it('SMTP seçiliyken SMTP_PORT sayıya çevrilir', () => {
      expect(
        validateEnv({ ...base, SMTP_HOST: 'localhost', SMTP_PORT: '1025' }),
      ).toMatchObject({
        MAIL_TRANSPORT: MailTransportKind.Smtp,
        SMTP_HOST: 'localhost',
        SMTP_PORT: 1025,
      });
    });

    it('bilinmeyen MAIL_TRANSPORT değerini reddeder', () => {
      expect(() => validateEnv({ ...base, MAIL_TRANSPORT: 'dosya' })).toThrow(
        /MAIL_TRANSPORT/,
      );
    });

    it('canlıda konsol aktarımı seçilemez, MAIL_FROM zorunludur', () => {
      const production = {
        ...base,
        NODE_ENV: 'production',
        SMTP_HOST: 'smtp.example.com',
      };

      expect(() =>
        validateEnv({
          ...production,
          MAIL_TRANSPORT: 'console',
          MAIL_FROM: 'a@b.co',
        }),
      ).toThrow(/canlıda MAIL_TRANSPORT=console/);
      expect(() => validateEnv(production)).toThrow(/canlıda MAIL_FROM/);
      expect(
        validateEnv({
          ...production,
          MAIL_FROM: 'Toplulukça <bildirim@example.com>',
        }).SMTP_HOST,
      ).toBe('smtp.example.com');
    });
  });
});

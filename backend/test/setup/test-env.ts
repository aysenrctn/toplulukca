import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

/**
 * e2e testlerinin ortamını hazırlar: backend/.env dosyasını okur (varsa) ve
 * uygulamanın DATABASE_URL'ini test veritabanına (DATABASE_URL_TEST) çevirir.
 *
 * Güvenlik: veritabanı adı `_test` ile bitmiyorsa testler hiç başlamaz.
 * Böylece testler yanlışlıkla geliştirme verisini silemez.
 */
export function loadTestEnv(): string {
  if (existsSync('.env')) {
    // Zaten tanımlı değişkenlerin (ör. CI'daki) üzerine yazmaz.
    // process.loadEnvFile() burada işe yaramaz: Jest her test dosyasına
    // process.env'in ayrı bir kopyasını verir.
    const fileValues = parseEnv(readFileSync('.env', 'utf8'));
    for (const [key, value] of Object.entries(fileValues)) {
      process.env[key] ??= value;
    }
  }

  const url = assertTestDatabaseUrl(process.env.DATABASE_URL_TEST);

  process.env.NODE_ENV = 'test';
  // Tanımlı değilse (ör. CI) her çalıştırmada rastgele bir anahtar üretilir; koda anahtar yazılmaz.
  process.env.JWT_SECRET ||= randomBytes(48).toString('base64url');
  process.env.APP_URL ||= 'http://localhost:3001';
  // Testlerde e-posta gönderilmez (MailService sahte sürümle değiştirilir); aktarım yine de kurulur.
  process.env.MAIL_TRANSPORT ||= 'console';
  // İstek sınırı testi dışındaki testlerde sınırlar yüksek tutulur (plan 12.3).
  for (const name of [
    'RATE_LIMIT_LOGIN',
    'RATE_LIMIT_REGISTER',
    'RATE_LIMIT_FORGOT_PASSWORD',
    'RATE_LIMIT_FORGOT_PASSWORD_PER_EMAIL_HOURLY',
    'RATE_LIMIT_RESET_PASSWORD',
    'RATE_LIMIT_RESEND_VERIFICATION',
    'RATE_LIMIT_AUTH_IP',
    'RATE_LIMIT_USER',
    'RATE_LIMIT_IP',
  ]) {
    process.env[name] = '100000';
  }
  process.env.DATABASE_URL = url;
  return url;
}

/**
 * Verilen adresin bir test veritabanını gösterdiğini doğrular; göstermiyorsa hata fırlatır.
 * e2e testleri tabloları boşalttığı için, geliştirme ya da canlı veritabanına
 * yanlışlıkla bağlanmayı engeller (uygulama bağlandıktan sonra ayrıca kontrol edilir).
 */
export function assertTestDatabaseUrl(url: string | undefined): string {
  if (!url) {
    throw new Error(
      'DATABASE_URL_TEST tanımlı değil. backend/.env.example dosyasına bakın.',
    );
  }

  const databaseName = decodeURIComponent(new URL(url).pathname.slice(1));
  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `Test veritabanının adı _test ile bitmeli (şu an: "${databaseName}").`,
    );
  }

  return url;
}

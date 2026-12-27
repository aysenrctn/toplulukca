import { existsSync } from 'node:fs';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { PasswordService } from '../../modules/auth/password.service.js';
import { buildDataSourceOptions } from '../typeorm.options.js';
import { runSeed, type SeedOptions } from './seed.js';

/**
 * Başlangıç verisini yükler: `npm run seed` (Docker'da `node dist/database/seed/seed.cli.js`).
 * Ayarlar backend/.env dosyasından ya da ortamdan okunur (bkz. .env.example, "Seed").
 * Önce migration'lar çalışmış olmalıdır.
 */
export function readSeedOptions(env: NodeJS.ProcessEnv): SeedOptions {
  const adminEmail = env.SEED_PLATFORM_ADMIN_EMAIL?.trim();
  if (!adminEmail) {
    throw new Error(
      'SEED_PLATFORM_ADMIN_EMAIL tanımlı değil (backend/.env dosyasına bakın).',
    );
  }

  // Örnek topluluklar yalnızca açıkça istenirse oluşturulur (Swagger'la aynı ilke):
  // NODE_ENV unutulsa bile canlıda sahte topluluklar keşifte görünmez. Geliştirme
  // .env örneğinde ve compose'da true yazılıdır. Yanlış yazılmış değer sessizce yok sayılmaz.
  const sampleSetting = env.SEED_SAMPLE_DATA?.trim() ?? '';
  if (!['', 'true', 'false'].includes(sampleSetting)) {
    throw new Error('SEED_SAMPLE_DATA true ya da false olmalı.');
  }
  const sampleData = sampleSetting === 'true';

  return {
    adminEmail,
    adminPassword: env.SEED_PLATFORM_ADMIN_PASSWORD || undefined,
    adminName: env.SEED_PLATFORM_ADMIN_NAME?.trim() || 'Platform Yöneticisi',
    sampleData,
    samplePassword: env.SEED_SAMPLE_PASSWORD || undefined,
  };
}

async function main(): Promise<void> {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL tanımlı değil (backend/.env dosyasına bakın).',
    );
  }
  const options = readSeedOptions(process.env);
  const dataSource = await new DataSource(
    buildDataSourceOptions(url),
  ).initialize();

  try {
    const result = await runSeed(dataSource, new PasswordService(), options);
    const adminText = {
      created: 'oluşturuldu',
      promoted: 'var olan kullanıcı platform yöneticisi yapıldı',
      unchanged: 'zaten vardı, değiştirilmedi',
    }[result.admin];

    // Şifre ve e-posta loga yazılmaz.
    console.log(`Seed tamamlandı.\n- Platform yöneticisi: ${adminText}`);
    if (options.sampleData) {
      console.log(
        `- Örnek topluluklar: oluşturulan [${result.createdCommunities.join(', ')}], ` +
          `zaten olan [${result.skippedCommunities.join(', ')}]\n` +
          `- Örnek üye, etkinlik, duyuru ve bildirimler: eklenen [${result.filledCommunities.join(', ')}]`,
      );
    } else {
      console.log('- Örnek topluluklar: istenmedi (SEED_SAMPLE_DATA)');
    }
  } finally {
    await dataSource.destroy();
  }
}

// Yalnızca doğrudan çalıştırıldığında (testler readSeedOptions'ı içe aktarabilir).
if (process.argv[1]?.endsWith('seed.cli.js')) {
  try {
    await main();
  } catch (error) {
    console.error(
      `Seed başarısız: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}

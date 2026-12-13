import { readSeedOptions } from './seed.cli.js';

describe('readSeedOptions', () => {
  const base = { SEED_PLATFORM_ADMIN_EMAIL: ' yonetici@example.com ' };

  it('e-posta yoksa hata verir', () => {
    expect(() => readSeedOptions({})).toThrow('SEED_PLATFORM_ADMIN_EMAIL');
  });

  it('varsayılan ad ve geliştirmede örnek veri', () => {
    expect(readSeedOptions({ ...base, NODE_ENV: 'development' })).toEqual({
      adminEmail: 'yonetici@example.com',
      adminPassword: undefined,
      adminName: 'Platform Yöneticisi',
      sampleData: true,
    });
  });

  it('canlıda örnek veri yalnızca açıkça istenirse oluşturulur', () => {
    expect(
      readSeedOptions({ ...base, NODE_ENV: 'production' }).sampleData,
    ).toBe(false);
    expect(
      readSeedOptions({
        ...base,
        NODE_ENV: 'production',
        SEED_SAMPLE_DATA: 'true',
      }).sampleData,
    ).toBe(true);
    expect(
      readSeedOptions({
        ...base,
        NODE_ENV: 'development',
        SEED_SAMPLE_DATA: 'false',
      }).sampleData,
    ).toBe(false);
  });
});

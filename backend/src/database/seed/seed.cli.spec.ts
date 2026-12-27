import { readSeedOptions } from './seed.cli.js';

describe('readSeedOptions', () => {
  const base = { SEED_PLATFORM_ADMIN_EMAIL: ' yonetici@example.com ' };

  it('e-posta yoksa hata verir', () => {
    expect(() => readSeedOptions({})).toThrow('SEED_PLATFORM_ADMIN_EMAIL');
  });

  it('varsayılan ad; örnek veri istenmedikçe kapalı', () => {
    expect(readSeedOptions({ ...base, NODE_ENV: 'development' })).toEqual({
      adminEmail: 'yonetici@example.com',
      adminPassword: undefined,
      adminName: 'Platform Yöneticisi',
      sampleData: false,
      samplePassword: undefined,
    });
  });

  it('NODE_ENV unutulsa bile örnek veri kendiliğinden açılmaz', () => {
    expect(readSeedOptions(base).sampleData).toBe(false);
    expect(readSeedOptions({ ...base, SEED_SAMPLE_DATA: '' }).sampleData).toBe(
      false,
    );
  });

  it('yalnızca SEED_SAMPLE_DATA=true örnek veriyi açar', () => {
    expect(
      readSeedOptions({ ...base, SEED_SAMPLE_DATA: 'true' }).sampleData,
    ).toBe(true);
    expect(
      readSeedOptions({ ...base, SEED_SAMPLE_DATA: 'false' }).sampleData,
    ).toBe(false);
  });

  it('yanlış yazılmış SEED_SAMPLE_DATA değerini reddeder', () => {
    for (const value of ['evet', '1', 'TRUE', 'yes']) {
      expect(() =>
        readSeedOptions({ ...base, SEED_SAMPLE_DATA: value }),
      ).toThrow('SEED_SAMPLE_DATA');
    }
  });
});

import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('şifreyi argon2id ile hashler; düz şifre hash içinde geçmez', async () => {
    const hash = await service.hash('cok-gizli-sifre');

    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toContain('cok-gizli-sifre');
  });

  it('hash ayarları açıkça yazılan değerlerdir (kütüphane güncellemesi değiştiremez)', async () => {
    const hash = await service.hash('cok-gizli-sifre');

    expect(hash).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=4\$/);
  });

  it('aynı şifre her seferinde farklı hash üretir (tuz)', async () => {
    expect(await service.hash('ayni-sifre')).not.toBe(
      await service.hash('ayni-sifre'),
    );
  });

  it('doğru şifreyi kabul eder, yanlışı reddeder', async () => {
    const hash = await service.hash('dogru-sifre');

    expect(await service.verify(hash, 'dogru-sifre')).toBe(true);
    expect(await service.verify(hash, 'yanlis-sifre')).toBe(false);
  });

  it('bozuk hash hata fırlatmaz, false döner', async () => {
    expect(await service.verify('hash-degil', 'sifre')).toBe(false);
    expect(await service.verify('', 'sifre')).toBe(false);
  });

  it('sahte doğrulama her zaman false döner', async () => {
    expect(await service.verifyAgainstDummy('bu-sifre-hic-kullanilmaz')).toBe(
      false,
    );
  });
});

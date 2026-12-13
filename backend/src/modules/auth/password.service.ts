import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * Hash ayarları açıkça yazılır; kütüphane güncellenince varsayılanları değişse de bizimkiler değişmez.
 * Değerler argon2 0.45'in varsayılanlarıdır: 64 MiB bellek, 3 tur, 4 iş parçacığı.
 * Değiştirilirse eski hash'ler doğrulanmaya devam eder (ayarlar hash'in içinde saklanır).
 */
export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65_536,
  timeCost: 3,
  parallelism: 4,
} as const;

/**
 * Şifre saklama (plan 2): argon2id ile hash. Düz şifre hiçbir yerde saklanmaz ve loglanmaz.
 * Hash, kullanılan parametreleri kendi içinde taşır; ileride parametreler güçlendirilirse
 * eski hash'ler de doğrulanmaya devam eder.
 */
@Injectable()
export class PasswordService {
  private dummyHash: Promise<string> | null = null;

  hash(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
  }

  async verify(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false; // bozuk ya da tanınmayan hash
    }
  }

  /**
   * Kullanıcı bulunamadığında da bir hash doğrulaması yapılır. Böylece "bu e-posta kayıtlı mı"
   * sorusu yanıt süresinden anlaşılamaz. Sonuç her zaman `false` döner.
   */
  async verifyAgainstDummy(password: string): Promise<false> {
    this.dummyHash ??= this.hash('bu-sifre-hic-kullanilmaz');
    await this.verify(await this.dummyHash, password);
    return false;
  }
}

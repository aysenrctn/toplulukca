import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * Şifre saklama (plan 2): argon2id ile hash. Düz şifre hiçbir yerde saklanmaz ve loglanmaz.
 * Hash, kullanılan parametreleri kendi içinde taşır; ileride parametreler güçlendirilirse
 * eski hash'ler de doğrulanmaya devam eder.
 */
@Injectable()
export class PasswordService {
  private dummyHash: Promise<string> | null = null;

  hash(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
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

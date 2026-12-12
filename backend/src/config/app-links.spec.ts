import {
  communityLink,
  emailVerificationLink,
  eventLink,
  passwordResetLink,
} from './app-links.js';

describe('app-links', () => {
  const appUrl = 'https://toplulukca.example';

  it('şifre sıfırlama ve e-posta doğrulama bağlantılarını üretir', () => {
    expect(passwordResetLink(appUrl, 'abc_123-XYZ')).toBe(
      'https://toplulukca.example/sifre-sifirla?token=abc_123-XYZ',
    );
    expect(emailVerificationLink(appUrl, 'abc')).toBe(
      'https://toplulukca.example/eposta-dogrula?token=abc',
    );
  });

  it('topluluk ve etkinlik bağlantılarını üretir', () => {
    expect(communityLink(appUrl, 'kordon-doga')).toBe(
      'https://toplulukca.example/k/kordon-doga',
    );
    expect(eventLink(appUrl, 'bahar-yuruyusu')).toBe(
      'https://toplulukca.example/e/bahar-yuruyusu',
    );
  });

  it("APP_URL'in sonundaki eğik çizgi bağlantıyı bozmaz", () => {
    expect(passwordResetLink('http://localhost:3001/', 't')).toBe(
      'http://localhost:3001/sifre-sifirla?token=t',
    );
  });

  it('token içindeki özel karakterler adrese güvenli yazılır', () => {
    expect(passwordResetLink(appUrl, 'a b&c=d')).toBe(
      'https://toplulukca.example/sifre-sifirla?token=a+b%26c%3Dd',
    );
  });
});

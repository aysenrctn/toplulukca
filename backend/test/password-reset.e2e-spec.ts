import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import request from 'supertest';
import { PasswordResetToken } from '../src/modules/auth/entities/password-reset-token.entity.js';
import { hashToken } from '../src/modules/auth/token.util.js';
import { User } from '../src/modules/users/entities/user.entity.js';
import { truncateAllTables } from './utils/database.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const RESET_TOKEN_INVALID = {
  statusCode: 400,
  code: 'RESET_TOKEN_INVALID',
  message:
    'Şifre sıfırlama bağlantısı geçersiz ya da süresi dolmuş. Yeni bir bağlantı isteyin.',
};
const OLD_PASSWORD = 'eski-guclu-sifre';
const NEW_PASSWORD = 'yeni-guclu-sifre';

describe('şifre sıfırlama', () => {
  let testApp: TestApp;
  let counter = 0;
  const http = () => request(testApp.app.getHttpServer());
  const users = () => testApp.dataSource.getRepository(User);
  const tokens = () => testApp.dataSource.getRepository(PasswordResetToken);

  /** Hesap açar; oturum cookie'sini ve e-postasını döner. */
  async function register() {
    const email = `sifre-${++counter}@example.com`;
    const response = await http()
      .post('/api/v1/auth/register')
      .send({ email, password: OLD_PASSWORD, fullName: 'Test Kişi' })
      .expect(201);
    const setCookie = response.headers['set-cookie'] as unknown as string[];
    return { email, cookie: setCookie[0].split(';')[0] };
  }

  const forgot = (email: string) =>
    http().post('/api/v1/auth/forgot-password').send({ email });
  const reset = (token: string, password = NEW_PASSWORD) =>
    http().post('/api/v1/auth/reset-password').send({ token, password });
  const login = (email: string, password: string) =>
    http().post('/api/v1/auth/login').send({ email, password });

  /** Sıfırlama ister ve e-postadaki token'ı döner. */
  async function requestToken(email: string): Promise<string> {
    await forgot(email).expect(204);
    return testApp.mail.lastTokenFor(email, 'password-reset');
  }

  beforeAll(async () => {
    testApp = await createTestApp();
    await truncateAllTables(testApp.dataSource);
  });

  beforeEach(() => {
    testApp.mail.reset();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('POST /auth/forgot-password', () => {
    it('kayıtlı adrese sıfırlama bağlantısı gönderir', async () => {
      const { email } = await register();
      testApp.mail.reset();

      const response = await forgot(email).expect(204);

      expect(response.body).toEqual({});
      const mails = testApp.mail.sentTo(email);
      expect(mails).toHaveLength(1);
      expect(mails[0]).toMatchObject({
        to: email,
        subject: 'Toplulukça şifre sıfırlama',
        template: 'password-reset',
        data: { fullName: 'Test Kişi', validForHours: 1 },
      });
      expect(mails[0].data.link).toMatch(
        /^http:\/\/localhost:3001\/sifre-sifirla\?token=[A-Za-z0-9_-]{43}$/,
      );
    });

    it('kayıtlı olmayan adres için aynı yanıtı döner ve e-posta göndermez', async () => {
      const { email } = await register();
      const known = await forgot(email).expect(204);
      testApp.mail.reset();

      const unknown = await forgot('boyle-biri-yok@example.com').expect(204);

      expect(unknown.body).toEqual(known.body);
      expect(unknown.text).toBe(known.text);
      expect(testApp.mail.sent).toHaveLength(0);
    });

    it('e-postayı büyük harfle yazan kullanıcı da bağlantısını alır', async () => {
      const { email } = await register();
      testApp.mail.reset();

      await forgot(`  ${email.toUpperCase()} `).expect(204);

      expect(testApp.mail.sentTo(email)).toHaveLength(1);
    });

    it('silinmiş hesaba bağlantı gönderilmez', async () => {
      const { email } = await register();
      await users().update({ email }, { deletedAt: new Date() });
      testApp.mail.reset();

      await forgot(email).expect(204);

      expect(testApp.mail.sent).toHaveLength(0);
    });

    it("veritabanına token'ın kendisi değil hash'i yazılır; süre 1 saattir", async () => {
      const { email } = await register();
      const before = Date.now();

      const token = await requestToken(email);

      const rows = await tokens()
        .createQueryBuilder('token')
        .addSelect('token.tokenHash')
        .innerJoin('token.user', 'user')
        .where('user.email = :email', { email })
        .getMany();
      expect(rows).toHaveLength(1);
      expect(rows[0].tokenHash).toBe(hashToken(token));
      expect(rows[0].tokenHash).not.toContain(token);
      expect(rows[0].usedAt).toBeNull();
      const ttl = rows[0].expiresAt.getTime() - before;
      expect(ttl).toBeGreaterThan(59 * 60 * 1000);
      expect(ttl).toBeLessThan(61 * 60 * 1000);
    });

    it('posta sunucusu kapalıyken de aynı yanıtı döner; loga adres ve bağlantı yazılmaz', async () => {
      const { email } = await register();
      const logged = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      testApp.mail.failing = true;

      await forgot(email).expect(204);
      await new Promise((resolve) => setImmediate(resolve));

      expect(logged).toHaveBeenCalledTimes(1);
      const output = JSON.stringify(logged.mock.calls);
      expect(output).toContain('password-reset');
      // Sunucunun hata mesajı adresi içerse de loga yalnızca kodlar yazılır.
      expect(output).toContain('kod=EENVELOPE');
      expect(output).toContain('yanıt=550');
      expect(output).not.toContain(email);
      expect(output).not.toContain('token=');
      logged.mockRestore();
    });

    it('geçersiz e-postada 400 VALIDATION_ERROR döner', async () => {
      const response = await forgot('adres-degil').expect(400);

      expect(response.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field: 'email' }],
      });
    });
  });

  describe('POST /auth/reset-password', () => {
    it('şifreyi değiştirir: yeni şifreyle girilir, eskisiyle girilemez', async () => {
      const { email } = await register();
      const token = await requestToken(email);

      const response = await reset(token).expect(204);

      // Oturum başlatmaz: kullanıcı yeni şifresiyle kendisi giriş yapar.
      expect(response.headers['set-cookie']).toBeUndefined();
      await login(email, NEW_PASSWORD).expect(200);
      await login(email, OLD_PASSWORD).expect(401);
    });

    it('token ikinci kez kullanılamaz (plan testi 19)', async () => {
      const { email } = await register();
      const token = await requestToken(email);
      await reset(token).expect(204);

      const second = await reset(token, 'baska-bir-sifre').expect(400);

      expect(second.body).toEqual(RESET_TOKEN_INVALID);
      await login(email, NEW_PASSWORD).expect(200);
      await login(email, 'baska-bir-sifre').expect(401);
    });

    it('süresi dolmuş token kabul edilmez (plan testi 20)', async () => {
      const { email } = await register();
      const token = await requestToken(email);
      await tokens().update(
        { tokenHash: hashToken(token) },
        { expiresAt: new Date(Date.now() - 1000) },
      );

      const response = await reset(token).expect(400);

      expect(response.body).toEqual(RESET_TOKEN_INVALID);
      await login(email, OLD_PASSWORD).expect(200);
    });

    it("şifre sıfırlanınca eski oturum cookie'si geçersiz olur (plan testi 21)", async () => {
      const { email, cookie } = await register();
      await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(200);
      const token = await requestToken(email);

      await reset(token).expect(204);

      await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(401);
    });

    it('uydurma, boş ya da çok uzun token aynı hatayı ya da doğrulama hatasını döner', async () => {
      const made = await reset('uydurma-bir-token').expect(400);
      expect(made.body).toEqual(RESET_TOKEN_INVALID);

      const empty = await reset('').expect(400);
      expect(empty.body).toMatchObject({ code: 'VALIDATION_ERROR' });

      const long = await reset('a'.repeat(5000)).expect(400);
      expect(long.body).toMatchObject({ code: 'VALIDATION_ERROR' });
    });

    it("token yerine hash'i gönderen (veritabanını görmüş biri) şifreyi değiştiremez", async () => {
      const { email } = await register();
      const token = await requestToken(email);

      await reset(hashToken(token)).expect(400);

      await login(email, OLD_PASSWORD).expect(200);
    });

    it('yeni bağlantı istenince önceki bağlantı geçersiz olur', async () => {
      const { email } = await register();
      const first = await requestToken(email);
      const second = await requestToken(email);

      const old = await reset(first).expect(400);
      expect(old.body).toEqual(RESET_TOKEN_INVALID);

      await reset(second).expect(204);
    });

    it('kısa şifrede 400 döner ve token harcanmaz', async () => {
      const { email } = await register();
      const token = await requestToken(email);

      const response = await reset(token, 'kisa').expect(400);

      expect(response.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field: 'password' }],
      });
      await reset(token).expect(204);
    });

    it('aynı token aynı anda iki kez gönderilirse yalnızca biri kabul edilir', async () => {
      const { email } = await register();
      const token = await requestToken(email);

      const responses = await Promise.all([
        reset(token, 'birinci-yeni-sifre'),
        reset(token, 'ikinci-yeni-sifre'),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([
        204, 400,
      ]);
    });

    it('e-posta adresini de doğrulanmış sayar; bekleyen doğrulama bağlantısı kapanır', async () => {
      const { email } = await register();
      const verificationToken = testApp.mail.lastTokenFor(
        email,
        'email-verification',
      );
      const token = await requestToken(email);

      await reset(token).expect(204);

      const signedIn = await login(email, NEW_PASSWORD).expect(200);
      expect(signedIn.body).toMatchObject({ emailVerified: true });
      // Doğrulama bağlantısı artık gereksiz; kullanılamaz.
      await http()
        .post('/api/v1/auth/verify-email')
        .send({ token: verificationToken })
        .expect(400);
    });

    it('daha önce doğrulanmış adresin doğrulama tarihi değişmez', async () => {
      const { email } = await register();
      const verifiedAt = new Date('2026-01-02T03:04:05Z');
      await users().update({ email }, { emailVerifiedAt: verifiedAt });

      await reset(await requestToken(email)).expect(204);

      const user = await users().findOneByOrFail({ email });
      expect(user.emailVerifiedAt?.toISOString()).toBe(
        verifiedAt.toISOString(),
      );
    });

    it('hesap silinmişse token çalışmaz', async () => {
      const { email } = await register();
      const token = await requestToken(email);
      await users().update({ email }, { deletedAt: new Date() });

      const response = await reset(token).expect(400);

      expect(response.body).toEqual(RESET_TOKEN_INVALID);
    });

    it("başkasının token'ı yalnızca kendi hesabının şifresini değiştirir", async () => {
      const first = await register();
      const second = await register();
      const token = await requestToken(first.email);

      await reset(token).expect(204);

      await login(first.email, NEW_PASSWORD).expect(200);
      await login(second.email, OLD_PASSWORD).expect(200);
      await login(second.email, NEW_PASSWORD).expect(401);
    });
  });
});

import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import request from 'supertest';
import { EmailVerificationToken } from '../src/modules/auth/entities/email-verification-token.entity.js';
import { hashToken } from '../src/modules/auth/token.util.js';
import { User } from '../src/modules/users/entities/user.entity.js';
import { truncateAllTables } from './utils/database.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const VERIFICATION_TOKEN_INVALID = {
  statusCode: 400,
  code: 'VERIFICATION_TOKEN_INVALID',
  message:
    'Doğrulama bağlantısı geçersiz ya da süresi dolmuş. Yeni bir bağlantı isteyin.',
};

describe('e-posta doğrulama', () => {
  let testApp: TestApp;
  let counter = 0;
  const http = () => request(testApp.app.getHttpServer());
  const users = () => testApp.dataSource.getRepository(User);
  const tokens = () => testApp.dataSource.getRepository(EmailVerificationToken);

  async function register() {
    const email = `dogrulama-${++counter}@example.com`;
    const response = await http()
      .post('/api/v1/auth/register')
      .send({ email, password: 'guclu-bir-sifre', fullName: 'Test Kişi' })
      .expect(201);
    const setCookie = response.headers['set-cookie'] as unknown as string[];
    return {
      email,
      cookie: setCookie[0].split(';')[0],
      body: response.body as { emailVerified: boolean },
    };
  }

  const verify = (token: string) =>
    http().post('/api/v1/auth/verify-email').send({ token });
  const resend = (cookie: string) =>
    http().post('/api/v1/auth/resend-verification').set('Cookie', cookie);
  const me = async (cookie: string) =>
    (await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(200))
      .body as { emailVerified: boolean };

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

  describe('kayıt', () => {
    it('doğrulama e-postası gönderir; hesap doğrulanmamış olarak açılır', async () => {
      const { email, body } = await register();

      expect(body.emailVerified).toBe(false);
      const mails = testApp.mail.sentTo(email);
      expect(mails).toHaveLength(1);
      expect(mails[0]).toMatchObject({
        subject: 'Toplulukça: e-posta adresinizi doğrulayın',
        template: 'email-verification',
        data: { fullName: 'Test Kişi', validForHours: 24 },
      });
      expect(mails[0].data.link).toMatch(
        /^http:\/\/localhost:3001\/eposta-dogrula\?token=[A-Za-z0-9_-]{43}$/,
      );
    });

    it('posta sunucusu kapalıyken de hesap açılır', async () => {
      const logged = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      testApp.mail.failing = true;

      const { email, cookie } = await register();
      await new Promise((resolve) => setImmediate(resolve));

      expect(await users().countBy({ email })).toBe(1);
      expect(await me(cookie)).toMatchObject({ emailVerified: false });
      const output = JSON.stringify(logged.mock.calls);
      expect(output).toContain('kod=EENVELOPE');
      expect(output).not.toContain(email);
      logged.mockRestore();
    });

    it('aynı e-postayla ikinci kayıt denemesi yeni e-posta göndermez', async () => {
      const { email } = await register();
      testApp.mail.reset();

      await http()
        .post('/api/v1/auth/register')
        .send({ email, password: 'baska-bir-sifre', fullName: 'Başkası' })
        .expect(409);

      expect(testApp.mail.sent).toHaveLength(0);
    });
  });

  describe('POST /auth/verify-email', () => {
    it('adresi doğrular; giriş yapmadan da çalışır', async () => {
      const { email, cookie } = await register();
      const token = testApp.mail.lastTokenFor(email, 'email-verification');

      await verify(token).expect(204);

      expect(await me(cookie)).toMatchObject({ emailVerified: true });
      const user = await users().findOneByOrFail({ email });
      expect(user.emailVerifiedAt).toBeInstanceOf(Date);
    });

    it('doğrulama oturumu düşürmez', async () => {
      const { email, cookie } = await register();

      await verify(
        testApp.mail.lastTokenFor(email, 'email-verification'),
      ).expect(204);

      await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(200);
    });

    it('token ikinci kez kullanılamaz', async () => {
      const { email } = await register();
      const token = testApp.mail.lastTokenFor(email, 'email-verification');
      await verify(token).expect(204);

      const second = await verify(token).expect(400);

      expect(second.body).toEqual(VERIFICATION_TOKEN_INVALID);
    });

    it('süresi dolmuş token kabul edilmez', async () => {
      const { email, cookie } = await register();
      const token = testApp.mail.lastTokenFor(email, 'email-verification');
      await tokens().update(
        { tokenHash: hashToken(token) },
        { expiresAt: new Date(Date.now() - 1000) },
      );

      const response = await verify(token).expect(400);

      expect(response.body).toEqual(VERIFICATION_TOKEN_INVALID);
      expect(await me(cookie)).toMatchObject({ emailVerified: false });
    });

    it('hesap silinmişse token çalışmaz', async () => {
      const { email } = await register();
      const token = testApp.mail.lastTokenFor(email, 'email-verification');
      await users().update({ email }, { deletedAt: new Date() });

      const response = await verify(token).expect(400);

      expect(response.body).toEqual(VERIFICATION_TOKEN_INVALID);
      const user = await users().findOneByOrFail({ email });
      expect(user.emailVerifiedAt).toBeNull();
    });

    it('uydurma token kabul edilmez', async () => {
      const response = await verify('uydurma-bir-token').expect(400);

      expect(response.body).toEqual(VERIFICATION_TOKEN_INVALID);
    });

    it("veritabanına token'ın kendisi değil hash'i yazılır; süre 24 saattir", async () => {
      const before = Date.now();
      const { email } = await register();
      const token = testApp.mail.lastTokenFor(email, 'email-verification');

      const row = await tokens()
        .createQueryBuilder('token')
        .addSelect('token.tokenHash')
        .where('token.tokenHash = :hash', { hash: hashToken(token) })
        .getOneOrFail();

      expect(row.tokenHash).not.toContain(token);
      const ttl = row.expiresAt.getTime() - before;
      expect(ttl).toBeGreaterThan(23.9 * 60 * 60 * 1000);
      expect(ttl).toBeLessThan(24.1 * 60 * 60 * 1000);
    });

    it("şifre sıfırlama token'ı doğrulama için kullanılamaz", async () => {
      const { email, cookie } = await register();
      await http()
        .post('/api/v1/auth/forgot-password')
        .send({ email })
        .expect(204);
      const resetToken = testApp.mail.lastTokenFor(email, 'password-reset');

      await verify(resetToken).expect(400);

      expect(await me(cookie)).toMatchObject({ emailVerified: false });
    });

    it("doğrulama token'ı şifre sıfırlamak için kullanılamaz", async () => {
      const { email } = await register();
      const token = testApp.mail.lastTokenFor(email, 'email-verification');

      const response = await http()
        .post('/api/v1/auth/reset-password')
        .send({ token, password: 'yeni-guclu-sifre' })
        .expect(400);

      expect(response.body).toMatchObject({ code: 'RESET_TOKEN_INVALID' });
    });
  });

  describe('POST /auth/resend-verification', () => {
    it('giriş yapmamış kullanıcıya 401 döner', async () => {
      const response = await http()
        .post('/api/v1/auth/resend-verification')
        .expect(401);

      expect(response.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    });

    it('yeni bağlantı gönderir; önceki bağlantı geçersiz olur', async () => {
      const { email, cookie } = await register();
      const first = testApp.mail.lastTokenFor(email, 'email-verification');
      testApp.mail.reset();

      await resend(cookie).expect(204);

      expect(testApp.mail.sentTo(email, 'email-verification')).toHaveLength(1);
      const second = testApp.mail.lastTokenFor(email, 'email-verification');
      expect(second).not.toBe(first);
      await verify(first).expect(400);
      await verify(second).expect(204);
    });

    it('adres zaten doğrulanmışsa e-posta göndermez', async () => {
      const { email, cookie } = await register();
      await verify(
        testApp.mail.lastTokenFor(email, 'email-verification'),
      ).expect(204);
      testApp.mail.reset();

      await resend(cookie).expect(204);

      expect(testApp.mail.sent).toHaveLength(0);
    });

    it('yalnızca oturumdaki kullanıcıya gönderir', async () => {
      const first = await register();
      const second = await register();
      testApp.mail.reset();

      await resend(first.cookie).expect(204);

      expect(testApp.mail.sentTo(first.email)).toHaveLength(1);
      expect(testApp.mail.sentTo(second.email)).toHaveLength(0);
    });
  });
});

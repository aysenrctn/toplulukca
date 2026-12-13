import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, QueryFailedError, Repository } from 'typeorm';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import {
  emailVerificationLink,
  passwordResetLink,
} from '../../config/app-links.js';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { describeMailError } from '../mail/mail-error.js';
import { MailService, type SendMailOptions } from '../mail/mail.service.js';
import type { MailTemplateName } from '../mail/templates/index.js';
import { User } from '../users/entities/user.entity.js';
import {
  EMAIL_VERIFICATION_VALID_HOURS,
  HOUR_MS,
  PASSWORD_RESET_VALID_HOURS,
} from './auth.constants.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { EmailVerificationToken } from './entities/email-verification-token.entity.js';
import { PasswordResetToken } from './entities/password-reset-token.entity.js';
import { OneTimeTokenService } from './one-time-token.service.js';
import { PasswordService } from './password.service.js';

const PG_UNIQUE_VIOLATION = '23505';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly appUrl: string;

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly passwords: PasswordService,
    private readonly tokens: OneTimeTokenService,
    private readonly mail: MailService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.appUrl = config.get('APP_URL', { infer: true });
  }

  async register(dto: RegisterDto): Promise<User> {
    const passwordHash = await this.passwords.hash(dto.password);

    try {
      const saved = await this.users.save(
        this.users.create({
          email: dto.email,
          passwordHash,
          fullName: dto.fullName,
          phone: dto.phone || null,
          city: dto.city || null,
        }),
      );
      // save() hash'i de taşıyan nesneyi döner; dışarıya temiz kayıt verilir.
      const user = await this.users.findOneByOrFail({ id: saved.id });
      await this.sendVerificationAfterRegister(user);
      return user;
    } catch (error) {
      // Önce "var mı" diye sormak yerine veritabanı kısıtına güvenilir: aynı anda gelen
      // iki kayıt isteğinde de yalnızca biri başarılı olur (plan 5.9).
      if (isUniqueViolation(error, 'UQ_users_email')) {
        throw new AppException(
          ErrorCode.EmailAlreadyRegistered,
          'Bu e-posta adresiyle bir hesap zaten var.',
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }
  }

  /** E-posta ya da şifre hatalıysa hangisinin yanlış olduğu söylenmez (plan 7.2). */
  async login(dto: LoginDto): Promise<User> {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: dto.email })
      .getOne();

    const canLogin =
      user !== null && user.deletedAt === null && !!user.passwordHash;
    const passwordOk = canLogin
      ? await this.passwords.verify(user.passwordHash as string, dto.password)
      : await this.passwords.verifyAgainstDummy(dto.password);

    if (!canLogin || !passwordOk) {
      throw new AppException(
        ErrorCode.InvalidCredentials,
        'E-posta ya da şifre hatalı.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Hash'i taşımayan temiz kayıt.
    return this.users.findOneByOrFail({ id: user.id });
  }

  /**
   * Kullanıcının bütün oturumlarını geçersiz kılar (plan 7.2.1): v1'de çıkış,
   * tüm cihazlardan çıkış demektir.
   */
  async invalidateSessions(userId: string): Promise<void> {
    await this.users.increment({ id: userId }, 'tokenVersion', 1);
  }

  /**
   * Şifre sıfırlama bağlantısı gönderir. E-posta kayıtlı olsun olmasın aynı şekilde biter;
   * böylece bu uçtan bir adresin kayıtlı olup olmadığı öğrenilemez (plan 7.2).
   */
  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.users.findOneBy({ email, deletedAt: IsNull() });
    if (!user) return;

    const token = await this.dataSource.transaction((manager) =>
      this.tokens.issue(
        manager,
        PasswordResetToken,
        user.id,
        PASSWORD_RESET_VALID_HOURS * HOUR_MS,
      ),
    );

    this.sendInBackground(user, {
      to: user.email,
      subject: 'Toplulukça şifre sıfırlama',
      template: 'password-reset',
      data: {
        fullName: user.fullName,
        link: passwordResetLink(this.appUrl, token),
        validForHours: PASSWORD_RESET_VALID_HOURS,
      },
    });
  }

  /**
   * Token'la yeni şifre belirler. Token tek kullanımlıktır; şifre değişince kullanıcının
   * bütün oturumları düşer ve yeni şifreyle giriş yapması gerekir (plan 7.2.1).
   * E-postadaki bağlantıyı açan kişi adresin sahibi olduğu için adres doğrulanmış sayılır.
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const userId = await this.tokens.consume(
        manager,
        PasswordResetToken,
        token,
      );
      const user = userId
        ? await manager.findOneBy(User, { id: userId, deletedAt: IsNull() })
        : null;
      if (!user) {
        throw new AppException(
          ErrorCode.ResetTokenInvalid,
          'Şifre sıfırlama bağlantısı geçersiz ya da süresi dolmuş. Yeni bir bağlantı isteyin.',
          HttpStatus.BAD_REQUEST,
        );
      }

      await manager.update(
        User,
        { id: user.id },
        {
          passwordHash: await this.passwords.hash(newPassword),
          tokenVersion: () => 'token_version + 1',
          emailVerifiedAt: () => 'COALESCE(email_verified_at, now())',
        },
      );
      // Aynı kullanıcıya gönderilmiş başka sıfırlama bağlantısı kaldıysa o da kapanır;
      // adres artık doğrulanmış olduğu için bekleyen doğrulama bağlantıları da.
      await this.tokens.invalidateAll(manager, PasswordResetToken, user.id);
      await this.tokens.invalidateAll(manager, EmailVerificationToken, user.id);
    });
  }

  /** E-postadaki bağlantıyla adresi doğrular (plan 13.1, karar #11). */
  async verifyEmail(token: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const userId = await this.tokens.consume(
        manager,
        EmailVerificationToken,
        token,
      );
      // Hesap silinmişse bağlantı da geçersizdir (şifre sıfırlamayla aynı davranış).
      const user = userId
        ? await manager.findOneBy(User, { id: userId, deletedAt: IsNull() })
        : null;
      if (!user) {
        throw new AppException(
          ErrorCode.VerificationTokenInvalid,
          'Doğrulama bağlantısı geçersiz ya da süresi dolmuş. Yeni bir bağlantı isteyin.',
          HttpStatus.BAD_REQUEST,
        );
      }

      // Adres bu arada (ör. şifre sıfırlamayla) doğrulandıysa tarih değişmez.
      await manager.update(
        User,
        { id: user.id, emailVerifiedAt: IsNull() },
        { emailVerifiedAt: () => 'now()' },
      );
    });
  }

  /**
   * Doğrulama e-postası gönderir; adres zaten doğrulanmışsa bir şey yapmaz.
   * Yeni bağlantı üretilince önceki bağlantılar geçersiz olur.
   */
  async sendEmailVerification(user: User): Promise<void> {
    if (user.emailVerifiedAt !== null) return;

    const token = await this.dataSource.transaction((manager) =>
      this.tokens.issue(
        manager,
        EmailVerificationToken,
        user.id,
        EMAIL_VERIFICATION_VALID_HOURS * HOUR_MS,
      ),
    );

    this.sendInBackground(user, {
      to: user.email,
      subject: 'Toplulukça: e-posta adresinizi doğrulayın',
      template: 'email-verification',
      data: {
        fullName: user.fullName,
        link: emailVerificationLink(this.appUrl, token),
        validForHours: EMAIL_VERIFICATION_VALID_HOURS,
      },
    });
  }

  /** Hesap açılmıştır; doğrulama e-postası hazırlanamazsa kayıt yine başarılı sayılır. */
  private async sendVerificationAfterRegister(user: User): Promise<void> {
    try {
      await this.sendEmailVerification(user);
    } catch (error) {
      this.logger.error(
        `Doğrulama bağlantısı üretilemedi (kullanıcı ${user.id})`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  /**
   * E-postayı isteği bekletmeden gönderir. Posta sunucusu yavaş ya da kapalıysa istek yine
   * aynı sürede ve aynı yanıtla biter: hem kullanıcı beklemez hem de yanıttan adresin kayıtlı
   * olup olmadığı anlaşılmaz. Hata loglanır; kullanıcı yeni bağlantı isteyebilir.
   * Loga e-posta adresi ve bağlantı yazılmaz: hatanın mesajı değil, yalnızca kodları yazılır
   * (bkz. describeMailError).
   */
  private sendInBackground<Name extends MailTemplateName>(
    user: User,
    options: SendMailOptions<Name>,
  ): void {
    this.mail.send(options).catch((error: unknown) => {
      this.logger.error(
        `E-posta gönderilemedi (şablon ${options.template}, kullanıcı ${user.id}, ${describeMailError(error)})`,
      );
    });
  }
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driverError = error.driverError as {
    code?: string;
    constraint?: string;
  };
  return (
    driverError.code === PG_UNIQUE_VIOLATION &&
    driverError.constraint === constraint
  );
}

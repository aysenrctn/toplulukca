import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { User } from '../users/entities/user.entity.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './password.service.js';

const PG_UNIQUE_VIOLATION = '23505';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly passwords: PasswordService,
  ) {}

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
      return await this.users.findOneByOrFail({ id: saved.id });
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

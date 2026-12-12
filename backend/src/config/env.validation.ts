import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export enum NodeEnv {
  Development = 'development',
  Test = 'test',
  Production = 'production',
}

/**
 * Uygulamanın açılırken beklediği ortam değişkenleri.
 * Eksik ya da hatalı bir değer varsa uygulama hiç ayağa kalkmaz.
 * Yeni değişken eklendiğinde buraya ve backend/.env.example dosyasına yazılır.
 */
export class EnvironmentVariables {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv = NodeEnv.Development;

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsString()
  @IsNotEmpty()
  @Matches(/^postgres(ql)?:\/\//, {
    message: 'DATABASE_URL postgres:// ile başlamalı',
  })
  DATABASE_URL: string;

  /** Oturum JWT'lerinin imza anahtarı (plan 7.2.1). Uzun ve rastgele olmalı; asla commit'lenmez. */
  @IsString()
  @MinLength(32, { message: 'JWT_SECRET en az 32 karakter olmalı' })
  JWT_SECRET: string;
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(env, { skipMissingProperties: false });

  if (errors.length > 0) {
    const details = errors
      .map((error) => Object.values(error.constraints ?? {}).join(', '))
      .join('; ');
    throw new Error(`Ortam değişkenleri geçersiz: ${details}`);
  }

  // .env.example'daki yer tutucu anahtarla canlıya çıkılmasın.
  if (
    env.NODE_ENV === NodeEnv.Production &&
    env.JWT_SECRET.includes('degistir-beni')
  ) {
    throw new Error(
      'Ortam değişkenleri geçersiz: JWT_SECRET canlıda örnek değerle bırakılamaz',
    );
  }

  return env;
}

import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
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
  @IsString({ message: 'JWT_SECRET boş bırakılamaz' })
  @MinLength(32, { message: 'JWT_SECRET en az 32 karakter olmalı' })
  JWT_SECRET: string;

  /**
   * Sitenin tarayıcıda açıldığı adres (frontend), sonunda eğik çizgi olmadan.
   * CORS ve CSRF `Origin` kontrolü yalnızca bu adrese izin verir (plan 7.2.2);
   * e-postalardaki bağlantılar da bununla üretilir (plan 7.13).
   */
  @IsUrl(
    {
      require_tld: false,
      require_protocol: true,
      protocols: ['http', 'https'],
    },
    { message: 'APP_URL http:// ya da https:// ile başlayan bir adres olmalı' },
  )
  APP_URL: string;

  /**
   * Uygulamanın önündeki güvenilen sunucular (plan 7.2.3): sayı (kaç sunucu var) ya da
   * virgülle ayrılmış adresler. Boşsa `X-Forwarded-For` başlığına güvenilmez.
   * `true` kabul edilmez; yoksa isteyen herkes başlığı elle yazıp istek sınırını atlatabilir.
   */
  @IsOptional()
  @Matches(/^(\d+|[0-9a-fA-F:./]+(,\s*[0-9a-fA-F:./]+)*)$/, {
    message: 'TRUST_PROXY bir sayı ya da virgülle ayrılmış adresler olmalı',
  })
  TRUST_PROXY?: string;

  // İstek sınırları: dakikadaki istek sayısı (plan 7.2.3). Kod değişmeden yükseltilebilir.
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_LOGIN: number = 10;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_REGISTER: number = 5;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_FORGOT_PASSWORD: number = 3;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_RESET_PASSWORD: number = 20;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_RESEND_VERIFICATION: number = 3;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_AUTH_IP: number = 300;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_USER: number = 120;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_IP: number = 600;

  /**
   * E-posta gönderimi (plan 7.13). SMTP_HOST boşsa e-posta gönderilmez, konsola yazılır;
   * bu yalnızca geliştirmede kabul edilir, canlıda SMTP_HOST ve MAIL_FROM zorunludur.
   */
  @IsOptional()
  @IsString()
  SMTP_HOST?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  SMTP_PORT: number = 587;

  @IsOptional()
  @IsString()
  SMTP_USER?: string;

  @IsOptional()
  @IsString()
  SMTP_PASS?: string;

  /** Gönderen adresi; "Ad <adres>" biçiminde yazılabilir. */
  @IsOptional()
  @IsString()
  MAIL_FROM: string = 'Toplulukça <bildirim@toplulukca.localhost>';
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  // .env'de boş bırakılan değer ("TRUST_PROXY=") hiç yazılmamış gibi ele alınır.
  const provided = Object.fromEntries(
    Object.entries(config).filter(([, value]) => value !== ''),
  );
  const env = plainToInstance(EnvironmentVariables, provided, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(env, { skipMissingProperties: false });

  if (errors.length > 0) {
    const details = errors
      .map((error) => Object.values(error.constraints ?? {}).join(', '))
      .join('; ');
    throw new Error(`Ortam değişkenleri geçersiz: ${details}`);
  }

  // Canlıda e-postalar gerçekten gönderilmeli: konsola yazan geçici sürüm,
  // şifre sıfırlama bağlantılarını loglara düşürür.
  if (env.NODE_ENV === NodeEnv.Production) {
    const missing = (['SMTP_HOST', 'MAIL_FROM'] as const).filter(
      (name) => provided[name] === undefined,
    );
    if (missing.length > 0) {
      throw new Error(
        `Ortam değişkenleri geçersiz: canlıda ${missing.join(' ve ')} zorunlu`,
      );
    }
  }

  return env;
}

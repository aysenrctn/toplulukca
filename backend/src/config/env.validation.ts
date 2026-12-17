import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsIn,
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

/** E-postaların nasıl iletileceği (plan 7.13). */
export enum MailTransportKind {
  /** SMTP ile gerçekten gönderilir; SMTP_HOST zorunludur. */
  Smtp = 'smtp',
  /** Gönderilmez, içeriği konsola yazılır. Yalnızca geliştirme ve test içindir. */
  Console = 'console',
}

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
  /** Saatte: bir adrese gönderilebilecek en fazla sıfırlama e-postası, IP'den bağımsız. */
  @IsOptional()
  @IsInt()
  @Min(1)
  RATE_LIMIT_FORGOT_PASSWORD_PER_EMAIL_HOURLY: number = 5;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_RESET_PASSWORD: number = 20;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_RESEND_VERIFICATION: number = 3;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_AUTH_IP: number = 300;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_USER: number = 120;
  @IsOptional() @IsInt() @Min(1) RATE_LIMIT_IP: number = 3000;

  /**
   * E-posta gönderimi (plan 7.13). Varsayılan SMTP'dir ve SMTP_HOST ister. Konsol aktarımı
   * (e-posta gönderilmez, bağlantılar konsola yazılır) yalnızca açıkça seçilirse kullanılır:
   * canlıda NODE_ENV unutulsa bile sıfırlama bağlantıları loga düşmez.
   */
  @IsOptional()
  @IsEnum(MailTransportKind, {
    message: 'MAIL_TRANSPORT smtp ya da console olmalı',
  })
  MAIL_TRANSPORT: MailTransportKind = MailTransportKind.Smtp;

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

  /**
   * API dokümanı (`/api/docs`). Yalnızca açıkça `true` yazılırsa açılır: NODE_ENV unutulsa
   * bile canlıda kendiliğinden açık kalmaz. Geliştirme .env örneğinde ve compose'da açıktır.
   * Metin olarak tutulur; "false" yazısı Boolean'a çevrilince `true` olurdu.
   */
  @IsOptional()
  @IsIn(['true', 'false'], {
    message: 'SWAGGER_ENABLED true ya da false olmalı',
  })
  SWAGGER_ENABLED: 'true' | 'false' = 'false';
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

  if (env.MAIL_TRANSPORT === MailTransportKind.Smtp && !env.SMTP_HOST) {
    throw new Error(
      'Ortam değişkenleri geçersiz: SMTP_HOST boş. E-postaları göndermek yerine konsola ' +
        'yazmak için (yalnızca geliştirmede) MAIL_TRANSPORT=console yazın',
    );
  }

  // Canlıda e-postalar gerçekten gönderilmeli: konsol aktarımı şifre sıfırlama
  // bağlantılarını loglara düşürür. Gönderen adresi de bilinçli seçilmeli.
  if (env.NODE_ENV === NodeEnv.Production) {
    if (env.MAIL_TRANSPORT === MailTransportKind.Console) {
      throw new Error(
        'Ortam değişkenleri geçersiz: canlıda MAIL_TRANSPORT=console kullanılamaz',
      );
    }
    if (provided.MAIL_FROM === undefined) {
      throw new Error('Ortam değişkenleri geçersiz: canlıda MAIL_FROM zorunlu');
    }
  }

  return env;
}

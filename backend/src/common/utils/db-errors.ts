import { QueryFailedError } from 'typeorm';

/** https://www.postgresql.org/docs/current/errcodes-appendix.html */
const PG_UNIQUE_VIOLATION = '23505';

/**
 * Hata, adı verilen benzersizlik kısıtının ihlali mi? Aynı anda gelen iki istekten
 * ikincisini veritabanı reddeder (plan 5.9); servis bunu anlamlı bir 409'a çevirir.
 */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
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

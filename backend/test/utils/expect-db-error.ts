import { QueryFailedError } from 'typeorm';

/** PostgreSQL hata kodları: https://www.postgresql.org/docs/current/errcodes-appendix.html */
export const PgErrorCode = {
  UniqueViolation: '23505',
  CheckViolation: '23514',
} as const;

interface PgDriverError {
  code?: string;
  constraint?: string;
}

/** İşlemin, belirtilen kısıt yüzünden veritabanı tarafından reddedildiğini doğrular. */
export async function expectDbError(
  action: Promise<unknown>,
  code: string,
  constraint: string,
): Promise<void> {
  const error = await action.then(
    () => undefined,
    (reason: unknown) => reason,
  );

  expect(error).toBeInstanceOf(QueryFailedError);
  const driverError = (error as QueryFailedError).driverError as PgDriverError;
  expect(driverError.code).toBe(code);
  expect(driverError.constraint).toBe(constraint);
}

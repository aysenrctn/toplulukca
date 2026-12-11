import { DefaultNamingStrategy, type NamingStrategyInterface } from 'typeorm';
import { snakeCase } from '../common/utils/snake-case.js';

/**
 * Entity'de camelCase yazılan alanları veritabanında snake_case sütunlara çevirir.
 * Örnek: `passwordHash` → `password_hash`, `createdAt` → `created_at`.
 * Böylece her sütuna tek tek `name: '...'` yazmak gerekmez.
 * Tablo adları entity'de açıkça verilir (`@Entity('users')`).
 */
export class SnakeNamingStrategy
  extends DefaultNamingStrategy
  implements NamingStrategyInterface
{
  override columnName(
    propertyName: string,
    customName: string | undefined,
    embeddedPrefixes: string[],
  ): string {
    return (
      snakeCase(embeddedPrefixes.join('_')) +
      (embeddedPrefixes.length > 0 ? '_' : '') +
      (customName ?? snakeCase(propertyName))
    );
  }

  override joinColumnName(
    relationName: string,
    referencedColumnName: string,
  ): string {
    return snakeCase(`${relationName}_${referencedColumnName}`);
  }
}

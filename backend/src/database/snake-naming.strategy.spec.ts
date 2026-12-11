import { SnakeNamingStrategy } from './snake-naming.strategy.js';

describe('SnakeNamingStrategy', () => {
  const strategy = new SnakeNamingStrategy();

  it('camelCase alanı snake_case sütuna çevirir', () => {
    expect(strategy.columnName('passwordHash', undefined, [])).toBe(
      'password_hash',
    );
    expect(strategy.columnName('isPlatformAdmin', undefined, [])).toBe(
      'is_platform_admin',
    );
  });

  it('elle verilen sütun adına dokunmaz', () => {
    expect(strategy.columnName('createdAt', 'created_on', [])).toBe(
      'created_on',
    );
  });

  it('ilişki sütununu <ilişki>_<sütun> biçiminde adlandırır', () => {
    expect(strategy.joinColumnName('decidedBy', 'id')).toBe('decided_by_id');
  });
});

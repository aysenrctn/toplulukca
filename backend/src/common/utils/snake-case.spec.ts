import { snakeCase } from './snake-case.js';

describe('snakeCase', () => {
  it.each([
    ['passwordHash', 'password_hash'],
    ['isPlatformAdmin', 'is_platform_admin'],
    ['emailNotificationsEnabled', 'email_notifications_enabled'],
    ['createdAt', 'created_at'],
    ['coverImageUrl', 'cover_image_url'],
    ['onlineURLText', 'online_url_text'],
    ['address2Line', 'address2_line'],
    ['decidedBy_id', 'decided_by_id'],
    ['slug', 'slug'],
    ['already_snake', 'already_snake'],
  ])('%s → %s', (input, expected) => {
    expect(snakeCase(input)).toBe(expected);
  });
});

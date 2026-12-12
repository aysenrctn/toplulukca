import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { normalizeSearch } from '../../src/common/utils/normalize-search.js';
import { Community } from '../../src/modules/communities/entities/community.entity.js';
import {
  Event,
  EventLocationType,
  EventStatus,
} from '../../src/modules/events/entities/event.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../../src/modules/memberships/entities/membership.entity.js';
import { User } from '../../src/modules/users/entities/user.entity.js';

/**
 * Testler için sahte veri üreten yardımcılar. Gerçek kişisel veri kullanılmaz.
 * Her çağrı benzersiz e-posta/slug üretir; istenen alan `overrides` ile değiştirilir.
 */

function uniqueSuffix(): string {
  return randomUUID().slice(0, 8);
}

export function createUser(
  dataSource: DataSource,
  overrides: Partial<User> = {},
): Promise<User> {
  const suffix = uniqueSuffix();
  return dataSource.getRepository(User).save({
    email: `kullanici-${suffix}@example.com`,
    passwordHash: 'test-hash',
    fullName: `Test Kullanıcı ${suffix}`,
    ...overrides,
  });
}

export function createCommunity(
  dataSource: DataSource,
  overrides: Partial<Community> = {},
): Promise<Community> {
  const suffix = uniqueSuffix();
  const name = overrides.name ?? `Test Topluluğu ${suffix}`;
  const city = overrides.city ?? 'Balıkesir';
  return dataSource.getRepository(Community).save({
    slug: `test-toplulugu-${suffix}`,
    name,
    shortDescription: 'Testler için oluşturulmuş topluluk.',
    description: 'Testler için oluşturulmuş topluluk.',
    city,
    category: 'teknoloji',
    brandColor: 'sage',
    searchText: normalizeSearch(`${name} ${city} Teknoloji`),
    ...overrides,
  });
}

export function createEvent(
  dataSource: DataSource,
  communityId: string,
  overrides: Partial<Event> = {},
): Promise<Event> {
  const suffix = uniqueSuffix();
  const title = overrides.title ?? `Test Etkinliği ${suffix}`;
  const startsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return dataSource.getRepository(Event).save({
    communityId,
    slug: `test-etkinligi-${suffix}`,
    title,
    description: 'Testler için oluşturulmuş etkinlik.',
    startsAt,
    endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000),
    locationType: EventLocationType.InPerson,
    locationText: 'Test salonu',
    status: EventStatus.Published,
    searchText: normalizeSearch(title),
    ...overrides,
  });
}

/** Varsayılan: onaylı, sıradan üye. Yönetici için `role: MembershipRole.Admin` verilir. */
export function createMembership(
  dataSource: DataSource,
  communityId: string,
  userId: string,
  overrides: Partial<Membership> = {},
): Promise<Membership> {
  return dataSource.getRepository(Membership).save({
    communityId,
    userId,
    status: MembershipStatus.Approved,
    role: MembershipRole.Member,
    ...overrides,
  });
}

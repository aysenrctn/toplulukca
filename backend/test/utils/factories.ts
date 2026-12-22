import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { normalizeSearch } from '../../src/common/utils/normalize-search.js';
import {
  Announcement,
  AnnouncementVisibility,
} from '../../src/modules/announcements/entities/announcement.entity.js';
import { Community } from '../../src/modules/communities/entities/community.entity.js';
import { buildCommunitySearchText } from '../../src/modules/communities/search-text.js';
import {
  Event,
  EventLocationType,
  EventStatus,
} from '../../src/modules/events/entities/event.entity.js';
import {
  ALL_COMMUNITY_PERMISSIONS,
  type CommunityPermission,
} from '../../src/modules/memberships/community-permission.js';
import { AdminPermission } from '../../src/modules/memberships/entities/admin-permission.entity.js';
import { grantAllPermissions } from '../../src/modules/memberships/grant-all-permissions.js';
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
  const category = overrides.category ?? 'teknoloji';
  return dataSource.getRepository(Community).save({
    slug: `test-toplulugu-${suffix}`,
    name,
    shortDescription: 'Testler için oluşturulmuş topluluk.',
    description: 'Testler için oluşturulmuş topluluk.',
    city,
    category,
    brandColor: 'sage',
    searchText: buildCommunitySearchText({ name, city, category }),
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
    // İptal edilen etkinlikte cancelled_at zorunlu (CHK_events_cancelled_at).
    cancelledAt: overrides.status === EventStatus.Cancelled ? new Date() : null,
    ...overrides,
  });
}

/** Varsayılan: herkese açık, şimdi yayımlanmış duyuru. */
export async function createAnnouncement(
  dataSource: DataSource,
  communityId: string,
  authorId: string,
  overrides: Partial<Announcement> = {},
): Promise<Announcement> {
  const repository = dataSource.getRepository(Announcement);
  const { id } = await repository.save({
    communityId,
    authorId,
    title: `Test Duyurusu ${uniqueSuffix()}`,
    content: 'Testler için oluşturulmuş duyuru.',
    visibility: AnnouncementVisibility.Public,
    publishedAt: new Date(),
    ...overrides,
  });
  return repository.findOneByOrFail({ id });
}

/**
 * Varsayılan: onaylı, sıradan üye. `role: MembershipRole.Admin` izinsiz bir yönetici
 * üretir; izinleriyle birlikte yönetici için `createAdmin` kullanılır.
 */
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

/** Yönetici üyeliğine izin verir. `grantedById` boşsa izni platform yöneticisi vermiş sayılır. */
export async function grantPermissions(
  dataSource: DataSource,
  membershipId: string,
  permissions: readonly CommunityPermission[] = ALL_COMMUNITY_PERMISSIONS,
  grantedById: string | null = null,
): Promise<void> {
  await dataSource.getRepository(AdminPermission).insert(
    permissions.map((permission) => ({
      membershipId,
      permission,
      grantedById,
    })),
  );
}

/** Onaylı yönetici üyeliği ve izinleri. Varsayılan: bütün izinler (platform yöneticisinin atadığı gibi). */
export async function createAdmin(
  dataSource: DataSource,
  communityId: string,
  userId: string,
  permissions: readonly CommunityPermission[] = ALL_COMMUNITY_PERMISSIONS,
): Promise<Membership> {
  const membership = await createMembership(dataSource, communityId, userId, {
    role: MembershipRole.Admin,
  });
  if (permissions === ALL_COMMUNITY_PERMISSIONS) {
    // Uygulamanın kendi fonksiyonu: seed ve "yönetici ata" ucu da bunu kullanır.
    await grantAllPermissions(dataSource.manager, membership.id);
  } else if (permissions.length > 0) {
    await grantPermissions(dataSource, membership.id, permissions);
  }
  return membership;
}

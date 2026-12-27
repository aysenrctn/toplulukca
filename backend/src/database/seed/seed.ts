import { isEmail } from 'class-validator';
import type { DataSource, EntityManager } from 'typeorm';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../modules/auth/dto/register.dto.js';
import type { PasswordService } from '../../modules/auth/password.service.js';
import type { BrandColor } from '../../modules/communities/brand-colors.js';
import { Community } from '../../modules/communities/entities/community.entity.js';
import { buildCommunitySearchText } from '../../modules/communities/search-text.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../../modules/memberships/entities/membership.entity.js';
import { grantAllPermissions } from '../../modules/memberships/grant-all-permissions.js';
import type { CategoryKey, City } from '../../modules/meta/meta.constants.js';
import { User } from '../../modules/users/entities/user.entity.js';
import {
  addSampleContent,
  hasSampleContent,
  SAMPLE_USERS,
  sampleEmail,
  sampleQuestions,
  type SampleUserKey,
  type SampleUsers,
} from './sample-content.js';

export interface SeedOptions {
  /** İlk platform yöneticisinin e-postası (plan 7.10). */
  adminEmail: string;
  /** Yalnızca kullanıcı yoksa gerekir; var olan kullanıcının şifresine dokunulmaz. */
  adminPassword?: string;
  adminName: string;
  /** Örnek toplulukları ve içeriklerini de oluştur (geliştirme ortamı için). */
  sampleData: boolean;
  /** Örnek kişilerin ortak şifresi; yalnızca bu kişiler oluşturulurken gerekir. */
  samplePassword?: string;
}

export interface SeedResult {
  admin: 'created' | 'promoted' | 'unchanged';
  createdCommunities: string[];
  skippedCommunities: string[];
  /** Örnek üye, etkinlik, duyuru ve bildirimleri bu çalıştırmada eklenen topluluklar. */
  filledCommunities: string[];
}

interface SampleCommunity {
  slug: string;
  name: string;
  shortDescription: string;
  city: City;
  category: CategoryKey;
  brandColor: BrandColor;
  audience: string;
  joinCondition: string;
  meetingFrequency: string;
}

const SAMPLE_NOTE =
  'Bu topluluk geliştirme ortamı için seed komutuyla oluşturulmuş örnek bir kayıttır.';

/** Geliştirmede keşif ve yönetim ekranlarını denemek için iki örnek topluluk. */
export const SAMPLE_COMMUNITIES: readonly SampleCommunity[] = [
  {
    slug: 'yazilim-bilisim',
    name: 'Yazılım ve Bilişim Kulübü',
    shortDescription: 'Atölyeler, hackathonlar ve açık kaynak projeleri.',
    city: 'Balıkesir',
    category: 'teknoloji',
    brandColor: 'sage',
    audience: 'Yazılıma ilgi duyan herkes',
    joinCondition: 'Başvuru ve yönetici onayı',
    meetingFrequency: 'Haftada bir',
  },
  {
    slug: 'denizcilik',
    name: 'Denizcilik Kulübü',
    shortDescription:
      'Yelken eğitimleri, liman gezileri ve sektör buluşmaları.',
    city: 'Balıkesir',
    category: 'denizcilik',
    brandColor: 'mint',
    audience: 'Denize ve denizciliğe ilgi duyanlar',
    joinCondition: 'Başvuru ve yönetici onayı',
    meetingFrequency: 'Ayda iki kez',
  },
];

/**
 * Başlangıç verisi (plan Aşama 0). Kaç kez çalıştırılırsa çalıştırılsın sonuç aynıdır:
 * var olan kullanıcı ve topluluklar yeniden oluşturulmaz, değiştirilmez.
 *
 * - Platform yöneticisi: e-postayla aranır. Yoksa verilen şifreyle oluşturulur (e-postası
 *   doğrulanmış sayılır); varsa ve adresi doğrulanmışsa yalnızca platform yöneticisi yapılır.
 *   Doğrulanmamış hesap yönetici yapılmaz.
 * - Örnek topluluklar (istenirse): slug'ı boşsa oluşturulur, ilk yöneticisi bütün
 *   izinleriyle platform yöneticisidir. Yöneticisiz topluluk oluşmaz (plan 7.10); ikisi tek transaction içindedir.
 * - Örnek içerik: örnek topluluklara bir kez eklenir. İçerik gelmeden önce oluşturulmuş örnek
 *   topluluk da doldurulur; aynı slug'ı taşıyan gerçek bir topluluğa dokunulmaz.
 */
export async function runSeed(
  dataSource: DataSource,
  passwords: PasswordService,
  options: SeedOptions,
): Promise<SeedResult> {
  // Kayıttaki kuralların aynısı (register.dto.ts): geçerli adres, en fazla 254 karakter.
  const email = options.adminEmail.trim().toLowerCase();
  if (email.length > 254 || !isEmail(email)) {
    throw new Error('Platform yöneticisinin e-posta adresi geçersiz.');
  }
  const adminName = options.adminName.trim();
  if (
    adminName.length < 2 ||
    adminName.length > 100 ||
    /\p{Cc}/u.test(adminName)
  ) {
    throw new Error(
      'Platform yöneticisinin adı 2-100 karakter olmalı (SEED_PLATFORM_ADMIN_NAME).',
    );
  }

  return dataSource.transaction(async (manager) => {
    const { user, admin } = await ensurePlatformAdmin(
      manager,
      passwords,
      email,
      { ...options, adminName },
    );

    const result: SeedResult = {
      admin,
      createdCommunities: [],
      skippedCommunities: [],
      filledCommunities: [],
    };
    if (!options.sampleData) {
      return result;
    }

    const toFill: Community[] = [];
    for (const sample of SAMPLE_COMMUNITIES) {
      const existing = await manager.findOneBy(Community, {
        slug: sample.slug,
      });
      if (existing) {
        result.skippedCommunities.push(sample.slug);
        if (existing.description.includes(SAMPLE_NOTE)) toFill.push(existing);
        continue;
      }

      const community = await manager.save(Community, {
        ...sample,
        applicationQuestions: sampleQuestions(sample.slug),
        description: `${sample.shortDescription}\n\n${SAMPLE_NOTE}`,
        searchText: buildCommunitySearchText(sample),
      });
      const membership = await manager.save(Membership, {
        communityId: community.id,
        userId: user.id,
        status: MembershipStatus.Approved,
        role: MembershipRole.Admin,
        decidedAt: new Date(),
      });
      // Platformun atadığı yönetici bütün izinlerle başlar (plan 3.4, 7.10); izinler
      // olmadan /manage/... uçları 403 döner. granted_by boş: platform yöneticisi verdi.
      await grantAllPermissions(manager, membership.id);
      result.createdCommunities.push(sample.slug);
      toFill.push(community);
    }

    for (const community of toFill) {
      if (await hasSampleContent(manager, community.slug)) continue;
      const users = await ensureSampleUsers(
        manager,
        passwords,
        options.samplePassword,
      );
      await addSampleContent(manager, community, users, user.id, new Date());
      result.filledCommunities.push(community.slug);
    }
    return result;
  });
}

/** Örnek kişiler; e-postası kayıtlı olanın hesabına dokunulmaz. */
async function ensureSampleUsers(
  manager: EntityManager,
  passwords: PasswordService,
  password = '',
): Promise<SampleUsers> {
  let passwordHash: string | null = null;
  const users: Partial<SampleUsers> = {};
  for (const key of Object.keys(SAMPLE_USERS) as SampleUserKey[]) {
    const email = sampleEmail(key);
    const existing = await manager.findOneBy(User, { email });
    if (existing) {
      users[key] = existing;
      continue;
    }
    if (
      password.length < PASSWORD_MIN_LENGTH ||
      password.length > PASSWORD_MAX_LENGTH
    ) {
      throw new Error(
        `Örnek kişilerin ortak şifresi için ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} ` +
          'karakterlik bir değer verin (SEED_SAMPLE_PASSWORD).',
      );
    }
    passwordHash ??= await passwords.hash(password);
    const { fullName, verified } = SAMPLE_USERS[key];
    users[key] = await manager.save(User, {
      email,
      passwordHash,
      fullName,
      emailVerifiedAt: verified ? new Date() : null,
    });
  }
  return users as SampleUsers;
}

async function ensurePlatformAdmin(
  manager: EntityManager,
  passwords: PasswordService,
  email: string,
  options: SeedOptions,
): Promise<{ user: User; admin: SeedResult['admin'] }> {
  const existing = await manager.findOneBy(User, { email });

  if (existing) {
    if (existing.deletedAt) {
      throw new Error(
        'Bu e-postaya ait hesap silinmiş; platform yöneticisi yapılamaz.',
      );
    }
    if (existing.isPlatformAdmin) {
      return { user: existing, admin: 'unchanged' };
    }
    // Doğrulanmamış hesap yönetici yapılmaz: biri yöneticinin adresiyle önceden kayıt olup
    // (şifreyi kendisi seçerek) seed'i beklerse platformu ele geçirirdi.
    if (existing.emailVerifiedAt === null) {
      throw new Error(
        'Bu e-postayla kayıtlı hesabın adresi doğrulanmamış; platform yöneticisi yapılamaz. ' +
          'Hesap size aitse önce e-postanızı doğrulayın, değilse başka bir adres kullanın.',
      );
    }
    await manager.update(User, existing.id, { isPlatformAdmin: true });
    return { user: existing, admin: 'promoted' };
  }

  const password = options.adminPassword ?? '';
  if (
    password.length < PASSWORD_MIN_LENGTH ||
    password.length > PASSWORD_MAX_LENGTH
  ) {
    throw new Error(
      `Bu e-postayla kayıtlı kullanıcı yok. Oluşturmak için ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} ` +
        'karakterlik bir şifre verin (SEED_PLATFORM_ADMIN_PASSWORD).',
    );
  }

  const user = await manager.save(User, {
    email,
    passwordHash: await passwords.hash(password),
    fullName: options.adminName,
    emailVerifiedAt: new Date(),
    isPlatformAdmin: true,
  });
  return { user, admin: 'created' };
}

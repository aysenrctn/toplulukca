import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { normalizeSearch } from '../../common/utils/normalize-search.js';
import {
  Announcement,
  AnnouncementStatus,
  AnnouncementVisibility,
} from '../../modules/announcements/entities/announcement.entity.js';
import type { Community } from '../../modules/communities/entities/community.entity.js';
import {
  Event,
  EventLocationType,
  EventRegistrationRule,
  EventStatus,
} from '../../modules/events/entities/event.entity.js';
import type { EventProgramStep } from '../../modules/events/event-program.js';
import { CommunityPermission } from '../../modules/memberships/community-permission.js';
import { AdminPermission } from '../../modules/memberships/entities/admin-permission.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../../modules/memberships/entities/membership.entity.js';
import {
  Notification,
  NotificationEmailStatus,
  NotificationType,
} from '../../modules/notifications/entities/notification.entity.js';
import {
  EventRegistration,
  RegistrationStatus,
} from '../../modules/registrations/entities/event-registration.entity.js';
import type { User } from '../../modules/users/entities/user.entity.js';

/**
 * Geliştirme ortamının örnek kişileri. Hepsi uydurmadır; adresler `.localhost` ile bittiği
 * için gerçek bir posta kutusuna gidemez. Ortak şifreleri `SEED_SAMPLE_PASSWORD`'dür.
 */
export const SAMPLE_USERS = {
  uye: { fullName: 'Deniz Arslan', verified: true },
  basvuran: { fullName: 'Ece Yıldız', verified: true },
  'etkinlik-yoneticisi': { fullName: 'Mert Aydın', verified: true },
  reddedilen: { fullName: 'Kaan Demir', verified: true },
  dogrulanmamis: { fullName: 'Selin Koç', verified: false },
  cagla: { fullName: 'Çağla Su', verified: true },
  sule: { fullName: 'Şule Er', verified: true },
  ilker: { fullName: 'İlker Öz', verified: true },
} as const;

export type SampleUserKey = keyof typeof SAMPLE_USERS;
export type SampleUsers = Record<SampleUserKey, User>;

export const sampleEmail = (key: SampleUserKey): string =>
  `${key}@toplulukca.localhost`;

interface SampleMembership {
  user: SampleUserKey;
  status: MembershipStatus;
  /** Kaç gün önce başvurdu. */
  appliedDaysAgo: number;
  /** Yönetici yapılır ve yalnızca bu izinleri alır. */
  permissions?: CommunityPermission[];
  answers?: string[];
}

interface SampleEvent {
  slug: string;
  title: string;
  description: string;
  /** Bugüne göre gün; eksi değer geçmiştir. */
  day: number;
  start: string;
  end: string;
  place?: string;
  onlineUrl?: string;
  capacity?: number;
  membersOnly?: boolean;
  /** Son kayıt günü, bugüne göre; saat 23.59. */
  deadlineDay?: number;
  status?: EventStatus;
  cancelReason?: string;
  bring?: string;
  program?: EventProgramStep[];
  /** Kayıtlılar ve katılımları (`null` = işaretlenmedi). */
  registrations?: Partial<Record<SampleUserKey, boolean | null>>;
}

interface SampleAnnouncement {
  title: string;
  content: string;
  daysAgo: number;
  membersOnly?: boolean;
  unpublished?: boolean;
}

interface SampleNotification {
  user: SampleUserKey;
  type: NotificationType;
  daysAgo: number;
  read?: boolean;
  eventSlug?: string;
}

export interface SampleContent {
  questions: string[];
  memberships: SampleMembership[];
  /** İlk etkinliğin slug'ı içeriğin daha önce eklenip eklenmediğini de gösterir. */
  events: SampleEvent[];
  announcements: SampleAnnouncement[];
  notifications: SampleNotification[];
}

/** Topluluk slug'ına göre içerik. Ekranların her durumu en az bir kez görünür. */
export const SAMPLE_CONTENT: Record<string, SampleContent> = {
  'yazilim-bilisim': {
    questions: [
      'Bu topluluğa neden katılmak istiyorsun?',
      'Daha önce bir yazılım projesinde yer aldın mı?',
    ],
    memberships: [
      { user: 'uye', status: MembershipStatus.Approved, appliedDaysAgo: 60 },
      {
        user: 'etkinlik-yoneticisi',
        status: MembershipStatus.Approved,
        appliedDaysAgo: 90,
        permissions: [
          CommunityPermission.Events,
          CommunityPermission.Announcements,
        ],
      },
      { user: 'cagla', status: MembershipStatus.Approved, appliedDaysAgo: 45 },
      { user: 'ilker', status: MembershipStatus.Approved, appliedDaysAgo: 3 },
      {
        user: 'basvuran',
        status: MembershipStatus.Pending,
        appliedDaysAgo: 2,
        answers: [
          'Açık kaynak projelere katkı vermeyi öğrenmek istiyorum.',
          'Hayır, ilk kez deneyeceğim.',
        ],
      },
      {
        user: 'sule',
        status: MembershipStatus.Pending,
        appliedDaysAgo: 1,
        answers: [
          'Atölyelere düzenli katılmak istiyorum.',
          'Evet, derste küçük bir web sitesi yaptık.',
        ],
      },
      {
        user: 'reddedilen',
        status: MembershipStatus.Rejected,
        appliedDaysAgo: 20,
        answers: ['Merak ettim.', 'Hayır.'],
      },
    ],
    events: [
      {
        slug: 'acik-kaynak-katki-gunu-ornek',
        title: 'Açık Kaynak Katkı Günü',
        description:
          'İlk katkını birlikte yapıyoruz.\nDaha önce Git kullanmamış olman sorun değil.',
        day: 5,
        start: '13:00',
        end: '17:00',
        place: 'Kültür Merkezi, B salonu',
        capacity: 20,
        deadlineDay: 4,
        bring: 'Dizüstü bilgisayar ve şarj aleti',
        program: [
          { time: '13:00', text: 'Tanışma ve kurulum' },
          { time: '14:00', text: 'İlk katkı' },
          { time: '16:30', text: 'Kapanış' },
        ],
        registrations: { uye: null, basvuran: null, cagla: null },
      },
      {
        slug: 'git-atolyesi-ornek',
        title: 'Git Atölyesi',
        description: 'Kontenjanı dolmuş etkinlik örneği.',
        day: 9,
        start: '18:00',
        end: '20:00',
        place: 'Mühendislik Fakültesi, Lab 2',
        capacity: 3,
        registrations: { cagla: null, sule: null, ilker: null },
      },
      {
        slug: 'hackathon-hazirlik-ornek',
        title: 'Hackathon Hazırlık Buluşması',
        description:
          'Son kayıt tarihi geçmiş, henüz başlamamış etkinlik örneği.',
        day: 3,
        start: '17:30',
        end: '19:00',
        place: 'Kütüphane, grup çalışma odası',
        capacity: 15,
        deadlineDay: -1,
        registrations: { uye: null },
      },
      {
        slug: 'kod-inceleme-aksami-ornek',
        title: 'Üyelere Özel Kod İnceleme Akşamı',
        description: 'Yalnızca topluluğun üyeleri kayıt olabilir.',
        day: 12,
        start: '19:00',
        end: '21:00',
        place: 'Topluluk odası',
        membersOnly: true,
        registrations: { 'etkinlik-yoneticisi': null },
      },
      {
        slug: 'kariyer-soylesisi-ornek',
        title: 'Çevrim İçi Kariyer Söyleşisi',
        description: 'Kontenjanı olmayan, çevrim içi etkinlik örneği.',
        day: 16,
        start: '20:00',
        end: '21:30',
        onlineUrl: 'https://example.com/kariyer-soylesisi',
        registrations: { uye: null },
      },
      {
        slug: 'robot-kodlama-ornek',
        title: 'Robot Kodlama Atölyesi',
        description: 'İptal edilmiş etkinlik örneği.',
        day: 7,
        start: '14:00',
        end: '16:00',
        place: 'Mühendislik Fakültesi, Lab 1',
        capacity: 12,
        status: EventStatus.Cancelled,
        cancelReason: 'Laboratuvar bakımda olduğu için iptal ettik.',
        registrations: { uye: null, cagla: null },
      },
      {
        slug: 'web-gelistirmeye-giris-ornek',
        title: 'Web Geliştirmeye Giriş',
        description: 'Yoklaması alınmış, geçmiş etkinlik örneği.',
        day: -10,
        start: '18:00',
        end: '20:00',
        place: 'Mühendislik Fakültesi, Lab 2',
        capacity: 25,
        registrations: { uye: true, cagla: true, sule: false, ilker: null },
      },
      {
        slug: 'bahar-hackathonu-ornek',
        title: 'Bahar Hackathonu',
        description: 'Yalnızca panelde görünen taslak örneği.',
        day: 40,
        start: '10:00',
        end: '18:00',
        place: 'Yer henüz kesinleşmedi',
        status: EventStatus.Draft,
      },
    ],
    announcements: [
      {
        title: 'Yeni dönem atölye takvimi',
        content:
          'Atölyeler bu dönem de haftada bir.\nTakvimi etkinlikler bölümünden izleyebilirsin.',
        daysAgo: 2,
      },
      {
        title: 'Topluluk odasının yeni saatleri',
        content: 'Oda hafta içi 12.00 ile 18.00 arasında üyelere açık.',
        daysAgo: 4,
        membersOnly: true,
      },
      {
        title: 'Açık kaynak projemiz yayında',
        content:
          'Birlikte geliştirdiğimiz kampüs haritasının kodu herkese açık.',
        daysAgo: 15,
      },
      {
        title: 'Yayından kaldırılmış duyuru',
        content: 'Bu duyuru yalnızca yönetim panelinde görünür.',
        daysAgo: 30,
        unpublished: true,
      },
    ],
    notifications: [
      {
        user: 'uye',
        type: NotificationType.MembershipApproved,
        daysAgo: 58,
        read: true,
      },
      {
        user: 'uye',
        type: NotificationType.EventUpdated,
        daysAgo: 3,
        read: true,
        eventSlug: 'acik-kaynak-katki-gunu-ornek',
      },
      {
        user: 'uye',
        type: NotificationType.EventCancelled,
        daysAgo: 1,
        eventSlug: 'robot-kodlama-ornek',
      },
      {
        user: 'cagla',
        type: NotificationType.EventCancelled,
        daysAgo: 1,
        eventSlug: 'robot-kodlama-ornek',
      },
      {
        user: 'reddedilen',
        type: NotificationType.MembershipRejected,
        daysAgo: 18,
      },
      {
        user: 'etkinlik-yoneticisi',
        type: NotificationType.AdminPermissionsChanged,
        daysAgo: 80,
      },
    ],
  },
  denizcilik: {
    questions: [],
    memberships: [
      { user: 'sule', status: MembershipStatus.Approved, appliedDaysAgo: 40 },
      { user: 'uye', status: MembershipStatus.Pending, appliedDaysAgo: 1 },
    ],
    events: [
      {
        slug: 'liman-gezisi-ornek',
        title: 'Liman Gezisi',
        description: 'Limanı görevlilerle birlikte geziyoruz.',
        day: 6,
        start: '10:00',
        end: '13:00',
        place: 'Liman ana girişi',
        capacity: 30,
        registrations: { sule: null, basvuran: null },
      },
      {
        slug: 'yelkenle-tanisma-ornek',
        title: 'Yelkenle Tanışma',
        description: 'Geçmiş etkinlik örneği.',
        day: -20,
        start: '09:30',
        end: '12:30',
        place: 'Yelken kulübü iskelesi',
        registrations: { sule: true, uye: false },
      },
    ],
    announcements: [
      {
        title: 'Yelken eğitimi başvuruları açıldı',
        content: 'Eğitim için topluluğa üye olman yeterli.',
        daysAgo: 6,
      },
      {
        title: 'Malzeme dolabının şifresi değişti',
        content: 'Yeni şifreyi yönetim ekibinden öğrenebilirsin.',
        daysAgo: 8,
        membersOnly: true,
      },
    ],
    notifications: [
      {
        user: 'sule',
        type: NotificationType.MembershipApproved,
        daysAgo: 38,
        read: true,
      },
    ],
  },
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Bugünden `day` gün sonra, İstanbul saatiyle `time` (Türkiye yıl boyu UTC+3'tür). */
function localTime(now: Date, day: number, time: string): Date {
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
  }).format(new Date(now.getTime() + day * DAY_MS));
  return new Date(`${date}T${time}:00+03:00`);
}

export function sampleQuestions(
  slug: string,
): Community['applicationQuestions'] {
  return SAMPLE_CONTENT[slug].questions.map((text) => ({
    id: randomUUID(),
    text,
  }));
}

/** İçerik daha önce eklendi mi? Etkinlikler silinemediği için ilk etkinliğe bakmak yeter. */
export async function hasSampleContent(
  manager: EntityManager,
  slug: string,
): Promise<boolean> {
  const [first] = SAMPLE_CONTENT[slug].events;
  return manager.existsBy(Event, { slug: first.slug });
}

/** Topluluğun üyelerini, etkinliklerini, duyurularını ve bildirimlerini ekler. */
export async function addSampleContent(
  manager: EntityManager,
  community: Community,
  users: SampleUsers,
  adminId: string,
  now: Date,
): Promise<void> {
  const content = SAMPLE_CONTENT[community.slug];
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const base = { communityId: community.id };

  for (const sample of content.memberships) {
    const userId = users[sample.user].id;
    // Örnek kişi elle başvurmuş ya da üye olmuşsa satırı olduğu gibi kalır.
    if (await manager.existsBy(Membership, { ...base, userId })) continue;
    const decided = sample.status !== MembershipStatus.Pending;
    const createdAt = ago(sample.appliedDaysAgo);
    const membership = await manager.save(Membership, {
      ...base,
      userId,
      status: sample.status,
      role: sample.permissions ? MembershipRole.Admin : MembershipRole.Member,
      applicationAnswers: community.applicationQuestions.map(
        (question, index) => ({
          questionId: question.id,
          question: question.text,
          answer: sample.answers?.[index] ?? 'Örnek cevap.',
        }),
      ),
      decidedAt: decided
        ? new Date(Math.min(createdAt.getTime() + 2 * DAY_MS, now.getTime()))
        : null,
      decidedById: decided ? adminId : null,
      createdAt,
    });
    for (const permission of sample.permissions ?? []) {
      await manager.insert(AdminPermission, {
        membershipId: membership.id,
        permission,
        grantedById: adminId,
      });
    }
  }

  const eventIds = new Map<string, string>();
  for (const sample of content.events) {
    const startsAt = localTime(now, sample.day, sample.start);
    const status = sample.status ?? EventStatus.Published;
    const event = await manager.save(Event, {
      ...base,
      slug: sample.slug,
      title: sample.title,
      description: sample.description,
      bring: sample.bring ?? null,
      program: sample.program ?? null,
      startsAt,
      endsAt: localTime(now, sample.day, sample.end),
      locationType: sample.onlineUrl
        ? EventLocationType.Online
        : EventLocationType.InPerson,
      locationText: sample.place ?? null,
      onlineUrl: sample.onlineUrl ?? null,
      capacity: sample.capacity ?? null,
      registrationRule: sample.membersOnly
        ? EventRegistrationRule.MembersOnly
        : EventRegistrationRule.Open,
      registrationDeadline:
        sample.deadlineDay === undefined
          ? null
          : localTime(now, sample.deadlineDay, '23:59'),
      status,
      cancelledAt: status === EventStatus.Cancelled ? ago(1) : null,
      cancelReason: sample.cancelReason ?? null,
      searchText: normalizeSearch(sample.title),
    });
    eventIds.set(sample.slug, event.id);

    for (const [key, attended] of Object.entries(sample.registrations ?? {})) {
      const marked = attended !== null;
      await manager.insert(EventRegistration, {
        eventId: event.id,
        userId: users[key as SampleUserKey].id,
        status: RegistrationStatus.Registered,
        attended,
        attendanceMarkedById: marked ? adminId : null,
        attendanceMarkedAt: marked ? event.endsAt : null,
        createdAt: ago(sample.day < 0 ? 3 - sample.day : 2),
      });
    }
  }

  for (const sample of content.announcements) {
    await manager.insert(Announcement, {
      ...base,
      authorId: adminId,
      title: sample.title,
      content: sample.content,
      visibility: sample.membersOnly
        ? AnnouncementVisibility.MembersOnly
        : AnnouncementVisibility.Public,
      status: sample.unpublished
        ? AnnouncementStatus.Unpublished
        : AnnouncementStatus.Published,
      publishedAt: ago(sample.daysAgo),
    });
  }

  for (const sample of content.notifications) {
    await manager.insert(Notification, {
      ...base,
      userId: users[sample.user].id,
      type: sample.type,
      eventId: sample.eventSlug
        ? (eventIds.get(sample.eventSlug) ?? null)
        : null,
      readAt: sample.read ? ago(sample.daysAgo - 1) : null,
      // Geçmişe ait örnekler için e-posta gönderilmez.
      emailStatus: NotificationEmailStatus.Skipped,
      createdAt: ago(sample.daysAgo),
    });
  }
}

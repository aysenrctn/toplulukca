import { MembershipRole } from '../memberships/entities/membership.entity.js';
import { EventRegistrationRule, EventStatus } from './entities/event.entity.js';
import {
  isRegistrationOpen,
  registrationBlockedReason,
  type RegistrationBlockInput,
  visibleLocationText,
  visibleOnlineUrl,
} from './event-visibility.js';

const now = new Date('2026-12-18T12:00:00Z');
const hours = (h: number) => new Date(now.getTime() + h * 3_600_000);

const event = {
  status: EventStatus.Published,
  startsAt: hours(48),
  registrationDeadline: null,
  registrationRule: EventRegistrationRule.Open,
};
const viewer = { emailVerified: true, isMember: false, isRegistered: false };
const input = (
  overrides: Partial<RegistrationBlockInput> = {},
): RegistrationBlockInput => ({
  event,
  remainingSpots: null,
  viewer,
  now,
  ...overrides,
});

describe('etkinlik görünürlüğü', () => {
  it('kayıt, son kayıt anının kendisinde açık; etkinliğin başladığı anda kapalı', () => {
    expect(
      isRegistrationOpen({ ...event, registrationDeadline: now }, now),
    ).toBe(true);
    expect(
      isRegistrationOpen({ ...event, registrationDeadline: hours(-1) }, now),
    ).toBe(false);
    expect(isRegistrationOpen({ ...event, startsAt: now }, now)).toBe(false);
  });

  it.each([
    ['EVENT_CANCELLED', { event: { ...event, status: EventStatus.Cancelled } }],
    ['EVENT_PAST', { event: { ...event, startsAt: hours(-1) } }],
    [
      'REGISTRATION_CLOSED',
      { event: { ...event, registrationDeadline: hours(-1) } },
    ],
    ['LOGIN_REQUIRED', { viewer: null }],
    ['ALREADY_REGISTERED', { viewer: { ...viewer, isRegistered: true } }],
    ['EMAIL_NOT_VERIFIED', { viewer: { ...viewer, emailVerified: false } }],
    [
      'MEMBERS_ONLY',
      {
        event: {
          ...event,
          registrationRule: EventRegistrationRule.MembersOnly,
        },
      },
    ],
    ['EVENT_FULL', { remainingSpots: 0 }],
  ] as const)('%s', (reason, overrides) => {
    expect(registrationBlockedReason(input(overrides))).toBe(reason);
  });

  it('engel yoksa null; üyeye özel etkinlikte üye kayıt olabilir', () => {
    expect(registrationBlockedReason(input({ remainingSpots: 3 }))).toBeNull();
    expect(
      registrationBlockedReason(
        input({
          event: {
            ...event,
            registrationRule: EventRegistrationRule.MembersOnly,
          },
          viewer: { ...viewer, isMember: true },
        }),
      ),
    ).toBeNull();
  });

  it('etkinliğin durumu kişinin durumundan önce gelir', () => {
    expect(
      registrationBlockedReason(
        input({
          event: { ...event, status: EventStatus.Cancelled },
          viewer: null,
          remainingSpots: 0,
        }),
      ),
    ).toBe('EVENT_CANCELLED');
  });

  it('üyeye özel etkinliğin yeri yalnızca onaylı üyeye ve kayıtlıya görünür', () => {
    const membersOnly = {
      registrationRule: EventRegistrationRule.MembersOnly,
      locationText: 'Kültür Merkezi',
    };
    expect(visibleLocationText(membersOnly, null, false)).toBeNull();
    expect(
      visibleLocationText(membersOnly, { membershipStatus: 'PENDING' }, false),
    ).toBeNull();
    expect(
      visibleLocationText(membersOnly, { membershipStatus: 'APPROVED' }, false),
    ).toBe('Kültür Merkezi');
    // Etkinlik sonradan MEMBERS_ONLY yapıldıysa üye olmayan kayıtlı kişi yeri görür.
    expect(visibleLocationText(membersOnly, null, true)).toBe('Kültür Merkezi');
    expect(
      visibleLocationText(
        { ...membersOnly, registrationRule: EventRegistrationRule.Open },
        null,
        false,
      ),
    ).toBe('Kültür Merkezi');
  });

  it('çevrim içi bağlantı yalnızca kayıtlıya ve yöneticiye görünür', () => {
    const online = { onlineUrl: 'https://meet.example.com/abc' };
    expect(visibleOnlineUrl(online, null, false)).toBeNull();
    expect(
      visibleOnlineUrl(
        online,
        { membershipStatus: 'APPROVED', role: MembershipRole.Member },
        false,
      ),
    ).toBeNull();
    expect(visibleOnlineUrl(online, null, true)).toBe(online.onlineUrl);
    expect(
      visibleOnlineUrl(
        online,
        { membershipStatus: 'APPROVED', role: MembershipRole.Admin },
        false,
      ),
    ).toBe(online.onlineUrl);
  });
});

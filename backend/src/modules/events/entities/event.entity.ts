import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  type Relation,
} from 'typeorm';
import { AppBaseEntity } from '../../../common/entities/app-base.entity.js';
import { Community } from '../../communities/entities/community.entity.js';
import {
  EVENT_PROGRAM_MAX_STEPS,
  type EventProgramStep,
} from '../event-program.js';

export enum EventLocationType {
  InPerson = 'IN_PERSON',
  Online = 'ONLINE',
}

export enum EventRegistrationRule {
  Open = 'OPEN',
  MembersOnly = 'MEMBERS_ONLY',
}

export enum EventStatus {
  Draft = 'DRAFT',
  Published = 'PUBLISHED',
  Cancelled = 'CANCELLED',
}

/**
 * Plan 5.6. Tarih kuralları kodda `INVALID_DATE_RANGE` ile kontrol edilir;
 * buradaki CHECK kısıtları yalnızca son savunma hattıdır.
 * "Yaklaşan / geçmiş" ayrı alan değil, `startsAt` ile şimdinin karşılaştırmasıdır.
 */
@Entity('events')
@Index('UQ_events_slug', ['slug'], { unique: true })
@Index('IDX_events_community_starts_at', ['communityId', 'startsAt'])
@Index('IDX_events_status_starts_at', ['status', 'startsAt'])
@Check('CHK_events_ends_after_starts', `"ends_at" > "starts_at"`)
@Check('CHK_events_capacity_positive', `"capacity" IS NULL OR "capacity" > 0`)
@Check(
  'CHK_events_deadline_not_after_start',
  `"registration_deadline" IS NULL OR "registration_deadline" <= "starts_at"`,
)
// İptal edilen etkinlikte iptal zamanı her zaman doludur (PR #8 incelemesi).
@Check(
  'CHK_events_cancelled_at',
  `"status" <> 'CANCELLED' OR "cancelled_at" IS NOT NULL`,
)
// Karar #24: boş program `null` tutulur; adım sayısı veritabanında da korunur.
@Check(
  'CHK_events_program_steps',
  `CASE WHEN "program" IS NULL THEN true WHEN jsonb_typeof("program") = 'array' THEN jsonb_array_length("program") BETWEEN 1 AND ${EVENT_PROGRAM_MAX_STEPS} ELSE false END`,
)
export class Event extends AppBaseEntity {
  @Column({ type: 'uuid' })
  communityId: string;

  @ManyToOne(() => Community, { nullable: false })
  @JoinColumn({ name: 'community_id' })
  community?: Relation<Community>;

  /** Başlıktan üretilir + kısa rastgele ek. */
  @Column({ type: 'text' })
  slug: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text' })
  description: string;

  /** "Yanına alman gerekenler"; boş olabilir. */
  @Column({ type: 'text', nullable: true })
  bring: string | null;

  /** Saatleri kesin artan adımlar; program yoksa `null` (boş liste tutulmaz). */
  @Column({ type: 'jsonb', nullable: true })
  program: EventProgramStep[] | null;

  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'timestamptz' })
  endsAt: Date;

  @Column({ type: 'enum', enum: EventLocationType })
  locationType: EventLocationType;

  /** Yüz yüze ise zorunlu (DTO'da kontrol edilir). */
  @Column({ type: 'text', nullable: true })
  locationText: string | null;

  /** Çevrim içi ise zorunlu; yalnızca kayıtlı kullanıcıya ve yöneticiye dönülür. */
  @Column({ type: 'text', nullable: true })
  onlineUrl: string | null;

  /** Boş = sınırsız. */
  @Column({ type: 'integer', nullable: true })
  capacity: number | null;

  @Column({
    type: 'enum',
    enum: EventRegistrationRule,
    default: EventRegistrationRule.Open,
  })
  registrationRule: EventRegistrationRule;

  @Column({ type: 'timestamptz', nullable: true })
  registrationDeadline: Date | null;

  @Column({ type: 'enum', enum: EventStatus, default: EventStatus.Draft })
  status: EventStatus;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'text', nullable: true })
  cancelReason: string | null;

  /** Başlığın normalizeSearch() ile üretilmiş hâli (plan 7.4). */
  @Column({ type: 'text' })
  searchText: string;
}

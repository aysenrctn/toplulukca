import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  type Relation,
} from 'typeorm';
import { AppBaseEntity } from '../../../common/entities/app-base.entity.js';
import { Community } from '../../communities/entities/community.entity.js';
import { Event } from '../../events/entities/event.entity.js';
import { User } from '../../users/entities/user.entity.js';

export enum NotificationType {
  MembershipApproved = 'MEMBERSHIP_APPROVED',
  MembershipRejected = 'MEMBERSHIP_REJECTED',
  EventCancelled = 'EVENT_CANCELLED',
  EventUpdated = 'EVENT_UPDATED',
  /** Plan 3.4: yönetici yapıldı, izni verildi ya da geri alındı, yöneticiliği bıraktı. */
  AdminPermissionsChanged = 'ADMIN_PERMISSIONS_CHANGED',
}

export enum NotificationEmailStatus {
  Pending = 'PENDING',
  Sent = 'SENT',
  Failed = 'FAILED',
  Skipped = 'SKIPPED',
}

/**
 * Plan 5.8. Bildirim metni saklanmaz; `type` ve ilişkili kayıtlardan üretilir.
 */
@Entity('notifications')
@Index('IDX_notifications_user_created_at', ['userId', 'createdAt'])
// E-posta işi (dakikada bir) yalnızca bekleyen satırları tarar.
@Index('IDX_notifications_email_pending', ['createdAt'], {
  where: `"email_status" = 'PENDING'`,
})
export class Notification extends AppBaseEntity {
  /** Bildirimin sahibi. */
  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<User>;

  @Column({ type: 'enum', enum: NotificationType })
  type: NotificationType;

  @Column({ type: 'uuid' })
  communityId: string;

  @ManyToOne(() => Community, { nullable: false })
  @JoinColumn({ name: 'community_id' })
  community?: Relation<Community>;

  @Column({ type: 'uuid', nullable: true })
  eventId: string | null;

  @ManyToOne(() => Event, { nullable: true })
  @JoinColumn({ name: 'event_id' })
  event?: Relation<Event> | null;

  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;

  @Column({
    type: 'enum',
    enum: NotificationEmailStatus,
    default: NotificationEmailStatus.Pending,
  })
  emailStatus: NotificationEmailStatus;

  /** En fazla 3 deneme. */
  @Column({ type: 'integer', default: 0 })
  emailAttempts: number;
}

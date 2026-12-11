import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  type Relation,
} from 'typeorm';
import { AppBaseEntity } from '../../../common/entities/app-base.entity.js';
import { Event } from '../../events/entities/event.entity.js';
import { User } from '../../users/entities/user.entity.js';

export enum RegistrationStatus {
  Registered = 'REGISTERED',
  Cancelled = 'CANCELLED',
}

/**
 * Plan 5.7. İptal edip tekrar kayıt olan kullanıcı için yeni satır açılır.
 */
@Entity('event_registrations')
// Plan 5.9: kullanıcı bir etkinlikte tek aktif kayıt oluşturabilir.
@Index('UQ_event_registrations_active_per_user', ['eventId', 'userId'], {
  unique: true,
  where: `"status" = 'REGISTERED'`,
})
@Index('IDX_event_registrations_event_status', ['eventId', 'status'])
@Index('IDX_event_registrations_user', ['userId'])
export class EventRegistration extends AppBaseEntity {
  @Column({ type: 'uuid' })
  eventId: string;

  @ManyToOne(() => Event, { nullable: false })
  @JoinColumn({ name: 'event_id' })
  event?: Relation<Event>;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<User>;

  @Column({
    type: 'enum',
    enum: RegistrationStatus,
    default: RegistrationStatus.Registered,
  })
  status: RegistrationStatus;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  /** Boş = işaretlenmedi. */
  @Column({ type: 'boolean', nullable: true })
  attended: boolean | null;

  @Column({ name: 'attendance_marked_by', type: 'uuid', nullable: true })
  attendanceMarkedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'attendance_marked_by' })
  attendanceMarkedBy?: Relation<User> | null;

  @Column({ type: 'timestamptz', nullable: true })
  attendanceMarkedAt: Date | null;
}

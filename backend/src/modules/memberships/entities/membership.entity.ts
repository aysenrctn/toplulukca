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
import { User } from '../../users/entities/user.entity.js';
import type { ApplicationAnswer } from '../application-answer.js';

export enum MembershipStatus {
  Pending = 'PENDING',
  Approved = 'APPROVED',
  Rejected = 'REJECTED',
  Left = 'LEFT',
}

export enum MembershipRole {
  Member = 'MEMBER',
  Admin = 'ADMIN',
}

/**
 * Plan 5.4: başvuru ve üyelik tek tabloda.
 * Başvuru tarihi ayrı alan değil, `createdAt` değeridir (API'de `appliedAt`).
 */
@Entity('memberships')
// Plan 5.9: aynı topluluğa ikinci bekleyen başvuru ya da üyelik açılamaz.
@Index('UQ_memberships_active_per_user', ['communityId', 'userId'], {
  unique: true,
  where: `"status" IN ('PENDING', 'APPROVED')`,
})
@Index('IDX_memberships_community_status', ['communityId', 'status'])
@Index('IDX_memberships_user', ['userId'])
// Yöneticilik yalnızca onaylı üyelikte olabilir: ayrılan, reddedilen ya da bekleyen
// bir satır ADMIN rolü taşıyamaz. Yönetici ayrılırken rolü MEMBER'a çekilir.
@Check(
  'CHK_memberships_admin_is_approved',
  `"role" = 'MEMBER' OR "status" = 'APPROVED'`,
)
export class Membership extends AppBaseEntity {
  @Column({ type: 'uuid' })
  communityId: string;

  @ManyToOne(() => Community, { nullable: false })
  @JoinColumn({ name: 'community_id' })
  community?: Relation<Community>;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<User>;

  @Column({
    type: 'enum',
    enum: MembershipStatus,
    default: MembershipStatus.Pending,
  })
  status: MembershipStatus;

  @Column({
    type: 'enum',
    enum: MembershipRole,
    default: MembershipRole.Member,
  })
  role: MembershipRole;

  /**
   * Başvurudaki cevaplar (plan 5.4, karar #1). Kişisel veridir: yalnızca başvuranın
   * kendisine ve topluluğun MEMBERS iznine sahip yöneticilerine döner.
   */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  applicationAnswers: ApplicationAnswer[];

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  /** Kararı veren yönetici. */
  @Column({ name: 'decided_by', type: 'uuid', nullable: true })
  decidedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'decided_by' })
  decidedBy?: Relation<User> | null;
}

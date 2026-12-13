import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { CommunityPermission } from '../community-permission.js';
import { Membership } from './membership.entity.js';

/**
 * Plan 5.4 / 3.4: bir yöneticinin bir topluluktaki tek bir izni.
 * İzin, kullanıcıya değil yönetici üyeliğine (`memberships`, `role = ADMIN`) bağlıdır.
 * Satır güncellenmez: izin verilince eklenir, geri alınınca silinir.
 */
@Entity('admin_permissions')
// Plan 5.9: aynı izin bir yöneticiye iki kez verilmez.
@Index(
  'UQ_admin_permissions_membership_permission',
  ['membershipId', 'permission'],
  {
    unique: true,
  },
)
export class AdminPermission {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  membershipId: string;

  @ManyToOne(() => Membership, { nullable: false })
  @JoinColumn({ name: 'membership_id' })
  membership?: Relation<Membership>;

  @Column({ type: 'enum', enum: CommunityPermission })
  permission: CommunityPermission;

  /** İzni veren yönetici; boşsa platform yöneticisi verdi. İzni yalnızca veren geri alabilir. */
  @Column({ name: 'granted_by', type: 'uuid', nullable: true })
  grantedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'granted_by' })
  grantedBy?: Relation<User> | null;

  @CreateDateColumn({ type: 'timestamptz' })
  grantedAt: Date;
}

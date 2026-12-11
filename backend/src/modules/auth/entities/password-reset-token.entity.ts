import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  type Relation,
} from 'typeorm';
import { AppBaseEntity } from '../../../common/entities/app-base.entity.js';
import { User } from '../../users/entities/user.entity.js';

/** Plan 5.2 */
@Entity('password_reset_tokens')
@Index('UQ_password_reset_tokens_token_hash', ['tokenHash'], { unique: true })
@Index('IDX_password_reset_tokens_user', ['userId'])
export class PasswordResetToken extends AppBaseEntity {
  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<User>;

  /**
   * Token'ın kendisi değil, hash'i saklanır. `select: false`: normal sorgularda gelmez.
   * Token aranırken hash `where` koşulunda kullanılır; okumak gerekmez.
   */
  @Column({ type: 'text', select: false })
  tokenHash: string;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  /** Tek kullanımlık: kullanıldığı anda yazılır. */
  @Column({ type: 'timestamptz', nullable: true })
  usedAt: Date | null;
}

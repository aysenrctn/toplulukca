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

/**
 * E-posta doğrulama token'ları (plan 13, karar #11 ve 13.1).
 * `password_reset_tokens` ile aynı yapıdadır: hash, süre, tek kullanım.
 */
@Entity('email_verification_tokens')
@Index('UQ_email_verification_tokens_token_hash', ['tokenHash'], {
  unique: true,
})
@Index('IDX_email_verification_tokens_user', ['userId'])
export class EmailVerificationToken extends AppBaseEntity {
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

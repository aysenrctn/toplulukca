import { Check, Column, Entity, Index } from 'typeorm';
import { AppBaseEntity } from '../../../common/entities/app-base.entity.js';

/** Plan 5.1 */
@Entity('users')
@Index('UQ_users_email', ['email'], { unique: true })
@Check('CHK_users_email_lowercase', `"email" = lower("email")`)
export class User extends AppBaseEntity {
  /** Küçük harfe çevrilip saklanır. */
  @Column({ type: 'text' })
  email: string;

  /**
   * Düz şifre asla saklanmaz. Hesap silinince (P1) boşaltılır.
   * `select: false`: normal sorgularda gelmez; böylece kullanıcı başka bir kayıtla
   * birlikte yüklendiğinde hash yanlışlıkla yanıta ya da loga düşmez. Yalnızca girişte,
   * açıkça istenerek okunur: `.addSelect('user.passwordHash')`.
   */
  @Column({ type: 'text', nullable: true, select: false })
  passwordHash: string | null;

  /**
   * E-posta adresinin doğrulandığı an; boşsa adres henüz doğrulanmamıştır ve
   * o adrese bildirim e-postası gitmez (plan 13, karar #11).
   */
  @Column({ type: 'timestamptz', nullable: true })
  emailVerifiedAt: Date | null;

  @Column({ type: 'text' })
  fullName: string;

  @Column({ type: 'text', nullable: true })
  phone: string | null;

  @Column({ type: 'text', nullable: true })
  city: string | null;

  @Column({ type: 'boolean', default: false })
  isPlatformAdmin: boolean;

  /** Kapalıysa bildirim e-postası gitmez; platform içi bildirim yine oluşur. */
  @Column({ type: 'boolean', default: true })
  emailNotificationsEnabled: boolean;

  /** Artırılınca kullanıcının tüm eski oturumları geçersiz olur (plan 7.2.1). */
  @Column({ type: 'integer', default: 0 })
  tokenVersion: number;

  /**
   * Hesap silme (P1): doluysa hesap anonimleştirilmiştir, giriş yapılamaz.
   * Bilerek `@DeleteDateColumn` değil: o, satırları sorgulardan otomatik gizler;
   * oysa silinen kullanıcının eski kayıtları "Silinmiş kullanıcı" adıyla görünmeye devam etmeli.
   */
  @Column({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}

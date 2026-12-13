import { Check, Column, Entity, Index } from 'typeorm';
import { AppBaseEntity } from '../../../common/entities/app-base.entity.js';
import type { ApplicationQuestion } from '../application-question.js';
import { BRAND_COLORS, type BrandColor } from '../brand-colors.js';

const brandColorList = BRAND_COLORS.map((color) => `'${color}'`).join(', ');

/** Plan 5.3 */
@Entity('communities')
@Index('UQ_communities_slug', ['slug'], { unique: true })
@Index('IDX_communities_active_category', ['isActive', 'category'])
@Check('CHK_communities_brand_color', `"brand_color" IN (${brandColorList})`)
export class Community extends AppBaseEntity {
  /** Adreste kullanılır (`/k/kordon-doga`); Türkçe karaktersiz. */
  @Column({ type: 'text' })
  slug: string;

  @Column({ type: 'text' })
  name: string;

  /** Listelerde görünen tek cümlelik tanıtım. */
  @Column({ type: 'text' })
  shortDescription: string;

  @Column({ type: 'text' })
  description: string;

  /** 81 il listesinden (plan 7.11). */
  @Column({ type: 'text' })
  city: string;

  /** Sabit kategori listesinden bir anahtar (plan 7.11). */
  @Column({ type: 'text' })
  category: string;

  /** Görsel yükleme yöntemi açık karar (plan 13). */
  @Column({ type: 'text', nullable: true })
  coverImageUrl: string | null;

  /** Renk adı saklanır, hex değil; izinli değerler BRAND_COLORS listesindedir. */
  @Column({ type: 'text' })
  brandColor: BrandColor;

  @Column({ type: 'text', nullable: true })
  audience: string | null;

  @Column({ type: 'text', nullable: true })
  joinCondition: string | null;

  @Column({ type: 'text', nullable: true })
  meetingFrequency: string | null;

  /** Pasif topluluk keşifte görünmez. */
  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  /** Başvuru soruları: 0 ile 5 arasında, hepsi zorunlu (plan 5.3, karar #1). */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  applicationQuestions: ApplicationQuestion[];

  /** Ad, şehir ve kategori adının normalizeSearch() ile üretilmiş hâli (plan 7.4). */
  @Column({ type: 'text' })
  searchText: string;
}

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
import { User } from '../../users/entities/user.entity.js';

export enum AnnouncementVisibility {
  Public = 'PUBLIC',
  MembersOnly = 'MEMBERS_ONLY',
}

export enum AnnouncementStatus {
  Published = 'PUBLISHED',
  Unpublished = 'UNPUBLISHED',
}

/** Plan 5.5 */
@Entity('announcements')
@Index('IDX_announcements_community_status_published', [
  'communityId',
  'status',
  'publishedAt',
])
export class Announcement extends AppBaseEntity {
  @Column({ type: 'uuid' })
  communityId: string;

  @ManyToOne(() => Community, { nullable: false })
  @JoinColumn({ name: 'community_id' })
  community?: Relation<Community>;

  @Column({ type: 'uuid' })
  authorId: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'author_id' })
  author?: Relation<User>;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'enum', enum: AnnouncementVisibility })
  visibility: AnnouncementVisibility;

  @Column({
    type: 'enum',
    enum: AnnouncementStatus,
    default: AnnouncementStatus.Published,
  })
  status: AnnouncementStatus;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  publishedAt: Date;
}

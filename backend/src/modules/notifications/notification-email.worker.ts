import {
  type BeforeApplicationShutdown,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, type EntityManager } from 'typeorm';
import { communityLink, eventLink } from '../../config/app-links.js';
import {
  type EnvironmentVariables,
  NodeEnv,
} from '../../config/env.validation.js';
import { describeMailError } from '../mail/mail-error.js';
import { MailService } from '../mail/mail.service.js';
import {
  type NotificationMailName,
  notificationMailSubjects,
} from '../mail/templates/notifications.js';
import {
  NotificationEmailStatus,
  NotificationType,
} from './entities/notification.entity.js';

/** Bir satır için en fazla deneme; sonra `FAILED` olur (plan 7.9). */
export const MAX_EMAIL_ATTEMPTS = 3;
const INTERVAL_MS = 60_000;

const TEMPLATE_FOR_TYPE: Partial<
  Record<NotificationType, NotificationMailName>
> = {
  [NotificationType.MembershipApproved]: 'membership-approved',
  [NotificationType.MembershipRejected]: 'membership-rejected',
  [NotificationType.EventCancelled]: 'event-cancelled',
  [NotificationType.EventUpdated]: 'event-updated',
  [NotificationType.AdminPermissionsChanged]: 'admin-permissions-changed',
};

interface PendingRow {
  id: string;
  type: NotificationType;
  email_attempts: number;
  email: string;
  full_name: string;
  can_receive: boolean;
  community_name: string;
  community_slug: string;
  event_title: string | null;
  event_slug: string | null;
}

export interface EmailRunResult {
  sent: number;
  skipped: number;
  /** Bu çalışmada gönderilemeyen (yeniden denenecek ya da `FAILED` olan) satırlar. */
  failed: number;
}

/**
 * Bildirim e-postalarını gönderen zamanlanmış iş (plan 7.9): dakikada bir bekleyen
 * (`PENDING`) satırları alır, gönderir ve `SENT` yapar.
 *
 * - Satırlar **tek tek**, her biri kendi kısa transaction'ında `FOR UPDATE SKIP LOCKED`
 *   ile kilitlenerek alınır: iş aynı anda iki kez çalışsa da (iki sunucu, üst üste iki
 *   tetik) aynı bildirim için tek e-posta gider (12.2 #16). Gönderim sürerken yalnızca o
 *   satır kilitlidir; posta sunucusu yavaşlasa da sıradaki kullanıcıların "okundu"
 *   istekleri beklemez, bağlantı koparsa en fazla bir e-posta iki kez gider.
 * - Gönderim başarısız olursa `email_attempts` artar, satır bir sonraki çalışmada yeniden
 *   denenir; 3 denemeden sonra `FAILED` olur ve loglanır. Platform içi bildirim etkilenmez.
 * - Gönderim anında da bakılır: kullanıcı bu arada e-posta bildirimini kapattıysa ya da
 *   hesabını sildiyse satır `SKIPPED` olur.
 * - Loga e-posta adresi ve posta sunucusunun mesajı yazılmaz (bkz. describeMailError).
 *
 * - Uygulama kapanırken süren gönderim bitirilir, yeni satır alınmaz; veritabanı
 *   bağlantısı ondan sonra kapanır.
 *
 * Testlerde zamanlayıcı başlamaz; testler `processPendingEmails()`'i kendisi çağırır.
 */
@Injectable()
export class NotificationEmailWorker
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(NotificationEmailWorker.name);
  private readonly appUrl: string;
  private readonly scheduled: boolean;
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<EmailRunResult> | undefined;
  private stopping = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly mail: MailService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.appUrl = config.get('APP_URL', { infer: true });
    this.scheduled = config.get('NODE_ENV', { infer: true }) !== NodeEnv.Test;
  }

  onApplicationBootstrap(): void {
    if (!this.scheduled) return;
    this.timer = setInterval(() => void this.tick(), INTERVAL_MS);
  }

  /**
   * TypeORM bağlantıyı `onApplicationShutdown` aşamasında kapatır; süren gönderim ondan
   * önce, bu aşamada beklenir.
   */
  async beforeApplicationShutdown(): Promise<void> {
    this.stopping = true;
    clearInterval(this.timer);
    await this.running?.catch(() => undefined);
  }

  /**
   * Bekleyenlerin hepsini birer birer gönderir. Bu çalışmada denenip başarısız olan
   * satır, aynı çalışmada tekrar denenmez; bir sonraki çalışmaya kalır.
   */
  async processPendingEmails(): Promise<EmailRunResult> {
    const result: EmailRunResult = { sent: 0, skipped: 0, failed: 0 };
    const attempted: string[] = [];

    while (!this.stopping) {
      const claimed = await this.dataSource.transaction((tx) =>
        this.processNext(tx, attempted, result),
      );
      if (!claimed) break;
    }
    return result;
  }

  /** Zamanlayıcıdan gelir: önceki çalışma bitmediyse yenisi başlamaz, hata işi durdurmaz. */
  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = this.processPendingEmails();
    try {
      await this.running;
    } catch (error) {
      this.logger.error(
        `Bildirim e-postaları işlenemedi (${error instanceof Error ? error.name : 'bilinmeyen hata'})`,
      );
    } finally {
      this.running = undefined;
    }
  }

  /** Sıradaki bekleyen satırı kilitleyip işler; bekleyen kalmadıysa `false`. */
  private async processNext(
    tx: EntityManager,
    attempted: string[],
    result: EmailRunResult,
  ): Promise<boolean> {
    const [row]: PendingRow[] = await tx.query(
      `SELECT n.id, n.type, n.email_attempts,
              u.email, u.full_name,
              (u.deleted_at IS NULL AND u.email_notifications_enabled
                AND u.email_verified_at IS NOT NULL) AS can_receive,
              c.name AS community_name, c.slug AS community_slug,
              e.title AS event_title, e.slug AS event_slug
       FROM notifications n
       JOIN users u ON u.id = n.user_id
       JOIN communities c ON c.id = n.community_id
       LEFT JOIN events e ON e.id = n.event_id
       WHERE n.email_status = 'PENDING' AND NOT (n.id = ANY($1::uuid[]))
       ORDER BY n.created_at, n.id
       LIMIT 1
       FOR UPDATE OF n SKIP LOCKED`,
      [attempted],
    );
    if (!row) return false;

    attempted.push(row.id);
    const mail = row.can_receive ? this.buildMail(row) : null;
    if (!mail) {
      await this.setStatus(tx, row.id, NotificationEmailStatus.Skipped);
      result.skipped++;
      return true;
    }

    try {
      await this.mail.send(mail);
      await this.setStatus(tx, row.id, NotificationEmailStatus.Sent, true);
      result.sent++;
    } catch (error) {
      const attempts = row.email_attempts + 1;
      const giveUp = attempts >= MAX_EMAIL_ATTEMPTS;
      await this.setStatus(
        tx,
        row.id,
        giveUp
          ? NotificationEmailStatus.Failed
          : NotificationEmailStatus.Pending,
        true,
      );
      result.failed++;
      if (giveUp) {
        this.logger.warn(
          `Bildirim e-postası ${MAX_EMAIL_ATTEMPTS} denemede gönderilemedi (bildirim ${row.id}, ${describeMailError(error)})`,
        );
      }
    }
    return true;
  }

  /** Şablonu ve verisini hazırlar; e-postası olmayan tür ya da eksik kayıt için `null`. */
  private buildMail(row: PendingRow) {
    const template = TEMPLATE_FOR_TYPE[row.type];
    if (!template) return null;
    const base = {
      fullName: row.full_name,
      communityName: row.community_name,
    };

    // Şablon yalnızca kendi alanlarını alır; etkinlik başlığı yalnızca etkinlik e-postalarında.
    if (template === 'event-cancelled' || template === 'event-updated') {
      if (!row.event_title || !row.event_slug) return null;
      const data = {
        ...base,
        eventTitle: row.event_title,
        link: eventLink(this.appUrl, row.event_slug),
      };
      return {
        to: row.email,
        subject: notificationMailSubjects[template](data),
        template,
        data,
      };
    }

    const data = {
      ...base,
      link: communityLink(this.appUrl, row.community_slug),
    };
    return {
      to: row.email,
      subject: notificationMailSubjects[template](data),
      template,
      data,
    };
  }

  private async setStatus(
    tx: EntityManager,
    id: string,
    status: NotificationEmailStatus,
    countAttempt = false,
  ): Promise<void> {
    await tx.query(
      `UPDATE notifications
       SET email_status = $2, updated_at = now()${countAttempt ? ', email_attempts = email_attempts + 1' : ''}
       WHERE id = $1`,
      [id, status],
    );
  }
}

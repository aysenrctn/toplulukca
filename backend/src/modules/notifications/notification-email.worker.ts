import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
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
  type NotificationMailData,
  type NotificationMailName,
  notificationMailSubjects,
} from '../mail/templates/notifications.js';
import {
  NotificationEmailStatus,
  NotificationType,
} from './entities/notification.entity.js';

/** Bekleyen satırların kaç tanesi tek seferde (tek transaction'da) alınır. */
export const EMAIL_BATCH_SIZE = 20;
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
 * - Satırlar `FOR UPDATE SKIP LOCKED` ile kilitlenerek alınır: iş aynı anda iki kez
 *   çalışsa da (iki sunucu, üst üste iki tetik) aynı bildirim için tek e-posta gider
 *   (12.2 #16).
 * - Gönderim başarısız olursa `email_attempts` artar, satır bir sonraki çalışmada yeniden
 *   denenir; 3 denemeden sonra `FAILED` olur ve loglanır. Platform içi bildirim etkilenmez.
 * - Gönderim anında da bakılır: kullanıcı bu arada e-posta bildirimini kapattıysa ya da
 *   hesabını sildiyse satır `SKIPPED` olur.
 * - Loga e-posta adresi ve posta sunucusunun mesajı yazılmaz (bkz. describeMailError).
 *
 * Testlerde zamanlayıcı başlamaz; testler `processPendingEmails()`'i kendisi çağırır.
 */
@Injectable()
export class NotificationEmailWorker
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(NotificationEmailWorker.name);
  private readonly appUrl: string;
  private readonly scheduled: boolean;
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<EmailRunResult> | undefined;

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

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  /**
   * Bekleyenlerin hepsini gruplar hâlinde gönderir. Bu çalışmada denenip başarısız olan
   * satır, aynı çalışmada tekrar denenmez; bir sonraki çalışmaya kalır.
   */
  async processPendingEmails(): Promise<EmailRunResult> {
    const result: EmailRunResult = { sent: 0, skipped: 0, failed: 0 };
    const attempted: string[] = [];

    for (;;) {
      const claimed = await this.dataSource.transaction((tx) =>
        this.processBatch(tx, attempted, result),
      );
      if (claimed < EMAIL_BATCH_SIZE) return result;
    }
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

  private async processBatch(
    tx: EntityManager,
    attempted: string[],
    result: EmailRunResult,
  ): Promise<number> {
    const rows: PendingRow[] = await tx.query(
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
       WHERE n.email_status = 'PENDING' AND NOT (n.id = ANY($2::uuid[]))
       ORDER BY n.created_at, n.id
       LIMIT $1
       FOR UPDATE OF n SKIP LOCKED`,
      [EMAIL_BATCH_SIZE, attempted],
    );

    for (const row of rows) {
      attempted.push(row.id);
      const mail = row.can_receive ? this.buildMail(row) : null;
      if (!mail) {
        await this.setStatus(tx, row.id, NotificationEmailStatus.Skipped);
        result.skipped++;
        continue;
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
    }
    return rows.length;
  }

  /** Şablonu ve verisini hazırlar; e-postası olmayan tür ya da eksik kayıt için `null`. */
  private buildMail(row: PendingRow) {
    const template = TEMPLATE_FOR_TYPE[row.type];
    if (!template) return null;

    const isEventMail =
      template === 'event-cancelled' || template === 'event-updated';
    if (isEventMail && (!row.event_title || !row.event_slug)) return null;

    // Etkinlik şablonlarının verisi diğerlerini de kapsar; tek nesne dördüne de uyar.
    const data: NotificationMailData['event-updated'] = {
      fullName: row.full_name,
      communityName: row.community_name,
      eventTitle: row.event_title ?? '',
      link:
        isEventMail && row.event_slug
          ? eventLink(this.appUrl, row.event_slug)
          : communityLink(this.appUrl, row.community_slug),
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

import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';

import { PrismaService } from '@core/database/prisma.service';
import { ConfigService } from '$config/config.service';
import { AuthSettingsService } from './auth-settings.service';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const KEEP_CLOSED_SESSIONS_DAYS = 30;
const KEEP_FINISHED_INVITATIONS_DAYS = 90;

@Injectable()
export class AuthMaintenance implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AuthMaintenance.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: AuthSettingsService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    if (this.config.app.env === 'test') return;
    this.timer = setInterval(() => void this.run(), HOUR);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async run(now = Date.now()): Promise<void> {
    try {
      const { auditRetentionDays } = await this.settings.get();
      const sessionCutoff = new Date(now - KEEP_CLOSED_SESSIONS_DAYS * DAY);
      const [sessions, relationships, invitations, audit, tokens] =
        await Promise.all([
          this.prisma.session.deleteMany({
            where: {
              OR: [
                { revokedAt: { lt: sessionCutoff } },
                { expiresAt: { lt: sessionCutoff } },
                { idleExpiresAt: { lt: sessionCutoff } },
              ],
            },
          }),
          this.prisma.relationship.deleteMany({
            where: { expiresAt: { lt: new Date(now) } },
          }),
          this.prisma.invitation.deleteMany({
            where: {
              expiresAt: {
                lt: new Date(now - KEEP_FINISHED_INVITATIONS_DAYS * DAY),
              },
            },
          }),
          this.prisma.auditEvent.deleteMany({
            where: { at: { lt: new Date(now - auditRetentionDays * DAY) } },
          }),
          this.prisma.apiToken.deleteMany({
            where: {
              OR: [
                {
                  revokedAt: {
                    lt: new Date(now - KEEP_FINISHED_INVITATIONS_DAYS * DAY),
                  },
                },
                {
                  expiresAt: {
                    lt: new Date(now - KEEP_FINISHED_INVITATIONS_DAYS * DAY),
                  },
                },
              ],
            },
          }),
        ]);
      const removed =
        sessions.count +
        relationships.count +
        invitations.count +
        audit.count +
        tokens.count;
      if (removed > 0) {
        this.logger.log(
          `cleaned ${String(sessions.count)} sessions, ${String(relationships.count)} expired grants, ${String(invitations.count)} invitations, ${String(tokens.count)} tokens, ${String(audit.count)} audit events`,
        );
      }
    } catch (error) {
      this.logger.error(
        `auth cleanup failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

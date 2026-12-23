import { Injectable, Logger } from '@nestjs/common';
import type { Request } from 'express';

import { PrismaService } from '@core/database/prisma.service';
import type { Prisma } from '$prisma/client';
import { actorOf, type Principal } from './principal';
import { clientInfo } from './request-context';

type AuditOutcome = 'success' | 'failure' | 'denied';

export interface AuditInput {
  action: string;
  outcome?: AuditOutcome;
  principal?: Principal | null;
  actor?: { actorType: string; actorId: string | null };
  target?: { type: string; id: string };
  sessionId?: string | null;
  request?: Request;
  details?: Prisma.InputJsonObject;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditInput): Promise<void> {
    const actor = input.actor ?? actorOf(input.principal ?? null);
    const info = input.request ? clientInfo(input.request) : null;
    const sessionId =
      input.sessionId ??
      (input.principal?.type === 'user' ? input.principal.sessionId : null);
    try {
      await this.prisma.auditEvent.create({
        data: {
          actorType: actor.actorType,
          actorId: actor.actorId,
          action: input.action,
          outcome: input.outcome ?? 'success',
          targetType: input.target?.type ?? null,
          targetId: input.target?.id ?? null,
          sessionId,
          ip: info?.ip ?? null,
          userAgent: info?.userAgent ?? null,
          requestId: info?.requestId ?? null,
          details: input.details ?? {},
        },
      });
    } catch (error) {
      this.logger.error(
        `audit event ${input.action} could not be stored: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

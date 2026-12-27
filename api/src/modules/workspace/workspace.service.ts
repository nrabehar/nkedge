import { HttpStatus, Injectable } from '@nestjs/common';

import { ApiError, notFound } from '@common/errors/api.errors';
import { PrismaService, isUniqueViolation } from '@core/database';
import { ownerOf, type Owner, type Principal } from '@core/principal';
import type { Prisma } from '$prisma/client';
import { WorkspaceSettingsService } from './workspace-settings.service';
import { limitProblem, shouldKeepVersion, sizeOf } from './workspace.logic';
import type { SaveDocument } from './workspace.schemas';
import type {
  DocumentView,
  SaveResult,
  VersionSummary,
  WorkspaceView,
} from './workspace.types';

const SUMMARY = {
  key: true,
  revision: true,
  bytes: true,
  device: true,
  updatedAt: true,
} as const;

const RESTORE_ATTEMPTS = 3;

interface Replacement {
  baseRevision: number;
  value: Prisma.InputJsonValue;
  bytes: number;
  device: string | null;
  keep?: boolean;
}

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: WorkspaceSettingsService,
  ) {}

  async overview(principal: Principal): Promise<WorkspaceView> {
    const { owner } = ownerOf(principal);
    const [documents, settings] = await Promise.all([
      this.prisma.workspaceDocument.findMany({
        where: { owner },
        select: SUMMARY,
        orderBy: { key: 'asc' },
      }),
      this.settings.current(),
    ]);
    const { saveDelaySeconds, refreshSeconds } = settings;
    return { documents, sync: { saveDelaySeconds, refreshSeconds } };
  }

  async document(principal: Principal, key: string): Promise<DocumentView> {
    const document = await this.find(ownerOf(principal).owner, key);
    if (!document) throw notFound('workspace_document_not_found', key);
    return document;
  }

  async save(
    principal: Principal,
    key: string,
    { baseRevision, value, device }: SaveDocument,
  ): Promise<SaveResult> {
    const who = ownerOf(principal);
    const bytes = sizeOf(value);
    await this.checkLimits(who.owner, key, bytes);
    const change = { baseRevision, value: value ?? {}, bytes, device };
    return baseRevision === 0
      ? this.create(who, key, change)
      : this.replace(who.owner, key, change);
  }

  versions(principal: Principal, key: string): Promise<VersionSummary[]> {
    return this.prisma.workspaceVersion.findMany({
      where: { document: { owner: ownerOf(principal).owner, key } },
      select: { revision: true, bytes: true, device: true, savedAt: true },
      orderBy: { revision: 'desc' },
    });
  }

  async restore(
    principal: Principal,
    key: string,
    revision: number,
    device: string | null,
  ): Promise<DocumentView> {
    const { owner } = ownerOf(principal);
    const version = await this.prisma.workspaceVersion.findFirst({
      where: { document: { owner, key }, revision },
    });
    if (!version) throw notFound('workspace_version_not_found');
    for (let attempt = 0; attempt < RESTORE_ATTEMPTS; attempt += 1) {
      const current = await this.document(principal, key);
      const result = await this.replace(owner, key, {
        baseRevision: current.revision,
        value: version.value ?? {},
        bytes: version.bytes,
        device,
        keep: true,
      });
      if (result.outcome === 'saved') return this.document(principal, key);
    }
    throw new ApiError('workspace_busy', HttpStatus.CONFLICT);
  }

  private find(owner: string, key: string): Promise<DocumentView | null> {
    return this.prisma.workspaceDocument.findUnique({
      where: { owner_key: { owner, key } },
      select: { ...SUMMARY, value: true },
    });
  }

  private async checkLimits(
    owner: string,
    key: string,
    bytes: number,
  ): Promise<void> {
    const [others, settings] = await Promise.all([
      this.prisma.workspaceDocument.aggregate({
        where: { owner, key: { not: key } },
        _count: true,
        _sum: { bytes: true },
      }),
      this.settings.current(),
    ]);
    const used = { documents: others._count, bytes: others._sum.bytes ?? 0 };
    const problem = limitProblem(bytes, used, settings);
    if (problem) throw new ApiError(problem, HttpStatus.PAYLOAD_TOO_LARGE);
  }

  private async create(
    { owner, userId }: Owner,
    key: string,
    { value, bytes, device }: Replacement,
  ): Promise<SaveResult> {
    try {
      const document = await this.prisma.workspaceDocument.create({
        data: { owner, userId, key, value, bytes, device },
        select: SUMMARY,
      });
      return { outcome: 'saved', document };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      return { outcome: 'conflict', document: await this.find(owner, key) };
    }
  }

  private async replace(
    owner: string,
    key: string,
    { baseRevision, value, bytes, device, keep = false }: Replacement,
  ): Promise<SaveResult> {
    const settings = await this.settings.current();
    const document = await this.prisma.$transaction(async (tx) => {
      const before = await tx.workspaceDocument.findUnique({
        where: { owner_key: { owner, key } },
        include: {
          versions: {
            select: { keptAt: true },
            orderBy: { revision: 'desc' },
            take: 1,
          },
        },
      });
      if (before?.revision !== baseRevision) return null;
      const { count } = await tx.workspaceDocument.updateMany({
        where: { id: before.id, revision: baseRevision },
        data: { value, bytes, device, revision: { increment: 1 } },
      });
      if (count === 0) return null;
      const replaced = {
        device: before.device,
        lastKeptAt: before.versions[0]?.keptAt ?? null,
      };
      if (
        (keep && settings.keptVersions > 0) ||
        shouldKeepVersion(replaced, device, settings, new Date())
      ) {
        await tx.workspaceVersion.create({
          data: {
            documentId: before.id,
            revision: before.revision,
            value: before.value ?? {},
            bytes: before.bytes,
            device: before.device,
            savedAt: before.updatedAt,
          },
        });
        await this.trim(tx, before.id, settings.keptVersions);
      }
      return tx.workspaceDocument.findUniqueOrThrow({
        where: { id: before.id },
        select: SUMMARY,
      });
    });
    return document
      ? { outcome: 'saved', document }
      : { outcome: 'conflict', document: await this.find(owner, key) };
  }

  private async trim(
    tx: Prisma.TransactionClient,
    documentId: string,
    kept: number,
  ): Promise<void> {
    const [extra] = await tx.workspaceVersion.findMany({
      where: { documentId },
      select: { revision: true },
      orderBy: { revision: 'desc' },
      skip: kept,
      take: 1,
    });
    if (!extra) return;
    await tx.workspaceVersion.deleteMany({
      where: { documentId, revision: { lte: extra.revision } },
    });
  }
}

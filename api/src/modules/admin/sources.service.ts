import { Injectable } from '@nestjs/common';

import { badRequest, conflict, notFound } from '@common/errors/api.errors';
import { AuthzService } from '@core/authz';
import { isUniqueViolation, PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import {
  ProviderError,
  ProviderRegistry,
  stepMs,
  type ProviderDescriptor,
  type ProviderDescriptorView,
} from '#/market-data';
import { AdminVisibility } from './admin-visibility.service';
import {
  asConfig,
  missingFields,
  plainSecretFields,
  secretNames,
  unknownFields,
} from './admin.logic';
import type { CreateSource, UpdateSource } from './admin.schemas';
import type { ConnectionResult, SourceView } from './admin.types';
import { SourceConnections } from './source-connections.service';

const PROBE_STEPS = 3;

@Injectable()
export class SourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ProviderRegistry,
    private readonly authz: AuthzService,
    private readonly visibility: AdminVisibility,
    private readonly connections: SourceConnections,
  ) {}

  async sources(principal: Principal): Promise<SourceView[]> {
    const views = await this.sourceViews();
    const allowed = await this.visibility.visibleIds(
      principal,
      'data_source',
      views.map((view) => view.id),
      'edit',
    );
    return views.filter((view) => allowed.has(view.id));
  }

  providers(): ProviderDescriptorView[] {
    return this.registry.descriptors();
  }

  async createSource(
    input: CreateSource,
    principal: Principal,
  ): Promise<SourceView> {
    const descriptor = this.connections.descriptorOf(input.provider);
    this.checkConfig(descriptor, input.config);
    await this.checkSecretsExist(input.config);
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.dataSource.create({
          data: {
            name: input.name,
            provider: input.provider,
            environment: '',
            config: input.config,
            enabled: input.enabled,
          },
        });
        if (principal.type !== 'dev') {
          await this.authz.write(
            {
              objectType: 'data_source',
              objectId: created.id,
              relation: 'owner',
              subjectType: principal.type,
              subjectId: principal.id,
            },
            principal.id,
            tx,
          );
        }
        return created;
      });
      return this.sourceView(row.id);
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('source_name_taken');
      throw error;
    }
  }

  async updateSource(id: string, patch: UpdateSource): Promise<SourceView> {
    const current = await this.connections.source(id);
    if (patch.config) {
      this.checkConfig(
        this.connections.descriptorOf(current.provider),
        patch.config,
      );
      await this.checkSecretsExist(patch.config);
    }
    try {
      await this.prisma.dataSource.update({
        where: { id },
        data: {
          ...(patch.name === undefined ? {} : { name: patch.name }),
          ...(patch.config === undefined ? {} : { config: patch.config }),
          ...(patch.enabled === undefined ? {} : { enabled: patch.enabled }),
        },
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('source_name_taken');
      throw error;
    }
    return this.sourceView(id);
  }

  async deleteSource(id: string): Promise<void> {
    await this.connections.source(id);
    const instruments = await this.prisma.instrument.count({
      where: { sourceId: id },
    });
    if (instruments > 0) throw conflict('source_has_instruments');
    await this.prisma.$transaction(async (tx) => {
      await tx.dataSource.delete({ where: { id } });
      await this.authz.forgetObject('data_source', id, tx);
    });
  }

  async testSource(id: string): Promise<ConnectionResult> {
    try {
      await this.connections.withProvider(id, (provider) =>
        provider.testConnection(),
      );
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }

  async detectResolutions(id: string, symbol: string): Promise<string[]> {
    const row = await this.connections.source(id);
    const descriptor = this.connections.descriptorOf(row.provider);
    return this.connections.withProvider(id, async (provider) => {
      const accepted: string[] = [];
      const now = Date.now();
      for (const { code } of descriptor.resolutions) {
        const span = stepMs(code) * PROBE_STEPS;
        try {
          const probe = provider.candles({
            symbol,
            resolution: code,
            from: new Date(now - span),
            to: new Date(now),
          });
          await probe.next();
          await probe.return(undefined);
          accepted.push(code);
        } catch (error) {
          if (!(error instanceof ProviderError) || error.kind !== 'rejected') {
            throw error;
          }
        }
      }
      return accepted;
    });
  }

  private async sourceViews(): Promise<SourceView[]> {
    const [rows, instruments] = await Promise.all([
      this.prisma.dataSource.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.instrument.findMany({ select: { sourceId: true } }),
    ]);
    const counts = new Map<string, number>();
    for (const item of instruments) {
      counts.set(item.sourceId, (counts.get(item.sourceId) ?? 0) + 1);
    }
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      provider: row.provider,
      config: asConfig(row.config),
      enabled: row.enabled,
      instruments: counts.get(row.id) ?? 0,
      updatedAt: row.updatedAt,
    }));
  }

  private async sourceView(id: string): Promise<SourceView> {
    const view = (await this.sourceViews()).find((item) => item.id === id);
    if (!view) throw notFound('source_not_found');
    return view;
  }

  private checkConfig(
    descriptor: ProviderDescriptor,
    config: Record<string, string>,
  ): void {
    const unknown = unknownFields(descriptor, config);
    if (unknown.length > 0) {
      throw badRequest('unknown_fields', unknown.join(', '));
    }
    const missing = missingFields(descriptor, config);
    if (missing.length > 0) {
      throw badRequest('missing_credentials', missing.join(', '));
    }
    const plain = plainSecretFields(descriptor, config);
    if (plain.length > 0) {
      throw badRequest('credentials_must_use_vault', plain.join(', '));
    }
  }

  private async checkSecretsExist(
    config: Record<string, string>,
  ): Promise<void> {
    const names = secretNames(config);
    if (names.length === 0) return;
    const rows = await this.prisma.secret.findMany({
      where: { name: { in: names } },
      select: { name: true },
    });
    const known = new Set(rows.map((row) => row.name));
    const unknown = names.filter((item) => !known.has(item));
    if (unknown.length > 0) {
      throw badRequest('unknown_secret', unknown.join(', '));
    }
  }
}

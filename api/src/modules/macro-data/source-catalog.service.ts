import { Injectable } from '@nestjs/common';

import { fieldProblem, secretNames } from '@common/config-fields';
import { badRequest, conflict, notFound } from '@common/errors/api.errors';
import {
  isMissingRecord,
  isUniqueViolation,
  PrismaService,
} from '@core/database';
import { VaultService } from '@core/vault';
import {
  configProblems,
  connectorDescriptor,
  type ConnectorDescriptor,
  type SeriesPreset,
} from '#/macro-sources';
import {
  DEFAULT_SOURCES,
  missingDefaults,
  missingPresets,
  presetKeys,
  type SourceDefinition,
} from './default-sources';
import { MacroSettingsService } from './macro-settings.service';

export interface SourcePatch {
  name?: string;
  config?: Record<string, string>;
  enabled?: boolean;
  pollSeconds?: number | null;
}

export interface SeriesPatch {
  name?: string;
  subject?: string;
  kind?: string;
  unit?: string;
  enabled?: boolean;
}

@Injectable()
export class SourceCatalog {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly settings: MacroSettingsService,
  ) {}

  async create(definition: SourceDefinition): Promise<string> {
    const descriptor = this.descriptorOf(definition.connector);
    await this.checkConfig(descriptor, definition.config);
    try {
      const source = await this.prisma.macroSource.create({
        data: {
          name: definition.name,
          connector: definition.connector,
          config: definition.config,
          series: {
            create: (descriptor.presets ?? []).map((preset) => ({ ...preset })),
          },
        },
        select: { id: true },
      });
      return source.id;
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('source_name_taken');
      throw error;
    }
  }

  async update(id: string, patch: SourcePatch): Promise<void> {
    const current = await this.prisma.macroSource.findUnique({
      where: { id },
      select: { connector: true },
    });
    if (!current) throw notFound('macro_source_not_found');
    if (patch.config) {
      await this.checkConfig(
        this.descriptorOf(current.connector),
        patch.config,
      );
    }
    try {
      await this.prisma.macroSource.update({ where: { id }, data: patch });
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('source_name_taken');
      throw error;
    }
    await this.prisma.macroSourceState.updateMany({
      where: { sourceId: id },
      data: { nextRunAt: null, failures: 0 },
    });
  }

  async remove(id: string): Promise<void> {
    try {
      await this.prisma.macroSource.delete({ where: { id } });
    } catch (error) {
      if (isMissingRecord(error)) throw notFound('macro_source_not_found');
      throw error;
    }
  }

  async addSeries(sourceId: string, preset: SeriesPreset): Promise<string> {
    const source = await this.prisma.macroSource.findUnique({
      where: { id: sourceId },
      select: { connector: true },
    });
    if (!source) throw notFound('macro_source_not_found');
    if (this.descriptorOf(source.connector).kind !== 'series') {
      throw badRequest('source_has_no_series');
    }
    try {
      const row = await this.prisma.macroSeries.create({
        data: { ...preset, sourceId },
        select: { id: true },
      });
      return row.id;
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('series_ref_taken');
      throw error;
    }
  }

  async updateSeries(id: string, patch: SeriesPatch): Promise<void> {
    try {
      await this.prisma.macroSeries.update({ where: { id }, data: patch });
    } catch (error) {
      if (isMissingRecord(error)) throw notFound('macro_series_not_found');
      throw error;
    }
  }

  async removeSeries(id: string): Promise<void> {
    try {
      await this.prisma.macroSeries.delete({ where: { id } });
    } catch (error) {
      if (isMissingRecord(error)) throw notFound('macro_series_not_found');
      throw error;
    }
  }

  async installDefaults(): Promise<number> {
    const settings = await this.settings.current();
    const existing = await this.prisma.macroSource.findMany({
      select: { name: true, connector: true, config: true },
    });
    const missing = missingDefaults(
      DEFAULT_SOURCES,
      settings.installedDefaults,
      existing,
    );
    for (const definition of missing) await this.create(definition);
    const installed = DEFAULT_SOURCES.map((definition) => definition.name);
    if (
      missing.length > 0 ||
      installed.some((name) => !settings.installedDefaults.includes(name))
    ) {
      await this.settings.save({ ...settings, installedDefaults: installed });
    }
    return missing.length + (await this.installPresets());
  }

  private async installPresets(): Promise<number> {
    const settings = await this.settings.current();
    const rows = await this.prisma.macroSource.findMany({
      select: { id: true, connector: true, series: { select: { ref: true } } },
    });
    const sources = rows.map((row) => ({
      id: row.id,
      connector: row.connector,
      refs: row.series.map((item) => item.ref),
    }));
    const presetsOf = (connector: string) =>
      connectorDescriptor(connector)?.presets ?? [];
    const missing = missingPresets(
      sources,
      presetsOf,
      settings.installedPresets,
    );
    if (missing.length > 0) {
      await this.prisma.macroSeries.createMany({
        data: missing.map(({ sourceId, preset }) => ({ sourceId, ...preset })),
        skipDuplicates: true,
      });
    }
    const installed = presetKeys(sources, presetsOf);
    if (installed.some((key) => !settings.installedPresets.includes(key))) {
      await this.settings.save({ ...settings, installedPresets: installed });
    }
    return missing.length;
  }

  private descriptorOf(connector: string): ConnectorDescriptor {
    const descriptor = connectorDescriptor(connector);
    if (!descriptor) throw badRequest('unknown_connector', connector);
    return descriptor;
  }

  private async checkConfig(
    descriptor: ConnectorDescriptor,
    config: Record<string, string>,
  ): Promise<void> {
    const problem = fieldProblem(descriptor, config);
    if (problem) throw badRequest(problem.code, problem.fields.join(', '));
    const invalid = configProblems(descriptor.type, config);
    if (invalid) throw badRequest('invalid_source_config', invalid.join('; '));
    const unknown = await this.vault.missing(secretNames(config));
    if (unknown.length > 0) {
      throw badRequest('unknown_secret', unknown.join(', '));
    }
  }
}

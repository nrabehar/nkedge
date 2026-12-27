import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Platform } from '@core/auth';
import {
  MacroSettingsService,
  macroSettingsPatchSchema,
  type MacroSettings,
  type MacroSettingsPatch,
} from '#/macro-data';
import {
  MacroRetention,
  MacroStorage,
  type PruneResult,
  type TableStorage,
} from '#/macro-retention';
import { MacroAdminService } from './macro-admin.service';
import {
  createSeriesSchema,
  createSourceSchema,
  idParamSchema,
  updateSeriesSchema,
  updateSourceSchema,
  type CreateSeries,
  type CreateSource,
  type UpdateSeries,
  type UpdateSource,
} from './macro.schemas';
import type { ConnectorView, SeriesView, SourceView } from './macro.types';

@ApiTags('macro')
@Platform('manage_fundamentals')
@Controller('macro/admin')
export class MacroAdminController {
  constructor(
    private readonly admin: MacroAdminService,
    private readonly settings: MacroSettingsService,
    private readonly storage: MacroStorage,
    private readonly retention: MacroRetention,
  ) {}

  @Get('connectors')
  connectors(): ConnectorView[] {
    return this.admin.connectors();
  }

  @Get('sources')
  sources(): Promise<SourceView[]> {
    return this.admin.sources();
  }

  @Post('sources')
  create(
    @Body({ schema: createSourceSchema }) body: CreateSource,
  ): Promise<SourceView> {
    return this.admin.create(body);
  }

  @Patch('sources/:id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateSourceSchema }) body: UpdateSource,
  ): Promise<SourceView> {
    return this.admin.update(id, body);
  }

  @Delete('sources/:id')
  @HttpCode(204)
  remove(@Param('id', { schema: idParamSchema }) id: string): Promise<void> {
    return this.admin.remove(id);
  }

  @Post('sources/:id/run')
  @HttpCode(204)
  run(@Param('id', { schema: idParamSchema }) id: string): Promise<void> {
    return this.admin.runNow(id);
  }

  @Get('sources/:id/series')
  sourceSeries(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<SeriesView[]> {
    return this.admin.sourceSeries(id);
  }

  @Post('sources/:id/series')
  async addSeries(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: createSeriesSchema }) body: CreateSeries,
  ): Promise<{ id: string }> {
    return { id: await this.admin.addSeries(id, body) };
  }

  @Patch('series/:id')
  @HttpCode(204)
  updateSeries(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateSeriesSchema }) body: UpdateSeries,
  ): Promise<void> {
    return this.admin.updateSeries(id, body);
  }

  @Delete('series/:id')
  @HttpCode(204)
  removeSeries(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<void> {
    return this.admin.removeSeries(id);
  }

  @Get('settings')
  current(): Promise<MacroSettings> {
    return this.settings.current();
  }

  @Put('settings')
  save(
    @Body({ schema: macroSettingsPatchSchema }) body: MacroSettingsPatch,
  ): Promise<MacroSettings> {
    return this.settings.update(body);
  }

  @Get('storage')
  tables(): Promise<TableStorage[]> {
    return this.storage.tables();
  }

  @Post('storage/prune')
  prune(): Promise<PruneResult> {
    return this.retention.prune(new Date());
  }
}

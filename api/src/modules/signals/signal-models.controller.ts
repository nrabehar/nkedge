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
  SignalSettingsService,
  signalSettingsPatchSchema,
  type SignalSettingsPatch,
} from '#/signal-engine';
import { SignalModelsService } from './signal-models.service';
import {
  createModelSchema,
  idParamSchema,
  updateModelSchema,
  type CreateModel,
  type UpdateModel,
} from './signals.schemas';
import type { ModelView, SettingsView, StrategyView } from './signals.types';

@ApiTags('signals')
@Controller('signals')
export class SignalModelsController {
  constructor(
    private readonly models: SignalModelsService,
    private readonly settings: SignalSettingsService,
  ) {}

  @Platform('manage_signals')
  @Get('models')
  list(): Promise<ModelView[]> {
    return this.models.models();
  }

  @Platform('manage_signals')
  @Get('strategies')
  strategies(): Promise<StrategyView[]> {
    return this.models.strategies();
  }

  @Platform('manage_signals')
  @Post('models')
  create(
    @Body({ schema: createModelSchema }) body: CreateModel,
  ): Promise<ModelView> {
    return this.models.create(body);
  }

  @Platform('manage_signals')
  @Patch('models/:id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateModelSchema }) body: UpdateModel,
  ): Promise<ModelView> {
    return this.models.update(id, body);
  }

  @Platform('manage_signals')
  @Delete('models/:id')
  @HttpCode(204)
  remove(@Param('id', { schema: idParamSchema }) id: string): Promise<void> {
    return this.models.remove(id);
  }

  @Platform('manage_signals')
  @Get('settings')
  current(): Promise<SettingsView> {
    return this.settings.current();
  }

  @Platform('manage_signals')
  @Put('settings')
  change(
    @Body({ schema: signalSettingsPatchSchema }) body: SignalSettingsPatch,
  ): Promise<SettingsView> {
    return this.settings.update(body);
  }
}

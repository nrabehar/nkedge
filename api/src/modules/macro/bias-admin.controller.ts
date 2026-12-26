import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Platform } from '@core/auth';
import {
  BiasSettingsService,
  BiasStore,
  biasSettingsPatchSchema,
  type BiasSettings,
  type BiasSettingsPatch,
  type StoredValidation,
} from '#/macro-bias';

@ApiTags('macro')
@Platform('manage_fundamentals')
@Controller('macro/admin/bias')
export class BiasAdminController {
  constructor(
    private readonly settings: BiasSettingsService,
    private readonly store: BiasStore,
  ) {}

  @Get('settings')
  current(): Promise<BiasSettings> {
    return this.settings.current();
  }

  @Put('settings')
  save(
    @Body({ schema: biasSettingsPatchSchema }) body: BiasSettingsPatch,
  ): Promise<BiasSettings> {
    return this.settings.update(body);
  }

  @Get('validations')
  validations(): Promise<StoredValidation[]> {
    return this.store.validations();
  }
}

import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { AuditService, CurrentPrincipal, Platform } from '@core/auth';
import type { Principal } from '@core/principal';
import {
  operationsSettingsPatchSchema,
  type OperationsSettings,
  type OperationsSettingsPatch,
} from './operations-settings';
import { OperationsService } from './operations.service';
import type { OperationsView } from './operations.types';

@ApiTags('operations')
@Controller('operations')
export class OperationsController {
  constructor(
    private readonly operations: OperationsService,
    private readonly audit: AuditService,
  ) {}

  @Platform('view_monitor')
  @Get()
  overview(): Promise<OperationsView> {
    return this.operations.overview();
  }

  @Platform('administer_platform')
  @Post('backups')
  @HttpCode(202)
  async backUp(
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.operations.requestBackup();
    await this.audit.record({
      action: 'operations.backup_requested',
      principal,
      request,
    });
  }

  @Platform('administer_platform')
  @Patch('settings')
  async update(
    @Body({ schema: operationsSettingsPatchSchema })
    body: OperationsSettingsPatch,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<OperationsSettings> {
    const settings = await this.operations.update(body);
    await this.audit.record({
      action: 'operations.settings_updated',
      principal,
      request,
      details: { fields: Object.keys(body) },
    });
    return settings;
  }
}

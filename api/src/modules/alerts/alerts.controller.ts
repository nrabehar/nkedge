import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';

import { Authenticated, CurrentPrincipal } from '@core/auth';
import type { Principal } from '@core/principal';
import {
  createAlertSchema,
  updateAlertSchema,
  type CreateAlert,
  type UpdateAlert,
} from './alert-conditions';
import type { AlertOptions, AlertView, ImportResult } from './alert.types';
import { AlertsService } from './alerts.service';

const MAX_IMPORT = 200;

const idSchema = z.uuid();
const listQuerySchema = z.object({ instrument: z.uuid().optional() });
const importSchema = z.object({
  alerts: z.array(createAlertSchema).min(1).max(MAX_IMPORT),
});
const removeSchema = z.object({ ids: z.array(z.uuid()).min(1).max(1000) });

@ApiTags('alerts')
@Authenticated()
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  list(
    @Query({ schema: listQuerySchema }) query: z.infer<typeof listQuerySchema>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AlertView[]> {
    return this.alerts.list(principal, query.instrument);
  }

  @Get('options')
  options(@CurrentPrincipal() principal: Principal): Promise<AlertOptions> {
    return this.alerts.options(principal);
  }

  @Post()
  create(
    @Body({ schema: createAlertSchema }) body: CreateAlert,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AlertView> {
    return this.alerts.create(principal, body);
  }

  @Post('import')
  importMany(
    @Body({ schema: importSchema }) body: z.infer<typeof importSchema>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ImportResult> {
    return this.alerts.importMany(principal, body.alerts);
  }

  @Post('remove')
  @HttpCode(204)
  removeMany(
    @Body({ schema: removeSchema }) body: z.infer<typeof removeSchema>,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.alerts.remove(principal, body.ids);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateAlertSchema }) body: UpdateAlert,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AlertView> {
    return this.alerts.update(principal, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.alerts.remove(principal, [id]);
  }
}

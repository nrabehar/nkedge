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
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import {
  createSourceSchema,
  createTargetsSchema,
  idParamSchema,
  registerInstrumentsSchema,
  symbolQuerySchema,
  remoteQuerySchema,
  secretNameSchema,
  secretValueSchema,
  updateSourceSchema,
  signalsQuerySchema,
  updateTargetSchema,
  updateTargetsSchema,
  budgetsSchema,
  type CreateSource,
  type CreateTargets,
  type RegisterInstruments,
  type SymbolQuery,
  type RemoteQuery,
  type SecretValue,
  type UpdateSource,
  type SignalsQuery,
  type UpdateTarget,
  type UpdateTargets,
  type Budgets,
} from './admin.schemas';
import type { ProviderDescriptorView } from '#/market-data/providers/provider-descriptor';
import { AdminService } from './admin.service';
import type {
  ConnectionResult,
  InstrumentView,
  RegisterResult,
  RemoteInstrument,
  SecretView,
  SourceView,
  SignalView,
  StorageView,
  TargetView,
} from './admin.types';
import {
  Allow,
  Authenticated,
  CurrentPrincipal,
  Platform,
  RecentAuth,
  fromParam,
} from '@core/auth/access.decorators';
import type { Principal } from '@core/auth/principal';

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Authenticated()
  @Get('sources')
  sources(@CurrentPrincipal() principal: Principal): Promise<SourceView[]> {
    return this.admin.sources(principal);
  }

  @Platform('open_admin')
  @Get('providers')
  providers(): ProviderDescriptorView[] {
    return this.admin.providers();
  }

  @Platform('manage_sources')
  @Post('sources')
  createSource(
    @Body({ schema: createSourceSchema }) body: CreateSource,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SourceView> {
    return this.admin.createSource(body, principal);
  }

  @Allow(['data_source', 'edit', fromParam('id')])
  @Patch('sources/:id')
  updateSource(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateSourceSchema }) body: UpdateSource,
  ): Promise<SourceView> {
    return this.admin.updateSource(id, body);
  }

  @Allow(['data_source', 'delete', fromParam('id')])
  @Delete('sources/:id')
  @HttpCode(204)
  deleteSource(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<void> {
    return this.admin.deleteSource(id);
  }

  @Allow(['data_source', 'edit', fromParam('id')])
  @Post('sources/:id/test')
  @HttpCode(200)
  testSource(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<ConnectionResult> {
    return this.admin.testSource(id);
  }

  @Allow(['data_source', 'edit', fromParam('id')])
  @Get('sources/:id/remote-instruments')
  remoteInstruments(
    @Param('id', { schema: idParamSchema }) id: string,
    @Query({ schema: remoteQuerySchema }) query: RemoteQuery,
  ): Promise<RemoteInstrument[]> {
    return this.admin.remoteInstruments(id, query.q);
  }

  @Allow(['data_source', 'edit', fromParam('id')])
  @Get('sources/:id/resolutions')
  detectResolutions(
    @Param('id', { schema: idParamSchema }) id: string,
    @Query({ schema: symbolQuerySchema }) query: SymbolQuery,
  ): Promise<string[]> {
    return this.admin.detectResolutions(id, query.symbol);
  }

  @Allow(['data_source', 'edit', fromParam('id')])
  @Post('sources/:id/instruments')
  @HttpCode(200)
  registerInstruments(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: registerInstrumentsSchema }) body: RegisterInstruments,
  ): Promise<RegisterResult> {
    return this.admin.registerInstruments(id, body.symbols);
  }

  @Authenticated()
  @Get('instruments')
  instruments(
    @CurrentPrincipal() principal: Principal,
  ): Promise<InstrumentView[]> {
    return this.admin.instruments(principal);
  }

  @Allow(['instrument', 'manage', fromParam('id')])
  @Delete('instruments/:id')
  @HttpCode(204)
  deleteInstrument(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<void> {
    return this.admin.deleteInstrument(id);
  }

  @Authenticated()
  @Get('secrets')
  secrets(@CurrentPrincipal() principal: Principal): Promise<SecretView[]> {
    return this.admin.secrets(principal);
  }

  @Allow(['secret', 'write', fromParam('name')])
  @RecentAuth()
  @Put('secrets/:name')
  saveSecret(
    @Param('name', { schema: secretNameSchema }) name: string,
    @Body({ schema: secretValueSchema }) body: SecretValue,
  ): Promise<SecretView> {
    return this.admin.saveSecret(name, body.value);
  }

  @Allow(['secret', 'write', fromParam('name')])
  @RecentAuth()
  @Delete('secrets/:name')
  @HttpCode(204)
  deleteSecret(
    @Param('name', { schema: secretNameSchema }) name: string,
  ): Promise<void> {
    return this.admin.deleteSecret(name);
  }

  @Platform('view_monitor')
  @Get('targets')
  targets(): Promise<TargetView[]> {
    return this.admin.targets();
  }

  @Platform('view_monitor')
  @Get('signals')
  signals(
    @Query({ schema: signalsQuerySchema }) query: SignalsQuery,
  ): Promise<SignalView[]> {
    return this.admin.signals(query.bars);
  }

  @Platform('view_monitor')
  @Get('storage')
  storage(): Promise<StorageView> {
    return this.admin.storage();
  }

  @Platform('manage_collection')
  @Put('budgets')
  setBudgets(
    @Body({ schema: budgetsSchema }) body: Budgets,
  ): Promise<{ updated: number }> {
    return this.admin.setBudgets(body);
  }

  @Platform('manage_collection')
  @Patch('targets')
  updateTargets(
    @Body({ schema: updateTargetsSchema }) body: UpdateTargets,
  ): Promise<{ updated: number }> {
    return this.admin.updateTargets(body);
  }

  @Platform('manage_collection')
  @Post('targets')
  createTargets(
    @Body({ schema: createTargetsSchema }) body: CreateTargets,
  ): Promise<{ created: number }> {
    return this.admin.createTargets(body);
  }

  @Platform('manage_collection')
  @Patch('targets/:id')
  @HttpCode(204)
  updateTarget(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateTargetSchema }) body: UpdateTarget,
  ): Promise<void> {
    return this.admin.updateTarget(id, body);
  }

  @Platform('manage_collection')
  @Delete('targets/:id')
  @HttpCode(204)
  deleteTarget(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<void> {
    return this.admin.deleteTarget(id);
  }
}

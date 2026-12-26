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
import type { ProviderDescriptorView } from '#/market-data';
import { CollectionService } from './collection.service';
import { InstrumentsService } from './instruments.service';
import { SecretsService } from './secrets.service';
import { SourcesService } from './sources.service';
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
} from '@core/auth';
import type { Principal } from '@core/principal';

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly sourceAdmin: SourcesService,
    private readonly instrumentAdmin: InstrumentsService,
    private readonly secretAdmin: SecretsService,
    private readonly collectionAdmin: CollectionService,
  ) {}

  @Authenticated()
  @Get('sources')
  sources(@CurrentPrincipal() principal: Principal): Promise<SourceView[]> {
    return this.sourceAdmin.sources(principal);
  }

  @Platform('open_admin')
  @Get('providers')
  providers(): ProviderDescriptorView[] {
    return this.sourceAdmin.providers();
  }

  @Platform('manage_sources')
  @Post('sources')
  createSource(
    @Body({ schema: createSourceSchema }) body: CreateSource,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SourceView> {
    return this.sourceAdmin.createSource(body, principal);
  }

  @Allow(['data_source', 'edit', fromParam('id')])
  @Patch('sources/:id')
  updateSource(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateSourceSchema }) body: UpdateSource,
  ): Promise<SourceView> {
    return this.sourceAdmin.updateSource(id, body);
  }

  @Allow(['data_source', 'delete', fromParam('id')])
  @Delete('sources/:id')
  @HttpCode(204)
  deleteSource(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<void> {
    return this.sourceAdmin.deleteSource(id);
  }

  @Allow(['data_source', 'edit', fromParam('id')])
  @Post('sources/:id/test')
  @HttpCode(200)
  testSource(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<ConnectionResult> {
    return this.sourceAdmin.testSource(id);
  }

  @Allow(['data_source', 'edit', fromParam('id')])
  @Get('sources/:id/remote-instruments')
  remoteInstruments(
    @Param('id', { schema: idParamSchema }) id: string,
    @Query({ schema: remoteQuerySchema }) query: RemoteQuery,
  ): Promise<RemoteInstrument[]> {
    return this.instrumentAdmin.remoteInstruments(id, query.q);
  }

  @Allow(['data_source', 'edit', fromParam('id')])
  @Get('sources/:id/resolutions')
  detectResolutions(
    @Param('id', { schema: idParamSchema }) id: string,
    @Query({ schema: symbolQuerySchema }) query: SymbolQuery,
  ): Promise<string[]> {
    return this.sourceAdmin.detectResolutions(id, query.symbol);
  }

  @Allow(['data_source', 'edit', fromParam('id')])
  @Post('sources/:id/instruments')
  @HttpCode(200)
  registerInstruments(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: registerInstrumentsSchema }) body: RegisterInstruments,
  ): Promise<RegisterResult> {
    return this.instrumentAdmin.registerInstruments(id, body.symbols);
  }

  @Authenticated()
  @Get('instruments')
  instruments(
    @CurrentPrincipal() principal: Principal,
  ): Promise<InstrumentView[]> {
    return this.instrumentAdmin.instruments(principal);
  }

  @Allow(['instrument', 'manage', fromParam('id')])
  @Delete('instruments/:id')
  @HttpCode(204)
  deleteInstrument(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<void> {
    return this.instrumentAdmin.deleteInstrument(id);
  }

  @Authenticated()
  @Get('secrets')
  secrets(@CurrentPrincipal() principal: Principal): Promise<SecretView[]> {
    return this.secretAdmin.secrets(principal);
  }

  @Allow(['secret', 'write', fromParam('name')])
  @RecentAuth()
  @Put('secrets/:name')
  saveSecret(
    @Param('name', { schema: secretNameSchema }) name: string,
    @Body({ schema: secretValueSchema }) body: SecretValue,
  ): Promise<SecretView> {
    return this.secretAdmin.saveSecret(name, body.value);
  }

  @Allow(['secret', 'write', fromParam('name')])
  @RecentAuth()
  @Delete('secrets/:name')
  @HttpCode(204)
  deleteSecret(
    @Param('name', { schema: secretNameSchema }) name: string,
  ): Promise<void> {
    return this.secretAdmin.deleteSecret(name);
  }

  @Platform('view_monitor')
  @Get('targets')
  targets(): Promise<TargetView[]> {
    return this.collectionAdmin.targets();
  }

  @Platform('view_monitor')
  @Get('signals')
  signals(
    @Query({ schema: signalsQuerySchema }) query: SignalsQuery,
  ): Promise<SignalView[]> {
    return this.collectionAdmin.signals(query.bars);
  }

  @Platform('view_monitor')
  @Get('storage')
  storage(): Promise<StorageView> {
    return this.collectionAdmin.storage();
  }

  @Platform('manage_collection')
  @Put('budgets')
  setBudgets(
    @Body({ schema: budgetsSchema }) body: Budgets,
  ): Promise<{ updated: number }> {
    return this.collectionAdmin.setBudgets(body);
  }

  @Platform('manage_collection')
  @Patch('targets')
  updateTargets(
    @Body({ schema: updateTargetsSchema }) body: UpdateTargets,
  ): Promise<{ updated: number }> {
    return this.collectionAdmin.updateTargets(body);
  }

  @Platform('manage_collection')
  @Post('targets')
  createTargets(
    @Body({ schema: createTargetsSchema }) body: CreateTargets,
  ): Promise<{ created: number }> {
    return this.collectionAdmin.createTargets(body);
  }

  @Platform('manage_collection')
  @Patch('targets/:id')
  @HttpCode(204)
  updateTarget(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateTargetSchema }) body: UpdateTarget,
  ): Promise<void> {
    return this.collectionAdmin.updateTarget(id, body);
  }

  @Platform('manage_collection')
  @Delete('targets/:id')
  @HttpCode(204)
  deleteTarget(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<void> {
    return this.collectionAdmin.deleteTarget(id);
  }
}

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

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('sources')
  sources(): Promise<SourceView[]> {
    return this.admin.sources();
  }

  @Get('providers')
  providers(): ProviderDescriptorView[] {
    return this.admin.providers();
  }

  @Post('sources')
  createSource(
    @Body({ schema: createSourceSchema }) body: CreateSource,
  ): Promise<SourceView> {
    return this.admin.createSource(body);
  }

  @Patch('sources/:id')
  updateSource(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateSourceSchema }) body: UpdateSource,
  ): Promise<SourceView> {
    return this.admin.updateSource(id, body);
  }

  @Delete('sources/:id')
  @HttpCode(204)
  deleteSource(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<void> {
    return this.admin.deleteSource(id);
  }

  @Post('sources/:id/test')
  @HttpCode(200)
  testSource(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<ConnectionResult> {
    return this.admin.testSource(id);
  }

  @Get('sources/:id/remote-instruments')
  remoteInstruments(
    @Param('id', { schema: idParamSchema }) id: string,
    @Query({ schema: remoteQuerySchema }) query: RemoteQuery,
  ): Promise<RemoteInstrument[]> {
    return this.admin.remoteInstruments(id, query.q);
  }

  @Get('sources/:id/resolutions')
  detectResolutions(
    @Param('id', { schema: idParamSchema }) id: string,
    @Query({ schema: symbolQuerySchema }) query: SymbolQuery,
  ): Promise<string[]> {
    return this.admin.detectResolutions(id, query.symbol);
  }

  @Post('sources/:id/instruments')
  @HttpCode(200)
  registerInstruments(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: registerInstrumentsSchema }) body: RegisterInstruments,
  ): Promise<RegisterResult> {
    return this.admin.registerInstruments(id, body.symbols);
  }

  @Get('instruments')
  instruments(): Promise<InstrumentView[]> {
    return this.admin.instruments(undefined);
  }

  @Delete('instruments/:id')
  @HttpCode(204)
  deleteInstrument(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<void> {
    return this.admin.deleteInstrument(id);
  }

  @Get('secrets')
  secrets(): Promise<SecretView[]> {
    return this.admin.secrets();
  }

  @Put('secrets/:name')
  saveSecret(
    @Param('name', { schema: secretNameSchema }) name: string,
    @Body({ schema: secretValueSchema }) body: SecretValue,
  ): Promise<SecretView> {
    return this.admin.saveSecret(name, body.value);
  }

  @Delete('secrets/:name')
  @HttpCode(204)
  deleteSecret(
    @Param('name', { schema: secretNameSchema }) name: string,
  ): Promise<void> {
    return this.admin.deleteSecret(name);
  }

  @Get('targets')
  targets(): Promise<TargetView[]> {
    return this.admin.targets();
  }

  @Get('signals')
  signals(
    @Query({ schema: signalsQuerySchema }) query: SignalsQuery,
  ): Promise<SignalView[]> {
    return this.admin.signals(query.bars);
  }

  @Get('storage')
  storage(): Promise<StorageView> {
    return this.admin.storage();
  }

  @Put('budgets')
  setBudgets(
    @Body({ schema: budgetsSchema }) body: Budgets,
  ): Promise<{ updated: number }> {
    return this.admin.setBudgets(body);
  }

  @Patch('targets')
  updateTargets(
    @Body({ schema: updateTargetsSchema }) body: UpdateTargets,
  ): Promise<{ updated: number }> {
    return this.admin.updateTargets(body);
  }

  @Post('targets')
  createTargets(
    @Body({ schema: createTargetsSchema }) body: CreateTargets,
  ): Promise<{ created: number }> {
    return this.admin.createTargets(body);
  }

  @Patch('targets/:id')
  @HttpCode(204)
  updateTarget(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateTargetSchema }) body: UpdateTarget,
  ): Promise<void> {
    return this.admin.updateTarget(id, body);
  }

  @Delete('targets/:id')
  @HttpCode(204)
  deleteTarget(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<void> {
    return this.admin.deleteTarget(id);
  }
}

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

import { CurrentPrincipal, Platform } from '@core/auth';
import { ownerOf, type Principal } from '@core/principal';
import {
  chartSyncSchema,
  contextQuerySchema,
  createAccountSchema,
  idSchema,
  importSchema,
  positionsQuerySchema,
  resultsQuerySchema,
  updateAccountSchema,
  type ChartSync,
  type ContextQuery,
  type CreateAccount,
  type ImportRequest,
  type PositionsQuery,
  type ResultsQuery,
  type UpdateAccount,
} from './journal.schemas';
import type {
  AccountView,
  ImportOutcome,
  PositionView,
  ResultsView,
  TradeContext,
} from './journal.types';
import { JournalAccounts } from './journal-accounts.service';
import { JournalIntake } from './journal-intake.service';
import { JournalPositions } from './journal-positions.service';
import {
  journalSettingsPatchSchema,
  type JournalSettings,
  type JournalSettingsPatch,
} from './journal-settings';
import { JournalSettingsService } from './journal-settings.service';
import { JournalTrades } from './journal-trades.service';

@ApiTags('journal')
@Platform('use_journal')
@Controller('journal')
export class JournalController {
  constructor(
    private readonly accounts: JournalAccounts,
    private readonly intake: JournalIntake,
    private readonly positions: JournalPositions,
    private readonly settings: JournalSettingsService,
    private readonly trades: JournalTrades,
  ) {}

  @Get('accounts')
  listAccounts(
    @CurrentPrincipal() principal: Principal,
  ): Promise<AccountView[]> {
    return this.accounts.list(ownerOf(principal).owner);
  }

  @Post('accounts')
  createAccount(
    @Body({ schema: createAccountSchema }) body: CreateAccount,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AccountView> {
    return this.accounts.create(ownerOf(principal), body);
  }

  @Patch('accounts/:id')
  updateAccount(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateAccountSchema }) body: UpdateAccount,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AccountView> {
    return this.accounts.update(ownerOf(principal).owner, id, body);
  }

  @HttpCode(204)
  @Delete('accounts/:id')
  removeAccount(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.accounts.remove(ownerOf(principal).owner, id);
  }

  @Get('positions')
  listPositions(
    @Query({ schema: positionsQuerySchema }) query: PositionsQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PositionView[]> {
    return this.positions.list(principal, query);
  }

  @Get('context')
  context(
    @Query({ schema: contextQuerySchema }) query: ContextQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TradeContext> {
    return this.positions.context(principal, query);
  }

  @Get('results')
  results(
    @Query({ schema: resultsQuerySchema }) query: ResultsQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ResultsView> {
    return this.trades.results(ownerOf(principal).owner, query);
  }

  @Get('tags')
  tags(@CurrentPrincipal() principal: Principal): Promise<string[]> {
    return this.trades.tags(ownerOf(principal).owner);
  }

  @Get('settings')
  current(@CurrentPrincipal() principal: Principal): Promise<JournalSettings> {
    return this.settings.current(ownerOf(principal).owner);
  }

  @Patch('settings')
  updateSettings(
    @Body({ schema: journalSettingsPatchSchema }) body: JournalSettingsPatch,
    @CurrentPrincipal() principal: Principal,
  ): Promise<JournalSettings> {
    return this.settings.update(ownerOf(principal), body);
  }

  @HttpCode(200)
  @Post('import')
  import(
    @Body({ schema: importSchema }) body: ImportRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ImportOutcome> {
    return this.intake.import(principal, body);
  }

  @Put('chart')
  syncChart(
    @Body({ schema: chartSyncSchema }) body: ChartSync,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AccountView> {
    return this.intake.syncChart(ownerOf(principal), body);
  }
}

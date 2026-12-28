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
import { z } from 'zod';

import {
  Allow,
  Authenticated,
  CurrentPrincipal,
  fromParam,
  Platform,
} from '@core/auth';
import type { Principal } from '@core/principal';
import { MarketBoardService } from './market-board.service';
import type {
  Comparison,
  MarketBoard,
  MarketDetail,
  ScanResult,
  ViewSummary,
} from './scanner.types';
import {
  scannerSettingsPatchSchema,
  type ScannerSettings,
  type ScannerSettingsPatch,
} from './settings/scanner-settings';
import { ScannerSettingsService } from './settings/scanner-settings.service';
import { PERIODS, type Period } from './snapshot/snapshot.types';
import { scanQuerySchema, type ScanQuery } from './views/conditions';
import {
  ownerOf,
  viewBodySchema,
  ViewStore,
  type SavedView,
  type ViewBody,
} from './views/view-store.service';

const idSchema = z.uuid();
const boardQuerySchema = z.object({ period: z.enum(PERIODS).default('day') });

@ApiTags('scanner')
@Controller('scanner')
export class ScannerController {
  constructor(
    private readonly boards: MarketBoardService,
    private readonly views: ViewStore,
    private readonly settings: ScannerSettingsService,
  ) {}

  @Authenticated()
  @Get('markets')
  markets(
    @Query({ schema: boardQuerySchema }) { period }: { period: Period },
    @CurrentPrincipal() principal: Principal,
  ): Promise<MarketBoard> {
    return this.boards.board(principal, period);
  }

  @Allow(['instrument', 'view', fromParam('id')])
  @Get('markets/:id')
  market(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<MarketDetail> {
    return this.boards.detail(principal, id);
  }

  @Authenticated()
  @Get('comparison')
  comparison(@CurrentPrincipal() principal: Principal): Promise<Comparison> {
    return this.boards.compare(principal);
  }

  @Authenticated()
  @Post('search')
  @HttpCode(200)
  search(
    @Body({ schema: scanQuerySchema }) query: ScanQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ScanResult> {
    return this.boards.scan(principal, query);
  }

  @Authenticated()
  @Get('views')
  list(@CurrentPrincipal() principal: Principal): Promise<ViewSummary[]> {
    return this.boards.viewSummaries(principal);
  }

  @Authenticated()
  @Post('views')
  create(
    @Body({ schema: viewBodySchema }) body: ViewBody,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SavedView> {
    return this.views.create(ownerOf(principal), body);
  }

  @Authenticated()
  @Put('views/:id')
  update(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: viewBodySchema }) body: ViewBody,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SavedView> {
    return this.views.update(ownerOf(principal), id, body);
  }

  @Authenticated()
  @Delete('views/:id')
  @HttpCode(204)
  remove(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.views.remove(ownerOf(principal), id);
  }

  @Platform('manage_signals')
  @Get('settings')
  current(): Promise<ScannerSettings> {
    return this.settings.current();
  }

  @Platform('manage_signals')
  @Patch('settings')
  change(
    @Body({ schema: scannerSettingsPatchSchema }) body: ScannerSettingsPatch,
  ): Promise<ScannerSettings> {
    return this.settings.update(body);
  }
}

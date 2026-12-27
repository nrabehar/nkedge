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

import { CurrentPrincipal, Platform } from '@core/auth';
import { ownerOf, type Principal } from '@core/principal';
import {
  createExitSchema,
  createTradeSchema,
  idSchema,
  tradesQuerySchema,
  updateExitSchema,
  updateTradeSchema,
  type CreateExit,
  type CreateTrade,
  type TradesQuery,
  type UpdateExit,
  type UpdateTrade,
} from './journal.schemas';
import type { TradesPage, TradeView } from './journal.types';
import { JournalTrades } from './journal-trades.service';

@ApiTags('journal')
@Platform('use_journal')
@Controller('journal/trades')
export class JournalTradesController {
  constructor(private readonly trades: JournalTrades) {}

  @Get()
  list(
    @Query({ schema: tradesQuerySchema }) query: TradesQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TradesPage> {
    return this.trades.list(ownerOf(principal).owner, query);
  }

  @Get(':id')
  one(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TradeView> {
    return this.trades.one(ownerOf(principal).owner, id);
  }

  @Post()
  create(
    @Body({ schema: createTradeSchema }) body: CreateTrade,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TradeView> {
    return this.trades.create(principal, body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateTradeSchema }) body: UpdateTrade,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TradeView> {
    return this.trades.update(ownerOf(principal).owner, id, body);
  }

  @HttpCode(204)
  @Delete(':id')
  remove(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.trades.remove(ownerOf(principal).owner, id);
  }

  @Post(':id/exits')
  addExit(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: createExitSchema }) body: CreateExit,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TradeView> {
    return this.trades.addExit(ownerOf(principal).owner, id, body);
  }

  @Patch(':id/exits/:exitId')
  updateExit(
    @Param('id', { schema: idSchema }) id: string,
    @Param('exitId', { schema: idSchema }) exitId: string,
    @Body({ schema: updateExitSchema }) body: UpdateExit,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TradeView> {
    return this.trades.updateExit(ownerOf(principal).owner, id, exitId, body);
  }

  @Delete(':id/exits/:exitId')
  removeExit(
    @Param('id', { schema: idSchema }) id: string,
    @Param('exitId', { schema: idSchema }) exitId: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TradeView> {
    return this.trades.removeExit(ownerOf(principal).owner, id, exitId);
  }

  @HttpCode(200)
  @Post(':id/keep-open')
  keepOpen(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TradeView> {
    return this.trades.keepOpen(ownerOf(principal).owner, id);
  }
}

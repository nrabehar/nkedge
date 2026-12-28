import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { CurrentPrincipal, Interactive, Authenticated } from '@core/auth';
import type { Principal } from '@core/principal';
import {
  createChannelSchema,
  renewPushSchema,
  updateChannelSchema,
  type CreateChannel,
  type RenewPush,
  type UpdateChannel,
} from './channel-input';
import { ChannelsService } from './channels.service';
import { explained } from './explained';
import { ownerOf } from './notification-owner';
import {
  idSchema,
  testChannelSchema,
  type TestChannel,
} from './notification.schemas';
import type {
  ChannelOptions,
  ChannelTest,
  ChannelView,
  CreatedChannel,
} from './notification.types';
import {
  TelegramLinks,
  type TelegramChat,
  type TelegramLink,
} from './telegram-links.service';

@ApiTags('notifications')
@Authenticated()
@Interactive()
@Controller('notification-channels')
export class ChannelsController {
  constructor(
    private readonly channels: ChannelsService,
    private readonly links: TelegramLinks,
  ) {}

  @Get()
  list(@CurrentPrincipal() principal: Principal): Promise<ChannelView[]> {
    return this.channels.list(ownerOf(principal));
  }

  @Get('options')
  options(): Promise<ChannelOptions> {
    return this.channels.options();
  }

  @Post('test')
  @HttpCode(200)
  test(
    @Body({ schema: testChannelSchema }) body: TestChannel,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ChannelTest> {
    return explained(this.channels.test(ownerOf(principal), body.input));
  }

  @Post('telegram')
  startTelegram(
    @CurrentPrincipal() principal: Principal,
  ): Promise<TelegramLink> {
    return explained(this.links.start(ownerOf(principal)));
  }

  @Get('telegram/:code')
  async telegramChat(
    @Param('code') code: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<{ chat: TelegramChat | null }> {
    return {
      chat: await explained(this.links.find(ownerOf(principal), code)),
    };
  }

  @Post('push/renew')
  @HttpCode(204)
  renewPush(
    @Body({ schema: renewPushSchema }) body: RenewPush,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.channels.renewPush(ownerOf(principal), body);
  }

  @Post()
  create(
    @Body({ schema: createChannelSchema }) body: CreateChannel,
    @CurrentPrincipal() principal: Principal,
  ): Promise<CreatedChannel> {
    return explained(this.channels.create(ownerOf(principal), body));
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateChannelSchema }) body: UpdateChannel,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ChannelView> {
    return explained(this.channels.update(ownerOf(principal), id, body));
  }

  @Post(':id/test')
  @HttpCode(204)
  testSaved(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return explained(this.channels.testSaved(ownerOf(principal), id));
  }

  @Get(':id/signing-secret')
  async signingSecret(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<{ secret: string }> {
    return {
      secret: await this.channels.signingSecret(ownerOf(principal), id),
    };
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.channels.remove(ownerOf(principal), id);
  }
}

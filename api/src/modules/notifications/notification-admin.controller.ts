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
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { CurrentPrincipal, Platform } from '@core/auth';
import type { Principal } from '@core/principal';
import { explained } from './explained';
import { ownerOf } from './notification-owner';
import {
  notificationSettingsPatchSchema,
  type NotificationSettings,
  type NotificationSettingsPatch,
} from './notification-settings';
import { NotificationSettingsService } from './notification-settings.service';
import {
  saveBotSchema,
  saveMailSchema,
  senderKindSchema,
  type SaveBot,
  type SaveMail,
  type SenderKind,
} from './notification.schemas';
import {
  botInputSchema,
  mailInputSchema,
  SendersService,
  type BotInput,
  type MailInput,
  type SendersView,
} from './senders.service';

@ApiTags('notifications')
@Platform('manage_integrations')
@Controller('notification-admin')
export class NotificationAdminController {
  constructor(
    private readonly settings: NotificationSettingsService,
    private readonly senders: SendersService,
  ) {}

  @Get('settings')
  currentSettings(): Promise<NotificationSettings> {
    return this.settings.current();
  }

  @Patch('settings')
  updateSettings(
    @Body({ schema: notificationSettingsPatchSchema })
    body: NotificationSettingsPatch,
  ): Promise<NotificationSettings> {
    return this.settings.update(body);
  }

  @Get('senders')
  list(): Promise<SendersView> {
    return this.senders.list();
  }

  @Post('senders/email/test')
  @HttpCode(200)
  testMail(
    @Body({ schema: mailInputSchema }) body: MailInput,
    @CurrentPrincipal() principal: Principal,
  ): Promise<{ proof: string }> {
    return explained(this.senders.testMail(ownerOf(principal), body));
  }

  @Put('senders/email')
  @HttpCode(204)
  saveMail(
    @Body({ schema: saveMailSchema }) body: SaveMail,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    const { input, proof, code } = body;
    return explained(
      this.senders.saveMail(ownerOf(principal), input, proof, code),
    );
  }

  @Post('senders/telegram/test')
  @HttpCode(200)
  testBot(
    @Body({ schema: botInputSchema }) body: BotInput,
    @CurrentPrincipal() principal: Principal,
  ): Promise<{ proof: string; username: string }> {
    return explained(this.senders.testBot(ownerOf(principal), body));
  }

  @Put('senders/telegram')
  @HttpCode(204)
  saveBot(
    @Body({ schema: saveBotSchema }) body: SaveBot,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    const { input, username, proof } = body;
    return explained(
      this.senders.saveBot(ownerOf(principal), input, username, proof),
    );
  }

  @Delete('senders/:kind')
  @HttpCode(204)
  remove(
    @Param('kind', { schema: senderKindSchema }) kind: SenderKind,
  ): Promise<void> {
    return this.senders.remove(kind);
  }
}

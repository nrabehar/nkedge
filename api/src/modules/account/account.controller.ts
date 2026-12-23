import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';

import {
  Authenticated,
  CurrentPrincipal,
  Interactive,
  RecentAuth,
} from '@core/auth/access.decorators';
import { ApiTokenService } from '@core/auth/api-token.service';
import { AuditService } from '@core/auth/audit.service';
import type { Principal } from '@core/auth/principal';
import { SessionService } from '@core/auth/session.service';
import {
  passkeyRegisterSchema,
  type PasskeyRegister,
} from '#/auth/auth.schemas';
import {
  DeviceKeysService,
  deviceKeyInputSchema,
  type DeviceKeyInput,
} from '#/auth/device-keys.service';
import { PasskeysService } from '#/auth/passkeys.service';
import { LabelsService } from '#/access/labels.service';
import { UsersService } from '#/auth/users.service';
import {
  idSchema,
  profilePatchSchema,
  renameSchema,
  tokenInputSchema,
  type ProfilePatch,
  type Rename,
  type TokenInput,
} from './account.schemas';
import { AccountService, accountOwner } from './account.service';

@ApiTags('account')
@Authenticated()
@Interactive()
@Controller('account')
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly passkeys: PasskeysService,
    private readonly devices: DeviceKeysService,
    private readonly sessions: SessionService,
    private readonly tokens: ApiTokenService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
    private readonly labels: LabelsService,
  ) {}

  @Get()
  profile(@CurrentPrincipal() principal: Principal) {
    return this.account.profile(accountOwner(principal).id);
  }

  @Patch()
  async rename(
    @Body({ schema: profilePatchSchema }) body: ProfilePatch,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const owner = accountOwner(principal);
    const profile = await this.account.rename(owner.id, body.displayName);
    await this.audit.record({
      action: 'account.profile_updated',
      principal,
      request,
    });
    return profile;
  }

  @Get('identities')
  identities(@CurrentPrincipal() principal: Principal) {
    return this.account.identities(accountOwner(principal).id);
  }

  @RecentAuth()
  @Delete('identities/:id')
  @HttpCode(204)
  async unlink(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.account.unlinkIdentity(accountOwner(principal).id, id);
    await this.audit.record({
      action: 'account.identity_unlinked',
      principal,
      target: { type: 'identity', id },
      request,
    });
  }

  @Get('passkeys')
  passkeyList(@CurrentPrincipal() principal: Principal) {
    return this.account.passkeys(accountOwner(principal).id);
  }

  @RecentAuth()
  @Post('passkeys/options')
  @HttpCode(200)
  passkeyOptions(@CurrentPrincipal() principal: Principal) {
    return this.passkeys.addOptions(accountOwner(principal));
  }

  @RecentAuth()
  @Post('passkeys')
  addPasskey(
    @Body({ schema: passkeyRegisterSchema }) body: PasskeyRegister,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.passkeys.register(
      'add',
      body,
      accountOwner(principal),
      request,
      response,
    );
  }

  @Patch('passkeys/:id')
  @HttpCode(204)
  renamePasskey(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: renameSchema }) body: Rename,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.account.renamePasskey(
      accountOwner(principal).id,
      id,
      body.name,
    );
  }

  @RecentAuth()
  @Delete('passkeys/:id')
  @HttpCode(204)
  async removePasskey(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.account.removePasskey(accountOwner(principal).id, id);
    await this.audit.record({
      action: 'account.passkey_removed',
      principal,
      target: { type: 'passkey', id },
      request,
    });
  }

  @Get('devices')
  deviceList(@CurrentPrincipal() principal: Principal) {
    return this.devices.list(accountOwner(principal).id);
  }

  @RecentAuth()
  @Post('devices')
  async addDevice(
    @Body({ schema: deviceKeyInputSchema }) body: DeviceKeyInput,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const device = await this.devices.register(
      accountOwner(principal).id,
      body,
    );
    await this.audit.record({
      action: 'account.device_added',
      principal,
      target: { type: 'device_key', id: device.id },
      request,
    });
    return device;
  }

  @Patch('devices/:id')
  renameDevice(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: renameSchema }) body: Rename,
    @CurrentPrincipal() principal: Principal,
  ) {
    return this.devices.rename(accountOwner(principal).id, id, body.name);
  }

  @Delete('devices/:id')
  @HttpCode(204)
  async removeDevice(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.devices.remove(accountOwner(principal).id, id);
    await this.audit.record({
      action: 'account.device_removed',
      principal,
      target: { type: 'device_key', id },
      request,
    });
  }

  @Get('sessions')
  sessionList(@CurrentPrincipal() principal: Principal) {
    return this.account.sessions(accountOwner(principal));
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  async endSession(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    const owner = accountOwner(principal);
    await this.account.ownsSession(owner.id, id);
    await this.sessions.revoke(id, 'revoked_by_user');
    await this.audit.record({
      action: 'account.session_revoked',
      principal,
      target: { type: 'session', id },
      request,
    });
  }

  @Post('sessions/revoke-others')
  @HttpCode(200)
  async endOtherSessions(
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const owner = accountOwner(principal);
    const revoked = await this.sessions.revokeAll(
      owner.id,
      'revoked_by_user',
      owner.sessionId,
    );
    await this.audit.record({
      action: 'account.sessions_revoked',
      principal,
      request,
      details: { revoked },
    });
    return { revoked };
  }

  @Get('tokens')
  tokenList(@CurrentPrincipal() principal: Principal) {
    return this.tokens.list({ userId: accountOwner(principal).id });
  }

  @RecentAuth()
  @Post('tokens')
  async createToken(
    @Body({ schema: tokenInputSchema }) body: TokenInput,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const owner = accountOwner(principal);
    const created = await this.tokens.create(
      { userId: owner.id },
      body,
      owner.id,
    );
    await this.audit.record({
      action: 'account.token_created',
      principal,
      target: { type: 'api_token', id: created.view.id },
      request,
      details: { scopes: created.view.scopes },
    });
    return created;
  }

  @Delete('tokens/:id')
  @HttpCode(204)
  async revokeToken(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.tokens.revoke({ userId: accountOwner(principal).id }, id);
    await this.audit.record({
      action: 'account.token_revoked',
      principal,
      target: { type: 'api_token', id },
      request,
    });
  }

  @Get('access')
  access(@CurrentPrincipal() principal: Principal) {
    return this.account.access(accountOwner(principal));
  }

  @Get('activity')
  async activity(@CurrentPrincipal() principal: Principal) {
    return this.labels.audit(
      await this.account.activity(accountOwner(principal).id),
      false,
    );
  }

  @Get('export')
  @Header('Content-Disposition', 'attachment; filename="nkedge-account.json"')
  async export(
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const data = await this.account.export(accountOwner(principal));
    await this.audit.record({ action: 'account.exported', principal, request });
    return data;
  }

  @RecentAuth()
  @Delete()
  @HttpCode(204)
  async remove(
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const owner = accountOwner(principal);
    await this.users.remove(owner.id);
    this.sessions.endBrowser(response);
    await this.audit.record({
      action: 'account.deleted',
      actor: { actorType: 'user', actorId: owner.id },
      target: { type: 'user', id: owner.id },
      request,
    });
  }
}

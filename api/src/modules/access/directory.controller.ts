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
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import {
  Allow,
  Authenticated,
  CurrentPrincipal,
  Platform,
  RecentAuth,
  fromParam,
} from '@core/auth/access.decorators';
import { ApiTokenService } from '@core/auth/api-token.service';
import { AuditService } from '@core/auth/audit.service';
import type { Principal } from '@core/auth/principal';
import { tokenInputSchema, type TokenInput } from '#/account/account.schemas';
import {
  groupPatchSchema,
  groupSchema,
  idSchema,
  serviceAccountPatchSchema,
  serviceAccountSchema,
  suspendSchema,
  userQuerySchema,
  type GroupBody,
  type GroupPatch,
  type ServiceAccountBody,
  type ServiceAccountPatch,
  type SuspendBody,
  type UserQuery,
} from './access.schemas';
import { DirectoryService } from './directory.service';

@ApiTags('admin')
@Controller('admin')
export class DirectoryController {
  constructor(
    private readonly directory: DirectoryService,
    private readonly tokens: ApiTokenService,
    private readonly audit: AuditService,
  ) {}

  @Platform('manage_users')
  @Get('users')
  users(@Query({ schema: userQuerySchema }) query: UserQuery) {
    return this.directory.listUsers(query);
  }

  @Allow(['user', 'view', fromParam('id')])
  @Get('users/:id')
  user(@Param('id', { schema: idSchema }) id: string) {
    return this.directory.userDetail(id);
  }

  @Allow(['user', 'administer', fromParam('id')])
  @RecentAuth()
  @Post('users/:id/suspend')
  @HttpCode(204)
  async suspend(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: suspendSchema }) body: SuspendBody,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.directory.suspend(id, body.reason);
    await this.audit.record({
      action: 'admin.user_suspended',
      principal,
      target: { type: 'user', id },
      request,
      details: { reason: body.reason },
    });
  }

  @Allow(['user', 'administer', fromParam('id')])
  @RecentAuth()
  @Post('users/:id/reactivate')
  @HttpCode(204)
  async reactivate(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.directory.reactivate(id);
    await this.audit.record({
      action: 'admin.user_reactivated',
      principal,
      target: { type: 'user', id },
      request,
    });
  }

  @Allow(['user', 'administer', fromParam('id')])
  @Post('users/:id/sign-out')
  @HttpCode(200)
  async signOut(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const revoked = await this.directory.signOut(id);
    await this.audit.record({
      action: 'admin.user_signed_out',
      principal,
      target: { type: 'user', id },
      request,
      details: { revoked },
    });
    return { revoked };
  }

  @Allow(['user', 'administer', fromParam('id')])
  @Delete('users/:id/tokens/:tokenId')
  @HttpCode(204)
  async revokeUserToken(
    @Param('id', { schema: idSchema }) id: string,
    @Param('tokenId', { schema: idSchema }) tokenId: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.directory.revokeUserToken(id, tokenId);
    await this.audit.record({
      action: 'admin.token_revoked',
      principal,
      target: { type: 'api_token', id: tokenId },
      request,
      details: { user: id },
    });
  }

  @Allow(['user', 'administer', fromParam('id')])
  @RecentAuth()
  @Delete('users/:id')
  @HttpCode(204)
  async removeUser(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.directory.removeUser(id);
    await this.audit.record({
      action: 'admin.user_deleted',
      principal,
      target: { type: 'user', id },
      request,
    });
  }

  @Authenticated()
  @Get('groups')
  groups(@CurrentPrincipal() principal: Principal) {
    return this.directory.groups(principal);
  }

  @Platform('manage_access')
  @Post('groups')
  async createGroup(
    @Body({ schema: groupSchema }) body: GroupBody,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const group = await this.directory.createGroup(body);
    await this.audit.record({
      action: 'admin.group_created',
      principal,
      target: { type: 'group', id: group.id },
      request,
    });
    return group;
  }

  @Allow(['group', 'manage', fromParam('id')])
  @Patch('groups/:id')
  updateGroup(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: groupPatchSchema }) body: GroupPatch,
  ) {
    return this.directory.updateGroup(id, body);
  }

  @Allow(['group', 'manage', fromParam('id')])
  @RecentAuth()
  @Delete('groups/:id')
  @HttpCode(204)
  async removeGroup(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.directory.removeGroup(id);
    await this.audit.record({
      action: 'admin.group_deleted',
      principal,
      target: { type: 'group', id },
      request,
    });
  }

  @Authenticated()
  @Get('service-accounts')
  serviceAccounts(@CurrentPrincipal() principal: Principal) {
    return this.directory.serviceAccounts(principal);
  }

  @Platform('manage_integrations')
  @Post('service-accounts')
  async createServiceAccount(
    @Body({ schema: serviceAccountSchema }) body: ServiceAccountBody,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const account = await this.directory.createServiceAccount(principal, body);
    await this.audit.record({
      action: 'admin.service_account_created',
      principal,
      target: { type: 'service_account', id: account.id },
      request,
    });
    return account;
  }

  @Allow(['service_account', 'manage', fromParam('id')])
  @Patch('service-accounts/:id')
  async updateServiceAccount(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: serviceAccountPatchSchema }) body: ServiceAccountPatch,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const account = await this.directory.updateServiceAccount(id, body);
    await this.audit.record({
      action: 'admin.service_account_updated',
      principal,
      target: { type: 'service_account', id },
      request,
      details: body,
    });
    return account;
  }

  @Allow(['service_account', 'manage', fromParam('id')])
  @RecentAuth()
  @Delete('service-accounts/:id')
  @HttpCode(204)
  async removeServiceAccount(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.directory.removeServiceAccount(id);
    await this.audit.record({
      action: 'admin.service_account_deleted',
      principal,
      target: { type: 'service_account', id },
      request,
    });
  }

  @Allow(['service_account', 'view', fromParam('id')])
  @Get('service-accounts/:id/tokens')
  async serviceTokens(@Param('id', { schema: idSchema }) id: string) {
    await this.directory.serviceAccountExists(id);
    return this.tokens.list({ serviceAccountId: id });
  }

  @Allow(['service_account', 'manage', fromParam('id')])
  @RecentAuth()
  @Post('service-accounts/:id/tokens')
  async createServiceToken(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: tokenInputSchema }) body: TokenInput,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    await this.directory.serviceAccountExists(id);
    const created = await this.tokens.create(
      { serviceAccountId: id },
      body,
      principal.type === 'user' ? principal.id : null,
    );
    await this.audit.record({
      action: 'admin.token_created',
      principal,
      target: { type: 'api_token', id: created.view.id },
      request,
      details: { serviceAccount: id, scopes: created.view.scopes },
    });
    return created;
  }

  @Allow(['service_account', 'manage', fromParam('id')])
  @Delete('service-accounts/:id/tokens/:tokenId')
  @HttpCode(204)
  async revokeServiceToken(
    @Param('id', { schema: idSchema }) id: string,
    @Param('tokenId', { schema: idSchema }) tokenId: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.tokens.revoke({ serviceAccountId: id }, tokenId);
    await this.audit.record({
      action: 'admin.token_revoked',
      principal,
      target: { type: 'api_token', id: tokenId },
      request,
      details: { serviceAccount: id },
    });
  }
}

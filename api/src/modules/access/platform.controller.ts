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
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import {
  CurrentPrincipal,
  Platform,
  RecentAuth,
} from '@core/auth/access.decorators';
import {
  authSettingsPatchSchema,
  type AuthSettingsPatch,
} from '@core/auth/auth-settings';
import { AuditService } from '@core/auth/audit.service';
import { AuthSettingsService } from '@core/auth/auth-settings.service';
import type { Principal } from '@core/auth/principal';
import { PrismaService } from '@core/database/prisma.service';
import {
  IdentityProvidersService,
  providerInputSchema,
  providerPatchSchema,
  type ProviderInput,
  type ProviderPatch,
} from '#/auth/identity-providers.service';
import {
  InvitationsService,
  invitationInputSchema,
  type InvitationInput,
} from '#/auth/invitations.service';
import {
  NativeClientsService,
  clientInputSchema,
  clientPatchSchema,
  type ClientInput,
  type ClientPatch,
} from '#/auth/native-clients.service';
import { auditQuerySchema, idSchema, type AuditQuery } from './access.schemas';
import { LabelsService } from './labels.service';

@ApiTags('admin')
@Controller('admin')
export class PlatformController {
  constructor(
    private readonly providers: IdentityProvidersService,
    private readonly clients: NativeClientsService,
    private readonly invitations: InvitationsService,
    private readonly settings: AuthSettingsService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly labels: LabelsService,
  ) {}

  @Platform('administer_platform')
  @Get('identity-providers')
  providerList() {
    return this.providers.list();
  }

  @Platform('administer_platform')
  @Get('identity-providers/presets')
  presets() {
    return this.providers.presets();
  }

  @Platform('administer_platform')
  @RecentAuth()
  @Post('identity-providers')
  async createProvider(
    @Body({ schema: providerInputSchema }) body: ProviderInput,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const provider = await this.providers.create(body);
    await this.audit.record({
      action: 'admin.identity_provider_created',
      principal,
      target: { type: 'identity_provider', id: provider.id },
      request,
      details: { slug: provider.slug },
    });
    return provider;
  }

  @Platform('administer_platform')
  @RecentAuth()
  @Patch('identity-providers/:id')
  async updateProvider(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: providerPatchSchema }) body: ProviderPatch,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const provider = await this.providers.update(id, body);
    await this.audit.record({
      action: 'admin.identity_provider_updated',
      principal,
      target: { type: 'identity_provider', id },
      request,
      details: { fields: Object.keys(body) },
    });
    return provider;
  }

  @Platform('administer_platform')
  @RecentAuth()
  @Delete('identity-providers/:id')
  @HttpCode(204)
  async removeProvider(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.providers.remove(id);
    await this.audit.record({
      action: 'admin.identity_provider_deleted',
      principal,
      target: { type: 'identity_provider', id },
      request,
    });
  }

  @Platform('administer_platform')
  @Post('identity-providers/:id/test')
  @HttpCode(200)
  testProvider(@Param('id', { schema: idSchema }) id: string) {
    return this.providers.test(id);
  }

  @Platform('administer_platform')
  @Get('clients')
  clientList() {
    return this.clients.list();
  }

  @Platform('administer_platform')
  @RecentAuth()
  @Post('clients')
  async createClient(
    @Body({ schema: clientInputSchema }) body: ClientInput,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const row = await this.clients.create(body);
    await this.audit.record({
      action: 'admin.client_created',
      principal,
      target: { type: 'native_client', id: row.id },
      request,
    });
    return row;
  }

  @Platform('administer_platform')
  @RecentAuth()
  @Patch('clients/:id')
  async updateClient(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: clientPatchSchema }) body: ClientPatch,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const row = await this.clients.update(id, body);
    await this.audit.record({
      action: 'admin.client_updated',
      principal,
      target: { type: 'native_client', id },
      request,
      details: { fields: Object.keys(body) },
    });
    return row;
  }

  @Platform('administer_platform')
  @RecentAuth()
  @Delete('clients/:id')
  @HttpCode(204)
  async removeClient(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.clients.remove(id);
    await this.audit.record({
      action: 'admin.client_deleted',
      principal,
      target: { type: 'native_client', id },
      request,
    });
  }

  @Platform('manage_access')
  @Get('invitations')
  invitationList() {
    return this.invitations.list();
  }

  @Platform('manage_access')
  @RecentAuth()
  @Post('invitations')
  async createInvitation(
    @Body({ schema: invitationInputSchema }) body: InvitationInput,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const created = await this.invitations.create(principal, body);
    await this.audit.record({
      action: 'admin.invitation_created',
      principal,
      target: { type: 'invitation', id: created.invitation.id },
      request,
      details: {
        grants: created.invitation.grants,
        email: created.invitation.email,
      },
    });
    return created;
  }

  @Platform('manage_access')
  @Delete('invitations/:id')
  @HttpCode(204)
  async revokeInvitation(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    await this.invitations.revoke(id);
    await this.audit.record({
      action: 'admin.invitation_revoked',
      principal,
      target: { type: 'invitation', id },
      request,
    });
  }

  @Platform('administer_platform')
  @Get('auth-settings')
  authSettings() {
    return this.settings.get();
  }

  @Platform('administer_platform')
  @RecentAuth()
  @Put('auth-settings')
  async updateAuthSettings(
    @Body({ schema: authSettingsPatchSchema }) body: AuthSettingsPatch,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    const value = await this.settings.update(
      body,
      principal.type === 'user' ? principal.id : null,
    );
    await this.audit.record({
      action: 'admin.auth_settings_updated',
      principal,
      request,
      details: body,
    });
    return value;
  }

  @Platform('view_audit')
  @Get('audit')
  async auditEvents(@Query({ schema: auditQuerySchema }) query: AuditQuery) {
    const rows = await this.prisma.auditEvent.findMany({
      where: {
        actorType: query.actorType,
        actorId: query.actorId,
        action: query.action ? { startsWith: query.action } : undefined,
        outcome: query.outcome,
        targetType: query.targetType,
        targetId: query.targetId,
        ...(query.before ? { at: { lt: query.before } } : {}),
      },
      orderBy: { at: 'desc' },
      take: query.limit,
    });
    return this.labels.audit(rows, true);
  }
}

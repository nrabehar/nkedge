import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import {
  Authenticated,
  CurrentPrincipal,
  Platform,
  RecentAuth,
} from '@core/auth/access.decorators';
import type { Principal } from '@core/auth/principal';
import { AuthzService } from '@core/authz/authz.service';
import { PLATFORM_ID } from '@core/authz/nkedge-model';
import {
  canSchema,
  checkSchema,
  expandQuerySchema,
  objectSearchSchema,
  objectTypeSchema,
  relationshipQuerySchema,
  relationshipSchema,
  subjectParamsSchema,
  type CanBody,
  type CheckBody,
  type ExpandQuery,
  type ObjectSearch,
  type RelationshipBody,
  type RelationshipQuery,
} from './access.schemas';
import { AccessService } from './access.service';

@ApiTags('access')
@Controller('access')
export class AccessController {
  constructor(
    private readonly access: AccessService,
    private readonly authz: AuthzService,
  ) {}

  @Authenticated()
  @Get('model')
  model() {
    return this.authz.modelView();
  }

  @Authenticated()
  @Get('relationships')
  relationships(
    @Query({ schema: relationshipQuerySchema }) query: RelationshipQuery,
    @CurrentPrincipal() principal: Principal,
  ) {
    return this.access.list(principal, query);
  }

  @Authenticated()
  @RecentAuth()
  @Post('relationships')
  grant(
    @Body({ schema: relationshipSchema }) body: RelationshipBody,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ) {
    return this.access.grant(principal, body, request);
  }

  @Authenticated()
  @RecentAuth()
  @Post('relationships/revoke')
  @HttpCode(204)
  revoke(
    @Body({ schema: relationshipSchema }) body: RelationshipBody,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<void> {
    return this.access.revoke(principal, body, request);
  }

  @Authenticated()
  @Get('objects/:type')
  objects(
    @Param('type', { schema: objectTypeSchema }) type: string,
    @Query({ schema: objectSearchSchema }) query: ObjectSearch,
    @CurrentPrincipal() principal: Principal,
  ) {
    return this.access.objects(principal, type, query.q);
  }

  @Authenticated()
  @Post('can')
  @HttpCode(200)
  async can(
    @Body({ schema: canSchema }) body: CanBody,
    @CurrentPrincipal() principal: Principal,
  ) {
    return { results: await this.access.can(principal, body.checks) };
  }

  @Platform('view_audit')
  @Post('explain')
  @HttpCode(200)
  explain(@Body({ schema: checkSchema }) body: CheckBody) {
    return this.authz.explain(
      { type: body.subjectType, id: body.subjectId },
      body.objectType,
      body.objectId,
      body.permission,
    );
  }

  @Platform('view_audit')
  @Get('expand')
  expand(@Query({ schema: expandQuerySchema }) query: ExpandQuery) {
    return this.authz.expand(
      query.objectType,
      query.objectId,
      query.permission,
    );
  }

  @Platform('view_audit')
  @Get('subjects/:type/:id/permissions')
  async subjectPermissions(
    @Param({ schema: subjectParamsSchema }) params: {
      type: string;
      id: string;
    },
  ) {
    const permissions = [
      ...this.authz.definition('platform').permissions.keys(),
    ];
    const allowed = new Set<string>();
    for (const permission of permissions) {
      const result = await this.authz.subjectFilter(
        params,
        'platform',
        [PLATFORM_ID],
        permission,
      );
      if (result.size > 0) allowed.add(permission);
    }
    return {
      permissions: permissions.filter((permission) => allowed.has(permission)),
    };
  }
}

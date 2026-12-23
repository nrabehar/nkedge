import { Global, Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';

import { ApiTokenService } from './api-token.service';
import { AuditService } from './audit.service';
import { AuthMaintenance } from './auth-maintenance.service';
import { AuthSettingsService } from './auth-settings.service';
import { PrincipalResolver } from './principal-resolver.service';
import { RouteAccessCheck } from './route-access-check.service';
import { SessionService } from './session.service';

@Global()
@Module({
  imports: [DiscoveryModule],
  providers: [
    AuditService,
    AuthSettingsService,
    SessionService,
    ApiTokenService,
    PrincipalResolver,
    RouteAccessCheck,
    AuthMaintenance,
  ],
  exports: [
    AuditService,
    AuthSettingsService,
    SessionService,
    ApiTokenService,
    PrincipalResolver,
  ],
})
export class AuthCoreModule {}

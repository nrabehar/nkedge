import { Module } from '@nestjs/common';

import { ConfigModule } from '$config/config.module';
import { AuthzModule } from '@core/authz';
import { DatabaseModule } from '@core/database';
import { AlertAccess } from './alert-access.service';

@Module({
  imports: [ConfigModule, DatabaseModule, AuthzModule],
  providers: [AlertAccess],
  exports: [AlertAccess],
})
export class AlertsCoreModule {}

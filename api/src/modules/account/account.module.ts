import { Module } from '@nestjs/common';

import { AccessModule } from '#/access/access.module';
import { AuthModule } from '#/auth/auth.module';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';

@Module({
  imports: [AuthModule, AccessModule],
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}

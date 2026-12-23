import { Module } from '@nestjs/common';

import { AuthModule } from '#/auth/auth.module';
import { AccessController } from './access.controller';
import { AccessService } from './access.service';
import { DirectoryController } from './directory.controller';
import { DirectoryService } from './directory.service';
import { LabelsService } from './labels.service';
import { PlatformController } from './platform.controller';

@Module({
  imports: [AuthModule],
  controllers: [AccessController, DirectoryController, PlatformController],
  providers: [AccessService, DirectoryService, LabelsService],
  exports: [LabelsService],
})
export class AccessModule {}

import { Module } from '@nestjs/common';

import { AiModule } from '#/ai';
import { AiAdminController } from './ai-admin.controller';

@Module({
  imports: [AiModule],
  controllers: [AiAdminController],
})
export class AiAdminModule {}

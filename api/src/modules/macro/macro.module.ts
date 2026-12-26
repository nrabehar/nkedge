import { Module } from '@nestjs/common';

import { MacroDataModule } from '#/macro-data';
import { MacroAdminController } from './macro-admin.controller';
import { MacroAdminService } from './macro-admin.service';
import { MacroController } from './macro.controller';
import { MacroReadsService } from './macro-reads.service';

@Module({
  imports: [MacroDataModule],
  controllers: [MacroController, MacroAdminController],
  providers: [MacroAdminService, MacroReadsService],
})
export class MacroModule {}

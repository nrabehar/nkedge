import { Module } from '@nestjs/common';

import { MacroBiasModule } from '#/macro-bias';
import { MacroDataModule } from '#/macro-data';
import { BiasAdminController } from './bias-admin.controller';
import { BiasController } from './bias.controller';
import { MacroAdminController } from './macro-admin.controller';
import { MacroAdminService } from './macro-admin.service';
import { MacroController } from './macro.controller';
import { MacroReadsService } from './macro-reads.service';

@Module({
  imports: [MacroDataModule, MacroBiasModule],
  controllers: [
    MacroController,
    MacroAdminController,
    BiasController,
    BiasAdminController,
  ],
  providers: [MacroAdminService, MacroReadsService],
})
export class MacroModule {}

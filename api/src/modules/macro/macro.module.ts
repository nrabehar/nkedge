import { Module } from '@nestjs/common';

import { AiModule } from '#/ai';
import { MacroBiasModule } from '#/macro-bias';
import { MacroDataModule } from '#/macro-data';
import { MacroRetentionModule } from '#/macro-retention';
import { AiAdminController } from './ai-admin.controller';
import { BiasAdminController } from './bias-admin.controller';
import { BiasController } from './bias.controller';
import { MacroAdminController } from './macro-admin.controller';
import { MacroAdminService } from './macro-admin.service';
import { MacroController } from './macro.controller';
import { MacroReadsService } from './macro-reads.service';

@Module({
  imports: [MacroDataModule, MacroBiasModule, MacroRetentionModule, AiModule],
  controllers: [
    MacroController,
    MacroAdminController,
    BiasController,
    BiasAdminController,
    AiAdminController,
  ],
  providers: [MacroAdminService, MacroReadsService],
})
export class MacroModule {}

import { Module } from '@nestjs/common';

import { DatabaseModule } from '@core/database';
import { MacroDataModule } from '#/macro-data';
import { MacroRetention } from './macro-retention.service';
import { MacroStorage } from './macro-storage.service';

@Module({
  imports: [DatabaseModule, MacroDataModule],
  providers: [MacroRetention, MacroStorage],
  exports: [MacroRetention, MacroStorage],
})
export class MacroRetentionModule {}

import { Module } from '@nestjs/common';

import { AiModule } from '#/ai';
import { ToneService } from './tone.service';

@Module({
  imports: [AiModule],
  providers: [ToneService],
  exports: [ToneService],
})
export class MacroToneModule {}

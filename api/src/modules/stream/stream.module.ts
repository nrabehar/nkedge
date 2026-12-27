import { Module } from '@nestjs/common';

import { BarStreamService } from './bar-stream.service';
import { QuoteStreamModule } from './quote-stream.module';
import { StreamController } from './stream.controller';

@Module({
  imports: [QuoteStreamModule],
  controllers: [StreamController],
  providers: [BarStreamService],
})
export class StreamModule {}

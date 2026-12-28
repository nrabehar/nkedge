import { Module, type DynamicModule } from '@nestjs/common';

import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { DatabaseModule, PrismaService } from '@core/database';
import { Heartbeat } from './heartbeat.service';

@Module({})
export class HeartbeatModule {
  static of(name: string): DynamicModule {
    return {
      module: HeartbeatModule,
      imports: [ConfigModule, DatabaseModule],
      providers: [
        {
          provide: Heartbeat,
          inject: [PrismaService, ConfigService],
          useFactory: (prisma: PrismaService, config: ConfigService) =>
            new Heartbeat(name, prisma, config),
        },
      ],
    };
  }
}

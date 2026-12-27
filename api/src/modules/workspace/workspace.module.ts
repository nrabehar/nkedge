import { Module } from '@nestjs/common';

import { WorkspaceSettingsService } from './workspace-settings.service';
import { WorkspaceController } from './workspace.controller';
import { WorkspaceService } from './workspace.service';

@Module({
  controllers: [WorkspaceController],
  providers: [WorkspaceService, WorkspaceSettingsService],
})
export class WorkspaceModule {}

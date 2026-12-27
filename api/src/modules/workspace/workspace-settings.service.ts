import { Injectable } from '@nestjs/common';

import { badRequest } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import {
  mergeWorkspaceSettings,
  readWorkspaceSettings,
  type WorkspaceSettings,
  type WorkspaceSettingsPatch,
} from './workspace-settings';

const SETTINGS_ID = 1;

@Injectable()
export class WorkspaceSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async current(): Promise<WorkspaceSettings> {
    const row = await this.prisma.workspaceSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readWorkspaceSettings(row?.values);
  }

  async update(patch: WorkspaceSettingsPatch): Promise<WorkspaceSettings> {
    const merged = mergeWorkspaceSettings(await this.current(), patch);
    if (typeof merged === 'string') throw badRequest(merged);
    await this.prisma.workspaceSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, values: merged },
      update: { values: merged },
    });
    return merged;
  }
}

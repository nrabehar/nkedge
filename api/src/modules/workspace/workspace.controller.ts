import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import {
  Authenticated,
  CurrentPrincipal,
  Interactive,
  Platform,
} from '@core/auth';
import { ownerOf, type Principal } from '@core/principal';
import { conflict } from '@common/errors/api.errors';
import {
  workspaceSettingsPatchSchema,
  type WorkspaceSettings,
  type WorkspaceSettingsPatch,
} from './workspace-settings';
import { WorkspaceSettingsService } from './workspace-settings.service';
import {
  accountQuerySchema,
  documentKeySchema,
  restoreSchema,
  revisionSchema,
  saveDocumentSchema,
  type AccountQuery,
  type Restore,
  type SaveDocument,
} from './workspace.schemas';
import { WorkspaceService } from './workspace.service';
import type {
  DocumentView,
  SaveResult,
  VersionSummary,
  WorkspaceView,
} from './workspace.types';

const assertAccount = (principal: Principal, expected?: string): void => {
  if (expected !== undefined && expected !== ownerOf(principal).owner) {
    throw conflict('workspace_other_account');
  }
};

@ApiTags('workspace')
@Authenticated()
@Interactive()
@Controller('workspace')
export class WorkspaceController {
  constructor(
    private readonly workspace: WorkspaceService,
    private readonly settings: WorkspaceSettingsService,
  ) {}

  @Get()
  overview(
    @CurrentPrincipal() principal: Principal,
    @Query({ schema: accountQuerySchema }) { account }: AccountQuery,
  ): Promise<WorkspaceView> {
    assertAccount(principal, account);
    return this.workspace.overview(principal);
  }

  @Platform('administer_platform')
  @Get('settings')
  currentSettings(): Promise<WorkspaceSettings> {
    return this.settings.current();
  }

  @Platform('administer_platform')
  @Patch('settings')
  updateSettings(
    @Body({ schema: workspaceSettingsPatchSchema })
    body: WorkspaceSettingsPatch,
  ): Promise<WorkspaceSettings> {
    return this.settings.update(body);
  }

  @Get('documents/:key')
  document(
    @Param('key', { schema: documentKeySchema }) key: string,
    @CurrentPrincipal() principal: Principal,
    @Query({ schema: accountQuerySchema }) { account }: AccountQuery,
  ): Promise<DocumentView> {
    assertAccount(principal, account);
    return this.workspace.document(principal, key);
  }

  @Put('documents/:key')
  async save(
    @Param('key', { schema: documentKeySchema }) key: string,
    @Body({ schema: saveDocumentSchema }) body: SaveDocument,
    @CurrentPrincipal() principal: Principal,
    @Query({ schema: accountQuerySchema }) { account }: AccountQuery,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SaveResult> {
    assertAccount(principal, account);
    const result = await this.workspace.save(principal, key, body);
    if (result.outcome === 'conflict') response.status(HttpStatus.CONFLICT);
    return result;
  }

  @Get('documents/:key/versions')
  versions(
    @Param('key', { schema: documentKeySchema }) key: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VersionSummary[]> {
    return this.workspace.versions(principal, key);
  }

  @Post('documents/:key/versions/:revision/restore')
  restore(
    @Param('key', { schema: documentKeySchema }) key: string,
    @Param('revision', { schema: revisionSchema }) revision: number,
    @Body({ schema: restoreSchema }) body: Restore,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentView> {
    return this.workspace.restore(principal, key, revision, body.device);
  }
}

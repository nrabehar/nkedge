import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';

import { badRequest } from '@common/errors/api.errors';
import { Platform } from '@core/auth';
import {
  AiCallError,
  AiPool,
  AiProvidersService,
  AiSettingsService,
  aiSettingsPatchSchema,
  createProviderSchema,
  modelsRequestSchema,
  updateProviderSchema,
  type AiSettings,
  type AiSettingsPatch,
  type CallView,
  type CreateProvider,
  type ModelsRequest,
  type ProviderView,
  type PurposeUsage,
  type UpdateProvider,
} from '#/ai';

const idParamSchema = z.uuid();

const callsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).default(100),
  purpose: z.string().trim().min(1).max(60).optional(),
});
type CallsQuery = z.infer<typeof callsQuerySchema>;

@ApiTags('ai')
@Platform('manage_ai')
@Controller('ai/admin')
export class AiAdminController {
  constructor(
    private readonly providers: AiProvidersService,
    private readonly pool: AiPool,
    private readonly settings: AiSettingsService,
  ) {}

  @Get('providers')
  list(): Promise<ProviderView[]> {
    return this.providers.list();
  }

  @Post('providers')
  async create(
    @Body({ schema: createProviderSchema }) body: CreateProvider,
  ): Promise<{ id: string }> {
    return { id: await this.providers.create(body) };
  }

  @Patch('providers/:id')
  @HttpCode(204)
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateProviderSchema }) body: UpdateProvider,
  ): Promise<void> {
    return this.providers.update(id, body);
  }

  @Delete('providers/:id')
  @HttpCode(204)
  remove(@Param('id', { schema: idParamSchema }) id: string): Promise<void> {
    return this.providers.remove(id);
  }

  @Post('providers/:id/test')
  async test(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<{ ok: true; model: string }> {
    try {
      const completion = await this.pool.test(id);
      return { ok: true, model: completion.model };
    } catch (error) {
      if (error instanceof AiCallError) {
        throw badRequest('ai_provider_failed', error.message);
      }
      throw error;
    }
  }

  @Get('calls')
  calls(
    @Query({ schema: callsQuerySchema }) query: CallsQuery,
  ): Promise<CallView[]> {
    return this.providers.calls(query.limit, query.purpose);
  }

  @Post('models')
  @HttpCode(200)
  async models(
    @Body({ schema: modelsRequestSchema }) body: ModelsRequest,
  ): Promise<{ models: string[] }> {
    try {
      return { models: await this.providers.models(body) };
    } catch (error) {
      if (error instanceof AiCallError) {
        throw badRequest('ai_provider_failed', error.message);
      }
      throw error;
    }
  }

  @Get('settings')
  currentSettings(): Promise<AiSettings> {
    return this.settings.current();
  }

  @Patch('settings')
  updateSettings(
    @Body({ schema: aiSettingsPatchSchema }) body: AiSettingsPatch,
  ): Promise<AiSettings> {
    return this.settings.update(body);
  }

  @Get('purposes')
  purposes(): Promise<PurposeUsage[]> {
    return this.providers.purposes();
  }
}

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
  probeRequestSchema,
  updateProviderSchema,
  type AiSettings,
  type AiSettingsPatch,
  type CallView,
  type CreateProvider,
  type ModelsRequest,
  type ProbeRequest,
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

const explained = async <T>(work: Promise<T>): Promise<T> => {
  try {
    return await work;
  } catch (error) {
    if (error instanceof AiCallError)
      throw badRequest('ai_provider_failed', error.message);
    throw error;
  }
};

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
    return { id: await explained(this.providers.create(body)) };
  }

  @Patch('providers/:id')
  @HttpCode(204)
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateProviderSchema }) body: UpdateProvider,
  ): Promise<void> {
    return explained(this.providers.update(id, body));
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
    const completion = await explained(this.pool.test(id));
    return { ok: true, model: completion.model };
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
    return { models: await explained(this.providers.models(body)) };
  }

  @Post('probe')
  @HttpCode(200)
  async probe(
    @Body({ schema: probeRequestSchema }) body: ProbeRequest,
  ): Promise<{ ok: true }> {
    await explained(this.providers.probe(body));
    return { ok: true };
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

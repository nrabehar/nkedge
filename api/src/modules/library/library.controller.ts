import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import {
  createEntrySchema,
  idSchema,
  importEntriesSchema,
  listQuerySchema,
  updateEntrySchema,
  type CreateEntry,
  type ImportEntries,
  type ListQuery,
  type UpdateEntry,
} from './library.schemas';
import { LibraryService } from './library.service';
import type { ImportResult, LibraryEntryView } from './library.types';

@ApiTags('library')
@Controller()
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get('library')
  published(
    @Query({ schema: listQuerySchema }) query: ListQuery,
  ): Promise<LibraryEntryView[]> {
    return this.library.published(query);
  }

  @Get('admin/library')
  all(
    @Query({ schema: listQuerySchema }) query: ListQuery,
  ): Promise<LibraryEntryView[]> {
    return this.library.all(query);
  }

  @Post('admin/library')
  create(
    @Body({ schema: createEntrySchema }) body: CreateEntry,
  ): Promise<LibraryEntryView> {
    return this.library.create(body);
  }

  @Put('admin/library')
  import(
    @Body({ schema: importEntriesSchema }) body: ImportEntries,
  ): Promise<ImportResult> {
    return this.library.import(body);
  }

  @Patch('admin/library/:id')
  update(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateEntrySchema }) body: UpdateEntry,
  ): Promise<LibraryEntryView> {
    return this.library.update(id, body);
  }

  @Delete('admin/library/:id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: string): Promise<void> {
    return this.library.remove(id);
  }
}

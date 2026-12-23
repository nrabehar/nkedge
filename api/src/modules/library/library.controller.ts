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
import type {
  ImportResult,
  LibraryCatalogView,
  LibraryEntryView,
} from './library.types';
import {
  Allow,
  Authenticated,
  CurrentPrincipal,
  fromParam,
} from '@core/auth/access.decorators';
import type { Principal } from '@core/auth/principal';

@ApiTags('library')
@Controller()
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Authenticated()
  @Get('library')
  catalog(
    @CurrentPrincipal() principal: Principal,
  ): Promise<LibraryCatalogView> {
    return this.library.catalog(principal);
  }

  @Authenticated()
  @Get('admin/library')
  all(
    @Query({ schema: listQuerySchema }) query: ListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<LibraryEntryView[]> {
    return this.library.all(query, principal);
  }

  @Authenticated()
  @Post('admin/library')
  create(
    @Body({ schema: createEntrySchema }) body: CreateEntry,
    @CurrentPrincipal() principal: Principal,
  ): Promise<LibraryEntryView> {
    return this.library.create(body, principal);
  }

  @Authenticated()
  @Put('admin/library')
  import(
    @Body({ schema: importEntriesSchema }) body: ImportEntries,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ImportResult> {
    return this.library.import(body, principal);
  }

  @Allow(['library_entry', 'edit', fromParam('id')])
  @Patch('admin/library/:id')
  update(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateEntrySchema }) body: UpdateEntry,
  ): Promise<LibraryEntryView> {
    return this.library.update(id, body);
  }

  @Allow(['library_entry', 'edit', fromParam('id')])
  @Delete('admin/library/:id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: string): Promise<void> {
    return this.library.remove(id);
  }
}

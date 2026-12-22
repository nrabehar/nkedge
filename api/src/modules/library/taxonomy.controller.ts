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

import {
  categoryQuerySchema,
  createCategorySchema,
  createFamilySchema,
  idSchema,
  updateCategorySchema,
  updateFamilySchema,
  type CategoryQuery,
  type CreateCategory,
  type CreateFamily,
  type UpdateCategory,
  type UpdateFamily,
} from './library.schemas';
import { TaxonomyService } from './taxonomy.service';
import type { LibraryCategoryView, LibraryFamilyView } from './library.types';

@ApiTags('library')
@Controller('admin/library')
export class TaxonomyController {
  constructor(private readonly taxonomy: TaxonomyService) {}

  @Get('families')
  families(): Promise<LibraryFamilyView[]> {
    return this.taxonomy.families();
  }

  @Post('families')
  createFamily(
    @Body({ schema: createFamilySchema }) body: CreateFamily,
  ): Promise<LibraryFamilyView> {
    return this.taxonomy.createFamily(body);
  }

  @Patch('families/:id')
  updateFamily(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateFamilySchema }) body: UpdateFamily,
  ): Promise<LibraryFamilyView> {
    return this.taxonomy.updateFamily(id, body);
  }

  @Delete('families/:id')
  @HttpCode(204)
  removeFamily(@Param('id', { schema: idSchema }) id: string): Promise<void> {
    return this.taxonomy.removeFamily(id);
  }

  @Get('categories')
  categories(
    @Query({ schema: categoryQuerySchema }) query: CategoryQuery,
  ): Promise<LibraryCategoryView[]> {
    return this.taxonomy.categories(query);
  }

  @Post('categories')
  createCategory(
    @Body({ schema: createCategorySchema }) body: CreateCategory,
  ): Promise<LibraryCategoryView> {
    return this.taxonomy.createCategory(body);
  }

  @Patch('categories/:id')
  updateCategory(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateCategorySchema }) body: UpdateCategory,
  ): Promise<LibraryCategoryView> {
    return this.taxonomy.updateCategory(id, body);
  }

  @Delete('categories/:id')
  @HttpCode(204)
  removeCategory(@Param('id', { schema: idSchema }) id: string): Promise<void> {
    return this.taxonomy.removeCategory(id);
  }
}

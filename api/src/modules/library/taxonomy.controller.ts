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
import {
  Allow,
  Authenticated,
  CurrentPrincipal,
  Platform,
  fromParam,
} from '@core/auth/access.decorators';
import type { Principal } from '@core/auth/principal';

@ApiTags('library')
@Controller('admin/library')
export class TaxonomyController {
  constructor(private readonly taxonomy: TaxonomyService) {}

  @Authenticated()
  @Get('families')
  families(
    @CurrentPrincipal() principal: Principal,
  ): Promise<LibraryFamilyView[]> {
    return this.taxonomy.families(principal);
  }

  @Platform('manage_library')
  @Post('families')
  createFamily(
    @Body({ schema: createFamilySchema }) body: CreateFamily,
  ): Promise<LibraryFamilyView> {
    return this.taxonomy.createFamily(body);
  }

  @Allow(['library_family', 'edit', fromParam('id')])
  @Patch('families/:id')
  updateFamily(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateFamilySchema }) body: UpdateFamily,
  ): Promise<LibraryFamilyView> {
    return this.taxonomy.updateFamily(id, body);
  }

  @Platform('manage_library')
  @Delete('families/:id')
  @HttpCode(204)
  removeFamily(@Param('id', { schema: idSchema }) id: string): Promise<void> {
    return this.taxonomy.removeFamily(id);
  }

  @Authenticated()
  @Get('categories')
  categories(
    @Query({ schema: categoryQuerySchema }) query: CategoryQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<LibraryCategoryView[]> {
    return this.taxonomy.categories(query, principal);
  }

  @Authenticated()
  @Post('categories')
  createCategory(
    @Body({ schema: createCategorySchema }) body: CreateCategory,
    @CurrentPrincipal() principal: Principal,
  ): Promise<LibraryCategoryView> {
    return this.taxonomy.createCategory(body, principal);
  }

  @Authenticated()
  @Patch('categories/:id')
  updateCategory(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateCategorySchema }) body: UpdateCategory,
    @CurrentPrincipal() principal: Principal,
  ): Promise<LibraryCategoryView> {
    return this.taxonomy.updateCategory(id, body, principal);
  }

  @Authenticated()
  @Delete('categories/:id')
  @HttpCode(204)
  removeCategory(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.taxonomy.removeCategory(id, principal);
  }
}

import { Module } from '@nestjs/common';

import { LibraryController } from './library.controller';
import { LibraryService } from './library.service';
import { TaxonomyController } from './taxonomy.controller';
import { TaxonomyService } from './taxonomy.service';

@Module({
  controllers: [LibraryController, TaxonomyController],
  providers: [LibraryService, TaxonomyService],
})
export class LibraryModule {}

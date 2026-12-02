import { Injectable, type PipeTransform } from '@nestjs/common';

import { badRequest } from '@common/errors/api.errors';
import { isUuid } from '@common/utils/uuid';

@Injectable()
export class UuidParamPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isUuid(value)) throw badRequest();
    return value;
  }
}

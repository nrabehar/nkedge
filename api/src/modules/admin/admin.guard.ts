import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

import { forbidden, unauthorized } from '@common/errors/api.errors';
import { ConfigService } from '$config/config.service';
import { bearerToken, tokenMatches } from './admin.logic';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.admin.token;
    if (!expected) throw forbidden('admin_disabled');
    const request = context.switchToHttp().getRequest<Request>();
    const provided = bearerToken(request.headers.authorization);
    if (!tokenMatches(provided, expected))
      throw unauthorized('invalid_admin_token');
    return true;
  }
}

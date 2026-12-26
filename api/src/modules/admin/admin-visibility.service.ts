import { Injectable } from '@nestjs/common';

import { AuthzService, PLATFORM_ID } from '@core/authz';
import type { Principal } from '@core/principal';

@Injectable()
export class AdminVisibility {
  constructor(private readonly authz: AuthzService) {}

  async visibleIds(
    principal: Principal,
    type: string,
    ids: string[],
    permission: string,
  ): Promise<Set<string>> {
    if (
      await this.authz.check(principal, 'platform', PLATFORM_ID, 'view_monitor')
    ) {
      return new Set(ids);
    }
    return this.authz.filter(principal, type, ids, permission);
  }
}

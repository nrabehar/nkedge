import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';

import { AuthzService } from '@core/authz/authz.service';
import { ACCESS_POLICY, type AccessPolicy } from './access.decorators';
import {
  isRoute,
  routePath,
  routeProblems,
  type RouteAccess,
} from './access-audit';

@Injectable()
export class RouteAccessCheck implements OnApplicationBootstrap {
  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
    private readonly authz: AuthzService,
  ) {}

  routes(): RouteAccess[] {
    const routes: RouteAccess[] = [];
    for (const wrapper of this.discovery.getControllers()) {
      const instance: unknown = wrapper.instance;
      if (typeof instance !== 'object' || instance === null) continue;
      const controller = instance.constructor;
      const prototype: object | null = Object.getPrototypeOf(instance);
      if (!prototype) continue;
      for (const name of this.scanner.getAllMethodNames(prototype)) {
        const handler: unknown = Reflect.get(prototype, name);
        if (typeof handler !== 'function' || !isRoute(handler)) continue;
        routes.push({
          route: `${controller.name}.${name}`,
          path: routePath(controller, handler),
          policy: this.reflector.getAllAndOverride<AccessPolicy | undefined>(
            ACCESS_POLICY,
            [handler, controller],
          ),
        });
      }
    }
    return routes;
  }

  onApplicationBootstrap(): void {
    const problems = routeProblems(this.routes(), this.authz);
    if (problems.length > 0) {
      throw new Error(`access control is incomplete:\n${problems.join('\n')}`);
    }
  }
}

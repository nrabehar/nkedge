import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';

import type { AuthzService } from '@core/authz/authz.service';
import type { AccessPolicy } from './access.decorators';

export interface RouteAccess {
  route: string;
  path: string;
  policy: AccessPolicy | undefined;
}

export const routeProblems = (
  routes: RouteAccess[],
  authz: AuthzService,
): string[] => {
  const problems: string[] = [];
  for (const { route, path, policy } of routes) {
    if (!policy) {
      problems.push(`${route} declares no access policy`);
      continue;
    }
    if (policy.kind !== 'checks') continue;
    if (policy.checks.length === 0)
      problems.push(`${route} has an empty check list`);
    for (const check of policy.checks) {
      if (!authz.hasPermission(check.type, check.permission)) {
        problems.push(
          `${route} checks unknown ${check.type}#${check.permission}`,
        );
      }
      if (
        check.id.from === 'param' &&
        !path.split('/').includes(`:${check.id.key}`)
      ) {
        problems.push(
          `${route} reads missing route parameter "${check.id.key}"`,
        );
      }
    }
  }
  return problems;
};

export const isRoute = (handler: object): boolean =>
  Reflect.getMetadata(PATH_METADATA, handler) !== undefined &&
  Reflect.getMetadata(METHOD_METADATA, handler) !== undefined;

const pathSegment = (value: unknown): string =>
  Array.isArray(value)
    ? String(value[0] ?? '')
    : typeof value === 'string'
      ? value
      : '';

export const routePath = (controller: object, handler: object): string => {
  const base: unknown = Reflect.getMetadata(PATH_METADATA, controller);
  const own: unknown = Reflect.getMetadata(PATH_METADATA, handler);
  return `/${[pathSegment(base), pathSegment(own)].filter(Boolean).join('/')}`.replace(
    /\/+/g,
    '/',
  );
};

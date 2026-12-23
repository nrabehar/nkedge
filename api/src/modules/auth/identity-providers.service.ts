import { Injectable } from '@nestjs/common';
import * as client from 'openid-client';
import { z } from 'zod';

import { badRequest, conflict, notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database/prisma.service';
import { VaultService } from '@core/vault/vault.service';
import { ConfigService } from '$config/config.service';
import { Prisma, type IdentityProvider } from '$prisma/client';
import { mergeClaimPaths } from './claims';
import { IDENTITY_PRESETS, type IdentityPreset } from './identity-presets';

const CONFIG_TTL_MS = 60 * 60_000;
const SECRET_REFERENCE = /^\{\{secret:[A-Za-z0-9_.-]+\}\}$/;
const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(40);
const urlSchema = z.url({ protocol: /^https?$/ });
const optionalUrl = urlSchema.nullable().default(null);

export const providerInputSchema = z.strictObject({
  slug: slugSchema,
  name: z.string().trim().min(1).max(60),
  icon: z.string().trim().min(1).max(60).nullable().default(null),
  protocol: z.enum(['oidc', 'oauth2']),
  issuer: optionalUrl,
  authorizationEndpoint: optionalUrl,
  tokenEndpoint: optionalUrl,
  userinfoEndpoint: optionalUrl,
  emailsEndpoint: optionalUrl,
  clientId: z.string().trim().min(1).max(400),
  clientSecret: z
    .string()
    .trim()
    .refine((value) => value === '' || SECRET_REFERENCE.test(value), {
      message: 'must be empty or a {{secret:name}} reference to the vault',
    }),
  scopes: z.array(z.string().trim().min(1).max(200)).max(30),
  claims: z
    .strictObject({
      subject: z.string().max(100).optional(),
      email: z.string().max(100).optional(),
      emailVerified: z.string().max(100).optional(),
      name: z.string().max(100).optional(),
      avatar: z.string().max(100).optional(),
    })
    .default({}),
  enabled: z.boolean().default(true),
  allowSignup: z.boolean().default(true),
});
export type ProviderInput = z.infer<typeof providerInputSchema>;

export const providerPatchSchema = providerInputSchema.partial().strict();
export type ProviderPatch = z.infer<typeof providerPatchSchema>;

export interface ProviderView {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  protocol: 'oidc' | 'oauth2';
  issuer: string | null;
  authorizationEndpoint: string | null;
  tokenEndpoint: string | null;
  userinfoEndpoint: string | null;
  emailsEndpoint: string | null;
  clientId: string;
  clientSecret: string;
  scopes: string[];
  claims: Record<string, string>;
  enabled: boolean;
  allowSignup: boolean;
  callbackUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicProvider {
  slug: string;
  name: string;
  icon: string | null;
  allowSignup: boolean;
}

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

const checkShape = (input: ProviderInput): void => {
  if (input.protocol === 'oidc' && !input.issuer) {
    throw badRequest(
      'issuer_required',
      'OpenID Connect providers need an issuer',
    );
  }
  if (
    input.protocol === 'oauth2' &&
    (!input.authorizationEndpoint ||
      !input.tokenEndpoint ||
      !input.userinfoEndpoint)
  ) {
    throw badRequest(
      'endpoints_required',
      'OAuth 2.0 providers need authorization, token and user endpoints',
    );
  }
  if (input.protocol === 'oidc' && !input.scopes.includes('openid')) {
    throw badRequest('openid_scope_required');
  }
};

@Injectable()
export class IdentityProvidersService {
  private readonly configs = new Map<
    string,
    { config: client.Configuration; version: number; at: number }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly appConfig: ConfigService,
  ) {}

  presets(): IdentityPreset[] {
    return IDENTITY_PRESETS;
  }

  callbackUrl(slug: string): string {
    return `${this.appConfig.auth.publicApiUrl}/v1/auth/oauth/${slug}/callback`;
  }

  private view(row: IdentityProvider): ProviderView {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      icon: row.icon,
      protocol: row.protocol,
      issuer: row.issuer,
      authorizationEndpoint: row.authorizationEndpoint,
      tokenEndpoint: row.tokenEndpoint,
      userinfoEndpoint: row.userinfoEndpoint,
      emailsEndpoint: row.emailsEndpoint,
      clientId: row.clientId,
      clientSecret: row.clientSecret,
      scopes: row.scopes,
      claims: Object.fromEntries(
        Object.entries(
          typeof row.claims === 'object' && row.claims !== null
            ? row.claims
            : {},
        ).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
      ),
      enabled: row.enabled,
      allowSignup: row.allowSignup,
      callbackUrl: this.callbackUrl(row.slug),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async list(): Promise<ProviderView[]> {
    const rows = await this.prisma.identityProvider.findMany({
      orderBy: { name: 'asc' },
    });
    return rows.map((row) => this.view(row));
  }

  async listPublic(): Promise<PublicProvider[]> {
    const rows = await this.prisma.identityProvider.findMany({
      where: { enabled: true },
      orderBy: { name: 'asc' },
      select: { slug: true, name: true, icon: true, allowSignup: true },
    });
    return rows;
  }

  async enabledBySlug(slug: string): Promise<IdentityProvider> {
    const row = await this.prisma.identityProvider.findUnique({
      where: { slug },
    });
    if (!row || !row.enabled) throw notFound('provider_not_found');
    return row;
  }

  async byId(id: string): Promise<IdentityProvider> {
    const row = await this.prisma.identityProvider.findUnique({
      where: { id },
    });
    if (!row) throw notFound('provider_not_found');
    return row;
  }

  private async checkSecret(reference: string): Promise<void> {
    if (!reference) return;
    const name = reference.slice('{{secret:'.length, -2);
    const exists = await this.prisma.secret.count({ where: { name } });
    if (exists === 0) throw badRequest('unknown_secret', name);
  }

  async create(input: ProviderInput): Promise<ProviderView> {
    checkShape(input);
    await this.checkSecret(input.clientSecret);
    try {
      return this.view(
        await this.prisma.identityProvider.create({ data: input }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('provider_slug_taken');
      throw error;
    }
  }

  async update(id: string, patch: ProviderPatch): Promise<ProviderView> {
    const current = this.view(await this.byId(id));
    const next = providerInputSchema.parse({ ...current, ...patch });
    checkShape(next);
    if (patch.clientSecret !== undefined)
      await this.checkSecret(next.clientSecret);
    try {
      const row = await this.prisma.identityProvider.update({
        where: { id },
        data: next,
      });
      this.configs.delete(id);
      return this.view(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('provider_slug_taken');
      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    await this.byId(id);
    const linked = await this.prisma.identity.count({
      where: { providerId: id },
    });
    if (linked > 0) {
      throw conflict(
        'provider_in_use',
        `${String(linked)} accounts sign in with this provider; disable it instead`,
      );
    }
    await this.prisma.identityProvider.delete({ where: { id } });
    this.configs.delete(id);
  }

  async configuration(row: IdentityProvider): Promise<client.Configuration> {
    const version = row.updatedAt.getTime();
    const cached = this.configs.get(row.id);
    if (
      cached &&
      cached.version === version &&
      Date.now() - cached.at < CONFIG_TTL_MS
    ) {
      return cached.config;
    }
    const resolved = row.clientSecret
      ? await this.vault.resolve(row.clientSecret)
      : '';
    const secret = typeof resolved === 'string' ? resolved : '';
    const auth = secret ? client.ClientSecretPost(secret) : client.None();
    const insecure = !this.appConfig.app.isProduction;
    let config: client.Configuration;
    if (row.protocol === 'oidc') {
      if (!row.issuer) throw badRequest('issuer_required');
      config = await client.discovery(
        new URL(row.issuer),
        row.clientId,
        undefined,
        auth,
        insecure && row.issuer.startsWith('http://')
          ? { execute: [client.allowInsecureRequests] }
          : undefined,
      );
    } else {
      if (!row.authorizationEndpoint || !row.tokenEndpoint) {
        throw badRequest('endpoints_required');
      }
      config = new client.Configuration(
        {
          issuer: new URL(row.authorizationEndpoint).origin,
          authorization_endpoint: row.authorizationEndpoint,
          token_endpoint: row.tokenEndpoint,
          ...(row.userinfoEndpoint
            ? { userinfo_endpoint: row.userinfoEndpoint }
            : {}),
        },
        row.clientId,
        undefined,
        auth,
      );
      if (insecure && row.tokenEndpoint.startsWith('http://')) {
        client.allowInsecureRequests(config);
      }
    }
    this.configs.set(row.id, { config, version, at: Date.now() });
    return config;
  }

  async test(id: string): Promise<{
    ok: boolean;
    message?: string;
    endpoints?: Record<string, string>;
  }> {
    const row = await this.byId(id);
    this.configs.delete(id);
    try {
      const config = await this.configuration(row);
      const metadata = config.serverMetadata();
      return {
        ok: true,
        endpoints: Object.fromEntries(
          Object.entries({
            authorization: metadata.authorization_endpoint,
            token: metadata.token_endpoint,
            userinfo: metadata.userinfo_endpoint,
            jwks: metadata.jwks_uri,
          }).filter(
            (entry): entry is [string, string] => typeof entry[1] === 'string',
          ),
        ),
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }

  claimPaths(row: IdentityProvider) {
    return mergeClaimPaths(row.claims);
  }
}

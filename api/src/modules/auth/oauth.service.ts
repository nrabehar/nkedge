import { Injectable, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import * as client from 'openid-client';

import { ApiError, conflict, unauthorized } from '@common/errors/api.errors';
import { AuditService } from '@core/auth/audit.service';
import { AuthSettingsService } from '@core/auth/auth-settings.service';
import { clearCookie, readCookie, writeCookie } from '@core/auth/cookies';
import type { Principal } from '@core/auth/principal';
import { SessionService } from '@core/auth/session.service';
import { sameSecret } from '@core/auth/tokens';
import { PrismaService } from '@core/database/prisma.service';
import { ConfigService } from '$config/config.service';
import type { IdentityProvider, User } from '$prisma/client';
import {
  pickEmail,
  profileFrom,
  safeReturnPath,
  type ExternalProfile,
} from './claims';
import { FlowStore } from './flow-store.service';
import { IdentityProvidersService } from './identity-providers.service';
import { InvitationsService } from './invitations.service';
import { NativeClientsService } from './native-clients.service';
import { SignInService } from './sign-in.service';
import {
  UsersService,
  cleanDisplayName,
  signupDecision,
} from './users.service';
import type { OAuthStart } from './auth.schemas';
import {
  oauthFlowSchema,
  type NativeRequest,
  type OAuthFlow,
} from './flow.schemas';

const FLOW_TTL_SECONDS = 600;
const FLOW_TTL_MS = FLOW_TTL_SECONDS * 1000;
const MINUTE = 60_000;

const errorCode = (error: unknown): string =>
  error instanceof ApiError ? error.code : 'oauth_failed';

@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly providers: IdentityProvidersService,
    private readonly flows: FlowStore,
    private readonly signIn: SignInService,
    private readonly sessions: SessionService,
    private readonly users: UsersService,
    private readonly invitations: InvitationsService,
    private readonly clients: NativeClientsService,
    private readonly settings: AuthSettingsService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  private get secure(): boolean {
    return this.config.auth.secureCookies;
  }

  private webUrl(path: string, params: Record<string, string> = {}): string {
    const url = new URL(path, this.config.auth.publicOrigin);
    for (const [key, value] of Object.entries(params))
      url.searchParams.set(key, value);
    return url.toString();
  }

  private failurePage(
    intent: OAuthFlow['intent'],
    code: string,
    returnTo: string,
  ): string {
    if (intent === 'signin') {
      return this.webUrl('/login', { error: code, return_to: returnTo });
    }
    const url = new URL(returnTo, this.config.auth.publicOrigin);
    url.searchParams.set('auth_error', code);
    return url.toString();
  }

  private nativeFailure(native: NativeRequest, code: string): string {
    const url = new URL(native.redirectUri);
    url.searchParams.set('error', code);
    if (native.appState) url.searchParams.set('state', native.appState);
    return url.toString();
  }

  async start(
    slug: string,
    input: OAuthStart,
    principal: Principal | null,
    request: Request,
    response: Response,
  ): Promise<void> {
    const returnTo = safeReturnPath(input.return_to);
    let native: NativeRequest | null = null;
    try {
      if (input.client_id) {
        if (!input.redirect_uri || !input.code_challenge) {
          throw unauthorized(
            'invalid_request',
            'native sign-in needs redirect_uri and code_challenge',
          );
        }
        await this.clients.requireRedirect(input.client_id, input.redirect_uri);
        native = {
          clientId: input.client_id,
          redirectUri: input.redirect_uri,
          codeChallenge: input.code_challenge,
          appState: input.state ?? null,
        };
        if (input.intent !== 'signin') throw unauthorized('invalid_request');
      }
      const provider = await this.providers.enabledBySlug(slug);
      const user =
        principal?.type === 'user' && principal.via === 'browser'
          ? principal
          : null;
      if (input.intent !== 'signin' && !user)
        throw unauthorized('authentication_required');
      if (input.intent === 'link' && user) {
        const { recentAuthMinutes } = await this.settings.get();
        if (
          !user.authTime ||
          Date.now() - user.authTime.getTime() > recentAuthMinutes * MINUTE
        ) {
          throw unauthorized('reauthentication_required');
        }
      }
      const config = await this.providers.configuration(provider);
      const verifier = client.randomPKCECodeVerifier();
      const nonce = provider.protocol === 'oidc' ? client.randomNonce() : null;
      const flow: OAuthFlow = {
        providerId: provider.id,
        verifier,
        nonce,
        intent: input.intent,
        returnTo,
        invitation: input.invitation ?? null,
        userId: user?.id ?? null,
        sessionId: user?.sessionId ?? null,
        native,
      };
      const state = await this.flows.put('oauth', flow, FLOW_TTL_SECONDS);
      if (!native)
        writeCookie(response, 'oauth', state, this.secure, FLOW_TTL_MS);
      const parameters: Record<string, string> = {
        redirect_uri: this.providers.callbackUrl(provider.slug),
        scope: provider.scopes.join(' '),
        state,
        code_challenge: await client.calculatePKCECodeChallenge(verifier),
        code_challenge_method: 'S256',
      };
      if (nonce) parameters.nonce = nonce;
      if (input.intent === 'reauth') {
        parameters.prompt = 'login';
        parameters.max_age = '0';
      }
      if (input.intent !== 'reauth' && input.login_hint)
        parameters.login_hint = input.login_hint;
      response.redirect(
        302,
        client.buildAuthorizationUrl(config, parameters).toString(),
      );
    } catch (error) {
      const code = errorCode(error);
      if (!(error instanceof ApiError))
        this.logger.warn(`oauth start failed: ${String(error)}`);
      response.redirect(
        302,
        native
          ? this.nativeFailure(native, code)
          : this.failurePage(input.intent, code, returnTo),
      );
    }
  }

  async callback(
    slug: string,
    request: Request,
    response: Response,
  ): Promise<void> {
    const query = request.query as Record<string, unknown>;
    const state = typeof query.state === 'string' ? query.state : '';
    const flow = state
      ? await this.flows.take('oauth', state, oauthFlowSchema)
      : null;
    const cookieState = readCookie(request, 'oauth', this.secure);
    clearCookie(response, 'oauth', this.secure);
    if (!flow) {
      response.redirect(302, this.webUrl('/login', { error: 'oauth_expired' }));
      return;
    }
    try {
      if (!flow.native && (!cookieState || !sameSecret(cookieState, state))) {
        throw unauthorized('oauth_state_mismatch');
      }
      if (typeof query.error === 'string')
        throw unauthorized('provider_denied');
      const provider = await this.providers.enabledBySlug(slug);
      if (provider.id !== flow.providerId)
        throw unauthorized('oauth_state_mismatch');
      const profile = await this.profile(provider, flow, state, request);
      const target = await this.finish(
        provider,
        profile,
        flow,
        request,
        response,
      );
      response.redirect(302, target);
    } catch (error) {
      const code = errorCode(error);
      if (!(error instanceof ApiError))
        this.logger.warn(`oauth callback failed: ${String(error)}`);
      await this.audit.record({
        action: `auth.oauth_${flow.intent}`,
        outcome: 'failure',
        actor: flow.userId
          ? { actorType: 'user', actorId: flow.userId }
          : undefined,
        request,
        details: { provider: slug, code },
      });
      response.redirect(
        302,
        flow.native
          ? this.nativeFailure(flow.native, code)
          : this.failurePage(flow.intent, code, flow.returnTo),
      );
    }
  }

  private async profile(
    provider: IdentityProvider,
    flow: OAuthFlow,
    state: string,
    request: Request,
  ): Promise<ExternalProfile> {
    const config = await this.providers.configuration(provider);
    const current = new URL(this.providers.callbackUrl(provider.slug));
    const queryIndex = request.originalUrl.indexOf('?');
    current.search =
      queryIndex >= 0 ? request.originalUrl.slice(queryIndex) : '';
    const oidc = provider.protocol === 'oidc';
    const tokens = await client.authorizationCodeGrant(config, current, {
      pkceCodeVerifier: flow.verifier,
      expectedState: state,
      ...(flow.nonce ? { expectedNonce: flow.nonce } : {}),
      idTokenExpected: oidc,
      ...(flow.intent === 'reauth' && oidc ? { maxAge: 600 } : {}),
    });
    const paths = this.providers.claimPaths(provider);
    let claims: unknown = oidc ? tokens.claims() : undefined;
    if (!oidc && provider.userinfoEndpoint) {
      const answer = await client.fetchProtectedResource(
        config,
        tokens.access_token,
        new URL(provider.userinfoEndpoint),
        'GET',
        undefined,
        new Headers({ accept: 'application/json' }),
      );
      claims = await answer.json();
    }
    let profile = profileFrom(claims, paths);
    if (!profile) throw unauthorized('profile_incomplete');
    if (oidc && !profile.email && config.serverMetadata().userinfo_endpoint) {
      const info = await client.fetchUserInfo(
        config,
        tokens.access_token,
        profile.subject,
      );
      profile = profileFrom({ ...tokens.claims(), ...info }, paths) ?? profile;
    }
    if (provider.emailsEndpoint) {
      const answer = await client.fetchProtectedResource(
        config,
        tokens.access_token,
        new URL(provider.emailsEndpoint),
        'GET',
        undefined,
        new Headers({ accept: 'application/json' }),
      );
      const picked = pickEmail(await answer.json());
      if (picked)
        profile = { ...profile, email: picked.email, emailVerified: true };
    }
    return profile;
  }

  private async finish(
    provider: IdentityProvider,
    profile: ExternalProfile,
    flow: OAuthFlow,
    request: Request,
    response: Response,
  ): Promise<string> {
    const method = `oauth:${provider.slug}`;
    const identity = await this.prisma.identity.findUnique({
      where: {
        providerId_subject: {
          providerId: provider.id,
          subject: profile.subject,
        },
      },
    });
    if (identity) {
      await this.prisma.identity.update({
        where: { id: identity.id },
        data: {
          lastUsedAt: new Date(),
          email: profile.email,
          emailVerified: profile.emailVerified,
          displayName: profile.name,
        },
      });
    }

    if (flow.intent === 'link') {
      const userId = flow.userId ?? '';
      const current = await this.sessions.resolveBrowser(request, response);
      if (!current || current.id !== userId)
        throw unauthorized('authentication_required');
      if (identity && identity.userId !== userId)
        throw conflict('identity_in_use');
      if (!identity) {
        await this.prisma.identity.create({
          data: {
            userId,
            providerId: provider.id,
            subject: profile.subject,
            email: profile.email,
            emailVerified: profile.emailVerified,
            displayName: profile.name,
            lastUsedAt: new Date(),
          },
        });
      }
      await this.audit.record({
        action: 'account.identity_linked',
        actor: { actorType: 'user', actorId: userId },
        sessionId: current.sessionId,
        target: { type: 'identity_provider', id: provider.id },
        request,
      });
      return this.webUrl(flow.returnTo, { linked: provider.slug });
    }

    if (flow.intent === 'reauth') {
      if (!identity || identity.userId !== flow.userId || !flow.sessionId) {
        throw unauthorized('reauthentication_failed');
      }
      await this.sessions.markReauthenticated(flow.sessionId, method);
      await this.audit.record({
        action: 'auth.reauthenticated',
        actor: { actorType: 'user', actorId: identity.userId },
        sessionId: flow.sessionId,
        request,
        details: { method },
      });
      return this.webUrl(flow.returnTo);
    }

    const user = identity
      ? await this.users.active(identity.userId)
      : await this.signUp(provider, profile, flow.invitation);
    if (identity && flow.invitation)
      await this.acceptFor(user, flow.invitation, profile);
    if (flow.native)
      return this.signIn.issueCode(user.id, [method], flow.native);
    await this.signIn.browser(user.id, [method], request, response);
    return this.webUrl(flow.returnTo);
  }

  private async acceptFor(
    user: User,
    code: string,
    profile: ExternalProfile,
  ): Promise<void> {
    const invitation = await this.invitations.usable(code, {
      address: profile.email,
      verified: profile.emailVerified,
    });
    await this.prisma.$transaction((tx) =>
      this.invitations.consume(invitation, user.id, tx),
    );
  }

  private async signUp(
    provider: IdentityProvider,
    profile: ExternalProfile,
    invitationCode: string | null,
  ): Promise<User> {
    const settings = await this.settings.get();
    const invitation = invitationCode
      ? await this.invitations.usable(invitationCode, {
          address: profile.email,
          verified: profile.emailVerified,
        })
      : null;
    const decision = signupDecision(settings, {
      hasInvitation: invitation !== null,
      providerAllowsSignup: provider.allowSignup,
    });
    if (decision === 'closed') throw unauthorized('signup_closed');
    if (
      await this.users.verifiedEmailTaken(profile.email, profile.emailVerified)
    ) {
      throw conflict(
        'email_in_use',
        'an account already uses this email; sign in and link this provider',
      );
    }
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await this.users.create(
        {
          displayName: cleanDisplayName(
            profile.name,
            profile.email?.split('@')[0] ?? provider.name,
          ),
          email: profile.email,
          emailVerified: profile.emailVerified,
          avatarUrl: profile.avatarUrl,
        },
        tx,
      );
      await tx.identity.create({
        data: {
          userId: created.id,
          providerId: provider.id,
          subject: profile.subject,
          email: profile.email,
          emailVerified: profile.emailVerified,
          displayName: profile.name,
          lastUsedAt: new Date(),
        },
      });
      if (invitation)
        await this.invitations.consume(invitation, created.id, tx);
      return created;
    });
    await this.audit.record({
      action: 'account.created',
      actor: { actorType: 'user', actorId: user.id },
      target: { type: 'user', id: user.id },
      details: {
        method: `oauth:${provider.slug}`,
        invitation: invitation?.id ?? null,
      },
    });
    return user;
  }
}

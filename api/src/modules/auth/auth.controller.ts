import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';

import { unauthorized } from '@common/errors/api.errors';
import {
  Authenticated,
  CurrentPrincipal,
  Interactive,
  OptionalPrincipal,
  Public,
} from '@core/auth/access.decorators';
import { AuditService } from '@core/auth/audit.service';
import { AuthSettingsService } from '@core/auth/auth-settings.service';
import type { Principal } from '@core/auth/principal';
import { readCookie } from '@core/auth/cookies';
import { SessionService, type NativeTokens } from '@core/auth/session.service';
import { tokenKind } from '@core/auth/tokens';
import { AuthzService } from '@core/authz/authz.service';
import { PrismaService } from '@core/database/prisma.service';
import { ConfigService } from '$config/config.service';
import {
  deviceChallengeSchema,
  deviceVerifySchema,
  invitationCodeSchema,
  oauthStartSchema,
  passkeyOptionsSchema,
  passkeyRegisterSchema,
  passkeySignupOptionsSchema,
  passkeyVerifySchema,
  revokeRequestSchema,
  slugParamSchema,
  tokenRequestSchema,
  type DeviceChallenge,
  type DeviceVerify,
  type OAuthStart,
  type PasskeyOptions,
  type PasskeyRegister,
  type PasskeySignupOptions,
  type PasskeyVerify,
  type RevokeRequest,
  type TokenRequest,
} from './auth.schemas';
import { AuthThrottle } from './auth-throttle';
import { DeviceKeysService } from './device-keys.service';
import {
  IdentityProvidersService,
  type PublicProvider,
} from './identity-providers.service';
import {
  InvitationsService,
  type InvitationPreview,
} from './invitations.service';
import { OAuthService } from './oauth.service';
import { PasskeysService, type SignInResult } from './passkeys.service';
import { SignInService } from './sign-in.service';
import { UsersService } from './users.service';

interface SessionUser {
  id: string;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
}

export interface SessionView {
  devBypass: boolean;
  principal:
    | { type: 'dev' }
    | {
        type: 'user';
        user: SessionUser;
        via: string;
        sessionId: string | null;
        authTime: Date | null;
        recentUntil: Date | null;
        methods: string[];
      }
    | { type: 'service_account'; id: string; name: string }
    | null;
  permissions: string[];
}

const MINUTE = 60_000;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly sessions: SessionService,
    private readonly settings: AuthSettingsService,
    private readonly providers: IdentityProvidersService,
    private readonly oauth: OAuthService,
    private readonly passkeys: PasskeysService,
    private readonly devices: DeviceKeysService,
    private readonly signIn: SignInService,
    private readonly invitations: InvitationsService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Get('session')
  async session(
    @OptionalPrincipal() principal: Principal | null,
  ): Promise<SessionView> {
    const devBypass = this.config.auth.devBypass;
    const effective =
      principal ??
      (devBypass ? ({ type: 'dev', scopes: null } as const) : null);
    if (!effective) return { devBypass, principal: null, permissions: [] };
    const permissions = await this.authz.capabilities(effective);
    if (effective.type === 'dev')
      return { devBypass, principal: { type: 'dev' }, permissions };
    if (effective.type === 'service_account') {
      const account = await this.prisma.serviceAccount.findUnique({
        where: { id: effective.id },
      });
      return {
        devBypass,
        principal: {
          type: 'service_account',
          id: effective.id,
          name: account?.name ?? '',
        },
        permissions,
      };
    }
    const user = await this.users.active(effective.id);
    const { recentAuthMinutes } = await this.settings.get();
    return {
      devBypass,
      principal: {
        type: 'user',
        user: {
          id: user.id,
          displayName: user.displayName,
          email: user.email,
          avatarUrl: user.avatarUrl,
        },
        via: effective.via,
        sessionId: effective.sessionId,
        authTime: effective.authTime,
        recentUntil: effective.authTime
          ? new Date(effective.authTime.getTime() + recentAuthMinutes * MINUTE)
          : null,
        methods: effective.methods,
      },
      permissions,
    };
  }

  @Public()
  @Get('providers')
  async providerList(): Promise<{
    providers: PublicProvider[];
    signup: string;
    passkeys: boolean;
  }> {
    const [providers, settings] = await Promise.all([
      this.providers.listPublic(),
      this.settings.get(),
    ]);
    return { providers, signup: settings.signup, passkeys: true };
  }

  @Public()
  @AuthThrottle()
  @Get('oauth/:slug/start')
  async oauthStart(
    @Param('slug', { schema: slugParamSchema }) slug: string,
    @Query({ schema: oauthStartSchema }) query: OAuthStart,
    @OptionalPrincipal() principal: Principal | null,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await this.oauth.start(slug, query, principal, request, response);
  }

  @Public()
  @AuthThrottle()
  @Get('oauth/:slug/callback')
  async oauthCallback(
    @Param('slug', { schema: slugParamSchema }) slug: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await this.oauth.callback(slug, request, response);
  }

  @Public()
  @AuthThrottle()
  @Post('passkeys/options')
  @HttpCode(200)
  passkeyOptions(
    @Body({ schema: passkeyOptionsSchema }) body: PasskeyOptions,
    @OptionalPrincipal() principal: Principal | null,
  ) {
    return this.passkeys.signInOptions(body.purpose, principal);
  }

  @Public()
  @AuthThrottle()
  @Post('passkeys/verify')
  @HttpCode(200)
  passkeyVerify(
    @Body({ schema: passkeyVerifySchema }) body: PasskeyVerify,
    @OptionalPrincipal() principal: Principal | null,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SignInResult> {
    return this.passkeys.verifySignIn(body, principal, request, response);
  }

  @Public()
  @AuthThrottle()
  @Post('passkeys/signup/options')
  @HttpCode(200)
  passkeySignupOptions(
    @Body({ schema: passkeySignupOptionsSchema }) body: PasskeySignupOptions,
  ) {
    return this.passkeys.signupOptions(body);
  }

  @Public()
  @AuthThrottle()
  @Post('passkeys/signup')
  @HttpCode(200)
  passkeySignup(
    @Body({ schema: passkeyRegisterSchema }) body: PasskeyRegister,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.passkeys.register('signup', body, null, request, response);
  }

  @Public()
  @AuthThrottle()
  @Post('device/challenge')
  @HttpCode(200)
  deviceChallenge(
    @Body({ schema: deviceChallengeSchema }) body: DeviceChallenge,
  ) {
    return this.devices.challenge(body.deviceKeyId);
  }

  @Public()
  @AuthThrottle()
  @Post('device/verify')
  @HttpCode(200)
  deviceVerify(
    @Body({ schema: deviceVerifySchema }) body: DeviceVerify,
    @OptionalPrincipal() principal: Principal | null,
    @Req() request: Request,
  ) {
    return this.devices.verify(body, principal, request);
  }

  @Public()
  @AuthThrottle()
  @Post('token')
  @HttpCode(200)
  async token(
    @Body({ schema: tokenRequestSchema }) body: TokenRequest,
    @Req() request: Request,
  ): Promise<NativeTokens> {
    if (body.grant_type === 'authorization_code') {
      return this.signIn.exchangeCode(
        {
          code: body.code,
          codeVerifier: body.code_verifier,
          clientId: body.client_id,
          redirectUri: body.redirect_uri,
        },
        request,
      );
    }
    return this.sessions.refresh(body.refresh_token, body.client_id, request);
  }

  @Public()
  @AuthThrottle()
  @Post('token/revoke')
  @HttpCode(200)
  async revokeToken(
    @Body({ schema: revokeRequestSchema }) body: RevokeRequest,
    @Req() request: Request,
  ): Promise<{ revoked: true }> {
    if (tokenKind(body.token) === 'refresh') {
      const sessionId = await this.sessions.revokeBySecret(
        body.token,
        'signed_out',
      );
      if (sessionId) {
        await this.audit.record({
          action: 'auth.sign_out',
          sessionId,
          request,
          details: { kind: 'native' },
        });
      }
    }
    return { revoked: true };
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  async logout(
    @OptionalPrincipal() principal: Principal | null,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ signedOut: true }> {
    const secret = readCookie(
      request,
      'session',
      this.config.auth.secureCookies,
    );
    if (secret) await this.sessions.revokeBySecret(secret, 'signed_out');
    if (
      principal?.type === 'user' &&
      principal.via === 'native' &&
      principal.sessionId
    ) {
      await this.sessions.revoke(principal.sessionId, 'signed_out');
    }
    this.sessions.endBrowser(response);
    if (principal)
      await this.audit.record({ action: 'auth.sign_out', principal, request });
    return { signedOut: true };
  }

  @Public()
  @Get('invitations/:code')
  invitation(
    @Param('code', { schema: invitationCodeSchema }) code: string,
  ): Promise<InvitationPreview> {
    return this.invitations.preview(code);
  }

  @Authenticated()
  @Interactive()
  @Post('invitations/:code/accept')
  @HttpCode(200)
  async acceptInvitation(
    @Param('code', { schema: invitationCodeSchema }) code: string,
    @CurrentPrincipal() principal: Principal,
    @Req() request: Request,
  ): Promise<{ accepted: true }> {
    if (principal.type !== 'user')
      throw unauthorized('authentication_required');
    const user = await this.users.active(principal.id);
    const invitation = await this.invitations.usable(code, {
      address: user.email,
      verified: user.emailVerified,
    });
    await this.prisma.$transaction((tx) =>
      this.invitations.consume(invitation, user.id, tx),
    );
    await this.audit.record({
      action: 'account.invitation_accepted',
      principal,
      target: { type: 'invitation', id: invitation.id },
      request,
    });
    return { accepted: true };
  }
}

import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import {
  ConvenienceMetadataService,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/server';
import type { Request, Response } from 'express';

import {
  ApiError,
  badRequest,
  conflict,
  unauthorized,
} from '@common/errors/api.errors';
import { AuditService } from '@core/auth/audit.service';
import { AuthSettingsService } from '@core/auth/auth-settings.service';
import type { Principal, UserPrincipal } from '@core/auth/principal';
import { SessionService, type NativeTokens } from '@core/auth/session.service';
import { PrismaService } from '@core/database/prisma.service';
import { ConfigService } from '$config/config.service';
import type { Passkey } from '$prisma/client';
import type {
  PasskeyRegister,
  PasskeySignupOptions,
  PasskeyVerify,
} from './auth.schemas';
import { FlowStore } from './flow-store.service';
import { InvitationsService } from './invitations.service';
import { NativeClientsService } from './native-clients.service';
import { SignInService } from './sign-in.service';
import {
  UsersService,
  cleanDisplayName,
  newWebauthnId,
  signupDecision,
} from './users.service';
import {
  webauthnFlowSchema,
  type AuthFlow,
  type RegisterFlow,
} from './flow.schemas';

const FLOW_TTL_SECONDS = 300;
const CEREMONY_TIMEOUT_MS = 120_000;
const METHOD = 'passkey';

export interface PasskeyView {
  id: string;
  name: string;
  deviceType: string;
  backedUp: boolean;
  transports: string[];
  createdAt: Date;
  lastUsedAt: Date | null;
}

export type SignInResult =
  | { kind: 'browser'; userId: string }
  | { kind: 'native'; tokens: NativeTokens }
  | { kind: 'reauthenticated' };

const passkeyView = (row: Passkey): PasskeyView => ({
  id: row.id,
  name: row.name,
  deviceType: row.deviceType,
  backedUp: row.backedUp,
  transports: row.transports,
  createdAt: row.createdAt,
  lastUsedAt: row.lastUsedAt,
});

const interactiveUser = (principal: Principal | null): UserPrincipal => {
  if (
    principal?.type !== 'user' ||
    principal.via === 'api_token' ||
    !principal.sessionId
  ) {
    throw unauthorized('authentication_required');
  }
  return principal;
};

const friendlyName = (
  names: Record<string, string> | undefined,
): string | undefined => {
  if (!names) return undefined;
  return names['en-US'] ?? names.en ?? Object.values(names)[0];
};

@Injectable()
export class PasskeysService implements OnModuleInit {
  private readonly logger = new Logger(PasskeysService.name);

  constructor(
    private readonly prisma: PrismaService,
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

  onModuleInit(): void {
    if (this.config.app.env === 'test') return;
    ConvenienceMetadataService.initialize().catch((error: unknown) => {
      this.logger.warn(
        `passkey provider names are unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
  }

  private async origins(): Promise<string[]> {
    return [
      this.config.auth.publicOrigin,
      ...(await this.clients.webauthnOrigins()),
    ];
  }

  async signInOptions(
    purpose: 'signin' | 'reauth',
    principal: Principal | null,
  ): Promise<{
    flowId: string;
    options: PublicKeyCredentialRequestOptionsJSON;
  }> {
    const user = purpose === 'reauth' ? interactiveUser(principal) : null;
    const credentials = user
      ? await this.prisma.passkey.findMany({
          where: { userId: user.id },
          select: { credentialId: true, transports: true },
        })
      : [];
    if (user && credentials.length === 0) throw conflict('no_passkey');
    const options = await generateAuthenticationOptions({
      rpID: this.config.auth.rpId,
      userVerification: 'required',
      timeout: CEREMONY_TIMEOUT_MS,
      allowCredentials: credentials.map((item) => ({
        id: item.credentialId,
        transports: item.transports,
      })),
    });
    const flow: AuthFlow = {
      kind: 'auth',
      challenge: options.challenge,
      purpose,
      userId: user?.id ?? null,
      sessionId: user?.sessionId ?? null,
    };
    return {
      flowId: await this.flows.put('webauthn', flow, FLOW_TTL_SECONDS),
      options,
    };
  }

  async verifySignIn(
    input: PasskeyVerify,
    principal: Principal | null,
    request: Request,
    response: Response,
  ): Promise<SignInResult> {
    const flow = await this.flows.take(
      'webauthn',
      input.flowId,
      webauthnFlowSchema,
    );
    if (flow?.kind !== 'auth') throw badRequest('ceremony_expired');
    const passkey = await this.prisma.passkey.findUnique({
      where: { credentialId: input.credential.id },
      include: {
        user: { select: { id: true, webauthnId: true, status: true } },
      },
    });
    try {
      if (!passkey) throw unauthorized('passkey_unknown');
      const { userHandle } = input.credential.response;
      if (
        userHandle !== undefined &&
        userHandle !==
          Buffer.from(passkey.user.webauthnId).toString('base64url')
      ) {
        throw unauthorized('passkey_mismatch');
      }
      if (flow.purpose === 'reauth') {
        const user = interactiveUser(principal);
        if (
          user.id !== flow.userId ||
          user.sessionId !== flow.sessionId ||
          passkey.userId !== user.id
        ) {
          throw unauthorized('reauthentication_failed');
        }
      }
      const result = await verifyAuthenticationResponse({
        response: input.credential,
        expectedChallenge: flow.challenge,
        expectedOrigin: await this.origins(),
        expectedRPID: this.config.auth.rpId,
        requireUserVerification: true,
        credential: {
          id: passkey.credentialId,
          publicKey: new Uint8Array(passkey.publicKey),
          counter: Number(passkey.counter),
          transports: passkey.transports,
        },
      });
      if (!result.verified) throw unauthorized('passkey_rejected');
      await this.prisma.passkey.update({
        where: { id: passkey.id },
        data: {
          counter: BigInt(result.authenticationInfo.newCounter),
          backedUp: result.authenticationInfo.credentialBackedUp,
          deviceType: result.authenticationInfo.credentialDeviceType,
          lastUsedAt: new Date(),
        },
      });
    } catch (error) {
      await this.audit.record({
        action:
          flow.purpose === 'reauth' ? 'auth.reauthenticated' : 'auth.sign_in',
        outcome: 'failure',
        actor: passkey
          ? { actorType: 'user', actorId: passkey.userId }
          : undefined,
        request,
        details: {
          method: METHOD,
          code: error instanceof ApiError ? error.code : 'passkey_rejected',
        },
      });
      if (error instanceof ApiError) throw error;
      throw unauthorized('passkey_rejected');
    }

    if (flow.purpose === 'reauth' && flow.sessionId) {
      await this.sessions.markReauthenticated(flow.sessionId, METHOD);
      await this.audit.record({
        action: 'auth.reauthenticated',
        principal,
        request,
        details: { method: METHOD },
      });
      return { kind: 'reauthenticated' };
    }
    if (input.clientId) {
      return {
        kind: 'native',
        tokens: await this.signIn.native(
          passkey.userId,
          [METHOD],
          input.clientId,
          request,
        ),
      };
    }
    await this.signIn.browser(passkey.userId, [METHOD], request, response);
    return { kind: 'browser', userId: passkey.userId };
  }

  async addOptions(principal: Principal): Promise<{
    flowId: string;
    options: PublicKeyCredentialCreationOptionsJSON;
  }> {
    const user = await this.users.active(interactiveUser(principal).id);
    const existing = await this.prisma.passkey.findMany({
      where: { userId: user.id },
      select: { credentialId: true, transports: true },
    });
    return this.registrationOptions({
      mode: 'add',
      userId: user.id,
      webauthnId: Buffer.from(user.webauthnId).toString('base64url'),
      displayName: user.displayName,
      userName: user.email ?? user.displayName,
      invitation: null,
      exclude: existing.map((item) => ({
        id: item.credentialId,
        transports: item.transports,
      })),
    });
  }

  async signupOptions(input: PasskeySignupOptions): Promise<{
    flowId: string;
    options: PublicKeyCredentialCreationOptionsJSON;
  }> {
    const settings = await this.settings.get();
    const invitation = input.invitation
      ? await this.invitations.usable(input.invitation, {
          address: null,
          verified: false,
        })
      : null;
    const decision = signupDecision(settings, {
      hasInvitation: invitation !== null,
      providerAllowsSignup: true,
    });
    if (decision === 'closed') throw unauthorized('signup_closed');
    const displayName = cleanDisplayName(input.displayName, 'Member');
    return this.registrationOptions({
      mode: 'signup',
      userId: null,
      webauthnId: Buffer.from(newWebauthnId()).toString('base64url'),
      displayName,
      userName: displayName,
      invitation: input.invitation ?? null,
      exclude: [],
    });
  }

  private async registrationOptions(input: {
    mode: 'add' | 'signup';
    userId: string | null;
    webauthnId: string;
    displayName: string;
    userName: string;
    invitation: string | null;
    exclude: { id: string; transports: string[] }[];
  }): Promise<{
    flowId: string;
    options: PublicKeyCredentialCreationOptionsJSON;
  }> {
    const options = await generateRegistrationOptions({
      rpName: this.config.auth.rpName,
      rpID: this.config.auth.rpId,
      userName: input.userName,
      userDisplayName: input.displayName,
      userID: new Uint8Array(Buffer.from(input.webauthnId, 'base64url')),
      timeout: CEREMONY_TIMEOUT_MS,
      attestationType: 'none',
      excludeCredentials: input.exclude,
      authenticatorSelection: {
        residentKey: 'required',
        userVerification: 'required',
      },
    });
    const flow: RegisterFlow = {
      kind: 'register',
      challenge: options.challenge,
      mode: input.mode,
      userId: input.userId,
      webauthnId: input.webauthnId,
      displayName: input.displayName,
      invitation: input.invitation,
    };
    return {
      flowId: await this.flows.put('webauthn', flow, FLOW_TTL_SECONDS),
      options,
    };
  }

  async register(
    expected: 'add' | 'signup',
    input: PasskeyRegister,
    principal: Principal | null,
    request: Request,
    response: Response,
  ): Promise<{ passkey: PasskeyView; signIn?: SignInResult }> {
    const flow = await this.flows.take(
      'webauthn',
      input.flowId,
      webauthnFlowSchema,
    );
    if (flow?.kind !== 'register' || flow.mode !== expected)
      throw badRequest('ceremony_expired');
    if (flow.mode === 'add') {
      const user = interactiveUser(principal);
      if (user.id !== flow.userId)
        throw unauthorized('authentication_required');
    }
    const result = await verifyRegistrationResponse({
      response: input.credential,
      expectedChallenge: flow.challenge,
      expectedOrigin: await this.origins(),
      expectedRPID: this.config.auth.rpId,
      requireUserVerification: true,
    }).catch(() => {
      throw badRequest('passkey_rejected');
    });
    if (!result.verified) throw badRequest('passkey_rejected');
    const info = result.registrationInfo;
    const data = {
      credentialId: info.credential.id,
      publicKey: new Uint8Array(info.credential.publicKey),
      counter: BigInt(info.credential.counter),
      transports: info.credential.transports ?? [],
      deviceType: info.credentialDeviceType,
      backedUp: info.credentialBackedUp,
      aaguid: info.aaguid,
      name:
        input.name ??
        friendlyName(info.passkeyProviderMetadata?.friendlyNames) ??
        'Passkey',
    };
    const taken = await this.prisma.passkey.count({
      where: { credentialId: data.credentialId },
    });
    if (taken > 0) throw conflict('passkey_exists');

    if (flow.mode === 'add' && flow.userId) {
      const row = await this.prisma.passkey.create({
        data: { ...data, userId: flow.userId },
      });
      await this.audit.record({
        action: 'account.passkey_added',
        principal,
        target: { type: 'passkey', id: row.id },
        request,
      });
      return { passkey: passkeyView(row) };
    }

    const invitation = flow.invitation
      ? await this.invitations.usable(flow.invitation, {
          address: null,
          verified: false,
        })
      : null;
    const settings = await this.settings.get();
    if (
      signupDecision(settings, {
        hasInvitation: invitation !== null,
        providerAllowsSignup: true,
      }) === 'closed'
    ) {
      throw unauthorized('signup_closed');
    }
    const { user, row } = await this.prisma.$transaction(async (tx) => {
      const created = await this.users.create(
        {
          displayName: flow.displayName,
          email: null,
          emailVerified: false,
          avatarUrl: null,
          webauthnId: new Uint8Array(Buffer.from(flow.webauthnId, 'base64url')),
        },
        tx,
      );
      const passkey = await tx.passkey.create({
        data: { ...data, userId: created.id },
      });
      if (invitation)
        await this.invitations.consume(invitation, created.id, tx);
      return { user: created, row: passkey };
    });
    await this.audit.record({
      action: 'account.created',
      actor: { actorType: 'user', actorId: user.id },
      target: { type: 'user', id: user.id },
      request,
      details: { method: METHOD, invitation: invitation?.id ?? null },
    });
    if (input.clientId) {
      return {
        passkey: passkeyView(row),
        signIn: {
          kind: 'native',
          tokens: await this.signIn.native(
            user.id,
            [METHOD],
            input.clientId,
            request,
          ),
        },
      };
    }
    await this.signIn.browser(user.id, [METHOD], request, response);
    return {
      passkey: passkeyView(row),
      signIn: { kind: 'browser', userId: user.id },
    };
  }
}

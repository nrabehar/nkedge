import { Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';

import { AuditService } from '@core/auth/audit.service';
import { SessionService, type NativeTokens } from '@core/auth/session.service';
import {
  hashToken,
  newToken,
  pkceChallenge,
  sameSecret,
} from '@core/auth/tokens';
import { badRequest } from '@common/errors/api.errors';
import { FlowStore } from './flow-store.service';
import { NativeClientsService } from './native-clients.service';
import { UsersService } from './users.service';
import {
  codeGrantSchema,
  type CodeGrant,
  type NativeRequest,
} from './flow.schemas';

const CODE_TTL_SECONDS = 60;

export interface SignedIn {
  userId: string;
  methods: string[];
  sessionId: string;
}

@Injectable()
export class SignInService {
  constructor(
    private readonly sessions: SessionService,
    private readonly users: UsersService,
    private readonly flows: FlowStore,
    private readonly clients: NativeClientsService,
    private readonly audit: AuditService,
  ) {}

  async browser(
    userId: string,
    methods: string[],
    request: Request,
    response: Response,
  ): Promise<SignedIn> {
    await this.users.active(userId);
    const sessionId = await this.sessions.startBrowser(
      { userId, methods, request },
      response,
    );
    await this.audit.record({
      action: 'auth.sign_in',
      actor: { actorType: 'user', actorId: userId },
      sessionId,
      request,
      details: { methods, kind: 'browser' },
    });
    return { userId, methods, sessionId };
  }

  async native(
    userId: string,
    methods: string[],
    clientId: string,
    request: Request,
    deviceKeyId: string | null = null,
  ): Promise<NativeTokens> {
    await this.users.active(userId);
    const client = await this.clients.enabled(clientId);
    const tokens = await this.sessions.startNative({
      userId,
      methods,
      request,
      clientId: client.id,
      deviceKeyId,
    });
    await this.audit.record({
      action: 'auth.sign_in',
      actor: { actorType: 'user', actorId: userId },
      sessionId: tokens.session_id,
      request,
      details: { methods, kind: 'native', client: clientId },
    });
    return tokens;
  }

  async issueCode(
    userId: string,
    methods: string[],
    native: NativeRequest,
  ): Promise<string> {
    await this.users.active(userId);
    const code = newToken('code');
    const grant: CodeGrant = {
      userId,
      clientId: native.clientId,
      redirectUri: native.redirectUri,
      codeChallenge: native.codeChallenge,
      methods,
    };
    await this.flows.put('code', grant, CODE_TTL_SECONDS, hashToken(code));
    const target = new URL(native.redirectUri);
    target.searchParams.set('code', code);
    if (native.appState) target.searchParams.set('state', native.appState);
    return target.toString();
  }

  async exchangeCode(
    input: {
      code: string;
      codeVerifier: string;
      clientId: string;
      redirectUri: string;
    },
    request: Request,
  ): Promise<NativeTokens> {
    const grant = await this.flows.take(
      'code',
      hashToken(input.code),
      codeGrantSchema,
    );
    if (
      !grant ||
      grant.clientId !== input.clientId ||
      grant.redirectUri !== input.redirectUri ||
      !sameSecret(pkceChallenge(input.codeVerifier), grant.codeChallenge)
    ) {
      throw badRequest('invalid_grant');
    }
    return this.native(grant.userId, grant.methods, grant.clientId, request);
  }
}

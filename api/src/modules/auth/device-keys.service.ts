import { createPublicKey, randomBytes, verify } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';

import { badRequest, notFound, unauthorized } from '@common/errors/api.errors';
import { AuditService } from '@core/auth/audit.service';
import type { Principal } from '@core/auth/principal';
import { SessionService, type NativeTokens } from '@core/auth/session.service';
import { PrismaService } from '@core/database/prisma.service';
import type { DeviceKey } from '$prisma/client';
import type { DeviceVerify } from './auth.schemas';
import { FlowStore } from './flow-store.service';
import { NativeClientsService } from './native-clients.service';
import { SignInService } from './sign-in.service';
import { deviceFlowSchema, type DeviceFlow } from './flow.schemas';

const FLOW_TTL_SECONDS = 120;
const CHALLENGE_BYTES = 32;
const METHOD = 'device_key';
const ALGORITHM = 'ES256';

export const deviceKeyInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  publicKey: z.base64().max(400),
  clientId: z.string().min(1).max(100).optional(),
});
export type DeviceKeyInput = z.infer<typeof deviceKeyInputSchema>;

export interface DeviceKeyView {
  id: string;
  name: string;
  algorithm: string;
  createdAt: Date;
  lastUsedAt: Date | null;
}

const deviceKeyView = (row: DeviceKey): DeviceKeyView => ({
  id: row.id,
  name: row.name,
  algorithm: row.algorithm,
  createdAt: row.createdAt,
  lastUsedAt: row.lastUsedAt,
});

export const parseDevicePublicKey = (
  base64: string,
): Uint8Array<ArrayBuffer> => {
  const der = Buffer.from(base64, 'base64');
  let key;
  try {
    key = createPublicKey({ key: der, format: 'der', type: 'spki' });
  } catch {
    throw badRequest(
      'invalid_public_key',
      'expected a DER encoded SubjectPublicKeyInfo',
    );
  }
  if (
    key.asymmetricKeyType !== 'ec' ||
    key.asymmetricKeyDetails?.namedCurve !== 'prime256v1'
  ) {
    throw badRequest('invalid_public_key', 'only P-256 keys are accepted');
  }
  return new Uint8Array(der);
};

export const verifyDeviceSignature = (
  publicKey: Uint8Array,
  challenge: string,
  signatureBase64: string,
): boolean => {
  try {
    return verify(
      'sha256',
      Buffer.from(challenge, 'utf8'),
      {
        key: createPublicKey({
          key: Buffer.from(publicKey),
          format: 'der',
          type: 'spki',
        }),
        dsaEncoding: 'der',
      },
      Buffer.from(signatureBase64, 'base64'),
    );
  } catch {
    return false;
  }
};

@Injectable()
export class DeviceKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly flows: FlowStore,
    private readonly signIn: SignInService,
    private readonly sessions: SessionService,
    private readonly clients: NativeClientsService,
    private readonly audit: AuditService,
  ) {}

  async list(userId: string): Promise<DeviceKeyView[]> {
    const rows = await this.prisma.deviceKey.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(deviceKeyView);
  }

  async register(
    userId: string,
    input: DeviceKeyInput,
  ): Promise<DeviceKeyView> {
    const publicKey = parseDevicePublicKey(input.publicKey);
    const client = input.clientId
      ? await this.clients.enabled(input.clientId)
      : null;
    const row = await this.prisma.deviceKey.create({
      data: {
        userId,
        name: input.name,
        publicKey,
        algorithm: ALGORITHM,
        clientId: client?.id ?? null,
      },
    });
    return deviceKeyView(row);
  }

  async rename(
    userId: string,
    id: string,
    name: string,
  ): Promise<DeviceKeyView> {
    const found = await this.prisma.deviceKey.findFirst({
      where: { id, userId },
    });
    if (!found) throw notFound('device_key_not_found');
    return deviceKeyView(
      await this.prisma.deviceKey.update({ where: { id }, data: { name } }),
    );
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.prisma.deviceKey.deleteMany({
      where: { id, userId },
    });
    if (result.count === 0) throw notFound('device_key_not_found');
  }

  async challenge(
    deviceKeyId: string,
  ): Promise<{ flowId: string; challenge: string }> {
    const challenge = randomBytes(CHALLENGE_BYTES).toString('base64url');
    const flow: DeviceFlow = { deviceKeyId, challenge };
    return {
      flowId: await this.flows.put('device', flow, FLOW_TTL_SECONDS),
      challenge,
    };
  }

  async verify(
    input: DeviceVerify,
    principal: Principal | null,
    request: Request,
  ): Promise<{ tokens?: NativeTokens; reauthenticated?: boolean }> {
    const flow = await this.flows.take(
      'device',
      input.flowId,
      deviceFlowSchema,
    );
    if (!flow) throw badRequest('ceremony_expired');
    const key = await this.prisma.deviceKey.findUnique({
      where: { id: flow.deviceKeyId },
      include: { client: { select: { clientId: true, enabled: true } } },
    });
    const valid =
      key !== null &&
      (!key.client ||
        (key.client.enabled && key.client.clientId === input.clientId)) &&
      verifyDeviceSignature(key.publicKey, flow.challenge, input.signature);
    if (!key || !valid) {
      await this.audit.record({
        action: 'auth.sign_in',
        outcome: 'failure',
        actor: key ? { actorType: 'user', actorId: key.userId } : undefined,
        request,
        details: { method: METHOD, code: 'device_signature_rejected' },
      });
      throw unauthorized('device_signature_rejected');
    }
    await this.prisma.deviceKey.update({
      where: { id: key.id },
      data: { lastUsedAt: new Date() },
    });
    if (input.purpose === 'reauth') {
      if (
        principal?.type !== 'user' ||
        principal.via !== 'native' ||
        principal.id !== key.userId ||
        !principal.sessionId
      ) {
        throw unauthorized('reauthentication_failed');
      }
      await this.sessions.markReauthenticated(principal.sessionId, METHOD);
      await this.audit.record({
        action: 'auth.reauthenticated',
        principal,
        request,
        details: { method: METHOD },
      });
      return { reauthenticated: true };
    }
    return {
      tokens: await this.signIn.native(
        key.userId,
        [METHOD],
        input.clientId,
        request,
        key.id,
      ),
    };
  }
}

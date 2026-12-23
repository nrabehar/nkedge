import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { badRequest, conflict, notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database/prisma.service';
import { Prisma, type NativeClient } from '$prisma/client';

const CERT_HASH = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

const redirectSchema = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    try {
      const url = new URL(value);
      if (url.hash) return false;
      if (url.protocol === 'https:') return true;
      return /^[a-z][a-z0-9+.-]*\.[a-z0-9+.-]+:$/.test(url.protocol);
    } catch {
      return false;
    }
  }, 'must be an https URL or a reverse-domain custom scheme such as com.example.app:/callback');

export const clientInputSchema = z.strictObject({
  clientId: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9._-]{2,80}$/),
  name: z.string().trim().min(1).max(80),
  platform: z.enum(['ios', 'android']),
  appId: z.string().trim().min(3).max(200),
  redirectUris: z.array(redirectSchema).min(1).max(10),
  certificateHashes: z
    .array(
      z
        .string()
        .trim()
        .toUpperCase()
        .regex(CERT_HASH, 'SHA-256 fingerprint like AB:CD:…'),
    )
    .max(10)
    .default([]),
  enabled: z.boolean().default(true),
});
export type ClientInput = z.infer<typeof clientInputSchema>;
export const clientPatchSchema = clientInputSchema.partial().strict();
export type ClientPatch = z.infer<typeof clientPatchSchema>;

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

const androidOrigin = (fingerprint: string): string =>
  `android:apk-key-hash:${Buffer.from(fingerprint.replaceAll(':', ''), 'hex').toString('base64url')}`;

const checkShape = (input: ClientInput): void => {
  if (input.platform === 'android' && input.certificateHashes.length === 0) {
    throw badRequest(
      'certificate_required',
      'Android apps need their signing certificate fingerprint',
    );
  }
};

@Injectable()
export class NativeClientsService {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<NativeClient[]> {
    return this.prisma.nativeClient.findMany({ orderBy: { name: 'asc' } });
  }

  async enabled(clientId: string): Promise<NativeClient> {
    const row = await this.prisma.nativeClient.findUnique({
      where: { clientId },
    });
    if (!row || !row.enabled) throw badRequest('invalid_client');
    return row;
  }

  async requireRedirect(
    clientId: string,
    redirectUri: string,
  ): Promise<NativeClient> {
    const row = await this.enabled(clientId);
    if (!row.redirectUris.includes(redirectUri))
      throw badRequest('invalid_redirect_uri');
    return row;
  }

  async webauthnOrigins(): Promise<string[]> {
    const rows = await this.prisma.nativeClient.findMany({
      where: { enabled: true, platform: 'android' },
      select: { certificateHashes: true },
    });
    return rows.flatMap((row) => row.certificateHashes.map(androidOrigin));
  }

  async create(input: ClientInput): Promise<NativeClient> {
    checkShape(input);
    try {
      return await this.prisma.nativeClient.create({ data: input });
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('client_id_taken');
      throw error;
    }
  }

  async update(id: string, patch: ClientPatch): Promise<NativeClient> {
    const current = await this.prisma.nativeClient.findUnique({
      where: { id },
    });
    if (!current) throw notFound('client_not_found');
    const next = clientInputSchema.parse({ ...current, ...patch });
    checkShape(next);
    try {
      const row = await this.prisma.nativeClient.update({
        where: { id },
        data: next,
      });
      if (!next.enabled) {
        await this.prisma.session.updateMany({
          where: { clientId: id, revokedAt: null },
          data: { revokedAt: new Date(), revokedReason: 'client_disabled' },
        });
      }
      return row;
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('client_id_taken');
      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    const result = await this.prisma.nativeClient.deleteMany({ where: { id } });
    if (result.count === 0) throw notFound('client_not_found');
  }
}

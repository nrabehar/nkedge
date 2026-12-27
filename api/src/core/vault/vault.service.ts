import { HttpStatus, Injectable } from '@nestjs/common';

import { ApiError, badRequest, notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import { ConfigService } from '$config/config.service';
import { openSecret, sealSecret, type SealedSecret } from './vault.crypto';

const PLACEHOLDER = /\{\{secret:([A-Za-z0-9_.-]+)\}\}/g;
const NAME = /^[A-Za-z0-9_.-]+$/;
const HINT_LENGTH = 4;
const MIN_HINT_SOURCE_LENGTH = 12;

const hintOf = (value: string): string =>
  value.length >= MIN_HINT_SOURCE_LENGTH
    ? `…${value.slice(-HINT_LENGTH)}`
    : '…';

const toSealed = (row: {
  keyVersion: string;
  wrappedKey: Uint8Array;
  payload: Uint8Array;
}): SealedSecret => ({
  keyVersion: row.keyVersion,
  wrappedKey: Buffer.from(row.wrappedKey),
  payload: Buffer.from(row.payload),
});

@Injectable()
export class VaultService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async save(name: string, value: string): Promise<void> {
    if (!NAME.test(name)) throw badRequest('invalid_secret_name');
    const [active] = this.config.vault.masterKeys;
    if (!active)
      throw new ApiError(
        'vault_not_configured',
        HttpStatus.SERVICE_UNAVAILABLE,
        'set VAULT_MASTER_KEYS to store secrets',
      );
    const sealed = sealSecret(value, name, active);
    const data = {
      keyVersion: sealed.keyVersion,
      wrappedKey: new Uint8Array(sealed.wrappedKey),
      payload: new Uint8Array(sealed.payload),
      hint: hintOf(value),
    };
    await this.prisma.secret.upsert({
      where: { name },
      create: { name, ...data },
      update: data,
    });
  }

  async missing(names: readonly string[]): Promise<string[]> {
    if (names.length === 0) return [];
    const rows = await this.prisma.secret.findMany({
      where: { name: { in: [...names] } },
      select: { name: true },
    });
    const known = new Set(rows.map((row) => row.name));
    return names.filter((name) => !known.has(name));
  }

  async forget(name: string): Promise<void> {
    await this.prisma.secret.deleteMany({ where: { name } });
  }

  async resolve(value: unknown): Promise<unknown> {
    if (typeof value === 'string') return this.resolveText(value);
    if (Array.isArray(value)) {
      return Promise.all(value.map((item: unknown) => this.resolve(item)));
    }
    if (typeof value === 'object' && value !== null) {
      const entries = await Promise.all(
        Object.entries(value).map(
          async ([key, item]) => [key, await this.resolve(item)] as const,
        ),
      );
      return Object.fromEntries(entries);
    }
    return value;
  }

  private async resolveText(text: string): Promise<string> {
    const names = new Set(
      [...text.matchAll(PLACEHOLDER)].map((match) => match[1] ?? ''),
    );
    if (names.size === 0) return text;
    const values = new Map<string, string>();
    for (const name of names) values.set(name, await this.reveal(name));
    return text.replace(
      PLACEHOLDER,
      (_, name: string) => values.get(name) ?? '',
    );
  }

  private async reveal(name: string): Promise<string> {
    const row = await this.prisma.secret.findUnique({ where: { name } });
    if (!row) throw notFound('secret_not_found', name);
    return openSecret(toSealed(row), name, this.config.vault.masterKeys);
  }
}

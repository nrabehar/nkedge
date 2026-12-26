import { Injectable } from '@nestjs/common';

import { secretNames } from '@common/config-fields';
import { conflict, notFound } from '@common/errors/api.errors';
import { AuthzService } from '@core/authz';
import { isMissingRecord, PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import { VaultService } from '@core/vault';
import type { SecretView } from './admin.types';

const SECRET_VIEW = { name: true, hint: true, updatedAt: true } as const;

@Injectable()
export class SecretsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly authz: AuthzService,
  ) {}

  async secrets(principal: Principal): Promise<SecretView[]> {
    const rows = await this.prisma.secret.findMany({
      orderBy: { name: 'asc' },
      select: SECRET_VIEW,
    });
    const allowed = await this.authz.filter(
      principal,
      'secret',
      rows.map((row) => row.name),
      'view',
    );
    return rows.filter((row) => allowed.has(row.name));
  }

  async saveSecret(name: string, value: string): Promise<SecretView> {
    await this.vault.save(name, value);
    const row = await this.prisma.secret.findUnique({
      where: { name },
      select: SECRET_VIEW,
    });
    if (!row) throw notFound('secret_not_found', name);
    return row;
  }

  async deleteSecret(name: string): Promise<void> {
    const sources = [
      ...(await this.prisma.dataSource.findMany({
        select: { name: true, config: true },
      })),
      ...(await this.prisma.macroSource.findMany({
        select: { name: true, config: true },
      })),
      ...(
        await this.prisma.aiProvider.findMany({
          select: { name: true, apiKey: true },
        })
      ).map((item) => ({ name: item.name, config: { apiKey: item.apiKey } })),
    ];
    const users = sources.filter((item) =>
      secretNames(item.config).includes(name),
    );
    if (users.length > 0) {
      throw conflict(
        'secret_in_use',
        users.map((item) => item.name).join(', '),
      );
    }
    try {
      await this.prisma.secret.delete({ where: { name } });
    } catch (error) {
      if (isMissingRecord(error)) throw notFound('secret_not_found', name);
      throw error;
    }
  }
}

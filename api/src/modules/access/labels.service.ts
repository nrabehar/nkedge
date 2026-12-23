import { Injectable } from '@nestjs/common';

import { PLATFORM_ID } from '@core/authz/nkedge-model';
import { PrismaService } from '@core/database/prisma.service';

export interface Ref {
  type: string;
  id: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const key = (ref: Ref): string => `${ref.type}:${ref.id}`;

@Injectable()
export class LabelsService {
  constructor(private readonly prisma: PrismaService) {}

  async labels(refs: Ref[]): Promise<Map<string, string>> {
    const ids = (type: string) => [
      ...new Set(
        refs
          .filter((ref) => ref.type === type && UUID.test(ref.id))
          .map((ref) => ref.id),
      ),
    ];
    const names = (type: string) => [
      ...new Set(refs.filter((ref) => ref.type === type).map((ref) => ref.id)),
    ];
    const [users, groups, accounts, sources, instruments, families, entries] =
      await Promise.all([
        this.prisma.user.findMany({
          where: { id: { in: ids('user') } },
          select: { id: true, displayName: true, email: true },
        }),
        this.prisma.group.findMany({
          where: { id: { in: ids('group') } },
          select: { id: true, name: true },
        }),
        this.prisma.serviceAccount.findMany({
          where: { id: { in: ids('service_account') } },
          select: { id: true, name: true },
        }),
        this.prisma.dataSource.findMany({
          where: { id: { in: ids('data_source') } },
          select: { id: true, name: true },
        }),
        this.prisma.instrument.findMany({
          where: { id: { in: ids('instrument') } },
          select: { id: true, symbol: true },
        }),
        this.prisma.libraryFamily.findMany({
          where: { id: { in: ids('library_family') } },
          select: { id: true, name: true },
        }),
        this.prisma.libraryEntry.findMany({
          where: { id: { in: ids('library_entry') } },
          select: { id: true, name: true },
        }),
      ]);
    const result = new Map<string, string>();
    for (const row of users)
      result.set(
        `user:${row.id}`,
        row.email ? `${row.displayName} <${row.email}>` : row.displayName,
      );
    for (const row of groups) result.set(`group:${row.id}`, row.name);
    for (const row of accounts)
      result.set(`service_account:${row.id}`, row.name);
    for (const row of sources) result.set(`data_source:${row.id}`, row.name);
    for (const row of instruments)
      result.set(`instrument:${row.id}`, row.symbol);
    for (const row of families)
      result.set(`library_family:${row.id}`, row.name);
    for (const row of entries) result.set(`library_entry:${row.id}`, row.name);
    for (const id of names('secret')) result.set(`secret:${id}`, id);
    for (const ref of refs) {
      if (ref.type === 'platform' && ref.id === PLATFORM_ID)
        result.set(key(ref), 'NkEdge');
      if (ref.id === '*') result.set(key(ref), '*');
    }
    return result;
  }
}

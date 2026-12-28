import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { conflict, notFound } from '@common/errors/api.errors';
import { isUniqueViolation, PrismaService } from '@core/database';
import { subjectOf, type Principal } from '@core/principal';
import { viewQuerySchema, type ViewQuery } from './conditions';

export const viewBodySchema = z.strictObject({
  name: z.string().trim().min(1).max(60),
  query: viewQuerySchema,
});
export type ViewBody = z.infer<typeof viewBodySchema>;

export interface SavedView {
  id: string;
  name: string;
  query: ViewQuery;
}

const MAX_VIEWS = 50;

export const ownerOf = (principal: Principal): string => {
  const subject = subjectOf(principal);
  return subject ? `${subject.type}:${subject.id}` : 'dev';
};

@Injectable()
export class ViewStore {
  constructor(private readonly prisma: PrismaService) {}

  async list(owner: string): Promise<SavedView[]> {
    const rows = await this.prisma.marketView.findMany({
      where: { owner },
      orderBy: { createdAt: 'asc' },
    });
    return rows.flatMap(({ id, name, query }) => {
      const parsed = viewQuerySchema.safeParse(query);
      return parsed.success ? [{ id, name, query: parsed.data }] : [];
    });
  }

  async find(owner: string, id: string): Promise<SavedView | undefined> {
    return (await this.list(owner)).find((view) => view.id === id);
  }

  async create(owner: string, body: ViewBody): Promise<SavedView> {
    const count = await this.prisma.marketView.count({ where: { owner } });
    if (count >= MAX_VIEWS) throw conflict('too_many_views');
    const { id } = await this.named(() =>
      this.prisma.marketView.create({
        data: { owner, ...body },
        select: { id: true },
      }),
    );
    return { id, ...body };
  }

  async update(owner: string, id: string, body: ViewBody): Promise<SavedView> {
    const { count } = await this.named(() =>
      this.prisma.marketView.updateMany({ where: { id, owner }, data: body }),
    );
    if (count === 0) throw notFound('view_not_found');
    return { id, ...body };
  }

  async remove(owner: string, id: string): Promise<void> {
    const { count } = await this.prisma.marketView.deleteMany({
      where: { id, owner },
    });
    if (count === 0) throw notFound('view_not_found');
  }

  private async named<Result>(write: () => Promise<Result>): Promise<Result> {
    try {
      return await write();
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('view_name_taken');
      throw error;
    }
  }
}

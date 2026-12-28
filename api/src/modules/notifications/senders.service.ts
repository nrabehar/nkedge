import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '@core/database';
import { DeliveryError } from './delivery-error';
import { mailServerSchema, sendMail, type MailServer } from './mail-server';
import { newCode, ProofsService } from './proofs.service';
import { NotificationSettingsService } from './notification-settings.service';
import { SecretStore } from './secret-store.service';
import { botUsername, TELEGRAM_API } from './telegram-bot';
import { TestQuota } from './test-quota.service';

const EMAIL = 'email';
const TELEGRAM = 'telegram';

export const mailInputSchema = z.object({
  ...mailServerSchema.shape,
  password: z.string().max(1000).optional(),
  sendTo: z.email().max(320),
});
export type MailInput = z.infer<typeof mailInputSchema>;

export const botInputSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^\d+:[A-Za-z0-9_-]{20,}$/)
    .optional(),
  apiUrl: z
    .url({ protocol: /^https?$/ })
    .max(300)
    .default(TELEGRAM_API),
});
export type BotInput = z.infer<typeof botInputSchema>;

const botConfigSchema = z.object({
  username: z.string(),
  apiUrl: z.string(),
});

export interface SendersView {
  email: (MailServer & { testedAt: string }) | null;
  telegram: { username: string; apiUrl: string; testedAt: string } | null;
}

@Injectable()
export class SendersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly secrets: SecretStore,
    private readonly proofs: ProofsService,
    private readonly settings: NotificationSettingsService,
    private readonly quota: TestQuota,
  ) {}

  async list(): Promise<SendersView> {
    const rows = await this.prisma.messageSender.findMany();
    const email = rows.find((row) => row.kind === EMAIL);
    const telegram = rows.find((row) => row.kind === TELEGRAM);
    return {
      email: email
        ? {
            ...mailServerSchema.parse(email.config),
            testedAt: email.testedAt.toISOString(),
          }
        : null,
      telegram: telegram
        ? {
            ...botConfigSchema.parse(telegram.config),
            testedAt: telegram.testedAt.toISOString(),
          }
        : null,
    };
  }

  async testMail(owner: string, input: MailInput): Promise<{ proof: string }> {
    await this.quota.take(owner);
    const code = newCode();
    const { password, sendTo, ...server } = await this.withPassword(input);
    await sendMail(
      { server, password, ...(await this.limits()) },
      {
        to: sendTo,
        subject: `NkEdge: your code is ${code}`,
        text: `The mail server works. Type this code in NkEdge to save it: ${code}`,
        html: `<p>The mail server works. Type this code in NkEdge to save it:</p><p style="font-size:24px"><strong>${code}</strong></p>`,
      },
    );
    return {
      proof: await this.proofs.issue(owner, { ...server, password }, code),
    };
  }

  async saveMail(
    owner: string,
    input: MailInput,
    proof: string,
    code: string,
  ): Promise<void> {
    const { password, sendTo: _, ...server } = await this.withPassword(input);
    await this.proofs.use(owner, { ...server, password }, proof, code);
    await this.secrets.save(EMAIL, { password });
    await this.store(EMAIL, server);
  }

  async testBot(
    owner: string,
    input: BotInput,
  ): Promise<{ proof: string; username: string }> {
    await this.quota.take(owner);
    const token = await this.botToken(input);
    const username = await botUsername({
      apiUrl: input.apiUrl,
      token,
      ...(await this.limits()),
    });
    const subject = { apiUrl: input.apiUrl, token, username };
    return { username, proof: await this.proofs.issue(owner, subject) };
  }

  async saveBot(
    owner: string,
    input: BotInput,
    username: string,
    proof: string,
  ): Promise<void> {
    const token = await this.botToken(input);
    const { apiUrl } = input;
    await this.proofs.use(owner, { apiUrl, token, username }, proof);
    await this.secrets.save(TELEGRAM, { token });
    await this.store(TELEGRAM, { username, apiUrl });
  }

  async remove(kind: typeof EMAIL | typeof TELEGRAM): Promise<void> {
    await this.prisma.messageSender.deleteMany({ where: { kind } });
    await this.secrets.forget(kind);
  }

  async mail(): Promise<{ server: MailServer; password: string }> {
    const config = await this.config(EMAIL);
    const { password = '' } = await this.secrets.read(EMAIL);
    return { server: mailServerSchema.parse(config), password };
  }

  async telegram(): Promise<{
    username: string;
    apiUrl: string;
    token: string;
  }> {
    const config = await this.config(TELEGRAM);
    const { token = '' } = await this.secrets.read(TELEGRAM);
    return { ...botConfigSchema.parse(config), token };
  }

  async limits(): Promise<{ timeoutMs: number; internalHosts: string[] }> {
    const settings = await this.settings.current();
    return {
      timeoutMs: settings.sendTimeoutSeconds * 1000,
      internalHosts: settings.internalHosts,
    };
  }

  private async withPassword(
    input: MailInput,
  ): Promise<MailInput & { password: string }> {
    if (input.password !== undefined)
      return { ...input, password: input.password };
    const saved = await this.mail().catch(() => undefined);
    const sameServer =
      saved?.server.host === input.host && saved.server.user === input.user;
    return { ...input, password: sameServer ? saved.password : '' };
  }

  private async botToken(input: BotInput): Promise<string> {
    if (input.token) return input.token;
    const saved = await this.telegram();
    if (saved.apiUrl !== input.apiUrl) {
      throw new DeliveryError('not_configured');
    }
    return saved.token;
  }

  private async config(kind: string): Promise<unknown> {
    const row = await this.prisma.messageSender.findUnique({ where: { kind } });
    if (!row) throw new DeliveryError('not_configured');
    return row.config;
  }

  private async store(
    kind: string,
    config: MailServer | z.infer<typeof botConfigSchema>,
  ): Promise<void> {
    const testedAt = new Date();
    await this.prisma.messageSender.upsert({
      where: { kind },
      create: { kind, config, testedAt },
      update: { config, testedAt },
    });
  }
}

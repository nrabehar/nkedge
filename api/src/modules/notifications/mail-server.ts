import { createTransport } from 'nodemailer';
import { z } from 'zod';

import { AddressRefused, resolvePublic } from '@core/http';
import { DeliveryError } from './delivery-error';

export const MAIL_SECURITY = ['tls', 'starttls', 'none'] as const;

export const mailServerSchema = z.object({
  host: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9.:-]+$/)
    .max(253),
  port: z.int().min(1).max(65_535),
  security: z.enum(MAIL_SECURITY),
  user: z.string().trim().max(320),
  from: z.email().max(320),
});

export type MailServer = z.infer<typeof mailServerSchema>;

export interface MailAccess {
  server: MailServer;
  password: string;
  timeoutMs: number;
  internalHosts: readonly string[];
}

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
  messageId?: string;
}

const textOf = (error: unknown, key: 'code' | 'responseCode'): unknown =>
  typeof error === 'object' && error !== null
    ? Reflect.get(error, key)
    : undefined;

export const mailFailure = (error: unknown): DeliveryError => {
  if (error instanceof AddressRefused) return new DeliveryError(error.reason);
  const code = textOf(error, 'code');
  const status = Number(textOf(error, 'responseCode') ?? 0);
  if (code === 'EAUTH') return new DeliveryError('unauthorized');
  if (code === 'ETIMEDOUT') return new DeliveryError('timeout');
  if (status >= 500) return new DeliveryError('refused');
  if (status >= 400) return new DeliveryError('server_error');
  if (['ECONNECTION', 'ESOCKET', 'EDNS', 'ECONNREFUSED'].includes(String(code)))
    return new DeliveryError('unreachable');
  return new DeliveryError('unexpected');
};

export const sendMail = async (
  access: MailAccess,
  mail: Mail,
): Promise<void> => {
  const { server, password, timeoutMs, internalHosts } = access;
  try {
    const target = await resolvePublic(server.host, internalHosts);
    const transport = createTransport({
      host: target.address,
      port: server.port,
      secure: server.security === 'tls',
      requireTLS: server.security === 'starttls',
      ignoreTLS: server.security === 'none',
      auth: server.user ? { user: server.user, pass: password } : undefined,
      tls: { servername: server.host },
      connectionTimeout: timeoutMs,
      greetingTimeout: timeoutMs,
      socketTimeout: timeoutMs,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    try {
      await transport.sendMail({
        from: { name: 'NkEdge', address: server.from },
        ...mail,
      });
    } finally {
      transport.close();
    }
  } catch (error) {
    throw mailFailure(error);
  }
};

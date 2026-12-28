import type { NotificationType } from './notification-types';

export interface OutgoingMessage {
  id: string;
  type: NotificationType | 'test';
  title: string;
  body: string;
  link: string;
  urgent: boolean;
  at: Date;
}

export const TEST_MESSAGE = {
  type: 'test',
  title: 'Test from NkEdge',
  body: 'It works. Your notifications will arrive here.',
  urgent: false,
} as const;

export const plainText = (message: OutgoingMessage): string =>
  [message.title, message.body, message.link].filter(Boolean).join('\n');

export const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export const clip = (text: string, length: number): string =>
  text.length <= length ? text : `${text.slice(0, length - 1)}…`;

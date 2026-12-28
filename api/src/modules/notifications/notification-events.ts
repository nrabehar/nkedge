import { z } from 'zod';

export const NOTIFICATION_EVENTS_CHANNEL = 'nkedge:notifications:events';

const eventSchema = z.object({
  owner: z.string().min(1),
  kind: z.enum(['notification', 'inbox', 'alerts', 'channels']),
  id: z.string().optional(),
});

export type NotificationEvent = z.infer<typeof eventSchema>;

export const encodeNotificationEvent = (event: NotificationEvent): string =>
  JSON.stringify(event);

export const decodeNotificationEvent = (
  text: string,
): NotificationEvent | undefined => {
  try {
    const parsed = eventSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

import type { FailureReason } from './delivery-error';
import type {
  ChannelKind,
  DeliveryStatus,
  NotificationType,
} from './notification-types';

export interface NotificationView {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  urgent: boolean;
  alertId: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationPage {
  items: NotificationView[];
  unread: number;
  next: string | null;
}

export interface ChannelView {
  id: string;
  kind: ChannelKind;
  name: string;
  destination: string;
  enabled: boolean;
  lastError: string | null;
  lastOkAt: string | null;
  createdAt: string;
}

export interface CreatedChannel extends ChannelView {
  signingSecret: string | null;
}

export interface ChannelOptions {
  pushKey: string;
  telegramBot: string | null;
  email: boolean;
  maxChannels: number;
}

export interface ChannelTest {
  proof: string;
  needsCode: boolean;
  destination: string;
}

export interface DeliveryView {
  id: string;
  notificationId: string;
  title: string;
  channelId: string;
  channel: string;
  kind: ChannelKind;
  status: DeliveryStatus;
  held: boolean;
  attempts: number;
  nextAt: string;
  reason: FailureReason | string | null;
  sentAt: string | null;
  createdAt: string;
}

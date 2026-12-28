import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Sse,
  type BeforeApplicationShutdown,
  type MessageEvent,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  concatMap,
  filter,
  from,
  interval,
  map,
  merge,
  Observable,
  Subject,
  takeUntil,
} from 'rxjs';

import { Authenticated, CurrentPrincipal } from '@core/auth';
import type { Principal } from '@core/principal';
import { InboxService } from './inbox.service';
import type { NotificationEvent } from './notification-events';
import { NotificationEventsService } from './notification-events.service';
import { ownerOf } from './notification-owner';
import {
  deliveriesQuerySchema,
  idSchema,
  inboxQuerySchema,
  readRequestSchema,
  type DeliveriesQuery,
  type InboxQuery,
  type ReadRequest,
} from './notification.schemas';
import type { DeliveryView, NotificationPage } from './notification.types';
import {
  preferencesPatchSchema,
  type Preferences,
  type PreferencesPatch,
} from './preferences';
import { PreferencesService } from './preferences.service';

const HEARTBEAT_MS = 15_000;

@ApiTags('notifications')
@Authenticated()
@Controller('notifications')
export class NotificationsController implements BeforeApplicationShutdown {
  private readonly closing = new Subject<void>();

  constructor(
    private readonly inbox: InboxService,
    private readonly preferences: PreferencesService,
    private readonly events: NotificationEventsService,
  ) {}

  beforeApplicationShutdown(): void {
    this.closing.next();
  }

  @Get()
  list(
    @Query({ schema: inboxQuerySchema }) query: InboxQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<NotificationPage> {
    return this.inbox.page(ownerOf(principal), query);
  }

  @Get('preferences')
  currentPreferences(
    @CurrentPrincipal() principal: Principal,
  ): Promise<Preferences> {
    return this.preferences.of(ownerOf(principal));
  }

  @Patch('preferences')
  updatePreferences(
    @Body({ schema: preferencesPatchSchema }) body: PreferencesPatch,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Preferences> {
    return this.preferences.update(ownerOf(principal), body);
  }

  @Get('deliveries')
  deliveries(
    @Query({ schema: deliveriesQuerySchema }) query: DeliveriesQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DeliveryView[]> {
    return this.inbox.deliveries(ownerOf(principal), {
      notificationId: query.notification,
      limit: query.limit,
    });
  }

  @Post('read')
  @HttpCode(204)
  mark(
    @Body({ schema: readRequestSchema }) body: ReadRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.inbox.mark(ownerOf(principal), body);
  }

  @Delete('read')
  @HttpCode(204)
  clearRead(@CurrentPrincipal() principal: Principal): Promise<void> {
    return this.inbox.clearRead(ownerOf(principal));
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.inbox.remove(ownerOf(principal), id);
  }

  @Sse('stream')
  stream(@CurrentPrincipal() principal: Principal): Observable<MessageEvent> {
    const owner = ownerOf(principal);
    return merge(
      this.events.events.pipe(
        filter((event) => event.owner === owner),
        concatMap((event) => from(this.messageOf(owner, event))),
      ),
      interval(HEARTBEAT_MS).pipe(
        map((): MessageEvent => ({ type: 'ping', data: '' })),
      ),
    ).pipe(takeUntil(this.closing));
  }

  private async messageOf(
    owner: string,
    event: NotificationEvent,
  ): Promise<MessageEvent> {
    const notification =
      event.kind === 'notification' && event.id
        ? await this.inbox.one(owner, event.id)
        : undefined;
    return notification
      ? { type: 'notification', data: notification }
      : {
          type: event.kind === 'notification' ? 'inbox' : event.kind,
          data: {},
        };
  }
}

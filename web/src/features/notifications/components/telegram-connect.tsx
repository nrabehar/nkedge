import { IconExternalLink } from '@tabler/icons-react'
import { useState } from 'react'

import { Button } from '@ui/button'
import { Status } from '@ui/status'

import { channelsApi, type TelegramLink } from '../api/channels-api'
import { notificationsCopy } from '../copy'
import { notificationKeys } from '../hooks/notification-keys'
import { useTelegramChat } from '../hooks/use-channels'
import { notificationsError, useNotificationsMutation } from '../hooks/use-notifications-mutation'

const copy = notificationsCopy.channelForm.telegram

export const TelegramConnect = ({
	bot,
	onFound,
}: {
	bot: string
	onFound: (code: string) => void
}) => {
	const [link, setLink] = useState<TelegramLink>()
	const chat = useTelegramChat(link?.code)
	const start = useNotificationsMutation(channelsApi.startTelegram, {
		refresh: [...notificationKeys.channels, 'none'],
		quiet: true,
	})
	const found = chat.data?.chat
	const [told, setTold] = useState<string>()
	if (found && link && told !== link.code) {
		setTold(link.code)
		queueMicrotask(() => onFound(link.code))
	}
	const problem = start.error ?? chat.error

	return (
		<div className="flex flex-col items-start gap-3">
			<p className="text-sm text-muted-foreground">{copy.step(link?.bot ?? bot)}</p>
			{link ? (
				<Button asChild variant="outline" size="sm">
					<a href={link.url} target="_blank" rel="noreferrer">
						<IconExternalLink />
						{copy.connect}
					</a>
				</Button>
			) : (
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={start.isPending}
					onClick={() =>
						start.mutate(undefined, {
							onSuccess: (next) => {
								setLink(next)
								window.open(next.url, '_blank', 'noopener')
							},
						})
					}
				>
					<IconExternalLink />
					{copy.connect}
				</Button>
			)}
			<div aria-live="polite" className="text-sm">
				{problem ? (
					<Status level="critical">{notificationsError(problem)}</Status>
				) : found ? (
					<Status level="success">{copy.found(found.name)}</Status>
				) : (
					link && <Status level="busy">{copy.waiting}</Status>
				)}
			</div>
		</div>
	)
}

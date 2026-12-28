import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { Button } from '@ui/button'
import { DetailDialog } from '@ui/form-dialog'
import { PageLoading } from '@ui/page-layout'

import { channelsApi } from '../api/channels-api'
import { notificationsCopy } from '../copy'
import { notificationsError } from '../hooks/use-notifications-mutation'

const copy = notificationsCopy.secret

export const SigningKeyDialog = ({ id, onClose }: { id: string; onClose: () => void }) => {
	const [copied, setCopied] = useState(false)
	const key = useQuery({
		queryKey: ['notification-signing-key', id],
		queryFn: () => channelsApi.signingSecret(id),
		gcTime: 0,
		retry: false,
	})
	return (
		<DetailDialog title={copy.title} description={copy.text} onClose={onClose}>
			{key.isPending && <PageLoading />}
			{key.isError && (
				<p className="text-sm text-destructive">{notificationsError(key.error)}</p>
			)}
			{key.data && (
				<div className="flex items-center gap-2">
					<code className="min-w-0 flex-1 rounded-md bg-muted px-3 py-2 font-data text-xs break-all">
						{key.data.secret}
					</code>
					<Button
						size="sm"
						variant="outline"
						onClick={() =>
							void navigator.clipboard
								.writeText(key.data.secret)
								.then(() => setCopied(true))
						}
					>
						{copied ? copy.copied : copy.copy}
					</Button>
				</div>
			)}
			<p className="text-sm text-muted-foreground">{copy.how}</p>
		</DetailDialog>
	)
}

import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { IconDownload } from '@tabler/icons-react'

import { ConfirmButton } from '#/admin/components/confirm-button'
import { Button } from '@ui/button'

import { accountApi } from '../../api/account-api'
import { accountCopy as copy } from '../../copy'
import { useAccountMutation } from '../../hooks/use-account'
import { Section } from './section'

export const DataSection = () => {
	const client = useQueryClient()
	const navigate = useNavigate()
	const remove = useAccountMutation(
		() => accountApi.remove(),
		() => copy.data.deleted,
	)

	return (
		<Section id="data" title={copy.data.title}>
			<div className="flex flex-col gap-4">
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
					<p className="max-w-xl text-sm text-muted-foreground">{copy.data.exportHint}</p>
					<Button size="sm" variant="outline" asChild>
						<a href={accountApi.exportUrl()} download>
							<IconDownload aria-hidden="true" />
							{copy.data.export}
						</a>
					</Button>
				</div>
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 px-4 py-3">
					<p className="max-w-xl text-sm text-muted-foreground">{copy.data.deleteHint}</p>
					<ConfirmButton
						label={copy.data.delete}
						question={copy.data.deleteConfirm}
						disabled={remove.isPending}
						onConfirm={() =>
							remove.mutate(undefined, {
								onSuccess: async () => {
									client.clear()
									await navigate({ to: '/login' })
								},
							})
						}
					/>
				</div>
			</div>
		</Section>
	)
}

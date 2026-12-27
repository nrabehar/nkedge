import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { documentName, thisDevice, workspace, workspaceApi } from '@/shared/workspace'
import { Button } from '@ui/button'
import { toast } from '@ui/toast-manager'

import { accountCopy, fillAuth } from '../../copy'
import { formatMoment } from '../../engine/moment'
import { accountOf, useSession } from '../../hooks/use-session'
import { Empty, Row, Rows, Section } from './section'

const copy = accountCopy.savedWork
const KEY = ['workspace']

const describe = (at: string, device: string | null) => (
	<>
		<span>{formatMoment(new Date(at))}</span>
		{device && <span>{device}</span>}
	</>
)

const Versions = ({ documentKey }: { documentKey: string }) => {
	const client = useQueryClient()
	const versions = useQuery({
		queryKey: [...KEY, 'versions', documentKey],
		queryFn: () => workspaceApi.versions(documentKey),
	})
	const restore = useMutation({
		mutationFn: async (revision: number) => {
			await workspace.flush()
			await workspaceApi.restore(documentKey, revision, thisDevice)
			await workspace.refresh()
			await client.invalidateQueries({ queryKey: KEY })
		},
		onSuccess: () => toast.success(copy.restored),
		onError: () => toast.error(copy.failed),
	})
	const items = versions.data ?? []

	if (versions.isError) return <Empty>{copy.failed}</Empty>
	if (versions.isPending) return null
	if (items.length === 0) return <Empty>{copy.noVersions}</Empty>
	return (
		<ul className="flex max-h-64 flex-col overflow-y-auto border-l pl-4">
			{items.map((version) => (
				<li
					key={version.revision}
					className="flex items-center justify-between gap-3 py-1.5 text-sm"
				>
					<span className="flex flex-wrap gap-x-3 text-muted-foreground">
						{describe(version.savedAt, version.device)}
					</span>
					<Button
						size="sm"
						variant="ghost"
						disabled={restore.isPending}
						onClick={() => restore.mutate(version.revision)}
						aria-label={fillAuth(copy.restoreNamed, {
							date: formatMoment(new Date(version.savedAt)),
						})}
					>
						{copy.restore}
					</Button>
				</li>
			))}
		</ul>
	)
}

export const SavedWorkSection = () => {
	const [open, setOpen] = useState<string>()
	const session = useSession().data
	const account = session ? accountOf(session) : null
	const overview = useQuery({
		queryKey: [...KEY, 'overview', account],
		queryFn: () => workspaceApi.overview(account ?? ''),
		enabled: account !== null,
	})
	const documents = overview.data?.documents

	return (
		<Section id="saved-work" title={copy.title} description={copy.description}>
			{overview.isError && <Empty>{copy.failed}</Empty>}
			{documents?.length === 0 && <Empty>{copy.empty}</Empty>}
			{documents && documents.length > 0 && (
				<Rows>
					{documents.map((document) => (
						<Row
							key={document.key}
							title={documentName(document.key)}
							meta={describe(document.updatedAt, document.device)}
							actions={
								<Button
									size="sm"
									variant="outline"
									aria-expanded={open === document.key}
									onClick={() =>
										setOpen((current) =>
											current === document.key ? undefined : document.key,
										)
									}
								>
									{copy.versions}
								</Button>
							}
						>
							{open === document.key && <Versions documentKey={document.key} />}
						</Row>
					))}
				</Rows>
			)}
		</Section>
	)
}

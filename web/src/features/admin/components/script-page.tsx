import { IconEye, IconEyeOff } from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'

import { Button } from '@ui/button'

import { libraryAdminApi } from '../api/library-admin-api'
import { useAdminMutation } from '../hooks/use-admin'
import {
	useLibraryCategories,
	useLibraryEntries,
	useLibraryFamilies,
} from '../hooks/use-library-admin'
import { adminCopy as copy } from '../copy'
import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { ConfirmButton } from '@ui/confirm-button'
import { Status } from '@ui/status'
import { ScriptEditor } from './script-editor'

type ScriptPageProps = {
	family: string
	script?: string
	category?: string
}

export const ScriptPage = ({ family: familySlug, script, category }: ScriptPageProps) => {
	const navigate = useNavigate()
	const families = useLibraryFamilies()
	const categories = useLibraryCategories()
	const entries = useLibraryEntries()

	const toggle = useAdminMutation(
		(args: { id: string; enabled: boolean }) =>
			libraryAdminApi.updateEntry(args.id, { enabled: args.enabled }),
		{ success: () => copy.common.updated },
	)
	const remove = useAdminMutation((id: string) => libraryAdminApi.deleteEntry(id), {
		success: () => copy.common.deleted,
	})

	if (families.isPending || categories.isPending || entries.isPending) return <PageLoading />

	const family = families.data?.find((item) => item.slug === familySlug)
	const entry =
		script === undefined
			? undefined
			: entries.data?.find((item) => item.family === familySlug && item.slug === script)
	const back = () =>
		void navigate({
			to: '/admin/library/$family',
			params: { family: familySlug },
			search: { category: entry?.category ?? category },
		})
	const trail = [
		<Link key="library" to="/admin/library">
			{copy.library.title}
		</Link>,
		...(family
			? [
					<Link key="family" to="/admin/library/$family" params={{ family: family.slug }}>
						{family.name}
					</Link>,
				]
			: []),
	]

	if (!family || (script !== undefined && !entry)) {
		return (
			<>
				<PageHeader trail={trail} title={copy.library.title} />
				<PageNotice
					action={
						<Button asChild variant="outline" size="sm">
							<Link to="/admin/library">{copy.common.back}</Link>
						</Button>
					}
				>
					{copy.common.notFound}
				</PageNotice>
			</>
		)
	}

	return (
		<>
			<PageHeader
				trail={trail}
				title={entry ? entry.name : copy.library.newScript}
				meta={
					entry && (
						<>
							<span className="font-mono">{entry.slug}</span>
							{!entry.enabled && <Status level="off">{copy.library.hidden}</Status>}
							<span>
								{copy.library.updatedAt} {entry.updatedAt.toLocaleString()}
							</span>
						</>
					)
				}
				actions={
					entry && (
						<>
							<Button
								variant="outline"
								size="sm"
								disabled={toggle.isPending}
								onClick={() =>
									toggle.mutate({ id: entry.id, enabled: !entry.enabled })
								}
							>
								{entry.enabled ? (
									<IconEyeOff aria-hidden="true" />
								) : (
									<IconEye aria-hidden="true" />
								)}
								{entry.enabled ? copy.library.hide : copy.library.show}
							</Button>
							<ConfirmButton
								label={copy.common.delete}
								title={`${copy.common.delete} ${entry.name}?`}
								question={copy.library.deleteScript}
								onConfirm={() => remove.mutate(entry.id, { onSuccess: back })}
							/>
						</>
					)
				}
			/>
			<ScriptEditor
				key={entry?.id ?? 'new'}
				existing={entry}
				family={family.slug}
				category={category}
				families={families.data ?? []}
				categories={categories.data ?? []}
				onDone={back}
			/>
		</>
	)
}

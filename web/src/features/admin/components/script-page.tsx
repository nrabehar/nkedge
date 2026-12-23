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
import { AdminHeader, AdminLoading, AdminNotice } from './admin-header'
import { ConfirmButton } from './confirm-button'
import { ScriptEditor } from './script-editor'
import { EnabledBadge } from './state-badge'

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

	if (families.isPending || categories.isPending || entries.isPending) return <AdminLoading />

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
				<AdminHeader trail={trail} title={copy.library.title} />
				<AdminNotice
					action={
						<Button asChild variant="outline" size="sm">
							<Link to="/admin/library">{copy.common.back}</Link>
						</Button>
					}
				>
					{copy.common.notFound}
				</AdminNotice>
			</>
		)
	}

	return (
		<>
			<AdminHeader
				trail={trail}
				title={entry ? entry.name : copy.library.newScript}
				meta={
					entry && (
						<>
							<span className="font-mono">{entry.slug}</span>
							<EnabledBadge
								enabled={entry.enabled}
								on={copy.library.visible}
								off={copy.library.hidden}
							/>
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

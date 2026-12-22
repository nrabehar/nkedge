import { useState } from 'react'

import { Button } from '@ui/button'
import { Select } from '@ui/select'

import { libraryAdminApi } from '../api/library-admin-api'
import { useAdminMutation } from '../hooks/use-admin'
import {
	useLibraryCategories,
	useLibraryEntries,
	useLibraryFamilies,
} from '../hooks/use-library-admin'
import { useAdminCopy } from '../locales'
import { ConfirmButton } from './confirm-button'
import { ScriptEditor } from './script-editor'

const ALL = 'all'

export const LibraryScriptsTab = () => {
	const copy = useAdminCopy()
	const families = useLibraryFamilies()
	const categories = useLibraryCategories()
	const entries = useLibraryEntries()
	const [filter, setFilter] = useState(ALL)
	const [editing, setEditing] = useState<string>()
	const [adding, setAdding] = useState(false)

	const toggle = useAdminMutation(
		(args: { id: string; enabled: boolean }) =>
			libraryAdminApi.updateEntry(args.id, { enabled: args.enabled }),
		{ success: () => copy.common.updated },
	)
	const remove = useAdminMutation((id: string) => libraryAdminApi.deleteEntry(id), {
		success: () => copy.common.deleted,
	})

	const familyList = families.data ?? []
	const categoryList = categories.data ?? []
	const nameOf = new Map(categoryList.map((item) => [`${item.family}/${item.slug}`, item.name]))
	const shown = (entries.data ?? [])
		.filter((item) => filter === ALL || item.family === filter)
		.toSorted(
			(a, b) =>
				a.family.localeCompare(b.family) ||
				a.category.localeCompare(b.category) ||
				a.sortOrder - b.sortOrder ||
				a.name.localeCompare(b.name),
		)

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-wrap items-end gap-2">
				<label className="flex flex-col gap-1 text-xs text-muted-foreground">
					{copy.library.filter}
					<Select value={filter} onValueChange={setFilter}>
						<option value={ALL}>{copy.library.allFamilies}</option>
						{familyList.map((item) => (
							<option key={item.id} value={item.slug}>
								{item.name}
							</option>
						))}
					</Select>
				</label>
				<Button variant="outline" size="sm" onClick={() => setAdding(!adding)}>
					{copy.library.addScript}
				</Button>
			</div>
			{adding && (
				<ScriptEditor
					family={filter === ALL ? undefined : filter}
					families={familyList}
					categories={categoryList}
					onDone={() => setAdding(false)}
				/>
			)}
			{entries.isPending && (
				<p className="text-sm text-muted-foreground">{copy.common.loading}</p>
			)}
			{entries.data && shown.length === 0 && (
				<p className="text-sm text-muted-foreground">{copy.library.empty}</p>
			)}
			<ul className="flex flex-col divide-y rounded-lg border">
				{shown.map((entry) => (
					<li key={entry.id} className="flex flex-col gap-2 p-2 text-sm">
						<div className="flex flex-wrap items-center gap-2">
							<span className="font-medium">{entry.name}</span>
							<span className="rounded bg-muted px-1.5 py-0.5 text-xs">
								{entry.family}
							</span>
							<span className="text-xs text-muted-foreground">
								{nameOf.get(`${entry.family}/${entry.category}`) ?? entry.category}
							</span>
							<span className="text-xs text-muted-foreground">
								{copy.library.revision} {entry.revision}
							</span>
							<span
								className={
									entry.enabled
										? 'text-xs text-emerald-600'
										: 'text-xs text-muted-foreground'
								}
							>
								{entry.enabled ? copy.common.enabled : copy.common.disabled}
							</span>
							<span className="ml-auto flex flex-wrap gap-1">
								<Button
									variant="outline"
									size="sm"
									onClick={() =>
										setEditing(editing === entry.id ? undefined : entry.id)
									}
								>
									{copy.library.edit}
								</Button>
								<Button
									variant="outline"
									size="sm"
									onClick={() =>
										toggle.mutate({ id: entry.id, enabled: !entry.enabled })
									}
								>
									{entry.enabled ? copy.common.disable : copy.common.enable}
								</Button>
								<ConfirmButton
									label={copy.common.delete}
									onConfirm={() => remove.mutate(entry.id)}
								/>
							</span>
						</div>
						{editing === entry.id && (
							<ScriptEditor
								existing={entry}
								families={familyList}
								categories={categoryList}
								onDone={() => setEditing(undefined)}
							/>
						)}
					</li>
				))}
			</ul>
		</div>
	)
}

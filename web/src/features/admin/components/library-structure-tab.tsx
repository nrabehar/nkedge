import { useState } from 'react'

import { Button } from '@ui/button'

import { libraryAdminApi } from '../api/library-admin-api'
import type { AdminFamily } from '../api/library-admin-api'
import { useAdminMutation } from '../hooks/use-admin'
import { useLibraryCategories, useLibraryFamilies } from '../hooks/use-library-admin'
import { useAdminCopy } from '../locales'
import { ConfirmButton } from './confirm-button'
import { TaxonomyForm } from './taxonomy-form'

const FamilyCard = ({ family }: { family: AdminFamily }) => {
	const copy = useAdminCopy()
	const categories = useLibraryCategories()
	const [editing, setEditing] = useState(false)
	const [adding, setAdding] = useState(false)
	const [editedCategory, setEditedCategory] = useState<string>()
	const removeFamily = useAdminMutation((id: string) => libraryAdminApi.deleteFamily(id), {
		success: () => copy.common.deleted,
	})
	const removeCategory = useAdminMutation((id: string) => libraryAdminApi.deleteCategory(id), {
		success: () => copy.common.deleted,
	})
	const own = (categories.data ?? [])
		.filter((item) => item.family === family.slug)
		.toSorted((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))

	return (
		<div className="flex flex-col gap-2 rounded-lg border p-3">
			<div className="flex flex-wrap items-center gap-2">
				<span className="font-medium">{family.name}</span>
				<span className="rounded bg-muted px-1.5 py-0.5 text-xs">
					{Object.entries(copy.library.kinds).find(
						([key]) => key === family.scriptKind,
					)?.[1] ?? family.scriptKind}
				</span>
				<span className="font-mono text-xs text-muted-foreground">{family.slug}</span>
				<span className="text-xs text-muted-foreground">
					{family.categoryCount} {copy.library.categoryCount} · {family.entryCount}{' '}
					{copy.library.scripts}
				</span>
				<span className="ml-auto flex gap-1">
					<Button variant="outline" size="sm" onClick={() => setEditing(!editing)}>
						{copy.library.edit}
					</Button>
					<ConfirmButton
						label={copy.common.delete}
						onConfirm={() => removeFamily.mutate(family.id)}
					/>
				</span>
			</div>
			{editing && (
				<TaxonomyForm kind="family" existing={family} onDone={() => setEditing(false)} />
			)}
			<ul className="flex flex-col divide-y">
				{own.map((category) => (
					<li key={category.id} className="flex flex-col gap-2 py-1.5 text-sm">
						<div className="flex flex-wrap items-center gap-2">
							<span>{category.name}</span>
							<span className="font-mono text-xs text-muted-foreground">
								{category.slug}
							</span>
							<span className="text-xs text-muted-foreground">
								{category.entryCount} {copy.library.scripts}
							</span>
							<span className="ml-auto flex gap-1">
								<Button
									variant="outline"
									size="sm"
									onClick={() =>
										setEditedCategory(
											editedCategory === category.id
												? undefined
												: category.id,
										)
									}
								>
									{copy.library.edit}
								</Button>
								<ConfirmButton
									label={copy.common.delete}
									onConfirm={() => removeCategory.mutate(category.id)}
								/>
							</span>
						</div>
						{editedCategory === category.id && (
							<TaxonomyForm
								kind="category"
								existing={category}
								onDone={() => setEditedCategory(undefined)}
							/>
						)}
					</li>
				))}
			</ul>
			{adding ? (
				<TaxonomyForm
					kind="category"
					family={family.slug}
					onDone={() => setAdding(false)}
				/>
			) : (
				<Button
					variant="outline"
					size="sm"
					className="self-start"
					onClick={() => setAdding(true)}
				>
					{copy.library.addCategory}
				</Button>
			)}
		</div>
	)
}

export const LibraryStructureTab = () => {
	const copy = useAdminCopy()
	const families = useLibraryFamilies()
	const [adding, setAdding] = useState(false)
	const sorted = (families.data ?? []).toSorted(
		(a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
	)

	return (
		<div className="flex flex-col gap-3">
			{families.isPending && (
				<p className="text-sm text-muted-foreground">{copy.common.loading}</p>
			)}
			{sorted.map((family) => (
				<FamilyCard key={family.id} family={family} />
			))}
			{adding ? (
				<TaxonomyForm kind="family" onDone={() => setAdding(false)} />
			) : (
				<Button
					variant="outline"
					size="sm"
					className="self-start"
					onClick={() => setAdding(true)}
				>
					{copy.library.addFamily}
				</Button>
			)}
		</div>
	)
}

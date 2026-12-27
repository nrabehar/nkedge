import {
	IconEye,
	IconEyeOff,
	IconFolder,
	IconPencil,
	IconPlus,
	IconSearch,
} from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { libraryAdminApi } from '../api/library-admin-api'
import { useAdminMutation } from '../hooks/use-admin'
import {
	useLibraryCategories,
	useLibraryEntries,
	useLibraryFamilies,
} from '../hooks/use-library-admin'
import { adminCopy as copy, count, fill, kindLabel } from '../copy'
import { PageHeader, PageLoading, PageNotice, PageSection } from '@ui/page-layout'
import { ConfirmButton } from '@ui/confirm-button'
import { Glyph } from './icon-picker'
import { TaxonomyForm } from './taxonomy-form'

type FamilyPageProps = {
	family: string
	category: string | undefined
	query: string
}

const categoryItem =
	'flex min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring'

export const FamilyPage = ({ family: slug, category, query }: FamilyPageProps) => {
	const navigate = useNavigate()
	const families = useLibraryFamilies()
	const categories = useLibraryCategories()
	const entries = useLibraryEntries()
	const [editing, setEditing] = useState(false)
	const [addingCategory, setAddingCategory] = useState(false)
	const [editedCategory, setEditedCategory] = useState<string>()

	const removeFamily = useAdminMutation((id: string) => libraryAdminApi.deleteFamily(id), {
		success: () => copy.common.deleted,
	})
	const removeCategory = useAdminMutation((id: string) => libraryAdminApi.deleteCategory(id), {
		success: () => copy.common.deleted,
	})
	const toggle = useAdminMutation(
		(args: { id: string; enabled: boolean }) =>
			libraryAdminApi.updateEntry(args.id, { enabled: args.enabled }),
		{ success: () => copy.common.updated },
	)
	const removeEntry = useAdminMutation((id: string) => libraryAdminApi.deleteEntry(id), {
		success: () => copy.common.deleted,
	})

	const trail = [
		<Link key="library" to="/admin/library">
			{copy.library.title}
		</Link>,
	]

	if (families.isPending) return <PageLoading />
	const family = families.data?.find((item) => item.slug === slug)
	if (!family) {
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

	const own = (categories.data ?? [])
		.filter((item) => item.family === family.slug)
		.toSorted((a, b) => a.name.localeCompare(b.name))
	const nameOf = new Map(own.map((item) => [item.slug, item.name]))
	const term = query.trim().toLowerCase()
	const familyEntries = (entries.data ?? []).filter((item) => item.family === family.slug)
	const shown = familyEntries
		.filter(
			(item) =>
				(category === undefined || item.category === category) &&
				(term === '' || item.name.toLowerCase().includes(term) || item.slug.includes(term)),
		)
		.toSorted((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))

	const sections = [...new Set(shown.map((entry) => entry.category))].map((key) => ({
		slug: key,
		name: nameOf.get(key) ?? key,
		entries: shown.filter((entry) => entry.category === key),
	}))

	const setSearch = (next: { category?: string | undefined; q?: string | undefined }) =>
		void navigate({
			to: '/admin/library/$family',
			params: { family: family.slug },
			search: (previous) => ({ ...previous, ...next }),
			replace: true,
		})

	return (
		<>
			<PageHeader
				trail={trail}
				title={
					<>
						<span className="flex size-7 items-center justify-center [&_svg]:size-5">
							{family.icon ? (
								<Glyph name={family.icon} />
							) : (
								<IconFolder aria-hidden="true" />
							)}
						</span>
						{family.name}
					</>
				}
				meta={
					<>
						{kindLabel(family.scriptKind) !== family.name && (
							<span>{kindLabel(family.scriptKind)}</span>
						)}
						<span className="font-mono">{family.slug}</span>
						<span>
							{count(
								family.categoryCount,
								copy.library.category.one,
								copy.library.category.many,
							)}{' '}
							·{' '}
							{count(
								family.entryCount,
								copy.library.script.one,
								copy.library.script.many,
							)}
						</span>
					</>
				}
				actions={
					<>
						<Button asChild size="sm">
							<Link
								to="/admin/library/$family/new"
								params={{ family: family.slug }}
								search={{ category }}
							>
								<IconPlus aria-hidden="true" />
								{copy.library.addScript}
							</Link>
						</Button>
						<Button variant="outline" size="sm" onClick={() => setEditing(true)}>
							<IconPencil aria-hidden="true" />
							{copy.library.edit}
						</Button>
						<ConfirmButton
							label={copy.common.delete}
							title={`${copy.common.delete} ${family.name}?`}
							question={copy.library.deleteFamily}
							blocked={
								family.entryCount + family.categoryCount > 0 &&
								fill(copy.library.deleteFamilyBlocked, {
									scripts: count(
										family.entryCount,
										copy.library.script.one,
										copy.library.script.many,
									),
									categories: count(
										family.categoryCount,
										copy.library.category.one,
										copy.library.category.many,
									),
								})
							}
							onConfirm={() =>
								removeFamily.mutate(family.id, {
									onSuccess: () => void navigate({ to: '/admin/library' }),
								})
							}
						/>
					</>
				}
			/>
			{editing && (
				<TaxonomyForm kind="family" existing={family} onDone={() => setEditing(false)} />
			)}

			<div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
				<PageSection
					title={copy.library.categories}
					actions={
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={copy.library.addCategory}
							title={copy.library.addCategory}
							onClick={() => setAddingCategory(true)}
						>
							<IconPlus />
						</Button>
					}
				>
					{addingCategory && (
						<TaxonomyForm
							kind="category"
							family={family.slug}
							onDone={() => setAddingCategory(false)}
						/>
					)}
					<ul className="flex flex-col gap-0.5">
						<li>
							<Link
								to="/admin/library/$family"
								params={{ family: family.slug }}
								search={(previous) => ({ ...previous, category: undefined })}
								aria-current={category === undefined ? 'page' : undefined}
								className={cn(
									categoryItem,
									category === undefined
										? 'bg-secondary font-medium'
										: 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
								)}
							>
								{copy.library.allCategories}
								<span className="ml-auto text-xs text-muted-foreground tabular-nums">
									{familyEntries.length}
								</span>
							</Link>
						</li>
						{own.map((item) => (
							<li key={item.id} className="flex flex-col gap-1">
								<div className="group flex items-center gap-0.5">
									<Link
										to="/admin/library/$family"
										params={{ family: family.slug }}
										search={(previous) => ({
											...previous,
											category: item.slug,
										})}
										aria-current={category === item.slug ? 'page' : undefined}
										className={cn(
											categoryItem,
											category === item.slug
												? 'bg-secondary font-medium'
												: 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
										)}
									>
										<span className="truncate">{item.name}</span>
										<span className="ml-auto text-xs text-muted-foreground tabular-nums">
											{item.entryCount}
										</span>
									</Link>
									<span className="flex items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
										<Button
											variant="ghost"
											size="icon-sm"
											className="text-muted-foreground"
											aria-label={`${copy.library.edit} ${item.name}`}
											title={copy.library.edit}
											onClick={() => setEditedCategory(item.id)}
										>
											<IconPencil />
										</Button>
										<ConfirmButton
											compact
											label={`${copy.common.delete} ${item.name}`}
											blocked={
												item.entryCount > 0 &&
												fill(copy.library.deleteCategoryBlocked, {
													scripts: count(
														item.entryCount,
														copy.library.script.one,
														copy.library.script.many,
													),
												})
											}
											onConfirm={() => removeCategory.mutate(item.id)}
										/>
									</span>
								</div>
								{editedCategory === item.id && (
									<TaxonomyForm
										kind="category"
										existing={item}
										onDone={() => setEditedCategory(undefined)}
									/>
								)}
							</li>
						))}
					</ul>
				</PageSection>

				<PageSection
					title={
						<>
							{category === undefined
								? copy.library.scriptsHeading
								: (nameOf.get(category) ?? category)}{' '}
							<span className="font-normal text-muted-foreground">
								({shown.length})
							</span>
						</>
					}
					actions={
						<label className="relative w-full sm:w-64">
							<span className="sr-only">{copy.common.search}</span>
							<IconSearch
								aria-hidden="true"
								className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
							/>
							<Input
								type="search"
								className="pl-8"
								placeholder={copy.library.searchScript}
								value={query}
								onChange={(event) =>
									setSearch({
										q:
											event.target.value === ''
												? undefined
												: event.target.value,
									})
								}
							/>
						</label>
					}
				>
					{entries.isPending && <PageLoading />}
					{entries.data && shown.length === 0 && (
						<PageNotice>
							{familyEntries.length === 0
								? copy.library.empty
								: copy.library.emptyCategory}
						</PageNotice>
					)}
					{sections.map((section) => (
						<section key={section.slug} className="flex flex-col gap-2">
							{category === undefined && (
								<h3 className="flex items-center gap-2 text-xs text-muted-foreground">
									{section.name}
									<span className="h-px flex-1 bg-border" />
									<span className="tabular-nums">{section.entries.length}</span>
								</h3>
							)}
							<ul className="grid gap-x-8 sm:grid-cols-2 2xl:grid-cols-3">
								{section.entries.map((entry) => (
									<li
										key={entry.id}
										className={cn(
											'group relative flex items-center gap-3 border-b px-1 py-2.5 transition-colors hover:bg-accent/40',
										)}
									>
										<span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-4">
											{entry.icon ? (
												<Glyph name={entry.icon} />
											) : (
												<span className="font-mono text-xs">
													{entry.name.slice(0, 2)}
												</span>
											)}
										</span>
										<span className="flex min-w-0 flex-1 flex-col">
											<Link
												to="/admin/library/$family/scripts/$script"
												params={{ family: family.slug, script: entry.slug }}
												className={cn(
													'truncate text-sm font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring',
													!entry.enabled && 'text-muted-foreground',
												)}
											>
												{entry.name}
											</Link>
											<span className="truncate font-mono text-[0.7rem] text-muted-foreground">
												{entry.enabled ? entry.slug : copy.library.hidden}
											</span>
										</span>
										<span className="relative z-10 flex shrink-0 items-center opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
											<Button
												variant="ghost"
												size="icon-sm"
												className="text-muted-foreground"
												aria-label={`${entry.enabled ? copy.library.hide : copy.library.show}: ${entry.name}`}
												title={
													entry.enabled
														? copy.library.hide
														: copy.library.show
												}
												disabled={toggle.isPending}
												onClick={() =>
													toggle.mutate({
														id: entry.id,
														enabled: !entry.enabled,
													})
												}
											>
												{entry.enabled ? <IconEyeOff /> : <IconEye />}
											</Button>
											<ConfirmButton
												compact
												label={`${copy.common.delete} ${entry.name}`}
												question={copy.library.deleteScript}
												onConfirm={() => removeEntry.mutate(entry.id)}
											/>
										</span>
									</li>
								))}
							</ul>
						</section>
					))}
				</PageSection>
			</div>
		</>
	)
}

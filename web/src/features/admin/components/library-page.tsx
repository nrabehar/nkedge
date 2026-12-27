import { IconChevronRight, IconFolder, IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { Button } from '@ui/button'

import { useLibraryCategories, useLibraryFamilies } from '../hooks/use-library-admin'
import { adminCopy as copy, kindLabel } from '../copy'
import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { Glyph } from './icon-picker'
import { TaxonomyForm } from './taxonomy-form'

export const LibraryPage = () => {
	const families = useLibraryFamilies()
	const categories = useLibraryCategories()
	const [adding, setAdding] = useState(false)
	const sorted = (families.data ?? []).toSorted((a, b) => a.name.localeCompare(b.name))

	return (
		<>
			<PageHeader
				title={copy.library.title}
				description={copy.library.description}
				actions={
					<Button size="sm" onClick={() => setAdding(true)}>
						<IconPlus aria-hidden="true" />
						{copy.library.addFamily}
					</Button>
				}
			/>
			{adding && <TaxonomyForm kind="family" onDone={() => setAdding(false)} />}
			{families.isPending && <PageLoading />}
			{families.data?.length === 0 && (
				<PageNotice
					title={copy.library.noFamiliesTitle}
					action={
						<Button size="sm" onClick={() => setAdding(true)}>
							<IconPlus aria-hidden="true" />
							{copy.library.addFamily}
						</Button>
					}
				>
					{copy.library.noFamilies}
				</PageNotice>
			)}
			{sorted.length > 0 && (
				<div className="relative overflow-x-auto">
					<table className="w-full min-w-[40rem] border-b text-sm">
						<caption className="sr-only">{copy.library.title}</caption>
						<thead>
							<tr className="text-left text-xs text-muted-foreground">
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.library.columns.family}
								</th>
								<th scope="col" className="pr-6 pb-2 text-right font-normal">
									{copy.library.columns.scripts}
								</th>
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.library.columns.categories}
								</th>
								<th scope="col" className="w-8 pb-2">
									<span className="sr-only">{copy.common.open}</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{sorted.map((family) => {
								const own = (categories.data ?? [])
									.filter(
										(item) =>
											item.family === family.slug && item.entryCount > 0,
									)
									.toSorted((a, b) => b.entryCount - a.entryCount)
								return (
									<tr
										key={family.id}
										className="relative border-t hover:bg-accent/50"
									>
										<th
											scope="row"
											className="py-3 pr-6 text-left font-normal whitespace-nowrap"
										>
											<Link
												to="/admin/library/$family"
												params={{ family: family.slug }}
												className="grid grid-cols-[1rem_auto] items-center gap-x-3 rounded-sm font-medium outline-none after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring"
											>
												<span className="row-span-2 text-muted-foreground [&_svg]:size-4">
													{family.icon ? (
														<Glyph name={family.icon} />
													) : (
														<IconFolder aria-hidden="true" />
													)}
												</span>
												{family.name}
												{kindLabel(family.scriptKind) !== family.name && (
													<span className="col-start-2 text-xs font-normal text-muted-foreground">
														{kindLabel(family.scriptKind)}
													</span>
												)}
											</Link>
										</th>
										<td className="py-3 pr-6 text-right tabular-nums">
											{family.entryCount}
										</td>
										<td className="py-3 pr-6 text-muted-foreground">
											{own.length === 0
												? '—'
												: own
														.map(
															(item) =>
																`${item.name} ${item.entryCount}`,
														)
														.join(', ')}
										</td>
										<td className="py-3 text-right">
											<IconChevronRight
												aria-hidden="true"
												className="ml-auto size-4 text-muted-foreground"
											/>
										</td>
									</tr>
								)
							})}
						</tbody>
					</table>
				</div>
			)}
		</>
	)
}

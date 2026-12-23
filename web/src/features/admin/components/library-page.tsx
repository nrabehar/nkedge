import { IconChevronRight, IconFolder, IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'

import { useLibraryCategories, useLibraryFamilies } from '../hooks/use-library-admin'
import { adminCopy as copy, count, kindLabel } from '../copy'
import { AdminHeader, AdminLoading, AdminNotice } from './admin-header'
import { Glyph } from './icon-picker'
import { TaxonomyForm } from './taxonomy-form'

const SHADES = ['bg-up', 'bg-up/65', 'bg-up/40', 'bg-up/25']

export const LibraryPage = () => {
	const families = useLibraryFamilies()
	const categories = useLibraryCategories()
	const [adding, setAdding] = useState(false)
	const sorted = (families.data ?? []).toSorted((a, b) => a.name.localeCompare(b.name))

	return (
		<>
			<AdminHeader
				title={copy.library.title}
				description={copy.library.description}
				actions={
					<Button
						size="sm"
						variant={adding ? 'secondary' : 'default'}
						aria-expanded={adding}
						onClick={() => setAdding(!adding)}
					>
						<IconPlus aria-hidden="true" />
						{copy.library.addFamily}
					</Button>
				}
			/>
			{adding && <TaxonomyForm kind="family" onDone={() => setAdding(false)} />}
			{families.isPending && <AdminLoading />}
			{families.data?.length === 0 && !adding && (
				<AdminNotice>{copy.library.noFamilies}</AdminNotice>
			)}
			<ul className="grid gap-4 md:grid-cols-2">
				{sorted.map((family, index) => {
					const own = (categories.data ?? [])
						.filter((item) => item.family === family.slug && item.entryCount > 0)
						.toSorted((a, b) => b.entryCount - a.entryCount)
					return (
						<li key={family.id}>
							<Link
								to="/admin/library/$family"
								params={{ family: family.slug }}
								style={{ '--enter-delay': `${index * 60}ms` }}
								className="enter group flex h-full flex-col gap-4 rounded-xl border bg-card p-5 transition-[border-color,transform] duration-200 outline-none hover:-translate-y-0.5 hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
							>
								<span className="flex items-center gap-3">
									<span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-up [&_svg]:size-5">
										{family.icon ? (
											<Glyph name={family.icon} />
										) : (
											<IconFolder aria-hidden="true" />
										)}
									</span>
									<span className="flex min-w-0 flex-1 flex-col">
										<span className="truncate font-medium">{family.name}</span>
										<span className="font-mono text-[0.65rem] tracking-[0.18em] text-muted-foreground uppercase">
											{kindLabel(family.scriptKind) === family.name
												? family.slug
												: kindLabel(family.scriptKind)}
										</span>
									</span>
									<IconChevronRight
										aria-hidden="true"
										className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
									/>
								</span>
								<span className="flex items-baseline gap-2">
									<span className="text-4xl leading-none font-semibold tracking-tight tabular-nums">
										{family.entryCount}
									</span>
									<span className="text-xs text-muted-foreground">
										{family.entryCount === 1
											? copy.library.script.one
											: copy.library.script.many}{' '}
										·{' '}
										{count(
											family.categoryCount,
											copy.library.category.one,
											copy.library.category.many,
										)}
									</span>
								</span>
								{own.length > 0 && (
									<span className="flex flex-col gap-2">
										<span aria-hidden="true" className="flex h-2 gap-0.5">
											{own.map((item, position) => (
												<span
													key={item.id}
													title={`${item.name} · ${item.entryCount}`}
													className={cn(
														'h-full rounded-[2px]',
														SHADES[position % SHADES.length],
													)}
													style={{ flexGrow: item.entryCount }}
												/>
											))}
										</span>
										<span className="line-clamp-2 text-xs text-muted-foreground">
											{own
												.map((item) => `${item.name} ${item.entryCount}`)
												.join(' · ')}
										</span>
									</span>
								)}
							</Link>
						</li>
					)
				})}
			</ul>
		</>
	)
}

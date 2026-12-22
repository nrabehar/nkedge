import { useState } from 'react'

import { Button } from '@ui/button'
import { Select } from '@ui/select'
import { toast } from '@ui/toast-manager'

import { libraryAdminApi } from '../api/library-admin-api'
import type { AdminCategory, AdminEntry, AdminFamily } from '../api/library-admin-api'
import { isSlug, parseSeed, seedText, slugify } from '../engine/library-forms'
import { useAdminMutation } from '../hooks/use-admin'
import { useAdminCopy } from '../locales'
import { NumberField, TextField } from './library-fields'

interface ScriptEditorProps {
	existing?: AdminEntry
	family?: string
	families: readonly AdminFamily[]
	categories: readonly AdminCategory[]
	onDone: () => void
}

export const ScriptEditor = ({
	existing,
	family: initialFamily,
	families,
	categories,
	onDone,
}: ScriptEditorProps) => {
	const copy = useAdminCopy()
	const [family, setFamily] = useState(
		existing?.family ?? initialFamily ?? families[0]?.slug ?? '',
	)
	const [category, setCategory] = useState(existing?.category ?? '')
	const [name, setName] = useState(existing?.name ?? '')
	const [slug, setSlug] = useState(existing?.slug ?? '')
	const [icon, setIcon] = useState(existing?.icon ?? '')
	const [order, setOrder] = useState(existing?.sortOrder ?? 0)
	const [source, setSource] = useState(existing?.source ?? '')
	const [seed, setSeed] = useState(seedText(existing?.seed ?? null))

	const choices = categories.filter((item) => item.family === family)
	const chosen = choices.some((item) => item.slug === category)
		? category
		: (choices[0]?.slug ?? '')

	const create = useAdminMutation(libraryAdminApi.createEntry, {
		success: () => copy.library.created,
	})
	const update = useAdminMutation(
		(args: { id: string; body: Parameters<typeof libraryAdminApi.updateEntry>[1] }) =>
			libraryAdminApi.updateEntry(args.id, args.body),
		{ success: () => copy.common.updated },
	)

	const submit = () => {
		const finalSlug = existing ? existing.slug : slug === '' ? slugify(name) : slug
		const parsedSeed = parseSeed(seed)
		const problem =
			name.trim() === ''
				? copy.library.invalidName
				: !isSlug(finalSlug)
					? copy.library.invalidSlug
					: chosen === ''
						? copy.library.noCategory
						: source.trim() === ''
							? copy.library.missingSource
							: parsedSeed === undefined
								? copy.library.invalidSeed
								: undefined
		if (problem !== undefined || parsedSeed === undefined) {
			toast.error(problem ?? copy.library.invalidSeed)
			return
		}
		const body = {
			category: chosen,
			name: name.trim(),
			source,
			icon: icon.trim() === '' ? null : icon.trim(),
			seed: parsedSeed,
			sortOrder: order,
		}
		if (existing) {
			update.mutate({ id: existing.id, body }, { onSuccess: onDone })
			return
		}
		create.mutate({ ...body, family, slug: finalSlug, enabled: true }, { onSuccess: onDone })
	}

	return (
		<form
			className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3"
			onSubmit={(event) => {
				event.preventDefault()
				submit()
			}}
		>
			<div className="flex flex-wrap items-end gap-2">
				<TextField label={copy.library.fields.name} value={name} onChange={setName} />
				{!existing && (
					<TextField label={copy.library.fields.slug} value={slug} onChange={setSlug} />
				)}
				{!existing && (
					<label className="flex flex-col gap-1 text-xs text-muted-foreground">
						{copy.library.fields.family}
						<Select value={family} onValueChange={setFamily}>
							{families.map((item) => (
								<option key={item.id} value={item.slug}>
									{item.name}
								</option>
							))}
						</Select>
					</label>
				)}
				<label className="flex flex-col gap-1 text-xs text-muted-foreground">
					{copy.library.fields.category}
					<Select value={chosen} onValueChange={setCategory}>
						{choices.map((item) => (
							<option key={item.id} value={item.slug}>
								{item.name}
							</option>
						))}
					</Select>
				</label>
				<TextField
					label={copy.library.fields.icon}
					value={icon}
					width="w-32"
					onChange={setIcon}
				/>
				<NumberField label={copy.library.fields.order} value={order} onChange={setOrder} />
			</div>
			<label className="flex flex-col gap-1 text-xs text-muted-foreground">
				{copy.library.fields.seed}
				<textarea
					className="h-16 w-full rounded-md border bg-background p-2 font-mono text-xs"
					spellCheck={false}
					value={seed}
					onChange={(event) => setSeed(event.target.value)}
				/>
			</label>
			<label className="flex flex-col gap-1 text-xs text-muted-foreground">
				{copy.library.fields.source}
				<textarea
					className="h-96 w-full rounded-md border bg-background p-2 font-mono text-xs leading-5"
					spellCheck={false}
					wrap="off"
					value={source}
					onChange={(event) => setSource(event.target.value)}
				/>
			</label>
			<div className="flex gap-2">
				<Button type="submit" size="sm" disabled={create.isPending || update.isPending}>
					{copy.library.save}
				</Button>
				<Button type="button" variant="ghost" size="sm" onClick={onDone}>
					{copy.library.close}
				</Button>
			</div>
		</form>
	)
}

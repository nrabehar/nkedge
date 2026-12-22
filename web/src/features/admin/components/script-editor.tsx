import { analyze } from '@nkedge/script'
import { useMemo, useState } from 'react'

import { Button } from '@ui/button'
import { Select } from '@ui/select'
import { toast } from '@ui/toast-manager'

import { libraryAdminApi } from '../api/library-admin-api'
import type { AdminCategory, AdminEntry, AdminFamily, Seed } from '../api/library-admin-api'
import { isSlug, seedFor, slugify } from '../engine/library-forms'
import { useAdminMutation } from '../hooks/use-admin'
import { adminCopy as copy } from '../copy'
import { CodeEditor } from '@/features/workbench/editor/code-editor'
import { TOOL_ICON_NAMES } from '@/features/workbench/library/tool-types'
import { IconPicker } from './icon-picker'
import { SeedFields } from './seed-fields'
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
	const [family, setFamily] = useState(
		existing?.family ?? initialFamily ?? families[0]?.slug ?? '',
	)
	const [category, setCategory] = useState(existing?.category ?? '')
	const [name, setName] = useState(existing?.name ?? '')
	const [slug, setSlug] = useState(existing?.slug ?? '')
	const [icon, setIcon] = useState(existing?.icon ?? '')
	const [order, setOrder] = useState(existing?.sortOrder ?? 0)
	const [source, setSource] = useState(existing?.source ?? '')
	const [seed, setSeed] = useState<Seed>(existing?.seed ?? {})

	const analysis = useMemo(() => analyze(source), [source])
	const diagnostics = analysis.diagnostics
	const iconNames =
		families.find((item) => item.slug === family)?.scriptKind === 'tool'
			? TOOL_ICON_NAMES
			: undefined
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
		const problem =
			name.trim() === ''
				? copy.library.invalidName
				: !isSlug(finalSlug)
					? copy.library.invalidSlug
					: chosen === ''
						? copy.library.noCategory
						: source.trim() === ''
							? copy.library.missingSource
							: undefined
		if (problem !== undefined) {
			toast.error(problem)
			return
		}
		const body = {
			category: chosen,
			name: name.trim(),
			source,
			icon: icon.trim() === '' ? null : icon.trim(),
			seed: seedFor(seed, analysis.anchors),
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
				<IconPicker
					label={copy.library.fields.icon}
					value={icon}
					names={iconNames}
					onChange={setIcon}
				/>
				<NumberField label={copy.library.fields.order} value={order} onChange={setOrder} />
			</div>
			<SeedFields anchors={analysis.anchors} value={seed} onChange={setSeed} />
			<div className="flex flex-col gap-1 text-xs text-muted-foreground">
				<span>{copy.library.fields.source}</span>
				<CodeEditor
					className="h-96 rounded-md border"
					value={source}
					onChange={setSource}
					diagnostics={diagnostics}
					readOnly={false}
					label={copy.library.fields.source}
				/>
			</div>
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

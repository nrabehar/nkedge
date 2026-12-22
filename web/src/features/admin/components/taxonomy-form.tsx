import { useState } from 'react'

import { Button } from '@ui/button'
import { Select } from '@ui/select'
import { toast } from '@ui/toast-manager'

import { libraryAdminApi } from '../api/library-admin-api'
import type {
	AdminCategory,
	AdminFamily,
	FamilyInput,
	TaxonomyPatch,
} from '../api/library-admin-api'
import { isSlug, SCRIPT_KINDS, slugify } from '../engine/library-forms'
import { useAdminMutation } from '../hooks/use-admin'
import { adminCopy as copy } from '../copy'
import { IconPicker } from './icon-picker'
import { NumberField, TextField } from './library-fields'

type Existing = AdminFamily | AdminCategory

interface TaxonomyFormProps {
	kind: 'family' | 'category'
	family?: string
	existing?: Existing
	onDone: () => void
}

const initialKind = (existing: Existing | undefined): string =>
	existing && 'scriptKind' in existing ? existing.scriptKind : (SCRIPT_KINDS[0] ?? 'indicator')

export const TaxonomyForm = ({ kind, family, existing, onDone }: TaxonomyFormProps) => {
	const [name, setName] = useState(existing?.name ?? '')
	const [slug, setSlug] = useState(existing?.slug ?? '')
	const [icon, setIcon] = useState(existing?.icon ?? '')
	const [order, setOrder] = useState(existing?.sortOrder ?? 0)
	const [toolbar, setToolbar] = useState(
		existing && 'toolbar' in existing ? (existing.toolbar ?? '') : '',
	)
	const [scriptKind, setScriptKind] = useState(initialKind(existing))

	const create = useAdminMutation(
		async (body: Omit<FamilyInput, 'scriptKind'> & { toolbar: string | null }) => {
			if (kind === 'family') await libraryAdminApi.createFamily({ ...body, scriptKind })
			else await libraryAdminApi.createCategory({ ...body, family: family ?? '' })
		},
		{ success: () => copy.library.created },
	)
	const update = useAdminMutation(
		async (args: { id: string; body: TaxonomyPatch }) => {
			if (kind === 'family') await libraryAdminApi.updateFamily(args.id, args.body)
			else await libraryAdminApi.updateCategory(args.id, args.body)
		},
		{ success: () => copy.common.updated },
	)

	const submit = () => {
		const finalSlug = existing ? slug : slug === '' ? slugify(name) : slug
		if (name.trim() === '') {
			toast.error(copy.library.invalidName)
			return
		}
		if (!isSlug(finalSlug)) {
			toast.error(copy.library.invalidSlug)
			return
		}
		const body = {
			slug: finalSlug,
			name: name.trim(),
			icon: icon.trim() === '' ? null : icon.trim(),
			toolbar: toolbar.trim() === '' ? null : slugify(toolbar),
			sortOrder: order,
		}
		if (existing) {
			update.mutate({ id: existing.id, body }, { onSuccess: onDone })
			return
		}
		create.mutate(body, { onSuccess: onDone })
	}

	return (
		<form
			className="flex flex-wrap items-end gap-2 rounded-lg border bg-muted/30 p-3"
			onSubmit={(event) => {
				event.preventDefault()
				submit()
			}}
		>
			<TextField label={copy.library.fields.name} value={name} onChange={setName} />
			<TextField label={copy.library.fields.slug} value={slug} onChange={setSlug} />
			<IconPicker label={copy.library.fields.icon} value={icon} onChange={setIcon} />
			<NumberField label={copy.library.fields.order} value={order} onChange={setOrder} />
			{kind === 'category' && (
				<TextField
					label={copy.library.fields.toolbar}
					value={toolbar}
					onChange={setToolbar}
				/>
			)}
			{kind === 'family' && !existing && (
				<label className="flex flex-col gap-1 text-xs text-muted-foreground">
					{copy.library.fields.kind}
					<Select value={scriptKind} onValueChange={setScriptKind}>
						{SCRIPT_KINDS.map((item) => (
							<option key={item} value={item}>
								{copy.library.kinds[item]}
							</option>
						))}
					</Select>
				</label>
			)}
			<Button type="submit" size="sm" disabled={create.isPending || update.isPending}>
				{copy.library.save}
			</Button>
			<Button type="button" variant="ghost" size="sm" onClick={onDone}>
				{copy.library.close}
			</Button>
		</form>
	)
}

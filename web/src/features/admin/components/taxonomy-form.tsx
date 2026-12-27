import { useState } from 'react'

import { FormDialog } from '@ui/form-dialog'
import { Select } from '@ui/select'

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
import { TextField } from './library-fields'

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
	const [icon, setIcon] = useState(existing?.icon ?? '')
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

	const finalSlug = existing ? existing.slug : slugify(name)
	const problem =
		name.trim() === ''
			? copy.library.invalidName
			: isSlug(finalSlug)
				? undefined
				: copy.library.invalidSlug

	const submit = () => {
		const body = {
			slug: finalSlug,
			name: name.trim(),
			icon: icon.trim() === '' ? null : icon.trim(),
			toolbar: toolbar.trim() === '' ? null : slugify(toolbar),
		}
		if (existing) {
			update.mutate({ id: existing.id, body }, { onSuccess: onDone })
			return
		}
		create.mutate(body, { onSuccess: onDone })
	}

	return (
		<FormDialog
			size="sm"
			title={
				existing
					? `${copy.library.edit} ${existing.name}`
					: kind === 'family'
						? copy.library.addFamily
						: copy.library.addCategory
			}
			description={kind === 'family' ? copy.library.familyHint : copy.library.categoryHint}
			submitLabel={copy.library.save}
			pending={create.isPending || update.isPending}
			dirty={icon !== (existing?.icon ?? '')}
			disabled={problem !== undefined}
			disabledReason={problem}
			onClose={onDone}
			onSubmit={submit}
		>
			<TextField label={copy.library.fields.name} value={name} onChange={setName} />
			<IconPicker label={copy.library.fields.icon} value={icon} onChange={setIcon} />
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
		</FormDialog>
	)
}

import { IconCheck, IconCopy } from '@tabler/icons-react'
import { useId, useState } from 'react'

import { Button } from '@ui/button'
import { DetailDialog, FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import type { CreatedToken, TokenInput } from '../api/schemas'
import { accountCopy as copy, fillAuth } from '../copy'
import { actionName, kindName } from '../engine/plain-access'
import { ALL_SCOPES, scopeCovers, scopeGroups, toggleScope } from '../engine/scopes'
import { useAccessModel } from '../hooks/use-model'

const EXPIRY_DAYS = [7, 30, 90, 365]
const DAY = 86_400_000

export const TokenForm = ({
	pending,
	onSubmit,
	onCancel,
}: {
	pending: boolean
	onSubmit: (input: TokenInput) => void
	onCancel: () => void
}) => {
	const model = useAccessModel()
	const nameId = useId()
	const [name, setName] = useState('')
	const [scopes, setScopes] = useState<string[]>([])
	const [expiry, setExpiry] = useState('90')
	const groups = model.data ? scopeGroups(model.data) : []

	return (
		<FormDialog
			size="lg"
			title={copy.tokens.formTitle}
			description={copy.tokens.formHint}
			submitLabel={copy.tokens.create}
			pending={pending}
			disabled={name.trim() === '' || scopes.length === 0}
			disabledReason={copy.tokens.incomplete}
			onClose={onCancel}
			onSubmit={() => {
				const days = Number(expiry)
				onSubmit({
					name: name.trim(),
					scopes,
					expiresAt: days > 0 ? new Date(Date.now() + days * DAY) : null,
				})
			}}
		>
			<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
				<label htmlFor={nameId} className="flex flex-col gap-1.5 text-sm">
					{copy.tokens.name}
					<Input
						id={nameId}
						value={name}
						maxLength={80}
						onChange={(event) => setName(event.target.value)}
					/>
				</label>
				<div className="flex flex-col gap-1.5 text-sm">
					{copy.tokens.expires}
					<Select
						value={expiry}
						onValueChange={setExpiry}
						aria-label={copy.tokens.expires}
					>
						{EXPIRY_DAYS.map((days) => (
							<option key={days} value={String(days)}>
								{fillAuth(copy.tokens.expiresIn, { days: String(days) })}
							</option>
						))}
						<option value="0">{copy.tokens.expiresNever}</option>
					</Select>
				</div>
			</div>
			<fieldset className="flex flex-col gap-3">
				<legend className="pb-2 text-sm">{copy.tokens.scopes}</legend>
				<label className="flex items-center gap-2 text-sm font-medium">
					<input
						type="checkbox"
						className="size-4 accent-primary"
						checked={scopes.includes(ALL_SCOPES)}
						onChange={() => setScopes((current) => toggleScope(current, ALL_SCOPES))}
					/>
					{copy.tokens.everything}
				</label>
				<div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
					{groups.map((group) => (
						<div key={group.type} className="flex flex-col gap-1.5">
							<label className="flex items-center gap-2 text-sm font-medium">
								<input
									type="checkbox"
									className="size-4 accent-primary"
									checked={scopeCovers(scopes, group.all)}
									onChange={() =>
										setScopes((current) =>
											toggleScope(current, group.all, group),
										)
									}
								/>
								{kindName(group.type)}
								<span className="text-xs font-normal text-muted-foreground normal-case">
									{copy.tokens.all}
								</span>
							</label>
							{group.scopes.map((scope) => (
								<label
									key={scope.value}
									className="flex items-center gap-2 pl-6 text-sm text-muted-foreground"
								>
									<input
										type="checkbox"
										className="size-4 accent-primary"
										checked={scopeCovers(scopes, scope.value)}
										onChange={() =>
											setScopes((current) =>
												toggleScope(current, scope.value, group),
											)
										}
									/>
									{actionName(group.type, scope.permission)}
								</label>
							))}
						</div>
					))}
				</div>
			</fieldset>
		</FormDialog>
	)
}

export const TokenReveal = ({ created, onDone }: { created: CreatedToken; onDone: () => void }) => {
	const [copied, setCopied] = useState(false)
	return (
		<DetailDialog title={created.view.name} description={copy.tokens.copyNow} onClose={onDone}>
			<div className="flex gap-2">
				<Input
					readOnly
					aria-label={created.view.name}
					value={created.token}
					className="font-mono text-xs"
					onFocus={(event) => event.target.select()}
				/>
				<Button
					onClick={() => {
						void navigator.clipboard
							.writeText(created.token)
							.then(() => setCopied(true))
					}}
				>
					{copied ? <IconCheck aria-hidden="true" /> : <IconCopy aria-hidden="true" />}
					{copied ? copy.tokens.copied : copy.tokens.copy}
				</Button>
			</div>
		</DetailDialog>
	)
}

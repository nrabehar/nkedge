import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import {
	DEFAULT_POLICY,
	signalsApi,
	type FundamentalPolicy,
	type Model,
	type ModelParams,
	type Strategy,
} from '../api/signals-api'
import { signalsCopy } from '../copy'
import { defaultParams, modelParams, paramFields } from '../engine/model-form'
import { useSignalsMutation } from '../hooks/use-signals'
import { ParamInputs } from './param-inputs'
import { PolicyFields } from './policy-fields'
import { ResolutionPicker } from './resolution-picker'

type ModelFormProps = {
	strategies: readonly Strategy[]
	model?: Model
	onDone: () => void
}

type Draft = {
	entryId: string
	name: string
	resolutions: string[]
	params: ModelParams
	enabled: boolean
	fundamentals: FundamentalPolicy
}

const draftOf = (strategies: readonly Strategy[], model: Model | undefined): Draft => {
	if (!model)
		return {
			entryId: '',
			name: '',
			resolutions: [],
			params: {},
			enabled: true,
			fundamentals: DEFAULT_POLICY,
		}
	const strategy = strategies.find((item) => item.id === model.entryId)
	return {
		entryId: model.entryId,
		name: model.name,
		resolutions: model.resolutions,
		params: strategy ? modelParams(strategy.params, model) : model.params,
		enabled: model.enabled,
		fundamentals: model.fundamentals,
	}
}

export const ModelForm = ({ strategies, model, onDone }: ModelFormProps) => {
	const copy = signalsCopy.form
	const [draft, setDraft] = useState(() => draftOf(strategies, model))
	const runnable = strategies.filter((item) => item.runnable)
	const strategy = strategies.find((item) => item.id === draft.entryId)
	const fields = paramFields(strategy?.params ?? [])
	const change = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }))

	const save = useSignalsMutation(
		({ entryId, ...body }: Draft) =>
			model
				? signalsApi.updateModel(model.id, body)
				: signalsApi.createModel({ entryId, ...body }),
		{ success: model ? signalsCopy.models.saved : signalsCopy.models.created },
	)

	const pick = (entryId: string) => {
		const next = strategies.find((item) => item.id === entryId)
		change({
			entryId,
			name: draft.name === '' ? (next?.name ?? '') : draft.name,
			params: defaultParams(next?.params ?? []),
		})
	}

	return (
		<form
			aria-labelledby="model-form"
			className="flex flex-col gap-4 rounded-lg border p-4"
			onSubmit={(event) => {
				event.preventDefault()
				save.mutate({ ...draft, name: draft.name.trim() }, { onSuccess: onDone })
			}}
		>
			<h3 id="model-form" className="text-sm font-medium">
				{model ? copy.editTitle(model.name) : copy.createTitle}
			</h3>
			<div className="grid gap-3 sm:grid-cols-2">
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.strategy}
					{model ? (
						<Input value={model.strategy} disabled />
					) : (
						<Select
							className="w-full"
							value={draft.entryId}
							placeholder={runnable.length > 0 ? copy.pickStrategy : copy.noStrategy}
							disabled={runnable.length === 0}
							onValueChange={pick}
						>
							{runnable.map((item) => (
								<option key={item.id} value={item.id}>
									{item.name}
								</option>
							))}
						</Select>
					)}
				</label>
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.name}
					<Input
						value={draft.name}
						maxLength={100}
						autoComplete="off"
						onChange={(event) => change({ name: event.target.value })}
					/>
				</label>
			</div>
			<ResolutionPicker
				selected={draft.resolutions}
				onChange={(resolutions) => change({ resolutions })}
			/>
			{strategy && (
				<fieldset className="flex flex-col gap-2 text-sm">
					<legend className="mb-1.5">{copy.params}</legend>
					{fields.length === 0 ? (
						<p className="text-muted-foreground">{copy.noParams}</p>
					) : (
						<ParamInputs
							fields={fields}
							values={draft.params}
							onChange={(name, value) =>
								change({ params: { ...draft.params, [name]: value } })
							}
						/>
					)}
				</fieldset>
			)}
			<PolicyFields
				policy={draft.fundamentals}
				onChange={(fundamentals) => change({ fundamentals })}
			/>
			<label className="flex items-center gap-2 text-sm">
				<input
					type="checkbox"
					checked={draft.enabled}
					onChange={(event) => change({ enabled: event.target.checked })}
					className="size-4 cursor-pointer accent-(--ring)"
				/>
				{copy.enabled}
			</label>
			<div className="flex gap-2">
				<Button
					type="submit"
					size="sm"
					disabled={draft.entryId === '' || draft.name.trim() === '' || save.isPending}
				>
					{model ? copy.save : copy.create}
				</Button>
				<Button type="button" size="sm" variant="ghost" onClick={onDone}>
					{copy.cancel}
				</Button>
			</div>
		</form>
	)
}

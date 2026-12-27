import { IconExternalLink, IconEye, IconEyeOff } from '@tabler/icons-react'
import { useRef, useState } from 'react'

import { apiErrorDetail } from '$api/api-error'
import { Button } from '@ui/button'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Segmented } from '@ui/segmented'
import { Select } from '@ui/select'
import { Status } from '@ui/status'

import { AI_KINDS, aiApi, type AiProvider, type ModelsLookup } from '../api/ai-api'
import { aiCopy } from '../copy'
import { callFailure, mayPass } from '../engine/call-failure'
import { PRESETS, presetOf } from '../engine/presets'
import {
	applyPreset,
	connectionOf,
	draftErrors,
	draftOfProvider,
	emptyDraft,
	LIMITS,
	lookupKey,
	modelsLookup,
	providerBody,
	secretNameFor,
	usesBaseUrl,
	type DraftField,
	type KeySource,
	type ProviderDraft,
} from '../engine/provider-draft'
import { aiErrorMessage, useAiMutation, useModels, useSecrets } from '../hooks/use-ai'

const copy = aiCopy.form

const chip =
	'inline-flex cursor-pointer items-center rounded-md border px-2.5 py-1 text-sm text-muted-foreground transition-colors select-none hover:text-foreground has-checked:border-foreground/60 has-checked:bg-accent has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring'

const linkButton =
	'cursor-pointer rounded-sm text-xs text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'

type ProviderFormProps = {
	provider?: AiProvider
	takenNames: readonly string[]
	canStoreKeys: boolean
	onDone: (result: { id: string } | null) => void
}

export const ProviderForm = ({ provider, takenNames, canStoreKeys, onDone }: ProviderFormProps) => {
	const fields = useRef<HTMLDivElement>(null)
	const secrets = useSecrets()
	const [draft, setDraft] = useState<ProviderDraft>(() =>
		provider ? draftOfProvider(provider) : emptyDraft(canStoreKeys ? 'paste' : 'saved'),
	)
	const [touched, setTouched] = useState<ReadonlySet<DraftField>>(new Set())
	const [submitted, setSubmitted] = useState(false)
	const [showKey, setShowKey] = useState(false)
	const errors = draftErrors(draft, takenNames)
	const errorOf = (field: DraftField): string | undefined => {
		const code = errors[field]
		return code && (submitted || touched.has(field)) ? aiCopy.draftErrors[code] : undefined
	}
	const change = (patch: Partial<ProviderDraft>) =>
		setDraft((current) => ({ ...current, ...patch }))
	const touch = (field: DraftField) => setTouched((current) => new Set(current).add(field))
	const preset = presetOf(draft.preset)

	const [lookup, setLookup] = useState<ModelsLookup | undefined>(() =>
		provider ? modelsLookup(draft) : undefined,
	)
	const [typing, setTyping] = useState(false)
	const models = useModels(lookup)
	const loadModels = () => {
		const next = modelsLookup(draft)
		if (JSON.stringify(next) === JSON.stringify(lookup)) void models.refetch()
		else setLookup(next)
	}

	const connection = connectionOf(draft)
	const [initial] = useState(() => (provider ? connection : undefined))
	const [tested, setTested] = useState<{ connection: string; ok: boolean; text: string }>()
	const probe = useAiMutation(
		async (value: ProviderDraft) => {
			const lookupValue = modelsLookup(value)
			if (!lookupValue) throw new Error('no key')
			const started = performance.now()
			await aiApi.probe({ ...lookupValue, model: value.model.trim() })
			return Math.round(performance.now() - started)
		},
		{ quiet: true },
	)
	const verdict = tested?.connection === connection ? tested : undefined
	const usable = connection === initial || verdict?.ok === true
	const canTest = lookupKey(draft) !== '' && draft.model.trim() !== ''
	const runTest = () =>
		probe.mutate(draft, {
			onSuccess: (ms) =>
				setTested({
					connection,
					ok: true,
					text: copy.testPassed(draft.model.trim(), ms),
				}),
			onError: (error) => {
				const detail = apiErrorDetail(error)
				const failure = detail ? callFailure(detail) : undefined
				const reason = failure ? aiCopy.failures[failure] : aiErrorMessage(error)
				setTested({
					connection,
					ok: false,
					text:
						failure && mayPass(failure)
							? copy.testLater(reason)
							: copy.testFailed(reason),
				})
			},
		})

	const create = useAiMutation(
		async (value: ProviderDraft) => {
			if (value.keySource === 'paste')
				await aiApi.saveSecret(secretNameFor(value.name), value.key.trim())
			const id = provider?.id ?? (await aiApi.createProvider(providerBody(value))).id
			if (provider) await aiApi.updateProvider(id, providerBody(value))
			return { id }
		},
		{ quiet: true },
	)

	const submit = () => {
		setSubmitted(true)
		if (Object.keys(errors).length > 0) {
			requestAnimationFrame(() =>
				fields.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
			)
			return
		}
		create.mutate(draft, { onSuccess: (result) => onDone(result) })
	}

	const errorCount = Object.keys(errors).length
	const modelList = models.data?.models ?? []
	const secretList = secrets.data ?? []
	const secretNames = [
		...new Set([
			...(draft.secret ? [draft.secret] : []),
			...secretList.map((item) => item.name),
		]),
	]
	const picksModel = modelList.length > 0 && !typing

	return (
		<FormDialog
			title={provider ? copy.editTitle(provider.name) : copy.title}
			description={provider ? copy.editIntro : copy.intro}
			submitLabel={provider ? copy.save : copy.submit}
			pendingLabel={copy.saving}
			pending={create.isPending}
			dirty={!provider && draft.preset !== ''}
			disabled={draft.preset === '' || !usable}
			disabledReason={
				draft.preset === '' ? copy.pickPreset : canTest ? copy.testFirst : copy.testFill
			}
			extraAction={
				draft.preset !== '' && (
					<Button
						type="button"
						size="sm"
						variant="outline"
						disabled={!canTest || probe.isPending || create.isPending}
						onClick={runTest}
					>
						{probe.isPending ? copy.testing : copy.test}
					</Button>
				)
			}
			error={
				create.isError
					? aiErrorMessage(create.error)
					: submitted && errorCount > 0
						? copy.fixFields(errorCount)
						: undefined
			}
			onClose={() => onDone(null)}
			onSubmit={submit}
		>
			<div ref={fields} className="contents">
				{!provider && (
					<fieldset className="flex flex-col gap-2">
						<legend className="mb-2 text-sm font-medium">{copy.preset}</legend>
						<div className="flex flex-wrap gap-1.5">
							{PRESETS.map((item) => (
								<label key={item.id} className={chip}>
									<input
										type="radio"
										name="preset"
										value={item.id}
										checked={draft.preset === item.id}
										onChange={() => {
											setDraft((current) => applyPreset(current, item.id))
											setLookup(undefined)
										}}
										className="sr-only"
									/>
									{item.name}
								</label>
							))}
						</div>
						{preset?.keysUrl && (
							<a
								href={preset.keysUrl}
								target="_blank"
								rel="noreferrer"
								className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
							>
								{copy.getKey}
								<IconExternalLink className="size-3" />
							</a>
						)}
					</fieldset>
				)}

				{draft.preset !== '' && (
					<>
						<div className="grid gap-4 sm:grid-cols-2">
							<Field label={copy.name} error={errorOf('name')}>
								{(control) => (
									<Input
										{...control}
										value={draft.name}
										maxLength={100}
										autoComplete="off"
										onChange={(event) => change({ name: event.target.value })}
										onBlur={() => touch('name')}
									/>
								)}
							</Field>
							{draft.preset === 'custom' ? (
								<Field label={copy.kind}>
									{(control) => (
										<Select
											{...control}
											value={draft.kind}
											onValueChange={(value) =>
												change({
													kind:
														AI_KINDS.find((kind) => kind === value) ??
														'openai',
												})
											}
										>
											{AI_KINDS.map((kind) => (
												<option key={kind} value={kind}>
													{aiCopy.kinds[kind]}
												</option>
											))}
										</Select>
									)}
								</Field>
							) : (
								<div />
							)}
							{usesBaseUrl(draft) && (
								<Field
									label={copy.baseUrl}
									hint={copy.baseUrlHint}
									error={errorOf('baseUrl')}
									className="sm:col-span-2"
								>
									{(control) => (
										<Input
											{...control}
											type="url"
											inputMode="url"
											placeholder="https://"
											value={draft.baseUrl}
											className="font-data"
											onChange={(event) =>
												change({ baseUrl: event.target.value })
											}
											onBlur={() => touch('baseUrl')}
										/>
									)}
								</Field>
							)}
						</div>

						<div className="flex flex-col gap-3">
							{canStoreKeys && (
								<Segmented<KeySource>
									label={copy.key}
									value={draft.keySource}
									className="w-fit"
									options={[
										{ value: 'paste', label: copy.keySources.paste },
										{ value: 'saved', label: copy.keySources.saved },
									]}
									onChange={(keySource) => {
										change({ keySource })
										setLookup(undefined)
									}}
								/>
							)}
							{draft.keySource === 'paste' ? (
								<Field
									label={copy.key}
									hint={copy.keyHint(secretNameFor(draft.name))}
									error={errorOf('key')}
									action={
										<button
											type="button"
											className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
											onClick={() => setShowKey((current) => !current)}
										>
											{showKey ? (
												<IconEyeOff className="size-3.5" />
											) : (
												<IconEye className="size-3.5" />
											)}
											{showKey ? copy.hide : copy.show}
										</button>
									}
								>
									{(control) => (
										<Input
											{...control}
											type={showKey ? 'text' : 'password'}
											autoComplete="off"
											spellCheck={false}
											value={draft.key}
											className="font-data"
											onChange={(event) =>
												change({ key: event.target.value })
											}
											onBlur={() => {
												touch('key')
												if (
													modelList.length === 0 &&
													draft.key.trim() !== ''
												)
													loadModels()
											}}
										/>
									)}
								</Field>
							) : (
								<Field
									label={copy.secret}
									hint={secrets.data?.length === 0 ? copy.noSecrets : undefined}
									error={errorOf('secret')}
								>
									{(control) => (
										<Select
											{...control}
											value={draft.secret}
											placeholder={copy.pickSecret}
											disabled={secretNames.length === 0}
											onValueChange={(secret) => {
												change({ secret })
												setLookup(modelsLookup({ ...draft, secret }))
											}}
										>
											{secretNames.map((secret) => (
												<option key={secret} value={secret}>
													{secret}
												</option>
											))}
										</Select>
									)}
								</Field>
							)}
						</div>

						<Field
							label={copy.model}
							error={errorOf('model')}
							hint={
								models.isFetching
									? copy.loadingModels
									: models.isError
										? `${copy.modelsFailed} ${aiErrorMessage(models.error)}`
										: modelList.length > 0
											? copy.modelsFound(modelList.length)
											: lookupKey(draft) === ''
												? copy.modelsNeedKey
												: undefined
							}
							action={
								modelList.length > 0 ? (
									<button
										type="button"
										className={linkButton}
										onClick={() => setTyping((current) => !current)}
									>
										{typing ? copy.pickModel : copy.typeModel}
									</button>
								) : (
									<button
										type="button"
										disabled={lookupKey(draft) === '' || models.isFetching}
										className={linkButton}
										onClick={loadModels}
									>
										{copy.loadModels}
									</button>
								)
							}
						>
							{(control) =>
								picksModel ? (
									<Select
										{...control}
										className="w-full"
										value={draft.model}
										placeholder={copy.chooseModel}
										onValueChange={(model) => change({ model })}
									>
										{[
											...new Set([
												...(draft.model ? [draft.model] : []),
												...modelList,
											]),
										].map((model) => (
											<option key={model} value={model}>
												{model}
											</option>
										))}
									</Select>
								) : (
									<Input
										{...control}
										autoComplete="off"
										spellCheck={false}
										value={draft.model}
										className="font-data"
										onChange={(event) => change({ model: event.target.value })}
										onBlur={() => touch('model')}
									/>
								)
							}
						</Field>

						<div aria-live="polite">
							{probe.isPending && <Status level="busy">{copy.testing}</Status>}
							{!probe.isPending && verdict && (
								<Status level={verdict.ok ? 'success' : 'critical'}>
									{verdict.text}
								</Status>
							)}
						</div>

						<details className="group rounded-md border px-3 py-2 open:pb-4">
							<summary className="cursor-pointer text-sm text-muted-foreground select-none group-open:mb-3 hover:text-foreground">
								{copy.advanced}
							</summary>
							<div className="grid gap-4 sm:grid-cols-2">
								<Field label={copy.account} hint={copy.accountHint}>
									{(control) => (
										<Input
											{...control}
											value={draft.account}
											maxLength={100}
											placeholder={draft.name}
											onChange={(event) =>
												change({ account: event.target.value })
											}
										/>
									)}
								</Field>
								<p className="self-end text-xs text-muted-foreground">
									{copy.limitHint}
								</p>
								{LIMITS.map((limit) => (
									<Field key={limit} label={copy[limit]} error={errorOf(limit)}>
										{(control) => (
											<Input
												{...control}
												inputMode="numeric"
												value={draft[limit]}
												className="font-data"
												onChange={(event) =>
													change({ [limit]: event.target.value })
												}
												onBlur={() => touch(limit)}
											/>
										)}
									</Field>
								))}
							</div>
						</details>
					</>
				)}
			</div>
		</FormDialog>
	)
}

import { IconPlus } from '@tabler/icons-react'
import { useState, type ChangeEvent, type ReactNode } from 'react'

import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'
import { Input } from '@ui/input'
import { PageLoading, PageSection } from '@ui/page-layout'
import { Select } from '@ui/select'
import { Switch } from '@ui/switch'

import { AI_KINDS, fundamentalsApi, type AiProvider } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { countdown } from '../engine/bias-format'
import { EMPTY_PROVIDER, kindOf, providerBody, type ProviderDraft } from '../engine/provider-draft'
import { useFundamentalsMutation, useProviders } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.ai

const ProviderRow = ({ provider, now }: { provider: AiProvider; now: number }) => {
	const toggle = useFundamentalsMutation((enabled: boolean) =>
		fundamentalsApi.updateProvider(provider.id, { enabled }),
	)
	const test = useFundamentalsMutation(
		() => fundamentalsApi.testProvider(provider.id),
		copy.tested,
	)
	const remove = useFundamentalsMutation(
		() => fundamentalsApi.removeProvider(provider.id),
		copy.removed,
	)
	const cooling =
		provider.cooldownUntil !== null && Date.parse(provider.cooldownUntil) > now
			? provider.cooldownUntil
			: null
	return (
		<li className="flex flex-col gap-1 bg-background px-3 py-2.5">
			<div className="flex items-center gap-3">
				<span className="w-8 font-data text-[11px] text-muted-foreground tabular-nums">
					{provider.priority}
				</span>
				<div className="flex min-w-0 flex-1 flex-col">
					<span className="truncate text-sm">{provider.name}</span>
					<span className="truncate font-data text-[11px] text-muted-foreground">
						{provider.kind} · {provider.model} · {provider.usage.calls} {copy.calls}
						{provider.usage.failures > 0 &&
							` · ${provider.usage.failures} ${copy.failures}`}
					</span>
				</div>
				{cooling && (
					<span className="font-data text-[11px] text-warning tabular-nums">
						{copy.cooling} {countdown(cooling, now)}
					</span>
				)}
				<Button
					variant="ghost"
					size="sm"
					disabled={!provider.enabled || test.isPending}
					onClick={() => test.mutate(undefined)}
				>
					{copy.test}
				</Button>
				<ConfirmButton
					compact
					label={copy.remove}
					onConfirm={() => remove.mutate(undefined)}
				/>
				<Switch
					checked={provider.enabled}
					label={`${copy.enabled}: ${provider.name}`}
					disabled={toggle.isPending}
					onChange={(enabled) => toggle.mutate(enabled)}
				/>
			</div>
			{provider.sharedAccount && (
				<p className="pl-11 text-[11px] text-warning">{copy.shared}</p>
			)}
			{provider.lastError && (
				<p className="truncate pl-11 text-[11px] text-muted-foreground">
					{provider.lastError}
				</p>
			)}
		</li>
	)
}

const Field = ({
	label,
	hint,
	className,
	children,
}: {
	label: string
	hint?: string
	className?: string
	children: ReactNode
}) => (
	<label className={cn('flex flex-col gap-1.5 text-sm', className)}>
		{label}
		{children}
		{hint && <span className="text-xs text-muted-foreground">{hint}</span>}
	</label>
)

const ProviderForm = ({ onDone }: { onDone: () => void }) => {
	const [draft, setDraft] = useState<ProviderDraft>(EMPTY_PROVIDER)
	const change = (patch: Partial<ProviderDraft>) =>
		setDraft((current) => ({ ...current, ...patch }))
	const body = providerBody(draft)
	const create = useFundamentalsMutation(fundamentalsApi.createProvider, copy.created)
	const text = (key: keyof ProviderDraft) => ({
		value: draft[key],
		autoComplete: 'off',
		onChange: (event: ChangeEvent<HTMLInputElement>) => change({ [key]: event.target.value }),
	})

	return (
		<form
			aria-label={copy.add}
			className="flex flex-col gap-4 rounded-lg border p-4"
			onSubmit={(event) => {
				event.preventDefault()
				if (body) create.mutate(body, { onSuccess: onDone })
			}}
		>
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				<Field label={copy.name}>
					<Input maxLength={100} {...text('name')} />
				</Field>
				<Field label={copy.kind}>
					<Select
						className="w-full"
						value={draft.kind}
						onValueChange={(value) => change({ kind: kindOf(value) })}
					>
						{AI_KINDS.map((kind) => (
							<option key={kind} value={kind}>
								{copy.kinds[kind]}
							</option>
						))}
					</Select>
				</Field>
				<Field label={copy.model}>
					<Input maxLength={200} {...text('model')} />
				</Field>
				{draft.kind === 'openai' && (
					<Field label={copy.baseUrl} className="sm:col-span-2 lg:col-span-3">
						<Input type="url" placeholder="https://" {...text('baseUrl')} />
					</Field>
				)}
				<Field label={copy.apiKey} hint={copy.apiKeyHint}>
					<Input className="font-data" {...text('apiKey')} />
				</Field>
				<Field label={copy.account}>
					<Input maxLength={100} placeholder={draft.name} {...text('account')} />
				</Field>
				<Field label={copy.priority}>
					<Input type="number" min={0} max={1000} {...text('priority')} />
				</Field>
				<Field label={copy.requestsPerMinute}>
					<Input type="number" min={1} {...text('requestsPerMinute')} />
				</Field>
				<Field label={copy.tokensPerDay}>
					<Input type="number" min={1} {...text('tokensPerDay')} />
				</Field>
			</div>
			<div className="flex gap-2">
				<Button type="submit" size="sm" disabled={!body || create.isPending}>
					{copy.add}
				</Button>
				<Button type="button" size="sm" variant="ghost" onClick={onDone}>
					{copy.cancel}
				</Button>
			</div>
		</form>
	)
}

export const ProvidersSection = () => {
	const providers = useProviders()
	const now = useNow(1000)
	const [adding, setAdding] = useState(false)
	return (
		<PageSection
			title={copy.title}
			actions={
				!adding && (
					<Button size="sm" variant="outline" onClick={() => setAdding(true)}>
						<IconPlus />
						{copy.add}
					</Button>
				)
			}
		>
			<p className="max-w-3xl text-sm text-muted-foreground">{copy.description}</p>
			{adding && <ProviderForm onDone={() => setAdding(false)} />}
			{providers.isPending && <PageLoading />}
			{providers.data?.length === 0 && !adding && (
				<p className="text-sm text-muted-foreground">{copy.empty}</p>
			)}
			{providers.data && providers.data.length > 0 && (
				<ul className="flex flex-col gap-px overflow-hidden rounded-lg border bg-border">
					{providers.data.map((provider) => (
						<ProviderRow key={provider.id} provider={provider} now={now} />
					))}
				</ul>
			)}
		</PageSection>
	)
}

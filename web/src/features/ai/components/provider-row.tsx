import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'
import { Status, type StatusLevel } from '@ui/status'
import { Switch } from '@ui/switch'

import { aiApi, type AiProvider } from '../api/ai-api'
import { aiCopy, kindName } from '../copy'
import { callFailure } from '../engine/call-failure'
import { providerStatus, type ProviderStatus } from '../engine/provider-status'
import { aiErrorMessage, useAiMutation } from '../hooks/use-ai'

const copy = aiCopy.providers

const LEVEL: Record<ProviderStatus, StatusLevel> = {
	off: 'off',
	cooling: 'warning',
	failing: 'critical',
	unstable: 'warning',
	ready: 'fine',
	unused: 'fine',
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

const countdown = (until: string, now: number): string => {
	const left = Math.max(0, Math.round((Date.parse(until) - now) / 1000))
	return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
}

type Outcome = { ok: boolean; text: string }

const LoadMeter = ({ provider }: { provider: AiProvider }) => {
	const { inFlight, slots } = provider.live
	return (
		<div
			title={copy.busy(inFlight, slots)}
			className="mt-1 grid w-10 grid-cols-[repeat(auto-fill,minmax(0.375rem,1fr))] gap-0.5"
		>
			<span className="sr-only">{copy.busy(inFlight, slots)}</span>
			{Array.from({ length: slots }, (_, slot) => (
				<span
					key={slot}
					aria-hidden
					className={cn(
						'h-3 rounded-[2px] transition-colors duration-300',
						slot < inFlight ? 'bg-info' : 'bg-muted',
					)}
				/>
			))}
		</div>
	)
}

type ProviderRowProps = {
	provider: AiProvider
	now: number
	highlighted: boolean
	onEdit: () => void
}

export const ProviderRow = ({ provider, now, highlighted, onEdit }: ProviderRowProps) => {
	const [outcome, setOutcome] = useState<Outcome | null>(null)
	const status = providerStatus(provider, now)
	const toggle = useAiMutation((enabled: boolean) =>
		aiApi.updateProvider(provider.id, { enabled }),
	)
	const remove = useAiMutation(() => aiApi.removeProvider(provider.id), { success: copy.removed })
	const test = useAiMutation(
		async () => {
			const started = performance.now()
			const reply = await aiApi.testProvider(provider.id)
			return { ...reply, ms: Math.round(performance.now() - started) }
		},
		{ quiet: true },
	)
	const runTest = () => {
		setOutcome(null)
		test.mutate(undefined, {
			onSuccess: (reply) =>
				setOutcome({ ok: true, text: copy.answered(reply.ms, reply.model) }),
			onError: (error) => setOutcome({ ok: false, text: aiErrorMessage(error) }),
		})
	}
	const tokens = provider.usage.inputTokens + provider.usage.outputTokens
	const detail =
		status === 'cooling' && provider.cooldownUntil
			? copy.cooling(countdown(provider.cooldownUntil, now))
			: aiCopy.statuses[status]

	return (
		<li
			className={cn(
				'grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-4 py-4 transition-colors duration-700',
				highlighted && 'bg-up/10',
			)}
		>
			<LoadMeter provider={provider} />
			<div className="flex min-w-0 flex-col gap-1">
				<div className="flex flex-wrap items-baseline gap-x-2">
					<span className="text-sm font-medium">{provider.name}</span>
					<span className="font-data text-[11px] text-muted-foreground">
						{kindName(provider.kind)} · {provider.model}
					</span>
				</div>
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
					<Status level={LEVEL[status]}>{detail}</Status>
					<span className="tabular-nums">
						{copy.calls(provider.usage.calls, provider.usage.failures)}
					</span>
					{tokens > 0 && (
						<span className="tabular-nums">{copy.tokens(compact.format(tokens))}</span>
					)}
				</div>
				{provider.enabled && (
					<p
						className="flex flex-wrap gap-x-3 font-data text-[11px] text-muted-foreground tabular-nums"
						aria-label={copy.liveLabel(provider.name)}
					>
						<span>{copy.speed(provider.live.latencyMs)}</span>
						<span>{copy.reliability(provider.live.reliability)}</span>
						<span>{copy.agreement(provider.live.agreement)}</span>
						<span>{copy.quota(provider.live.headroom)}</span>
					</p>
				)}
				{status === 'failing' && provider.lastError && !outcome && (
					<p className="text-xs text-destructive" title={provider.lastError}>
						{aiCopy.failures[callFailure(provider.lastError)]}
					</p>
				)}
				{provider.sharedAccount && <p className="text-xs text-warning">{copy.shared}</p>}
				<p aria-live="polite" className="text-xs">
					{test.isPending && (
						<span className="text-muted-foreground">{copy.testing}</span>
					)}
					{outcome && (
						<span className={outcome.ok ? 'text-foreground' : 'text-destructive'}>
							{outcome.ok ? outcome.text : `${copy.failed}: ${outcome.text}`}
						</span>
					)}
				</p>
			</div>
			<div className="flex items-center gap-1">
				<Button
					variant="ghost"
					size="sm"
					disabled={!provider.enabled || test.isPending}
					onClick={runTest}
				>
					{test.isPending ? copy.testing : copy.test}
				</Button>
				<Button variant="ghost" size="sm" onClick={onEdit}>
					{copy.edit}
				</Button>
				<ConfirmButton
					compact
					label={copy.remove}
					title={copy.removeTitle(provider.name)}
					question={copy.removeQuestion}
					disabled={remove.isPending}
					onConfirm={() => remove.mutate(undefined)}
				/>
				<Switch
					checked={provider.enabled}
					label={`${copy.enabled}: ${provider.name}`}
					disabled={toggle.isPending}
					onChange={(enabled) => toggle.mutate(enabled)}
				/>
			</div>
		</li>
	)
}

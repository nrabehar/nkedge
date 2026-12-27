import { useId, useState } from 'react'
import type { ReactNode } from 'react'

import { Button } from '@ui/button'
import { ChoiceCards } from '@ui/choice-cards'
import { PageHeader, PageLoading } from '@ui/page-layout'

import { accessApi, SIGNUP_POLICIES, type AuthSettings } from '../api/access-api'
import { accessCopy } from '../copy'
import type { DurationUnit } from '../engine/duration'
import { useAccessMutation, useAccessQuery } from '../hooks/use-access'
import { DurationSelect } from './duration-select'

const copy = accessCopy.security

type DurationKey = Exclude<keyof AuthSettings, 'signup'>

const DURATIONS: Record<
	DurationKey,
	{ unit: DurationUnit; presets: readonly number[]; max: number }
> = {
	recentAuthMinutes: { unit: 'minutes', presets: [5, 10, 30, 60], max: 1440 },
	browserIdleHours: { unit: 'hours', presets: [1, 8, 24, 72, 168], max: 2160 },
	browserMaxDays: { unit: 'days', presets: [1, 7, 30, 90], max: 365 },
	nativeIdleDays: { unit: 'days', presets: [7, 30, 90], max: 365 },
	nativeMaxDays: { unit: 'days', presets: [30, 90, 180, 365], max: 730 },
	accessTokenMinutes: { unit: 'minutes', presets: [5, 10, 15, 30], max: 60 },
	invitationDays: { unit: 'days', presets: [1, 3, 7, 14, 30], max: 90 },
	auditRetentionDays: { unit: 'days', presets: [90, 180, 365, 730], max: 3650 },
}

const Panel = ({
	title,
	hint,
	children,
}: {
	title: string
	hint?: string
	children: ReactNode
}) => {
	const id = useId()
	return (
		<section aria-labelledby={id} className="rounded-xl border bg-card">
			<header className="flex flex-col gap-1 px-6 pt-5 pb-4">
				<h2 id={id} className="text-lg font-semibold tracking-tight">
					{title}
				</h2>
				{hint && <p className="text-sm text-muted-foreground">{hint}</p>}
			</header>
			{children}
		</section>
	)
}

const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
	<div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t px-6 py-4">
		<div className="flex min-w-0 flex-1 basis-72 flex-col gap-0.5">
			<p className="font-medium">{label}</p>
			{hint && <p className="text-sm text-pretty text-muted-foreground">{hint}</p>}
		</div>
		{children}
	</div>
)

const SettingsForm = ({ settings }: { settings: AuthSettings }) => {
	const [draft, setDraft] = useState(settings)
	const save = useAccessMutation(
		(body: AuthSettings) => accessApi.updateSettings(body),
		() => accessCopy.common.saved,
	)
	const changed = JSON.stringify(draft) !== JSON.stringify(settings)
	const idleTooLong =
		draft.browserIdleHours > draft.browserMaxDays * 24 ||
		draft.nativeIdleDays > draft.nativeMaxDays

	const duration = (key: DurationKey, label: string) => (
		<DurationSelect
			{...DURATIONS[key]}
			label={label}
			value={draft[key]}
			onChange={(value) => setDraft((current) => ({ ...current, [key]: value }))}
		/>
	)
	const stay = (title: string, idle: DurationKey, max: DurationKey) => (
		<div className="flex flex-col gap-4 border-t px-6 py-5 md:not-last:border-r">
			<h3 className="font-medium">{title}</h3>
			{([idle, max] as const).map((key) => {
				const label = key === idle ? copy.idle : copy.max
				return (
					<div
						key={key}
						className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
					>
						<p className="text-sm text-muted-foreground">{label}</p>
						{duration(key, `${title}: ${label}`)}
					</div>
				)
			})}
		</div>
	)

	return (
		<form
			className="flex flex-col gap-5"
			onSubmit={(event) => {
				event.preventDefault()
				if (!idleTooLong) save.mutate(draft)
			}}
		>
			<section className="rounded-xl border bg-card px-6 py-5">
				<ChoiceCards
					columns
					label={copy.signup}
					value={draft.signup}
					options={SIGNUP_POLICIES.map((value) => ({
						value,
						...copy.signupPolicies[value],
					}))}
					onChange={(signup) => setDraft((current) => ({ ...current, signup }))}
				/>
			</section>

			<Panel title={copy.staying} hint={copy.stayingHint}>
				<div className="grid md:grid-cols-2">
					{stay(copy.browser, 'browserIdleHours', 'browserMaxDays')}
					{stay(copy.native, 'nativeIdleDays', 'nativeMaxDays')}
				</div>
				{idleTooLong && (
					<p role="alert" className="border-t px-6 py-3 text-sm text-destructive">
						{copy.idleTooLong}
					</p>
				)}
			</Panel>

			<Panel title={copy.protection}>
				<Row label={copy.recentAuthMinutes} hint={copy.recentAuthHint}>
					{duration('recentAuthMinutes', copy.recentAuthMinutes)}
				</Row>
				<Row label={copy.invitationDays} hint={copy.invitationHint}>
					{duration('invitationDays', copy.invitationDays)}
				</Row>
				<Row label={copy.auditRetentionDays} hint={copy.auditHint}>
					{duration('auditRetentionDays', copy.auditRetentionDays)}
				</Row>
				<details className="border-t">
					<summary className="cursor-pointer px-6 py-4 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
						{copy.advanced}
					</summary>
					<Row label={copy.accessTokenMinutes} hint={copy.accessTokenHint}>
						{duration('accessTokenMinutes', copy.accessTokenMinutes)}
					</Row>
				</details>
			</Panel>

			{changed && (
				<div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-3 rounded-xl border bg-popover px-5 py-3 shadow-lg">
					<output className="mr-auto text-sm font-medium">{copy.unsaved}</output>
					<Button type="button" variant="ghost" onClick={() => setDraft(settings)}>
						{copy.discard}
					</Button>
					<Button type="submit" disabled={idleTooLong || save.isPending}>
						{accessCopy.common.save}
					</Button>
				</div>
			)}
		</form>
	)
}

export const SecurityPage = () => {
	const settings = useAccessQuery(['settings'], accessApi.settings)
	return (
		<>
			<PageHeader title={copy.title} description={copy.description} />
			{settings.isPending && <PageLoading />}
			{settings.data && (
				<SettingsForm key={JSON.stringify(settings.data)} settings={settings.data} />
			)}
		</>
	)
}

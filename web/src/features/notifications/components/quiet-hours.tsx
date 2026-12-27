import { useState } from 'react'

import { Button } from '@ui/button'
import { Field } from '@ui/field'
import { Input } from '@ui/input'
import { PageSection } from '@ui/page-layout'
import { Select } from '@ui/select'
import { Switch } from '@ui/switch'

import type { Preferences, QuietHours as Quiet } from '../api/notifications-api'
import { notificationsCopy } from '../copy'
import { useSavePreferences } from '../hooks/use-inbox'

import { ChoiceField } from './choice-field'

const copy = notificationsCopy.preferences

const localZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone

const zonesWith = (zone: string): string[] =>
	[...new Set(['UTC', localZone(), zone, ...Intl.supportedValuesOf('timeZone')])].toSorted()

const startOf = (saved: Quiet): Quiet =>
	saved.enabled || saved.timezone !== 'UTC' ? saved : { ...saved, timezone: localZone() }

export const QuietHours = ({ preferences }: { preferences: Preferences }) => {
	const saved = preferences.quiet
	const [draft, setDraft] = useState<Quiet>(() => startOf(saved))
	const save = useSavePreferences({ success: copy.saved })
	const change = (patch: Partial<Quiet>) => setDraft((current) => ({ ...current, ...patch }))
	const same = draft.from === draft.to
	const changed = JSON.stringify(draft) !== JSON.stringify(saved)

	return (
		<PageSection
			title={copy.when}
			actions={
				<Switch
					checked={draft.enabled}
					label={copy.quiet}
					disabled={save.isPending}
					onChange={(enabled) => {
						const next = { ...draft, enabled }
						setDraft(next)
						if (!same) save.mutate({ quiet: next })
					}}
				/>
			}
		>
			<p className="text-sm text-muted-foreground">{copy.quietHint}</p>
			{draft.enabled && (
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault()
						if (!same) save.mutate({ quiet: draft })
					}}
				>
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
						<Field label={copy.from}>
							{(control) => (
								<Input
									{...control}
									type="time"
									required
									value={draft.from}
									className="font-data"
									onChange={(event) =>
										event.target.value && change({ from: event.target.value })
									}
								/>
							)}
						</Field>
						<Field label={copy.to} error={same ? copy.same : undefined}>
							{(control) => (
								<Input
									{...control}
									type="time"
									required
									value={draft.to}
									className="font-data"
									onChange={(event) =>
										event.target.value && change({ to: event.target.value })
									}
								/>
							)}
						</Field>
						<Field label={copy.zone}>
							{(control) => (
								<Select
									{...control}
									value={draft.timezone}
									onValueChange={(timezone) => change({ timezone })}
								>
									{zonesWith(draft.timezone).map((zone) => (
										<option key={zone} value={zone}>
											{zone.replaceAll('_', ' ')}
										</option>
									))}
								</Select>
							)}
						</Field>
						<ChoiceField
							label={copy.after}
							value={draft.after}
							names={copy.afters}
							order={['summary', 'nothing']}
							onChange={(after) => change({ after })}
						/>
					</div>
					{changed && (
						<Button
							type="submit"
							size="sm"
							className="self-start"
							disabled={same || save.isPending}
						>
							{save.isPending ? copy.saving : copy.save}
						</Button>
					)}
				</form>
			)}
		</PageSection>
	)
}

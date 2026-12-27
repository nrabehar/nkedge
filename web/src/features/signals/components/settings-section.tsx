import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { PageLoading } from '@ui/page-layout'

import { signalsApi, type SignalSettings } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { SETTING_GROUPS, settingsPatch, type SettingEdits } from '../engine/settings-fields'
import { useSignalSettings, useSignalsMutation } from '../hooks/use-signals'

const SettingsForm = ({ saved }: { saved: SignalSettings }) => {
	const copy = signalsCopy.settings
	const [edits, setEdits] = useState<SettingEdits>({})
	const changes = settingsPatch(saved, edits)
	const dirty = changes !== undefined && Object.keys(changes).length > 0
	const save = useSignalsMutation(signalsApi.saveSettings, { success: copy.saved })

	return (
		<form
			className="flex flex-col gap-6"
			onSubmit={(event) => {
				event.preventDefault()
				if (changes && dirty) save.mutate(changes)
			}}
		>
			<div className="grid gap-x-12 gap-y-8 lg:grid-cols-3">
				{SETTING_GROUPS.map((group) => (
					<fieldset key={group.key} className="flex min-w-0 flex-col">
						<legend className="contents">
							<span className="mb-4 flex items-baseline gap-2">
								<span className="text-sm font-medium">
									{copy.groups[group.key]}
								</span>
							</span>
						</legend>
						<div className="flex flex-col divide-y">
							{group.fields.map((field) => {
								const text = copy.fields[field.key]
								const id = `setting-${field.key}`
								const changed =
									edits[field.key] !== undefined &&
									edits[field.key] !== String(saved[field.key])
								return (
									<div
										key={field.key}
										className="flex flex-col gap-1 py-2.5 first:pt-0"
									>
										<div className="flex items-center justify-between gap-3">
											<label htmlFor={id} className="text-sm">
												{text.label}
											</label>
											<Input
												id={id}
												type="number"
												inputMode="decimal"
												min={field.min}
												max={field.max}
												step={field.step}
												value={edits[field.key] ?? String(saved[field.key])}
												aria-describedby={`${id}-help`}
												className={cn(
													'h-7 w-24 text-right font-data',
													changed && 'border-ring',
												)}
												onChange={(event) =>
													setEdits((current) => ({
														...current,
														[field.key]: event.target.value,
													}))
												}
											/>
										</div>
										<p
											id={`${id}-help`}
											className="text-xs leading-relaxed text-muted-foreground"
										>
											{text.help}
										</p>
									</div>
								)
							})}
						</div>
					</fieldset>
				))}
			</div>
			{Object.keys(edits).length > 0 && (dirty || changes === undefined) && (
				<div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-lg border bg-popover px-4 py-3 shadow-lg">
					<p aria-live="polite" className="mr-auto text-sm">
						{changes === undefined ? (
							<span className="text-destructive">{copy.invalid}</span>
						) : (
							copy.unsaved(Object.keys(changes).length)
						)}
					</p>
					<Button type="button" size="sm" variant="ghost" onClick={() => setEdits({})}>
						{copy.reset}
					</Button>
					<Button type="submit" size="sm" disabled={!dirty || save.isPending}>
						{copy.save}
					</Button>
				</div>
			)}
		</form>
	)
}

export const SettingsSection = () => {
	const settings = useSignalSettings()
	return (
		<section aria-label={signalsCopy.settings.title} className="flex flex-col gap-8">
			<p className="max-w-3xl text-sm text-muted-foreground">
				{signalsCopy.settings.description}
			</p>
			{settings.isPending && <PageLoading />}
			{settings.data && (
				<SettingsForm key={JSON.stringify(settings.data)} saved={settings.data} />
			)}
		</section>
	)
}

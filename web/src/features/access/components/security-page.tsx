import { useState } from 'react'

import { AdminHeader, AdminLoading } from '#/admin/components/admin-header'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { accessApi, SIGNUP_POLICIES, type AuthSettings } from '../api/access-api'
import { accessCopy as copy } from '../copy'
import { useAccessMutation, useAccessQuery } from '../hooks/use-access'

const NUMBERS = [
	'recentAuthMinutes',
	'browserIdleHours',
	'browserMaxDays',
	'nativeIdleDays',
	'nativeMaxDays',
	'accessTokenMinutes',
	'invitationDays',
	'auditRetentionDays',
] as const

const SettingsForm = ({ settings }: { settings: AuthSettings }) => {
	const [draft, setDraft] = useState(settings)
	const save = useAccessMutation(
		(body: AuthSettings) => accessApi.updateSettings(body),
		() => copy.common.saved,
	)
	const changed = JSON.stringify(draft) !== JSON.stringify(settings)

	return (
		<form
			className="flex max-w-2xl flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault()
				save.mutate(draft)
			}}
		>
			<div className="flex flex-col gap-1.5 text-sm">
				{copy.security.signup}
				<Select
					aria-label={copy.security.signup}
					value={draft.signup}
					onValueChange={(value) => {
						const signup = SIGNUP_POLICIES.find((item) => item === value)
						if (signup) setDraft((current) => ({ ...current, signup }))
					}}
				>
					{SIGNUP_POLICIES.map((policy) => (
						<option key={policy} value={policy}>
							{copy.security.signupPolicies[policy]}
						</option>
					))}
				</Select>
			</div>
			<div className="grid gap-3 sm:grid-cols-2">
				{NUMBERS.map((key) => (
					<label key={key} className="flex flex-col gap-1.5 text-sm">
						{copy.security[key]}
						<Input
							type="number"
							min={1}
							value={draft[key]}
							onChange={(event) =>
								setDraft((current) => ({
									...current,
									[key]: Number(event.target.value),
								}))
							}
						/>
					</label>
				))}
			</div>
			<div className="flex gap-2">
				<Button type="submit" size="sm" disabled={!changed || save.isPending}>
					{copy.common.save}
				</Button>
				<Button
					type="button"
					size="sm"
					variant="ghost"
					disabled={!changed}
					onClick={() => setDraft(settings)}
				>
					{copy.common.cancel}
				</Button>
			</div>
		</form>
	)
}

export const SecurityPage = () => {
	const settings = useAccessQuery(['settings'], accessApi.settings)
	return (
		<>
			<AdminHeader title={copy.security.title} description={copy.security.description} />
			{settings.isPending && <AdminLoading />}
			{settings.data && (
				<SettingsForm key={JSON.stringify(settings.data)} settings={settings.data} />
			)}
		</>
	)
}

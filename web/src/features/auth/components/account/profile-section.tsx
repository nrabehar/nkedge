import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { accountApi, type Profile } from '../../api/account-api'
import { accountCopy as copy, fillAuth } from '../../copy'
import { formatMoment } from '../../engine/moment'
import { useAccountMutation } from '../../hooks/use-account'
import { Section, Tag } from './section'

export const ProfileSection = ({ profile }: { profile: Profile }) => {
	const [name, setName] = useState(profile.displayName)
	const rename = useAccountMutation(
		(value: string) => accountApi.rename(value),
		() => copy.saved,
	)
	const changed = name.trim() !== '' && name.trim() !== profile.displayName

	return (
		<Section id="profile" title={copy.profile.title}>
			<form
				className="flex flex-wrap items-end gap-3"
				onSubmit={(event) => {
					event.preventDefault()
					if (changed) rename.mutate(name.trim())
				}}
			>
				<label className="flex w-full max-w-sm flex-col gap-1.5 text-sm">
					{copy.profile.name}
					<Input
						value={name}
						maxLength={80}
						autoComplete="name"
						onChange={(event) => setName(event.target.value)}
					/>
				</label>
				<Button type="submit" size="sm" disabled={!changed || rename.isPending}>
					{copy.save}
				</Button>
			</form>
			<dl className="grid max-w-xl grid-cols-[8rem_minmax(0,1fr)] gap-y-1 text-sm">
				<dt className="text-muted-foreground">{copy.profile.email}</dt>
				<dd className="flex flex-wrap items-center gap-2">
					{profile.email ?? (
						<span className="text-muted-foreground">{copy.profile.noEmail}</span>
					)}
					{profile.email && !profile.emailVerified && (
						<Tag>{copy.profile.unverified}</Tag>
					)}
				</dd>
			</dl>
			<p className="text-xs text-muted-foreground">
				{fillAuth(copy.profile.member, { date: formatMoment(profile.createdAt) })}
			</p>
		</Section>
	)
}

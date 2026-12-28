import { useState } from 'react'

import { numberDraftOf, numbersOf } from '$/number-draft'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { NumberFields } from '@ui/number-fields'
import { Textarea } from '@ui/textarea'

import { notificationAdminApi, type NotificationSettings } from '../api/notification-admin-api'
import { notificationsCopy } from '../copy'
import { LIMIT_GROUPS, LIMITS } from '../engine/limits'
import { hostsOf, hostsValid } from '../engine/mail-draft'
import { notificationKeys } from '../hooks/notification-keys'
import { notificationsError, useNotificationsMutation } from '../hooks/use-notifications-mutation'

const copy = notificationsCopy.admin
const GROUPS = ['people', 'noise', 'sending', 'scripts'] as const

export const LimitsForm = ({
	saved,
	onClose,
}: {
	saved: NotificationSettings
	onClose: () => void
}) => {
	const [draft, setDraft] = useState(() => numberDraftOf(LIMITS, saved))
	const [hosts, setHosts] = useState(saved.internalHosts.join('\n'))
	const save = useNotificationsMutation(notificationAdminApi.saveSettings, {
		refresh: notificationKeys.admin,
		success: copy.saved,
		quiet: true,
	})
	const numbers = numbersOf(LIMITS, draft)
	const validHosts = hostsValid(hosts)
	return (
		<FormDialog
			title={copy.limits}
			submitLabel={copy.save}
			pendingLabel={copy.saving}
			pending={save.isPending}
			disabled={!numbers || !validHosts}
			error={save.isError ? notificationsError(save.error) : undefined}
			onClose={onClose}
			onSubmit={() =>
				numbers &&
				save.mutate({ ...numbers, internalHosts: hostsOf(hosts) }, { onSuccess: onClose })
			}
		>
			{GROUPS.map((group) => (
				<fieldset key={group} className="flex flex-col">
					<legend className="pb-3 text-sm font-semibold">{copy.groups[group]}</legend>
					<NumberFields
						fields={LIMIT_GROUPS[group]}
						draft={draft}
						words={copy.numbers}
						onChange={(key, value) =>
							setDraft((current) => ({ ...current, [key]: value }))
						}
					/>
				</fieldset>
			))}
			<Field
				label={copy.hosts}
				hint={copy.hostsHint}
				error={validHosts ? undefined : copy.hostsError}
			>
				{(control) => (
					<Textarea
						{...control}
						value={hosts}
						spellCheck={false}
						className="min-h-20 font-data"
						onChange={(event) => setHosts(event.target.value)}
					/>
				)}
			</Field>
		</FormDialog>
	)
}

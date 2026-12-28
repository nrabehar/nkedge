import { IconBell, IconBellCheck } from '@tabler/icons-react'
import { useState } from 'react'

import { AlertForm, useAlerts } from '#/notifications'
import { Button } from '@ui/button'

import type { View } from '../api/schemas'
import { marketsCopy } from '../copy'
import { viewName } from '../engine/view-name'

const copy = marketsCopy.views

export const ListAlertButton = ({ view }: { view: View }) => {
	const alerts = useAlerts()
	const [open, setOpen] = useState(false)
	if (!alerts.data) return null
	const active = alerts.data.find(
		({ condition, enabled }) =>
			enabled && condition.kind === 'scan' && condition.viewId === view.id,
	)
	const start = {
		name: '',
		condition: {
			kind: 'scan',
			viewId: view.id,
			viewName: viewName(view),
			change: 'joins',
		},
		trigger: 'always',
	} as const
	return (
		<>
			<Button size="sm" variant="outline" onClick={() => setOpen(true)}>
				{active ? <IconBellCheck aria-hidden="true" /> : <IconBell aria-hidden="true" />}
				{active ? copy.alertOn : copy.alert}
			</Button>
			{open && <AlertForm alert={active} initial={start} onDone={() => setOpen(false)} />}
		</>
	)
}

import { IconBell, IconBellCheck } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { AlertForm, useAlerts, type NewAlert } from '#/notifications'
import { Button } from '@ui/button'

import { signalsCopy } from '../copy'

const copy = signalsCopy.results.alert

const START: NewAlert = {
	name: '',
	condition: { kind: 'signal', events: 'both', side: 'any' },
	trigger: 'always',
}

export const SignalAlertButton = () => {
	const alerts = useAlerts()
	const [open, setOpen] = useState(false)
	const active = alerts.data?.some((alert) => alert.condition.kind === 'signal' && alert.enabled)
	if (!alerts.data) return null
	if (active)
		return (
			<Button asChild variant="outline" size="sm">
				<Link to="/notifications" search={{ tab: 'alerts' }}>
					<IconBellCheck aria-hidden="true" />
					{copy.active}
				</Link>
			</Button>
		)
	return (
		<>
			<Button variant="outline" size="sm" onClick={() => setOpen(true)}>
				<IconBell aria-hidden="true" />
				{copy.add}
			</Button>
			{open && <AlertForm initial={START} onDone={() => setOpen(false)} />}
		</>
	)
}

import { useCallback, useEffect, useRef } from 'react'

import { alertOfRule, useImportAlerts } from '#/notifications'
import { toast } from '@ui/toast-manager'

import { workbenchCopy } from '../copy'
import { librariesOf } from '../engine/library-registry'
import { findScript } from '../library/script-library'
import type { WorkbenchState } from '../state/workbench-state'
import { workbenchStore } from '../state/workbench-store'

const MOST_AT_ONCE = 50

const forget = (ids: ReadonlySet<string>) =>
	workbenchStore.update((current) => ({
		...current,
		alerts: current.alerts.filter((rule) => !ids.has(rule.id)),
	}))

export const useAlertMove = ({ alerts, scripts }: WorkbenchState) => {
	const { mutate, isPending } = useImportAlerts()
	const tried = useRef(false)

	const move = useCallback(() => {
		const ready = alerts
			.flatMap((rule) => {
				const alert = alertOfRule(rule, (id) => {
					const entry = findScript(scripts, id)
					return (
						entry && {
							name: entry.name,
							source: entry.source,
							libraries: librariesOf(entry.source),
						}
					)
				})
				return alert ? [{ id: rule.id, alert }] : []
			})
			.slice(0, MOST_AT_ONCE)
		if (ready.length === 0) return
		mutate(
			ready.map((item) => item.alert),
			{
				onSuccess: ({ created, skipped }) => {
					const refused = new Set(skipped.map((item) => item.name))
					forget(
						new Set(
							ready
								.filter((item) => !refused.has(item.alert.name))
								.map((item) => item.id),
						),
					)
					if (created.length > 0)
						toast.success(workbenchCopy.alerts.moved(created.length))
				},
			},
		)
	}, [alerts, scripts, mutate])

	useEffect(() => {
		if (tried.current || alerts.length === 0) return
		tried.current = true
		move()
	}, [alerts, move])

	return {
		left: isPending ? 0 : alerts.length,
		move,
		forgetAll: () => forget(new Set(alerts.map((rule) => rule.id))),
	}
}

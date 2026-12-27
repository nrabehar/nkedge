import { useLocation, useNavigate, useRouter } from '@tanstack/react-router'

import { useNow } from '$/use-now'

import { silenceOf } from '../engine/market'
import { adminApi, type AdminTarget } from '../api/admin-api'
import {
	useAdminMutation,
	useResolutionOrder,
	useResolutionSeconds,
	useSources,
	useStorage,
	useTargets,
} from '../hooks/use-admin'
import { adminCopy as copy } from '../copy'
import { Inspector } from './inspector'

export const SeriesInspector = ({ selected }: { selected: string | undefined }) => {
	const navigate = useNavigate()
	const router = useRouter()
	const opened = useLocation({ select: (location) => location.state.overlay ?? false })
	const now = useNow(60_000)
	const targets = useTargets()
	const sources = useSources()
	const storage = useStorage()
	const order = useResolutionOrder()
	const stepOf = useResolutionSeconds()
	const setEnabled = useAdminMutation(
		(target: AdminTarget) => adminApi.updateTargets([target.id], { enabled: !target.enabled }),
		{ success: () => copy.common.updated },
	)
	const remove = useAdminMutation((id: string) => adminApi.deleteTarget(id), {
		success: () => copy.common.deleted,
	})
	const all = (targets.data ?? []).toSorted((a, b) => order(a) - order(b))
	const target = all.find((item) => item.id === selected)

	const close = () => {
		if (opened) {
			router.history.back()
			return
		}
		void navigate({
			to: '.',
			search: (previous) => ({ ...previous, series: undefined }),
			replace: true,
		})
	}

	return (
		<Inspector
			target={target}
			siblings={all.filter(
				(item) => item.instrumentId === target?.instrumentId && item.id !== target.id,
			)}
			all={all}
			storage={storage.data}
			sourceId={sources.data?.find((item) => item.name === target?.source)?.id}
			step={target ? (stepOf(target.resolution) ?? undefined) : undefined}
			silence={silenceOf(all, now)}
			busy={setEnabled.isPending}
			onClose={close}
			onToggle={(item) => setEnabled.mutate(item)}
			onDelete={(item) => remove.mutate(item.id, { onSuccess: close })}
		/>
	)
}

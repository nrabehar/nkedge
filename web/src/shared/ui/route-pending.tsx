import { useCommonCopy } from '@/shared/i18n'

export const RoutePending = () => {
	const { loading } = useCommonCopy()

	return (
		<div
			role="status"
			aria-live="polite"
			className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden"
		>
			<span className="sr-only">{loading}</span>
			<span className="route-pending-bar bg-up block h-full w-1/3" />
		</div>
	)
}

import { Button } from '@ui/button'
import { PageLoading, PageSection } from '@ui/page-layout'
import { Status } from '@ui/status'

import type { Period } from '../api/schemas'
import { marketsCopy as copy } from '../copy'
import { useComparison } from '../hooks/use-markets'
import { LinkMap } from './link-map'
import { StrengthChart } from './strength-chart'

export const CompareTab = ({
	period,
	onPeriod,
}: {
	period: Period
	onPeriod: (period: Period) => void
}) => {
	const comparison = useComparison()
	if (comparison.isPending) return <PageLoading />
	if (comparison.isError)
		return (
			<div className="flex items-center gap-3">
				<Status level="critical">{copy.failed}</Status>
				<Button size="sm" variant="outline" onClick={() => void comparison.refetch()}>
					{copy.retry}
				</Button>
			</div>
		)
	return (
		<div className="flex flex-col gap-10">
			<PageSection title={copy.compare.strength}>
				<StrengthChart
					strength={comparison.data.strength}
					period={period}
					onPeriod={onPeriod}
				/>
			</PageSection>
			<PageSection title={copy.compare.links}>
				<LinkMap comparison={comparison.data} />
			</PageSection>
		</div>
	)
}

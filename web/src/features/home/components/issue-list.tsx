import { Link, linkOptions } from '@tanstack/react-router'

import { Button } from '@ui/button'
import { StatusMark } from '@ui/status'

import { homeCopy as copy } from '../copy'
import type { Issue } from '../engine/desk'

const LINKS = {
	silence: linkOptions({ to: '/admin' }),
	prices: linkOptions({ to: '/admin' }),
	markets: linkOptions({ to: '/admin/signals', search: { tab: 'tracks' } }),
	macro: linkOptions({ to: '/admin/fundamentals' }),
	ai: linkOptions({ to: '/admin/ai' }),
}

export const IssueList = ({ issues }: { issues: readonly Issue[] }) => (
	<ul aria-label={copy.issuesTitle} className="flex flex-col gap-2">
		{issues.map(({ key, count }) => (
			<li
				key={key}
				className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-warning/25 bg-warning/5 py-2.5 pr-2.5 pl-4"
			>
				<StatusMark level={key === 'macro' || key === 'silence' ? 'critical' : 'warning'} />
				<span className="min-w-0 flex-1">{copy.issues[key].text(count)}</span>
				<Button asChild size="sm" variant="outline">
					<Link {...LINKS[key]}>{copy.issues[key].action}</Link>
				</Button>
			</li>
		))}
	</ul>
)

import { cn } from '$/cn'

import type { AuditEvent } from '../api/schemas'
import { accountCopy } from '../copy'
import { auditSentence } from '../engine/audit-sentence'
import { formatMoment } from '../engine/moment'
import { describeAgent } from '../engine/session-labels'
import { words } from '../engine/words'

const copy = accountCopy.activity
const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const dayName = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long' })

const detailValue = (value: unknown): string => {
	if (typeof value === 'string') return value
	if (Array.isArray(value)) return value.map(detailValue).join(', ')
	return JSON.stringify(value)
}

const factsOf = (event: AuditEvent): [string, string][] => {
	const facts: [string, unknown][] = [
		[copy.when, formatMoment(event.at)],
		[copy.from, event.ip],
		[copy.device, describeAgent(event.userAgent)],
		[copy.action, event.action],
		[copy.target, event.targetId && `${words(event.targetType ?? '')} ${event.targetId}`],
		...Object.entries(event.details).map(([key, value]): [string, unknown] => [
			words(key),
			value,
		]),
	]
	return facts
		.filter(([, value]) => value !== null && value !== undefined && value !== '')
		.map(([label, value]) => [label, detailValue(value)])
}

const byDay = (events: readonly AuditEvent[]): [string, AuditEvent[]][] => {
	const days = new Map<string, AuditEvent[]>()
	for (const event of events) {
		const day = dayName.format(event.at)
		days.set(day, [...(days.get(day) ?? []), event])
	}
	return [...days]
}

const Row = ({ event, showActor }: { event: AuditEvent; showActor: boolean }) => {
	const { actor, text } = auditSentence(event)
	const refused = event.outcome !== 'success'
	return (
		<li>
			<details className="group">
				<summary className="flex cursor-pointer list-none items-baseline gap-4 px-5 py-3 outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
					<time
						dateTime={event.at.toISOString()}
						className="w-11 shrink-0 font-data text-sm text-muted-foreground"
					>
						{clock.format(event.at)}
					</time>
					<span
						className={cn(
							'min-w-0 flex-1 text-pretty',
							!showActor && 'first-letter:uppercase',
						)}
					>
						{showActor && <span className="font-medium">{actor} </span>}
						<span className={cn(showActor && 'text-muted-foreground')}>{text}</span>
					</span>
					{refused && (
						<span
							className={cn(
								'shrink-0 text-sm',
								event.outcome === 'denied' ? 'text-destructive' : 'text-warning',
							)}
						>
							{event.outcome === 'denied' ? copy.refused : copy.failed}
						</span>
					)}
					<span className="shrink-0 text-sm text-muted-foreground group-open:hidden max-sm:sr-only">
						{copy.details}
					</span>
					<span className="hidden shrink-0 text-sm text-muted-foreground group-open:inline">
						{copy.hide}
					</span>
				</summary>
				<dl className="grid gap-x-6 gap-y-1 px-5 pt-1 pb-4 text-sm sm:grid-cols-[8rem_minmax(0,1fr)] sm:pl-20">
					{factsOf(event).map(([label, value]) => (
						<div key={label} className="contents">
							<dt className="text-muted-foreground first-letter:uppercase">
								{label}
							</dt>
							<dd className="break-all">{value}</dd>
						</div>
					))}
				</dl>
			</details>
		</li>
	)
}

export const AuditList = ({
	events,
	showActor = false,
}: {
	events: AuditEvent[]
	showActor?: boolean
}) => (
	<div className="flex flex-col gap-6">
		{byDay(events).map(([day, items]) => (
			<section key={day} aria-label={day}>
				<h2 className="pb-2 text-sm font-medium text-muted-foreground">{day}</h2>
				<ol className="divide-y overflow-hidden rounded-xl border bg-card">
					{items.map((event) => (
						<Row key={event.id} event={event} showActor={showActor} />
					))}
				</ol>
			</section>
		))}
	</div>
)

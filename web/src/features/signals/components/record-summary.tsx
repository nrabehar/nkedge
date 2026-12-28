import { cn } from '$/cn'
import { Status } from '@ui/status'

import type { SignalKind, SignalRecord } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { formatPercent, toneOf } from '../engine/signal-format'
import { ResultCurve } from './result-curve'

const copy = signalsCopy.results

const ENOUGH = 30

const Figure = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
	<div className="flex flex-col gap-0.5">
		<dt className="text-sm text-muted-foreground">{label}</dt>
		<dd className={cn('font-data text-xl font-medium tabular-nums', tone)}>{value}</dd>
	</div>
)

export const RecordSummary = ({ record, kind }: { record: SignalRecord; kind: SignalKind }) => (
	<div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-6 rounded-xl border bg-card p-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
		<div className="flex min-w-0 flex-col gap-3">
			<div className="flex flex-col gap-1">
				<h2 className="font-semibold">{copy.curve[kind]}</h2>
				<p className="text-sm text-pretty text-muted-foreground">{copy.curveHint}</p>
			</div>
			{record.curve.length > 1 ? (
				<ResultCurve points={record.curve} className="h-52" />
			) : (
				<p className="text-sm text-muted-foreground">{copy.oneResult}</p>
			)}
		</div>
		<div className="flex flex-col gap-4 max-lg:border-t max-lg:pt-5 lg:border-l lg:pl-8">
			<dl className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-1">
				<Figure
					label={copy.sum}
					value={formatPercent(record.netPercent)}
					tone={toneOf(record.netPercent)}
				/>
				<Figure label={copy.won} value={signalsCopy.track.of(record.wins, record.closed)} />
				<Figure label={copy.average} value={formatPercent(record.averagePercent)} />
				<Figure label={copy.drop} value={formatPercent(-record.worstDropPercent)} />
			</dl>
			{record.closed < ENOUGH && <Status level="warning">{copy.few(record.closed)}</Status>}
			{record.held.closed > 0 && (
				<p className="text-sm text-pretty text-muted-foreground">
					{copy.held(record.held.closed, formatPercent(record.held.netPercent))}
				</p>
			)}
			{record.late.closed > 0 && (
				<p className="text-sm text-pretty text-muted-foreground">
					{copy.late(record.late.closed, formatPercent(record.late.netPercent))}
				</p>
			)}
		</div>
	</div>
)

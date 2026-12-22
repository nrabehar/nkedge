import { MAX_COMBINATIONS, OPTIMIZE_METRICS, plainValue } from '@nkedge/script'
import type { Value } from '@nkedge/script'
import { IconPlayerPlay, IconPlayerStop } from '@tabler/icons-react'
import { useMemo, useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { axisOf, buildGrid, gridCount } from '../engine/optimize-grid'
import type { Axis } from '../engine/optimize-grid'
import type { Bar } from '../engine/bar'
import {
	formatPercent,
	formatRatio,
	formatScore,
	formatSigned,
	trend,
} from '../engine/format-stats'
import type { FrameSet } from '../engine/frames'
import type { ScriptSymbol } from '../engine/script-symbol'
import type { OptimizeJob } from '../engine/optimize-run'
import { useOptimizer } from '../hooks/use-optimizer'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import { useWorkbenchCopy } from '../locales'

type OptimizerPanelProps = {
	report: InstanceReport
	bars: readonly Bar[]
	step: number
	symbol: ScriptSymbol
	frames: FrameSet
	onApply: (instanceId: string, params: Record<string, Value>) => void
}

const VALIDATION_KEYS = ['none', 'twenty', 'thirty'] as const
type ValidationKey = (typeof VALIDATION_KEYS)[number]
const VALIDATIONS: Record<ValidationKey, number> = { none: 0, twenty: 0.2, thirty: 0.3 }

const isValidation = (value: string): value is ValidationKey =>
	VALIDATION_KEYS.some((key) => key === value)

const describe = (params: Readonly<Record<string, Value>>): string =>
	Object.entries(params)
		.map(([name, value]) => `${name}=${String(plainValue(value))}`)
		.join(', ')

const NumberField = ({
	label,
	value,
	disabled,
	onChange,
}: {
	label: string
	value: number
	disabled: boolean
	onChange: (value: number) => void
}) => (
	<label className="flex items-center gap-1 text-xs text-muted-foreground">
		{label}
		<Input
			type="number"
			inputMode="decimal"
			value={Number.isFinite(value) ? value : ''}
			disabled={disabled}
			onChange={(event) => onChange(event.target.valueAsNumber)}
			className="h-7 w-20 px-1.5 text-xs"
		/>
	</label>
)

const AxisRow = ({ axis, onChange }: { axis: Axis; onChange: (change: Partial<Axis>) => void }) => {
	const { tester } = useWorkbenchCopy()
	const copy = tester.optimize
	return (
		<li className="flex flex-wrap items-center gap-3 py-1">
			<label className="flex min-w-36 cursor-pointer items-center gap-2 text-sm">
				<input
					type="checkbox"
					checked={axis.enabled}
					aria-label={`${copy.include} ${axis.label}`}
					onChange={(event) => onChange({ enabled: event.target.checked })}
					className="size-4 cursor-pointer accent-(--ring)"
				/>
				{axis.label}
			</label>
			{(axis.kind === 'int' || axis.kind === 'number') && (
				<>
					<NumberField
						label={copy.from}
						value={axis.from}
						disabled={!axis.enabled}
						onChange={(from) => onChange({ from })}
					/>
					<NumberField
						label={copy.to}
						value={axis.to}
						disabled={!axis.enabled}
						onChange={(to) => onChange({ to })}
					/>
					<NumberField
						label={copy.step}
						value={axis.step}
						disabled={!axis.enabled}
						onChange={(step) => onChange({ step })}
					/>
				</>
			)}
			{axis.kind === 'choice' && (
				<div className="flex flex-wrap gap-2">
					{axis.options.map((option) => (
						<label key={option} className="flex items-center gap-1 text-xs">
							<input
								type="checkbox"
								checked={axis.chosen.includes(option)}
								disabled={!axis.enabled}
								onChange={(event) =>
									onChange({
										chosen: event.target.checked
											? [...axis.chosen, option]
											: axis.chosen.filter((item) => item !== option),
									})
								}
								className="size-3.5 cursor-pointer accent-(--ring)"
							/>
							{option}
						</label>
					))}
				</div>
			)}
		</li>
	)
}

export const OptimizerPanel = ({
	report,
	bars,
	step,
	symbol,
	frames,
	onApply,
}: OptimizerPanelProps) => {
	const { tester } = useWorkbenchCopy()
	const copy = tester.optimize
	const definitions = report.analysis?.params
	const initial = useMemo(
		() =>
			(definitions ?? []).flatMap((definition) => {
				const axis = axisOf(definition, report.values[definition.name])
				return axis ? [axis] : []
			}),
		[definitions, report.values],
	)
	const [axes, setAxes] = useState<Axis[]>(initial)
	const [metric, setMetric] = useState('netProfit')
	const [validation, setValidation] = useState<ValidationKey>('none')
	const { state, start, cancel } = useOptimizer()

	const count = gridCount(axes)
	const selected = axes.filter((axis) => axis.enabled)
	const emptyAxis = selected.some((axis) => buildGrid([axis])[axis.name]?.length === 0)
	const problem =
		selected.length === 0
			? copy.nothing
			: emptyAxis
				? copy.emptyAxis
				: count > MAX_COMBINATIONS
					? copy.tooMany(MAX_COMBINATIONS)
					: undefined
	const running = state.status === 'running'
	const source = report.source

	const run = () => {
		if (problem !== undefined || source === undefined) return
		const job: OptimizeJob = {
			source,
			bars,
			step,
			symbol,
			params: report.values,
			properties: report.properties ?? {},
			frames,
			grid: buildGrid(axes),
			metric,
			validation: VALIDATIONS[validation],
			top: 20,
		}
		start(job)
	}

	const result = state.status === 'done' ? state.result : undefined
	const held = result !== undefined && result.validationBars > 0

	if (axes.length === 0) {
		return <p className="p-1 text-sm text-muted-foreground">{copy.noInputs}</p>
	}

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
			<p className="text-xs text-muted-foreground">{copy.intro}</p>
			<div className="flex flex-wrap items-start gap-x-6 gap-y-2">
				<ul className="min-w-0 flex-1" aria-label={copy.inputs}>
					{axes.map((axis, index) => (
						<AxisRow
							key={axis.name}
							axis={axis}
							onChange={(change) =>
								setAxes((current) =>
									current.map((item, position) =>
										position === index ? { ...item, ...change } : item,
									),
								)
							}
						/>
					))}
				</ul>
				<div className="flex flex-col gap-2">
					<label className="flex items-center gap-2 text-xs text-muted-foreground">
						{copy.metric}
						<Select
							value={metric}
							onValueChange={(value) => setMetric(value)}
							className="h-7 w-auto"
						>
							{Object.entries(copy.metrics)
								.filter(([name]) => OPTIMIZE_METRICS.includes(name))
								.map(([name, label]) => (
									<option key={name} value={name}>
										{label}
									</option>
								))}
						</Select>
					</label>
					<label className="flex items-center gap-2 text-xs text-muted-foreground">
						{copy.validation}
						<Select
							value={validation}
							onValueChange={(value) => isValidation(value) && setValidation(value)}
							className="h-7 w-auto"
						>
							{VALIDATION_KEYS.map((key) => (
								<option key={key} value={key}>
									{copy.validations[key]}
								</option>
							))}
						</Select>
					</label>
					<div className="flex items-center gap-2">
						{running ? (
							<Button size="sm" variant="outline" onClick={cancel}>
								<IconPlayerStop />
								{copy.cancel}
							</Button>
						) : (
							<Button size="sm" onClick={run} disabled={problem !== undefined}>
								<IconPlayerPlay />
								{copy.run}
							</Button>
						)}
						<span
							className={cn(
								'text-xs',
								problem === undefined ? 'text-muted-foreground' : 'text-down',
							)}
						>
							{problem ?? copy.combinations(count)}
						</span>
					</div>
				</div>
			</div>
			{running && (
				<div className="flex items-center gap-2 text-xs text-muted-foreground">
					<progress
						value={state.done}
						max={Math.max(1, state.total)}
						className="h-2 w-48"
					/>
					{state.total > 0 && copy.progress(state.done, state.total)}
				</div>
			)}
			{state.status === 'error' && (
				<p role="alert" className="text-sm text-down">
					{copy.failed} {state.message}
				</p>
			)}
			{result && (
				<>
					<p className="text-xs text-muted-foreground">
						{copy.bars(result.trainingBars, result.validationBars)}
					</p>
					<table className="w-full border-collapse text-sm">
						<thead>
							<tr className="text-left text-xs text-muted-foreground">
								<th className="px-2 py-1">{copy.columns.rank}</th>
								<th className="px-2 py-1">{copy.columns.inputs}</th>
								<th className="px-2 py-1 text-right">{copy.columns.score}</th>
								<th className="px-2 py-1 text-right">{copy.columns.trades}</th>
								<th className="px-2 py-1 text-right">{copy.columns.netProfit}</th>
								<th className="px-2 py-1 text-right">
									{copy.columns.profitFactor}
								</th>
								<th className="px-2 py-1 text-right">{copy.columns.profitable}</th>
								<th className="px-2 py-1 text-right">{copy.columns.drawdown}</th>
								{held && (
									<th className="px-2 py-1 text-right">{copy.columns.heldOut}</th>
								)}
								<th className="px-2 py-1">
									<span className="sr-only">{copy.apply}</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{result.results.map((row, index) => (
								<tr key={describe(row.params)} className="border-t">
									<td className="px-2 py-1 tabular-nums">{index + 1}</td>
									<td className="px-2 py-1 font-mono text-xs">
										{describe(row.params)}
									</td>
									<td className="px-2 py-1 text-right tabular-nums">
										{formatScore(result.metric, row.score)}
									</td>
									<td className="px-2 py-1 text-right tabular-nums">
										{row.training.trades}
									</td>
									<td
										className={cn(
											'px-2 py-1 text-right tabular-nums',
											trend(row.training.netProfit),
										)}
									>
										{formatSigned(row.training.netProfit)}
									</td>
									<td className="px-2 py-1 text-right tabular-nums">
										{formatRatio(row.training.profitFactor)}
									</td>
									<td className="px-2 py-1 text-right tabular-nums">
										{formatPercent(row.training.percentProfitable, 1)}
									</td>
									<td className="px-2 py-1 text-right tabular-nums text-down">
										{formatPercent(row.training.maxDrawdownPercent, 1)}
									</td>
									{held && (
										<td
											className={cn(
												'px-2 py-1 text-right tabular-nums',
												trend(row.validation?.netProfit ?? 0),
											)}
										>
											{formatSigned(row.validation?.netProfit)}
										</td>
									)}
									<td className="px-2 py-1 text-right">
										<Button
											size="xs"
											variant="outline"
											onClick={() => onApply(report.instanceId, row.params)}
										>
											{copy.apply}
										</Button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</>
			)}
		</div>
	)
}

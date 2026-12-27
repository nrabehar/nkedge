import { cn } from '$/cn'
import { PageLoading, PageSection } from '@ui/page-layout'
import { Status } from '@ui/status'
import { TableFrame } from '@ui/table-frame'

import { factorHint, factorName, fundamentalsCopy } from '../copy'
import {
	delayText,
	horizonLabel,
	influenceStates,
	validationGrid,
	type InfluenceState,
	type ValidationCell,
} from '../engine/bias-format'
import { useBiasSettings, useValidations } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.validation
const percent = new Intl.NumberFormat(undefined, { style: 'percent' })

const Cell = ({ cell }: { cell: ValidationCell | undefined }) => {
	if (!cell || cell.samples === 0)
		return (
			<td className="bg-background px-3 py-2 text-muted-foreground">
				<span aria-hidden>—</span>
				<span className="sr-only">{copy.noData}</span>
			</td>
		)
	return (
		<td
			className={cn(
				'bg-background px-3 py-2 font-data text-[11px] tabular-nums',
				cell.passed && 'bg-up/10',
			)}
		>
			<span className="flex items-baseline justify-between gap-2">
				<span className={cn(cell.passed ? 'text-up' : 'text-foreground')}>
					{copy.ic} {cell.ic.toFixed(3)}
				</span>
				<span
					className={cn(
						'font-sans text-[10px]',
						cell.passed ? 'text-up' : 'text-muted-foreground',
					)}
				>
					{cell.passed ? copy.passed : copy.held}
				</span>
			</span>
			<span className="block text-muted-foreground">
				{copy.t} {cell.tStat.toFixed(1)} · {copy.hit} {Math.round(cell.hitRate * 100)}% ·{' '}
				{cell.samples} {copy.samples}
			</span>
		</td>
	)
}

const Influence = ({ state }: { state: InfluenceState }) => (
	<li className="grid gap-x-8 gap-y-1 py-3.5 sm:grid-cols-[minmax(0,1fr)_15rem]">
		<span className="flex flex-col gap-0.5">
			<span className="font-medium">{factorName(state.factor)}</span>
			<span className="text-sm text-pretty text-muted-foreground">
				{factorHint(state.factor)}
			</span>
		</span>
		<span className="flex flex-col gap-0.5 text-sm sm:items-end sm:text-right">
			{state.hitRate === undefined ? (
				<Status level="fine">{copy.waiting}</Status>
			) : (
				<>
					<Status level={state.provenAt === undefined ? 'fine' : 'success'}>
						{state.provenAt === undefined
							? copy.unproven
							: copy.proven(delayText(state.provenAt))}
					</Status>
					<span className="text-muted-foreground tabular-nums">
						{copy.right(percent.format(state.hitRate))}
					</span>
				</>
			)}
		</span>
	</li>
)

export const ValidationSection = () => {
	const validations = useValidations()
	const settings = useBiasSettings()
	const grid = validationGrid(validations.data ?? [])
	const states = influenceStates(validations.data ?? [])
	const proven = states.filter((state) => state.provenAt !== undefined).length
	return (
		<PageSection title={copy.title}>
			<p className="max-w-3xl text-muted-foreground">{copy.description}</p>
			{validations.isPending && <PageLoading />}
			{validations.data?.length === 0 && (
				<p className="text-sm text-muted-foreground">{copy.empty}</p>
			)}
			{states.length > 0 && (
				<>
					<p className="text-lg tracking-tight">{copy.summary(proven, states.length)}</p>
					<ul className="flex flex-col divide-y border-y">
						{states.map((state) => (
							<Influence key={state.factor} state={state} />
						))}
					</ul>
					<p className="text-sm text-muted-foreground">{copy.coin}</p>
					<details className="group">
						<summary className="w-fit cursor-pointer text-sm text-muted-foreground select-none group-open:mb-3 hover:text-foreground">
							{copy.details}
						</summary>
						{settings.data && (
							<p className="mb-3 max-w-3xl text-sm text-muted-foreground">
								{copy.detailsHint(settings.data.validation)}
							</p>
						)}
						<TableFrame label={copy.details}>
							<table className="w-full border-separate border-spacing-px bg-border text-left text-sm">
								<thead>
									<tr>
										<th
											scope="col"
											className="bg-background px-3 py-2 font-normal text-muted-foreground"
										>
											<span className="sr-only">{copy.factor}</span>
										</th>
										{grid.horizons.map((horizon) => (
											<th
												key={horizon}
												scope="col"
												className="bg-background px-3 py-2 font-data text-[11px] font-normal text-muted-foreground"
											>
												{horizonLabel(horizon)}
											</th>
										))}
									</tr>
								</thead>
								<tbody>
									{grid.rows.map((row) => (
										<tr key={row.factor}>
											<th
												scope="row"
												className="bg-background px-3 py-2 text-xs font-normal"
											>
												{factorName(row.factor)}
											</th>
											{row.cells.map((cell, index) => (
												<Cell key={grid.horizons[index]} cell={cell} />
											))}
										</tr>
									))}
								</tbody>
							</table>
						</TableFrame>
					</details>
				</>
			)}
		</PageSection>
	)
}

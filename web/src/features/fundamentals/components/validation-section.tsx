import { cn } from '$/cn'
import { PageLoading, PageSection } from '@ui/page-layout'

import { factorName, fundamentalsCopy } from '../copy'
import { horizonLabel, validationGrid, type ValidationCell } from '../engine/bias-format'
import { useBiasSettings, useValidations } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.validation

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

export const ValidationSection = () => {
	const validations = useValidations()
	const settings = useBiasSettings()
	const grid = validationGrid(validations.data ?? [])
	return (
		<PageSection title={copy.title}>
			<p className="max-w-3xl text-sm text-muted-foreground">{copy.description}</p>
			{settings.data && (
				<p className="font-data text-xs text-muted-foreground">
					{copy.bars(settings.data.validation)}
				</p>
			)}
			{validations.isPending && <PageLoading />}
			{validations.data?.length === 0 && (
				<p className="text-sm text-muted-foreground">{copy.empty}</p>
			)}
			{grid.rows.length > 0 && (
				<div className="overflow-x-auto rounded-lg border">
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
				</div>
			)}
		</PageSection>
	)
}

import type { Analysis, StrategySettings, Value } from '@nkedge/script'

import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import { useWorkbenchCopy } from '../locales'

import { ParamsForm } from './params-form'
import { StrategyPropertiesForm } from './strategy-properties-form'

export type SettingsTarget = {
	name: string
	analysis: Analysis | undefined
	values: Record<string, Value>
	properties?: StrategySettings | undefined
}

type IndicatorSettingsDialogProps = {
	report: SettingsTarget | undefined
	onClose: () => void
	onChange: (name: string, value: Value) => void
	onProperties?: (change: Partial<StrategySettings>) => void
	onReset: () => void
}

export const IndicatorSettingsDialog = ({
	report,
	onClose,
	onChange,
	onProperties,
	onReset,
}: IndicatorSettingsDialogProps) => {
	const { settings: copy, tester } = useWorkbenchCopy()
	const definitions = report?.analysis?.params ?? []

	return (
		<Dialog open={report !== undefined} onOpenChange={(open) => !open && onClose()}>
			<DialogContent closeLabel={copy.close} className="w-[min(28rem,calc(100vw-2rem))]">
				<DialogTitle>
					{report?.name} · {copy.title}
				</DialogTitle>
				<DialogDescription className="sr-only">{copy.description}</DialogDescription>
				<div className="min-h-0 flex-1 overflow-y-auto py-1">
					{definitions.length === 0 ? (
						<p className="text-sm text-muted-foreground">{copy.none}</p>
					) : (
						<ParamsForm
							definitions={definitions}
							values={report?.values ?? {}}
							onChange={onChange}
						/>
					)}
					{report?.properties && onProperties && (
						<section className="mt-4 border-t pt-3">
							<h3 className="mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
								{tester.settings.title}
							</h3>
							<StrategyPropertiesForm
								values={report.properties}
								onChange={onProperties}
							/>
						</section>
					)}
				</div>
				<div className="flex justify-between">
					<Button
						variant="ghost"
						size="sm"
						onClick={onReset}
						disabled={definitions.length === 0 && !report?.properties}
					>
						{copy.reset}
					</Button>
					<Button size="sm" onClick={onClose}>
						{copy.close}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	)
}

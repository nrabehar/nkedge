import { IconCheck, IconX } from '@tabler/icons-react'

import { cn } from '$/cn'
import { formatDecimal } from '$/format-decimal'

import type { Qualification, SignalSettings } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { testChecks, type TestCheck } from '../engine/test-checks'

const copy = signalsCopy.track

const text = (value: number, digits = 1): string =>
	formatDecimal(String(value), { maximumFractionDigits: digits })

const detailOf = ({ key, value, needed }: TestCheck): string => {
	const words = copy.checks[key]
	if (value === null) return words.detail(signalsCopy.none, text(needed, 2))
	if (key === 'periods')
		return words.detail(`${text(value * 100, 0)}%`, `${text(needed * 100, 0)}%`)
	if (key === 'drop') return words.detail(`${text(value)}%`, `${text(needed)}%`)
	return words.detail(
		text(value, key === 'profit' ? 2 : 1),
		text(needed, key === 'profit' ? 2 : 1),
	)
}

export const CheckList = ({ result, rules }: { result: Qualification; rules: SignalSettings }) => (
	<ul className="flex flex-col divide-y">
		{testChecks(result, rules).map((check) => {
			const Icon = check.passed ? IconCheck : IconX
			return (
				<li key={check.key} className="flex items-start gap-3 py-2 text-sm">
					<Icon
						aria-hidden="true"
						className={cn(
							'mt-0.5 size-4 shrink-0',
							check.passed ? 'text-up' : 'text-muted-foreground',
						)}
					/>
					<span className="flex min-w-0 flex-col">
						<span className={check.passed ? '' : 'font-medium'}>
							<span className="sr-only">
								{check.passed ? copy.passed : copy.missed}{' '}
							</span>
							{copy.checks[check.key].title}
						</span>
						<span className="text-muted-foreground">{detailOf(check)}</span>
					</span>
				</li>
			)
		})}
	</ul>
)

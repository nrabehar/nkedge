import type { ProofCounts } from '../engine/proof-counts'
import { signalsCopy } from '../copy'

const copy = signalsCopy.results.proof

const STEPS = ['tested', 'trial', 'proven'] as const

export const ProofSteps = ({ counts }: { counts: ProofCounts }) => (
	<ol className="grid gap-x-8 gap-y-5 rounded-xl border bg-card p-6 sm:grid-cols-3">
		{STEPS.map((step) => (
			<li key={step} className="flex flex-col gap-1 sm:not-first:border-l sm:not-first:pl-8">
				<span className="flex items-baseline gap-2">
					<span className="font-data text-2xl font-medium tabular-nums">
						{counts[step]}
					</span>
					<span className="font-medium">{copy.steps[step].title}</span>
				</span>
				<span className="text-sm text-pretty text-muted-foreground">
					{copy.steps[step].text}
				</span>
			</li>
		))}
	</ol>
)

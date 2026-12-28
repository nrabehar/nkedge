import { IconCheck } from '@tabler/icons-react'
import { Link, linkOptions } from '@tanstack/react-router'

import type { TrustState } from '#/signals'
import { cn } from '$/cn'
import { Button } from '@ui/button'

import { homeCopy as copy } from '../copy'
import type { Stage } from '../engine/desk'

const LINKS = {
	prices: linkOptions({ to: '/admin/sources' }),
	strategies: linkOptions({ to: '/admin/library' }),
	models: linkOptions({ to: '/admin/signals', search: { tab: 'models' } }),
	markets: linkOptions({ to: '/admin/signals', search: { tab: 'tracks' } }),
	signals: linkOptions({ to: '/chart' }),
}

const Node = ({ state }: { state: Stage['state'] }) => (
	<span
		aria-hidden="true"
		className={cn(
			'relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border-2 bg-card',
			state === 'done' && 'border-up bg-up text-background',
			state === 'next' && 'border-up',
		)}
	>
		{state === 'done' && <IconCheck className="size-4" stroke={3} />}
		{state === 'next' && <span className="size-2.5 rounded-full bg-up" />}
	</span>
)

type StageChainProps = { stages: readonly Stage[]; trust: TrustState | undefined }

export const StageChain = ({ stages, trust }: StageChainProps) => (
	<section aria-label={copy.chainTitle} className="rounded-xl border bg-card px-6 py-5">
		<h2 className="text-lg font-semibold tracking-tight">{copy.chainTitle}</h2>
		<ol className="mt-5 grid sm:auto-cols-fr sm:grid-flow-col">
			{stages.map(({ key, count, state }, index) => {
				const text = copy.stages[key]
				return (
					<li
						key={key}
						aria-current={state === 'next' ? 'step' : undefined}
						className="relative flex min-w-0 gap-4 pb-6 last:pb-0 sm:flex-col sm:gap-3 sm:pr-5 sm:pb-0"
					>
						{index < stages.length - 1 && (
							<span
								aria-hidden="true"
								className={cn(
									'absolute top-7 bottom-0 left-[13px] w-0.5 sm:top-[13px] sm:right-0 sm:bottom-auto sm:left-7 sm:h-0.5 sm:w-auto',
									state === 'done' ? 'bg-up' : 'bg-border',
								)}
							/>
						)}
						<Node state={state} />
						<div className="flex min-w-0 flex-col items-start gap-0.5">
							<h3
								className={cn(
									'font-medium',
									state === 'later' && 'text-muted-foreground',
								)}
							>
								{text.title}
							</h3>
							{state === 'done' && (
								<p className="text-sm text-muted-foreground">
									<span className="font-data text-foreground">{count}</span>{' '}
									{text.unit(count)}
								</p>
							)}
							{state === 'next' && (
								<>
									<p className="text-sm text-pretty text-muted-foreground">
										{key === 'markets' && trust
											? copy.trust.text(trust)
											: text.next}
									</p>
									<Button
										asChild
										variant={
											key === 'markets' || key === 'signals'
												? 'outline'
												: 'default'
										}
										className="mt-3"
									>
										<Link {...LINKS[key]}>{text.action}</Link>
									</Button>
								</>
							)}
						</div>
					</li>
				)
			})}
		</ol>
	</section>
)

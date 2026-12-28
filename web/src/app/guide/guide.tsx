import { IconCheck, IconX } from '@tabler/icons-react'
import { useQueries } from '@tanstack/react-query'
import { Link, linkOptions } from '@tanstack/react-router'

import { appCopy } from '@/app/copy'
import { cn } from '$/cn'
import { Button } from '@ui/button'
import { useSession } from '#/auth'

import { factQuery } from './guide-facts'
import { hideGuide, useHiddenGuides } from './guide-store'
import { GUIDE_LISTS, guideOf, stepsAllowed, type Guide, type StepKey } from './steps'

const LINKS = {
	chart: linkOptions({ to: '/chart' }),
	alert: linkOptions({ to: '/notifications', search: { tab: 'alerts' } }),
	channel: linkOptions({ to: '/notifications', search: { tab: 'settings' } }),
	copies: linkOptions({ to: '/admin', hash: 'server' }),
	senders: linkOptions({ to: '/admin/notifications' }),
	people: linkOptions({ to: '/admin/access/invitations' }),
}

const useGuide = (): Guide | undefined => {
	const permissions = useSession().data?.permissions ?? []
	const hidden = useHiddenGuides()
	const lists = GUIDE_LISTS.filter((list) => !hidden.includes(list))
	const keys: StepKey[] = lists.flatMap((list) => stepsAllowed(list, permissions))
	const answers = useQueries({ queries: keys.map(factQuery) })
	if (answers.some((answer) => answer.isPending)) return undefined
	const facts = Object.fromEntries(keys.map((key, index) => [key, answers[index]?.data]))
	return lists.flatMap((list) => guideOf(list, facts, permissions) ?? [])[0]
}

export const FirstSteps = () => {
	const copy = appCopy.guide
	const guide = useGuide()
	if (!guide) return null
	const { list, steps } = guide
	const next = steps.find((step) => !step.done)
	const done = steps.filter((step) => step.done).length

	return (
		<section aria-labelledby={`guide-${list}`} className="mb-8 rounded-xl border bg-card p-5">
			<div className="flex items-start gap-4">
				<h2 id={`guide-${list}`} className="font-semibold tracking-tight">
					{copy.titles[list]}
					<span className="ml-2 text-sm font-normal text-muted-foreground">
						{copy.progress(done, steps.length)}
					</span>
				</h2>
				<Button
					size="icon"
					variant="ghost"
					className="-mt-2 -mr-2 ml-auto"
					aria-label={copy.hide(copy.titles[list])}
					title={copy.hide(copy.titles[list])}
					onClick={() => hideGuide(list)}
				>
					<IconX />
				</Button>
			</div>
			<ol className="mt-3 grid gap-x-8 gap-y-4 md:auto-cols-fr md:grid-flow-col">
				{steps.map((step) => {
					const text = copy.steps[step.key]
					return (
						<li key={step.key} className="flex gap-3">
							<span
								aria-hidden="true"
								className={cn(
									'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
									step.done && 'border-up bg-up text-background',
								)}
							>
								{step.done && <IconCheck className="size-3.5" stroke={3} />}
							</span>
							<div className="flex min-w-0 flex-col items-start gap-1 text-sm">
								<h3
									className={cn(
										'font-medium',
										step.done && 'text-muted-foreground',
									)}
								>
									{text.title}
									{step.done && <span className="sr-only"> {copy.done}</span>}
								</h3>
								{!step.done && (
									<div
										className={cn('contents', step !== next && 'max-md:hidden')}
									>
										<p className="text-pretty text-muted-foreground">
											{text.why}
										</p>
										<Button
											asChild
											size="sm"
											className="mt-1"
											variant={step === next ? 'default' : 'outline'}
										>
											<Link {...LINKS[step.key]}>{text.action}</Link>
										</Button>
									</div>
								)}
							</div>
						</li>
					)
				})}
			</ol>
		</section>
	)
}

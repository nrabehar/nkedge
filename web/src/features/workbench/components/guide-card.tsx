import {
	IconAlarm,
	IconBroadcast,
	IconBuildingBank,
	IconChevronRight,
	IconSearch,
	IconWallet,
	IconX,
} from '@tabler/icons-react'
import type { ComponentType } from 'react'

import { useCan } from '#/auth'
import { Button } from '@ui/button'

import { workbenchCopy } from '../copy'

const copy = workbenchCopy.guide

type Task = keyof typeof copy.tasks

const ICONS: Record<Task, ComponentType<{ className?: string }>> = {
	market: IconSearch,
	signals: IconBroadcast,
	economy: IconBuildingBank,
	alert: IconAlarm,
	practice: IconWallet,
}

export const GuideCard = ({
	onTask,
	onShortcuts,
	onClose,
}: {
	onTask: (task: Task) => void
	onShortcuts: () => void
	onClose: () => void
}) => {
	const signals = useCan('use_signals')
	const economy = useCan('use_fundamentals')
	const tasks: Task[] = [
		'market',
		...(signals ? (['signals'] as const) : []),
		...(economy ? (['economy'] as const) : []),
		'alert',
		'practice',
	]

	return (
		<section
			aria-label={copy.title}
			className="enter absolute right-20 bottom-3 z-30 flex max-h-[calc(100%-1.5rem)] w-[min(23rem,calc(100%-6rem))] max-md:inset-x-3 max-md:bottom-17 max-md:w-auto flex-col overflow-hidden rounded-xl border bg-popover shadow-xl"
		>
			<header className="flex items-start justify-between gap-3 px-5 pt-4 pb-2">
				<h2 className="text-lg font-semibold tracking-tight">{copy.title}</h2>
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label={copy.close}
					title={copy.close}
					onClick={onClose}
				>
					<IconX />
				</Button>
			</header>
			<ul className="min-h-0 flex-1 overflow-y-auto px-2">
				{tasks.map((task) => {
					const Icon = ICONS[task]
					return (
						<li key={task}>
							<button
								type="button"
								onClick={() => onTask(task)}
								className="group flex w-full items-center gap-3.5 rounded-lg px-3 py-2.5 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
							>
								<Icon className="size-5 shrink-0 text-muted-foreground group-hover:text-foreground" />
								<span className="flex min-w-0 flex-1 flex-col">
									<span className="text-sm font-medium">
										{copy.tasks[task].title}
									</span>
									<span className="text-xs text-pretty text-muted-foreground">
										{copy.tasks[task].hint}
									</span>
								</span>
								<IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
							</button>
						</li>
					)
				})}
			</ul>
			<footer className="mt-2 flex items-center justify-between gap-4 border-t px-5 py-3">
				<p className="text-xs text-pretty text-muted-foreground">{copy.hint}</p>
				<Button variant="outline" size="sm" onClick={onShortcuts}>
					{copy.shortcuts}
				</Button>
			</footer>
		</section>
	)
}

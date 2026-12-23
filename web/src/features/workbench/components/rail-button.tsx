import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

export type RailSide = 'left' | 'right' | 'top'

const MARKER: Readonly<Record<RailSide, string>> = {
	left: 'before:inset-y-1.5 before:-left-1.5 before:w-0.5',
	right: 'before:inset-y-1.5 before:-right-1.5 before:w-0.5',
	top: 'before:inset-x-2 before:-bottom-1 before:h-0.5',
}

type RailButtonProps = {
	label: string
	side: RailSide
	keys?: readonly string[] | undefined
	active?: boolean
	disabled?: boolean
	badge?: number
	onClick?: () => void
	children: React.ReactNode
}

export const RailButton = ({
	label,
	side,
	keys,
	active = false,
	disabled = false,
	badge,
	onClick,
	children,
}: RailButtonProps) => (
	<Tooltip>
		<TooltipTrigger asChild>
			<Button
				variant={active ? 'secondary' : 'ghost'}
				size="icon-sm"
				aria-label={label}
				aria-pressed={active}
				disabled={disabled}
				onClick={onClick}
				className={cn(
					'relative',
					active && 'text-foreground before:absolute before:rounded-full before:bg-ring',
					active && MARKER[side],
				)}
			>
				{children}
				{badge !== undefined && badge > 0 && (
					<span className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 font-semibold text-primary-foreground">
						{badge}
					</span>
				)}
			</Button>
		</TooltipTrigger>
		<TooltipContent side={side}>
			{label}
			{keys && (
				<kbd
					data-slot="kbd"
					className="rounded-sm bg-background/20 px-1.5 font-data text-[10px]"
				>
					{keys.join(' ')}
				</kbd>
			)}
		</TooltipContent>
	</Tooltip>
)

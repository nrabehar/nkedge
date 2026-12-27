import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

export type RailSide = 'left' | 'right'

const MARKER: Readonly<Record<RailSide, string>> = {
	left: 'before:inset-y-1.5 before:-left-1.5 before:w-0.5',
	right: 'before:inset-y-1.5 before:-right-1.5 before:w-0.5',
}

type RailButtonProps = {
	label: string
	text?: string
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
	text,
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
					text && 'h-11 w-full flex-col gap-0.5 rounded-md max-md:w-16 max-md:shrink-0',
					active && 'text-foreground before:absolute before:rounded-full before:bg-ring',
					active && MARKER[side],
				)}
			>
				{children}
				{text && (
					<span className="max-w-full truncate text-[0.6875rem] leading-none font-normal">
						{text}
					</span>
				)}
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

import { IconAdjustments, IconDots } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import { appCopy } from '@/app/copy'
import { splitForPhone } from '@/app/navigation/member-pages'
import { useMemberPages } from '@/app/navigation/use-member-pages'
import { cn } from '$/cn'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { useCan } from '#/auth'

const PLACES = 4

const cell =
	'flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-[0.7rem] text-muted-foreground outline-none transition-colors aria-[current=page]:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&_svg]:size-5 [&_svg]:shrink-0'

export const PhoneBar = () => {
	const copy = appCopy.header
	const admin = useCan('open_admin')
	const { bar, more } = splitForPhone(useMemberPages(), PLACES)

	return (
		<nav
			aria-label={copy.sections}
			className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] sm:hidden"
		>
			<div className="flex h-14 items-stretch px-1">
				{bar.map(({ key, to, label, icon: Icon, exact }) => (
					<Link
						key={key}
						to={to}
						state={{ menu: true }}
						activeOptions={{ exact: exact ?? false }}
						className={cell}
						activeProps={{ 'aria-current': 'page', className: 'font-medium' }}
					>
						<Icon aria-hidden="true" />
						<span className="max-w-full truncate">{label}</span>
					</Link>
				))}
				{more.length === 0 && admin && (
					<Link
						to="/admin"
						state={{ menu: true }}
						className={cell}
						activeProps={{ 'aria-current': 'page', className: 'font-medium' }}
					>
						<IconAdjustments aria-hidden="true" />
						{copy.admin}
					</Link>
				)}
				{more.length > 0 && (
					<DropdownMenu>
						<DropdownMenuTrigger
							className={cn(cell, 'data-[state=open]:text-foreground')}
						>
							<IconDots aria-hidden="true" />
							{copy.more}
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end" side="top" className="min-w-48">
							{more.map(({ key, to, label, icon: Icon }) => (
								<DropdownMenuItem key={key} asChild>
									<Link to={to} state={{ menu: true }}>
										<Icon aria-hidden="true" />
										{label}
									</Link>
								</DropdownMenuItem>
							))}
							{admin && (
								<DropdownMenuItem asChild>
									<Link to="/admin" state={{ menu: true }}>
										<IconAdjustments aria-hidden="true" />
										{copy.admin}
									</Link>
								</DropdownMenuItem>
							)}
						</DropdownMenuContent>
					</DropdownMenu>
				)}
			</div>
		</nav>
	)
}

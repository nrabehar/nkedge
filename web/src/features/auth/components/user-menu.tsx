import { IconDeviceMobileDown, IconLogout, IconUserCircle } from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'

import { installCopy } from '@/shared/copy'
import { workspace } from '@/shared/workspace'
import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { useInstall } from '@ui/use-install'

import { authApi } from '../api/auth-api'
import { authCopy as copy } from '../copy'
import { useSession } from '../hooks/use-session'

const initials = (name: string): string =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? '')
		.join('')

export const UserMenu = () => {
	const session = useSession()
	const client = useQueryClient()
	const navigate = useNavigate()
	const install = useInstall()
	const principal = session.data?.principal

	const signOut = async () => {
		await workspace.leave()
		await authApi.logout()
		client.clear()
		await navigate({ to: '/login' })
	}

	if (!principal) return null

	if (principal.type === 'dev') {
		return (
			<div className="flex items-center gap-1">
				<span
					title={copy.menu.devTitle}
					className="rounded-md border border-warning/40 px-1.5 py-0.5 font-mono text-[0.7rem] font-medium text-warning"
				>
					{copy.menu.dev}
				</span>
				<Button asChild variant="ghost" size="sm">
					<Link to="/login">{copy.menu.signIn}</Link>
				</Button>
			</div>
		)
	}

	const name = principal.type === 'user' ? principal.user.displayName : principal.name
	const detail = principal.type === 'user' ? principal.user.email : copy.menu.service

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="icon" aria-label={name} title={name}>
					{principal.type === 'user' && principal.user.avatarUrl ? (
						<img
							src={principal.user.avatarUrl}
							alt=""
							referrerPolicy="no-referrer"
							className="size-7 rounded-full object-cover"
						/>
					) : (
						<span className="flex size-7 items-center justify-center rounded-full bg-muted text-xs font-semibold">
							{initials(name) || <IconUserCircle />}
						</span>
					)}
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="min-w-56">
				<DropdownMenuLabel className="flex flex-col gap-0.5">
					<span className="truncate text-sm font-medium text-foreground">{name}</span>
					{detail && (
						<span className="truncate text-xs font-normal text-muted-foreground">
							{detail}
						</span>
					)}
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				{principal.type === 'user' && (
					<DropdownMenuItem asChild>
						<Link to="/account">
							<IconUserCircle aria-hidden="true" />
							{copy.menu.account}
						</Link>
					</DropdownMenuItem>
				)}
				{install && (
					<DropdownMenuItem onSelect={install}>
						<IconDeviceMobileDown aria-hidden="true" />
						{installCopy.action}
					</DropdownMenuItem>
				)}
				<DropdownMenuItem onSelect={() => void signOut()}>
					<IconLogout aria-hidden="true" />
					{copy.menu.signOut}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

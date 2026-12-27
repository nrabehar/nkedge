import {
	IconBell,
	IconChartCandle,
	IconDeviceMobileDown,
	IconListCheck,
	IconMoon,
	IconPalette,
	IconSun,
	IconUserCircle,
} from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'

import { appCopy } from '@/app/copy'
import { showGuides, useHiddenGuides } from '@/app/guide/guide-store'
import { useMemberPages } from '@/app/navigation/use-member-pages'
import { installCopy, themeCopy } from '@/shared/copy'
import { THEMES } from '@/shared/theme/theme'
import { useTheme } from '@/shared/theme/use-theme'
import { useInstall } from '@ui/use-install'
import { CommandList, type PaletteCommand } from '@ui/command-palette'
import { PAGE_ICONS, PAGE_LABELS, allowedPages } from '#/admin'
import { useSession } from '#/auth'

import { marketsQuery } from './markets-query'

const THEME_ICONS = { light: IconSun, dark: IconMoon, system: IconPalette }

const useGlobalCommands = (): PaletteCommand[] => {
	const copy = appCopy.search
	const navigate = useNavigate()
	const session = useSession().data
	const pages = useMemberPages()
	const markets = useQuery(marketsQuery)
	const { theme, setTheme } = useTheme()
	const install = useInstall()
	const guideHidden = useHiddenGuides().length > 0

	const go = pages.map(({ key, to, label, keywords, icon: Icon }): PaletteCommand => ({
		id: `go:${key}`,
		group: 'pages',
		label,
		keywords,
		icon: <Icon />,
		run: () => void navigate({ to, state: { menu: true } }),
	}))

	const own: PaletteCommand[] = [
		{
			id: 'go:notifications',
			group: 'pages',
			label: appCopy.titles.notifications,
			keywords: 'alerts messages bell telegram email',
			icon: <IconBell />,
			run: () => void navigate({ to: '/notifications' }),
		},
	]
	if (session?.principal?.type === 'user') {
		own.push({
			id: 'go:account',
			group: 'pages',
			label: appCopy.titles.account,
			keywords: 'profile password passkey devices saved work',
			icon: <IconUserCircle />,
			run: () => void navigate({ to: '/account' }),
		})
	}

	const charts = (markets.data ?? []).map((market): PaletteCommand => ({
		id: `chart:${market.id}`,
		group: 'charts',
		label: copy.chartOf(market.symbol),
		keywords: `${market.name} ${market.source}`,
		icon: <IconChartCandle />,
		run: () => void navigate({ to: '/chart', search: { market: market.id } }),
	}))

	const admin = allowedPages(session?.permissions ?? [], { sources: false, library: false }).map(
		({ key, to, section }): PaletteCommand => {
			const Icon = PAGE_ICONS[key]
			return {
				id: `admin:${key}`,
				group: 'admin',
				label: PAGE_LABELS[key],
				keywords: `${appCopy.header.admin} ${section}`,
				icon: <Icon />,
				run: () => void navigate({ to, state: { menu: true } }),
			}
		},
	)

	const actions = THEMES.filter((option) => option !== theme).map((option): PaletteCommand => {
		const Icon = THEME_ICONS[option]
		return {
			id: `theme:${option}`,
			group: 'actions',
			label: copy.themeOf(themeCopy[option]),
			keywords: 'theme colours appearance mode',
			icon: <Icon />,
			run: () => setTheme(option),
		}
	})
	if (guideHidden) {
		actions.push({
			id: 'guide',
			group: 'actions',
			label: appCopy.guide.again,
			keywords: 'start help guide begin',
			icon: <IconListCheck />,
			run: () => {
				showGuides()
				void navigate({ to: '/' })
			},
		})
	}
	if (install) {
		actions.push({
			id: 'install',
			group: 'actions',
			label: installCopy.action,
			keywords: 'phone desktop home screen',
			icon: <IconDeviceMobileDown />,
			run: install,
		})
	}

	return [...go, ...own, ...actions, ...charts, ...admin]
}

const GlobalCommands = ({ onDone }: { onDone: () => void }) => (
	<CommandList
		commands={useGlobalCommands()}
		groups={appCopy.search.groups}
		placeholder={appCopy.search.placeholder}
		onDone={onDone}
	/>
)

export default GlobalCommands

import {
	IconBolt,
	IconCalendarEvent,
	IconChartCandle,
	IconHome,
	IconLayoutGrid,
	IconNotebook,
} from '@tabler/icons-react'
import type { LinkProps } from '@tanstack/react-router'

import { appCopy } from '@/app/copy'

export type MemberPage = {
	key: string
	to: LinkProps['to']
	label: string
	keywords: string
	icon: typeof IconHome
	exact?: boolean
	permission?: string
}

export const MEMBER_PAGES: readonly MemberPage[] = [
	{
		key: 'home',
		to: '/',
		label: appCopy.header.home,
		keywords: 'start today advice',
		icon: IconHome,
		exact: true,
	},
	{
		key: 'markets',
		to: '/markets',
		label: appCopy.header.markets,
		keywords: 'list scan search prices compare currency strength correlation',
		icon: IconLayoutGrid,
	},
	{
		key: 'economy',
		to: '/economy',
		label: appCopy.header.economy,
		keywords: 'calendar news releases inflation interest rate central bank',
		icon: IconCalendarEvent,
		permission: 'use_fundamentals',
	},
	{
		key: 'chart',
		to: '/chart',
		label: appCopy.header.chart,
		keywords: 'terminal candles price',
		icon: IconChartCandle,
	},
	{
		key: 'journal',
		to: '/journal',
		label: appCopy.header.journal,
		keywords: 'trades positions results risk size account import',
		icon: IconNotebook,
		permission: 'use_journal',
	},
	{
		key: 'signals',
		to: '/signals',
		label: appCopy.header.signals,
		keywords: 'advice buy sell results record',
		icon: IconBolt,
		permission: 'use_signals',
	},
]

export const allowedMemberPages = (
	pages: readonly MemberPage[],
	permissions: readonly string[],
): MemberPage[] => pages.filter((page) => !page.permission || permissions.includes(page.permission))

export const splitForPhone = (
	pages: readonly MemberPage[],
	places: number,
): { bar: MemberPage[]; more: MemberPage[] } => ({
	bar: pages.slice(0, places),
	more: pages.slice(places),
})

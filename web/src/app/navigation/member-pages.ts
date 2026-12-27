import { IconChartCandle, IconHome, IconNotebook } from '@tabler/icons-react'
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

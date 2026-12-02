import { IconMoon, IconSun } from '@tabler/icons-react'

import { useAppCopy } from '@/app/locales'
import { THEMES } from '@/shared/theme/theme'
import type { Theme } from '@/shared/theme/theme'
import { useTheme } from '@/shared/theme/use-theme'
import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'

const isTheme = (value: string): value is Theme => THEMES.some((theme) => theme === value)

export const ThemeMenu = () => {
	const { header, theme: themeLabels } = useAppCopy()
	const { theme, setTheme, isDark } = useTheme()

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="icon" aria-label={header.changeTheme}>
					{isDark ? <IconMoon /> : <IconSun />}
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="min-w-36">
				<DropdownMenuRadioGroup
					value={theme}
					onValueChange={(value) => {
						if (isTheme(value)) setTheme(value)
					}}
				>
					{THEMES.map((option) => (
						<DropdownMenuRadioItem key={option} value={option}>
							{themeLabels[option]}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

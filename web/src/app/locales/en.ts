export const en = {
	header: {
		home: 'Home',
		changeTheme: 'Theme',
	},
	theme: {
		light: 'Light',
		dark: 'Dark',
		system: 'System',
	},
	titles: {
		home: 'Home',
	},
}

export type AppLocale = typeof en
export type AppTitleKey = keyof AppLocale['titles']

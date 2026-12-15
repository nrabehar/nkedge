export const en = {
	header: {
		home: 'Home',
		chart: 'Chart',
		changeTheme: 'Theme',
	},
	theme: {
		light: 'Light',
		dark: 'Dark',
		system: 'System',
	},
	titles: {
		home: 'Home',
		chart: 'Chart',
	},
}

export type AppLocale = typeof en
export type AppTitleKey = keyof AppLocale['titles']

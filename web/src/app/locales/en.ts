export const en = {
	header: {
		home: 'Home',
		chart: 'Chart',
		admin: 'Admin',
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
		admin: 'Admin',
	},
}

export type AppLocale = typeof en
export type AppTitleKey = keyof AppLocale['titles']

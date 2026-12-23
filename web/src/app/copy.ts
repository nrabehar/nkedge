export const appCopy = {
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
		adminSources: 'Sources · Admin',
		adminSecrets: 'Secrets · Admin',
		adminLibrary: 'Script library · Admin',
	},
}

export type AppCopy = typeof appCopy
export type AppTitleKey = keyof AppCopy['titles']

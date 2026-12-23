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
		login: 'Sign in',
		invite: 'Invitation',
		account: 'Account',
		home: 'Home',
		chart: 'Chart',
		admin: 'Admin',
		adminSources: 'Sources · Admin',
		adminSecrets: 'Secrets · Admin',
		adminLibrary: 'Script library · Admin',
		adminUsers: 'Users · Admin',
		adminUser: 'User · Admin',
		adminGroups: 'Groups · Admin',
		adminGroup: 'Group · Admin',
		adminPermissions: 'Permissions · Admin',
		adminServiceAccounts: 'Service accounts · Admin',
		adminServiceAccount: 'Service account · Admin',
		adminInvitations: 'Invitations · Admin',
		adminSignIn: 'Sign-in methods · Admin',
		adminApps: 'Mobile apps · Admin',
		adminSecurity: 'Security settings · Admin',
		adminAudit: 'Audit log · Admin',
	},
}

export type AppCopy = typeof appCopy
export type AppTitleKey = keyof AppCopy['titles']

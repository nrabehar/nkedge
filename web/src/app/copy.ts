export const appCopy = {
	header: {
		sections: 'Main',
		home: 'Home',
		chart: 'Chart',
		admin: 'Admin',
	},
	titles: {
		login: 'Sign in',
		invite: 'Invitation',
		account: 'Account',
		home: 'Home',
		chart: 'Chart',
		admin: 'Admin',
		adminMonitor: 'Monitor · Admin',
		adminSources: 'Sources · Admin',
		adminSource: 'Source · Admin',
		adminSecrets: 'Secrets · Admin',
		adminLibrary: 'Script library · Admin',
		adminSignals: 'Signals · Admin',
		adminFundamentals: 'Fundamentals · Admin',
		adminAi: 'AI · Admin',
		adminUsers: 'Users · Admin',
		adminUser: 'User · Admin',
		adminGroups: 'Groups · Admin',
		adminGroup: 'Group · Admin',
		adminPermissions: 'Who can do what · Admin',
		adminServiceAccounts: 'Service accounts · Admin',
		adminServiceAccount: 'Service account · Admin',
		adminInvitations: 'Invitations · Admin',
		adminSignIn: 'Sign-in methods · Admin',
		adminApps: 'Mobile apps · Admin',
		adminSecurity: 'Security · Admin',
		adminAudit: 'Activity log · Admin',
	},
}

export type AppCopy = typeof appCopy
export type AppTitleKey = keyof AppCopy['titles']

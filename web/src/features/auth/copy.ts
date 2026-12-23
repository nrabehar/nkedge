export const authCopy = {
	login: {
		title: 'Sign in',
		description: {
			both: 'Use a passkey or one of the accounts below.',
			passkey: 'Use the passkey saved on this device, a security key or your phone.',
			providers: 'Continue with one of the accounts below.',
		},
		passkey: 'Sign in with a passkey',
		passkeyHint: 'Your device asks for your fingerprint, face or screen lock.',
		username: 'Passkey',
		usernamePlaceholder: 'Choose a saved passkey',
		providers: 'Or continue with',
		continueWith: 'Continue with {name}',
		noMethod: 'No sign-in method is available yet. Ask an administrator for an invitation.',
		signupTitle: 'New here?',
		signupOpen: 'Create an account with a passkey.',
		signupInvitation: 'Accounts are created from an invitation link.',
		unsupported: 'This browser cannot use passkeys.',
		devBypass: 'Development mode: everything is open without signing in.',
		backToApp: 'Back to the app',
	},
	signup: {
		title: 'Create your account',
		displayName: 'Your name',
		create: 'Create account with a passkey',
		passkeyName: 'This device',
	},
	invite: {
		title: 'Invitation',
		valid: 'You have been invited to {app}.',
		forEmail: 'This invitation is for {email}.',
		expires: 'It expires {date}.',
		grants: 'It gives you',
		accept: 'Accept invitation',
		accepted: 'Invitation accepted',
		signedInAs: 'Signed in as {name}.',
		invalid: {
			not_found: 'This invitation does not exist.',
			expired: 'This invitation has expired.',
			revoked: 'This invitation was withdrawn.',
			used: 'This invitation has already been used.',
		},
		or: 'or',
	},
	reauth: {
		title: 'Confirm it’s you',
		description: {
			both: 'This action is sensitive. Confirm with your passkey or a linked account.',
			passkey: 'This action is sensitive. Confirm with your passkey.',
			providers: 'This action is sensitive. Confirm with a linked account.',
		},
		passkey: 'Confirm with a passkey',
		provider: 'Confirm with {name}',
		cancel: 'Cancel',
		confirmed: 'Confirmed',
	},
	menu: {
		account: 'Account',
		signOut: 'Sign out',
		signIn: 'Sign in',
		dev: 'Dev',
		devTitle: 'Development bypass: full access without signing in',
		service: 'Service account',
	},
	errors: {
		generic: 'Something went wrong. Try again.',
		cancelled: 'The passkey prompt was dismissed.',
		signup_closed: 'Sign-up is closed. You need an invitation.',
		invitation_not_found: 'This invitation does not exist.',
		invitation_used: 'This invitation has already been used.',
		invitation_already_used: 'You already used this invitation.',
		invitation_email_mismatch: 'This invitation was sent to another email address.',
		invitation_no_longer_valid: 'This invitation is no longer valid.',
		oauth_expired: 'The sign-in took too long. Start again.',
		oauth_failed: 'The provider could not sign you in.',
		oauth_state_mismatch: 'Start the sign-in again from this browser.',
		provider_denied: 'The provider refused the sign-in.',
		provider_not_found: 'This sign-in method is not available.',
		profile_incomplete: 'The provider did not share enough information.',
		identity_in_use: 'This account is already linked to another user.',
		email_in_use:
			'An account already uses this email. Sign in to it and link this provider from your account page.',
		account_suspended: 'This account is suspended.',
		passkey_unknown: 'This passkey is not registered here.',
		passkey_mismatch: 'This passkey belongs to another account.',
		passkey_rejected: 'The passkey could not be verified.',
		passkey_exists: 'This passkey is already registered.',
		ceremony_expired: 'The passkey prompt expired. Try again.',
		no_passkey: 'You have no passkey yet. Use a linked account instead.',
		reauthentication_failed: 'That was not the account you are signed in with.',
		reauthentication_required: 'Confirm it’s you to continue.',
		authentication_required: 'Sign in to continue.',
		origin_rejected: 'This request came from an unexpected site.',
	},
}

export const byMethods = (
	text: { both: string; passkey: string; providers: string },
	methods: { passkey: boolean; providers: boolean },
): string => {
	if (methods.passkey && !methods.providers) return text.passkey
	if (methods.providers && !methods.passkey) return text.providers
	return text.both
}

export const fillAuth = (template: string, values: Record<string, string>): string =>
	Object.entries(values).reduce(
		(text, [key, value]) => text.replaceAll(`{${key}}`, value),
		template,
	)

export const authErrorMessage = (code: string | undefined): string => {
	const known = Object.entries(authCopy.errors).find(([key]) => key === code)
	return known ? known[1] : authCopy.errors.generic
}

export const accountCopy = {
	title: 'Account',
	description: 'Your profile, how you sign in, and what you can access.',
	devNotice:
		'You are using the development bypass, which has no account. Sign in with a real account to manage one.',
	saved: 'Saved',
	removed: 'Removed',
	cancel: 'Cancel',
	save: 'Save',
	rename: 'Rename',
	remove: 'Remove',
	never: 'Never',
	actions: 'Actions',
	profile: {
		title: 'Profile',
		name: 'Name',
		email: 'Email',
		unverified: 'not verified',
		noEmail: 'No email: link an account that shares one.',
		member: 'Member since {date}',
	},
	passkeys: {
		title: 'Passkeys',
		description:
			'Sign in with your fingerprint, face or device screen lock. Synced passkeys follow you across devices.',
		add: 'Add a passkey',
		name: 'Name',
		synced: 'Synced',
		device: 'This device only',
		created: 'Added',
		used: 'Last used',
		empty: 'No passkey yet. Add one so you can sign in without a provider.',
		added: 'Passkey added',
		defaultName: 'Passkey',
	},
	identities: {
		title: 'Linked accounts',
		description: 'Accounts from other providers that can sign you in.',
		link: 'Link {name}',
		unlink: 'Unlink {name}',
		empty: 'No linked account.',
		linked: 'Account linked',
	},
	devices: {
		title: 'App devices',
		description: 'Phones and tablets where the app signs you in with biometrics.',
		empty: 'No device enrolled. Enable biometric sign-in from the mobile app.',
	},
	sessions: {
		title: 'Sessions',
		description: 'Where you are signed in right now.',
		current: 'This session',
		browser: 'Browser',
		native: 'App',
		endOthers: 'Sign out everywhere else',
		ended: 'Signed out',
		endedOthers: '{count} other sessions signed out',
		end: 'Sign out',
		seen: 'Active {when}',
		via: 'Signed in with {methods}',
	},
	tokens: {
		title: 'API tokens',
		description:
			'Let scripts and integrations call the API as you, limited to the scopes you pick.',
		create: 'New token',
		name: 'Name',
		scopes: 'Scopes',
		everything: 'Everything I can do',
		expires: 'Expires',
		expiresNever: 'Never',
		expiresIn: 'In {days} days',
		created: 'Token created',
		copyNow: 'Copy this token now. It will not be shown again.',
		copy: 'Copy',
		copied: 'Copied',
		done: 'Done',
		revoke: 'Revoke',
		revoked: 'Revoked',
		lastUsed: 'Last used',
		empty: 'No API token.',
		all: 'all',
	},
	access: {
		title: 'Access',
		description: 'What you are allowed to do, and the grants that give it to you.',
		permissions: 'Platform permissions',
		grants: 'Grants',
		none: 'No grant yet.',
		expires: 'until {date}',
	},
	activity: {
		title: 'Recent activity',
		empty: 'Nothing recorded yet.',
	},
	data: {
		title: 'Your data',
		export: 'Download my data',
		exportHint:
			'A JSON file with your profile, sign-in methods, sessions, tokens, grants and activity.',
		delete: 'Delete my account',
		deleteHint:
			'Removes your account, sign-in methods, tokens and grants. This cannot be undone.',
		deleteConfirm: 'Delete my account for good',
		deleted: 'Account deleted',
	},
	errors: {
		last_sign_in_method: 'Keep at least one way to sign in.',
		last_owner: 'You are the last owner. Make someone else owner first.',
		invalid_scope: 'One of the scopes is not valid.',
		scopes_required: 'Pick at least one scope.',
		expiry_in_past: 'The expiry date is in the past.',
	},
}

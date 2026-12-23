import {
	browserSupportsWebAuthn,
	browserSupportsWebAuthnAutofill,
	startAuthentication,
	startRegistration,
	WebAuthnAbortService,
} from '@simplewebauthn/browser'

import { authApi } from '../api/auth-api'

export const passkeysAvailable = (): boolean => browserSupportsWebAuthn()

export const isCeremonyCancelled = (error: unknown): boolean =>
	error instanceof Error &&
	(error.name === 'NotAllowedError' ||
		error.name === 'AbortError' ||
		('code' in error && error.code === 'ERROR_CEREMONY_ABORTED'))

export const signInWithPasskey = async (purpose: 'signin' | 'reauth') => {
	const { flowId, options } = await authApi.passkeyOptions(purpose)
	const credential = await startAuthentication({ optionsJSON: options })
	return authApi.passkeyVerify(flowId, credential)
}

export const watchPasskeyAutofill = async (): Promise<boolean> => {
	if (!(await browserSupportsWebAuthnAutofill())) return false
	const { flowId, options } = await authApi.passkeyOptions('signin')
	const credential = await startAuthentication({ optionsJSON: options, useBrowserAutofill: true })
	await authApi.passkeyVerify(flowId, credential)
	return true
}

export const stopPasskeyAutofill = () => WebAuthnAbortService.cancelCeremony()

export const signUpWithPasskey = async (
	displayName: string,
	invitation: string | undefined,
	passkeyName: string | undefined,
) => {
	const { flowId, options } = await authApi.signupOptions(displayName, invitation)
	const credential = await startRegistration({ optionsJSON: options })
	return authApi.signup(flowId, credential, passkeyName)
}

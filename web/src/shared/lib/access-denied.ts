export class AccessDeniedError extends Error {
	readonly needs: readonly string[]

	constructor(needs: readonly string[]) {
		super('access_denied')
		this.name = 'AccessDeniedError'
		this.needs = needs
	}
}

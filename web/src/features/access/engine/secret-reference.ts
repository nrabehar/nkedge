export const secretReference = (name: string): string => `{{secret:${name}}}`

export const secretNameOf = (reference: string | undefined): string | undefined =>
	/^\{\{secret:([A-Za-z0-9_.-]+)\}\}$/.exec(reference ?? '')?.[1]

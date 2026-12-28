import { z } from 'zod'

const PREFIX = 'nkedge:'
const ACCOUNT_KEY = 'nkedge-account'
const NOBODY = 'nobody'

const recordSchema = z.object({
	value: z.unknown(),
	revision: z.number(),
	savedAt: z.string().optional(),
	unsaved: z.boolean().optional(),
	base: z.unknown().optional(),
})
export type LocalRecord = z.infer<typeof recordSchema>

export type TextStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

const parseRecord = (text: string | null): LocalRecord | undefined => {
	if (text === null) return undefined
	try {
		const parsed = recordSchema.safeParse(JSON.parse(text))
		return parsed.success ? parsed.data : undefined
	} catch {
		return undefined
	}
}

export const createLocalCopy = (storage: TextStorage) => {
	const nameOf = (account: string | null, key: string) => `${PREFIX}${account ?? NOBODY}:${key}`
	const read = (name: string) => {
		try {
			return storage.getItem(name)
		} catch {
			return null
		}
	}
	const drop = (name: string) => {
		try {
			storage.removeItem(name)
		} catch {
			return
		}
	}

	const write = (account: string | null, key: string, record: LocalRecord): boolean => {
		try {
			storage.setItem(nameOf(account, key), JSON.stringify(record))
			return true
		} catch {
			return false
		}
	}

	return {
		account: () => read(ACCOUNT_KEY),
		setAccount: (account: string | null) => {
			if (account === null) return drop(ACCOUNT_KEY)
			try {
				storage.setItem(ACCOUNT_KEY, account)
			} catch {
				return
			}
		},
		isAccountName: (name: string | null) => name === ACCOUNT_KEY,
		read: (account: string | null, key: string) => parseRecord(read(nameOf(account, key))),
		write,
		claim: (account: string | null, key: string, legacy: string | undefined) => {
			const early = account === null ? undefined : parseRecord(read(nameOf(null, key)))
			if (early) {
				if (write(account, key, early)) drop(nameOf(null, key))
				return early
			}
			const text = legacy === undefined ? null : read(legacy)
			if (legacy === undefined || text === null) return undefined
			let value: unknown = text
			try {
				value = JSON.parse(text)
			} catch {
				value = text
			}
			const record: LocalRecord = { value, revision: 0, unsaved: true }
			if (account !== null && write(account, key, record)) drop(legacy)
			return record
		},
		keyOf: (account: string | null, name: string) => {
			const start = nameOf(account, '')
			return name.startsWith(start) ? name.slice(start.length) : undefined
		},
		forget: (account: string) => {
			const names: string[] = []
			for (let index = 0; index < storage.length; index += 1) {
				const name = storage.key(index)
				if (name?.startsWith(nameOf(account, ''))) names.push(name)
			}
			names.forEach(drop)
		},
	}
}

export type LocalCopy = ReturnType<typeof createLocalCopy>

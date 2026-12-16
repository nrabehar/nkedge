import { useSyncExternalStore } from 'react'

const KEY = 'nkedge-admin-token'
const listeners = new Set<() => void>()

const read = () => {
	try {
		return sessionStorage.getItem(KEY) ?? ''
	} catch {
		return ''
	}
}

const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

export const getAdminToken = read

export const setAdminToken = (token: string) => {
	try {
		if (token === '') sessionStorage.removeItem(KEY)
		else sessionStorage.setItem(KEY, token)
	} catch {
		return
	}
	for (const listener of listeners) listener()
}

export const useAdminToken = () => useSyncExternalStore(subscribe, read, () => '')

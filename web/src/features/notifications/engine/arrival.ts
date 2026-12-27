import type { Notification, Preferences } from '../api/notifications-api'

import { APP_POPUP, isWanted } from './muted'

const PITCH = 880
const SECONDS = 0.18
const VOLUME = 0.12
const HOLD_MS = 3000

export const showsPopup = (
	item: Pick<Notification, 'type'>,
	preferences: Preferences | undefined,
): boolean => !preferences || isWanted(preferences.muted, item.type, APP_POPUP)

const chime = (): void => {
	try {
		const context = new AudioContext()
		const tone = context.createOscillator()
		const gain = context.createGain()
		const end = context.currentTime + SECONDS
		tone.frequency.value = PITCH
		gain.gain.setValueAtTime(VOLUME, context.currentTime)
		gain.gain.exponentialRampToValueAtTime(0.0001, end)
		tone.connect(gain).connect(context.destination)
		tone.addEventListener('ended', () => void context.close())
		tone.start()
		tone.stop(end)
	} catch {
		return
	}
}

export const chimeOnce = (id: string): void => {
	if (!('locks' in navigator)) return chime()
	void navigator.locks.request(`nkedge-chime-${id}`, { ifAvailable: true }, async (lock) => {
		if (!lock) return
		chime()
		await new Promise((resolve) => setTimeout(resolve, HOLD_MS))
	})
}

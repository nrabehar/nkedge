export type Tone = { pitch: number; volume: number; length: number }

const SILENCE = 0.0001
const ATTACK = 0.02

export const playBeep = ({ pitch, volume, length }: Tone): void => {
	if (volume <= 0) return
	try {
		const context = new AudioContext()
		const oscillator = context.createOscillator()
		const gain = context.createGain()
		const seconds = length / 1000
		const start = context.currentTime
		oscillator.type = 'sine'
		oscillator.frequency.value = pitch
		gain.gain.setValueAtTime(SILENCE, start)
		gain.gain.exponentialRampToValueAtTime(Math.max(volume / 100, SILENCE), start + ATTACK)
		gain.gain.exponentialRampToValueAtTime(SILENCE, start + Math.max(seconds - ATTACK, ATTACK))
		oscillator.connect(gain)
		gain.connect(context.destination)
		oscillator.start()
		oscillator.stop(start + seconds)
		oscillator.addEventListener('ended', () => {
			void context.close()
		})
	} catch {
		return
	}
}

export const notificationsAvailable = (): boolean => typeof Notification !== 'undefined'

export const requestNotifications = async (): Promise<boolean> => {
	if (!notificationsAvailable()) return false
	if (Notification.permission === 'granted') return true
	if (Notification.permission === 'denied') return false
	return (await Notification.requestPermission()) === 'granted'
}

export const showNotification = (title: string, body: string): void => {
	if (!notificationsAvailable() || Notification.permission !== 'granted') return
	try {
		const note = new Notification(title, { body })
		note.addEventListener('click', () => window.focus())
	} catch {
		return
	}
}

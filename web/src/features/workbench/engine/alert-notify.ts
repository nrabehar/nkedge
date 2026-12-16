export const playBeep = (): void => {
	try {
		const context = new AudioContext()
		const oscillator = context.createOscillator()
		const gain = context.createGain()
		oscillator.type = 'sine'
		oscillator.frequency.value = 880
		gain.gain.setValueAtTime(0.0001, context.currentTime)
		gain.gain.exponentialRampToValueAtTime(0.2, context.currentTime + 0.02)
		gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.4)
		oscillator.connect(gain)
		gain.connect(context.destination)
		oscillator.start()
		oscillator.stop(context.currentTime + 0.45)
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

const STAMP = /(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) UTC/g

export const localTimes = (text: string, now: Date, timeZone?: string): string => {
	const day = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone })
	const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone })
	return text.replaceAll(STAMP, (stamp, date: string, clock: string) => {
		const at = new Date(`${date}T${clock}:00Z`)
		if (Number.isNaN(at.getTime())) return stamp
		return day.format(at) === day.format(now)
			? time.format(at)
			: `${day.format(at)}, ${time.format(at)}`
	})
}

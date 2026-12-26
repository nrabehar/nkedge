import type { ChartColors } from '@/shared/charts'

import type { Bar } from '../../engine/bar'
import { rgbaToCss } from '../../engine/colors'
import { groupedNumber } from '../../engine/format'
import { marketClock } from '../../engine/market-clock'
import { formatCountdown } from '../../engine/time-format'
import type { ChartSettings } from '../../state/chart-settings'
import { CountdownPrimitive, padToWidth } from '../countdown-primitive'

import { fontFamilyOf } from './styles'

const COUNTDOWN_GRACE = 5
const COUNTDOWN_PAD = 5

const untilNextSecond = (): number => 1005 - (marketClock.now() % 1000)

type CountdownScene = {
	last: Bar | undefined
	step: number
	digits: number
	settings: ChartSettings
	colors: ChartColors | undefined
}

const candleColor = (bar: Bar, { colors, settings }: CountdownScene): string =>
	(bar.close >= bar.open ? colors?.bodyUp : colors?.bodyDown) ??
	rgbaToCss(settings.canvas.levelColor)

export class CountdownClock {
	readonly primitive = new CountdownPrimitive()
	private timer: number | undefined

	private readonly read: () => CountdownScene

	constructor(read: () => CountdownScene) {
		this.read = read
	}

	sync(): void {
		window.clearTimeout(this.timer)
		this.timer = undefined
		const scene = this.read()
		if (!scene.settings.scales.countdown) {
			this.primitive.set(undefined)
			return
		}
		this.tick(scene)
		this.timer = window.setTimeout(() => this.sync(), untilNextSecond())
	}

	dispose(): void {
		window.clearTimeout(this.timer)
	}

	private tick(scene: CountdownScene): void {
		const { last, step, digits, settings } = scene
		if (!last || !(step > 1)) {
			this.primitive.set(undefined)
			return
		}
		const remaining = Math.min((last.end ?? last.time + step) - marketClock.now() / 1000, step)
		if (remaining < -COUNTDOWN_GRACE) {
			this.primitive.set(undefined)
			return
		}
		this.primitive.set({
			price: last.close,
			text: padToWidth(
				formatCountdown(Math.ceil(remaining)),
				groupedNumber(last.close, digits),
				`${String(settings.canvas.textSize)}px ${fontFamilyOf(settings)}`,
			),
			color: candleColor(last, scene),
			offset: settings.canvas.textSize + COUNTDOWN_PAD,
		})
	}
}

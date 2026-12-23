import { fadeRgba } from '../engine/colors'

export type EffectMode = 'demonstration' | 'magic' | undefined

type Faller = {
	x: number
	y: number
	vx: number
	vy: number
	born: number
	spin: number
	size: number
	glyph: string
}

const GLYPHS = ['🍑', '💩', '🍄', '🍇', '🥝', '🍉', '🍌', '💵', '🐙', '🍓', '🍒', '🦄', '⭐']
const DISC_RADIUS = 17
const GRAVITY = 0.0003
const BURST = 36
const SPREAD = 260
const MAX_FALLERS = 220
const MAX_LIFE_MS = 4500
const STROKE_LIFE_MS = 5000
const STROKE_FADE_MS = 1200
const STROKE_WIDTH = 4

type Stroke = { x: number; y: number; at: number }[]

export type EffectStyle = { pen: number; font: string }

const INK_SHARE = 0.9
const DISC_FILL = 0.35
const DISC_EDGE = 0.55

export class CursorEffects {
	private style: EffectStyle
	private strokes: Stroke[] = []
	private current: Stroke | undefined
	private readonly canvas = document.createElement('canvas')
	private readonly context: CanvasRenderingContext2D | null
	private fallers: Faller[] = []
	private pointer: { x: number; y: number } | undefined
	private mode: EffectMode
	private frame: number | undefined
	private readonly resize: ResizeObserver
	private readonly host: HTMLElement

	constructor(host: HTMLElement, style: EffectStyle) {
		this.host = host
		this.style = style
		this.context = this.canvas.getContext('2d')
		Object.assign(this.canvas.style, {
			position: 'absolute',
			inset: '0',
			width: '100%',
			height: '100%',
			pointerEvents: 'none',
			zIndex: '5',
		})
		host.append(this.canvas)
		this.resize = new ResizeObserver(() => this.fit())
		this.resize.observe(host)
		this.fit()
		host.addEventListener('pointermove', this.move)
		host.addEventListener('pointerleave', this.leave)
		host.addEventListener('pointerdown', this.press, true)
		window.addEventListener('pointerup', this.release)
	}

	setStyle(style: EffectStyle): void {
		this.style = style
	}

	setMode(mode: EffectMode): void {
		this.mode = mode
		this.fallers = []
		this.strokes = []
		this.current = undefined
		this.clear()
		if (mode !== undefined) this.schedule()
	}

	dispose(): void {
		this.resize.disconnect()
		this.host.removeEventListener('pointermove', this.move)
		this.host.removeEventListener('pointerleave', this.leave)
		this.host.removeEventListener('pointerdown', this.press, true)
		window.removeEventListener('pointerup', this.release)
		if (this.frame !== undefined) cancelAnimationFrame(this.frame)
		this.canvas.remove()
	}

	private fit(): void {
		const ratio = window.devicePixelRatio || 1
		this.canvas.width = Math.max(1, Math.round(this.host.clientWidth * ratio))
		this.canvas.height = Math.max(1, Math.round(this.host.clientHeight * ratio))
		this.context?.setTransform(ratio, 0, 0, ratio, 0, 0)
		if (this.mode !== undefined) this.schedule()
	}

	private positionOf(event: PointerEvent): { x: number; y: number } {
		const rect = this.host.getBoundingClientRect()
		return { x: event.clientX - rect.left, y: event.clientY - rect.top }
	}

	private readonly move = (event: PointerEvent): void => {
		if (this.mode !== 'demonstration') return
		this.pointer = this.positionOf(event)
		if (this.current && (event.buttons & 1) !== 0) {
			this.current.push({ ...this.pointer, at: performance.now() })
		}
		this.schedule()
	}

	private readonly leave = (): void => {
		this.pointer = undefined
		this.schedule()
	}

	private readonly release = (): void => {
		this.current = undefined
	}

	private readonly press = (event: PointerEvent): void => {
		if (this.mode === 'demonstration' && event.button === 0) {
			const point = { ...this.positionOf(event), at: performance.now() }
			this.current = [point]
			this.strokes.push(this.current)
			this.schedule()
			return
		}
		if (this.mode !== 'magic') return
		const { x } = this.positionOf(event)
		const now = performance.now()
		for (let index = 0; index < BURST; index += 1) {
			this.fallers.push({
				x: x + (Math.random() + Math.random() - 1) * SPREAD,
				y: -20 - Math.random() * 260,
				vx: (Math.random() - 0.5) * 0.05,
				vy: 0.06 + Math.random() * 0.12,
				born: now,
				spin: (Math.random() - 0.5) * 0.004,
				size: 18 + Math.random() * 12,
				glyph: GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? '⭐',
			})
		}
		if (this.fallers.length > MAX_FALLERS) {
			this.fallers.splice(0, this.fallers.length - MAX_FALLERS)
		}
		this.schedule()
	}

	private clear(): void {
		this.context?.clearRect(0, 0, this.host.clientWidth, this.host.clientHeight)
	}

	private schedule(): void {
		if (this.frame === undefined) this.frame = requestAnimationFrame(this.draw)
	}

	private readonly draw = (now: number): void => {
		this.frame = undefined
		const context = this.context
		if (!context || this.mode === undefined) return
		this.clear()
		if (this.mode === 'demonstration') {
			this.drawStrokes(context, now)
			this.drawDisc(context)
			if (this.strokes.length > 0) this.schedule()
			return
		}
		const height = this.host.clientHeight
		this.fallers = this.fallers.filter((item) => {
			const age = now - item.born
			return age < MAX_LIFE_MS && this.heightOf(item, age) < height + 40
		})
		for (const item of this.fallers) this.drawFaller(context, item, now - item.born)
		if (this.fallers.length > 0) this.schedule()
	}

	private heightOf(item: Faller, age: number): number {
		return item.y + item.vy * age + 0.5 * GRAVITY * age * age
	}

	private drawStrokes(context: CanvasRenderingContext2D, now: number): void {
		this.strokes = this.strokes.filter((stroke) => {
			const last = stroke.at(-1)
			return last !== undefined && now - last.at < STROKE_LIFE_MS
		})
		context.lineCap = 'round'
		context.lineJoin = 'round'
		context.lineWidth = STROKE_WIDTH
		for (const stroke of this.strokes) {
			for (let index = 1; index < stroke.length; index += 1) {
				const from = stroke[index - 1]
				const to = stroke[index]
				if (!from || !to) continue
				const age = now - to.at
				const alpha = Math.min(1, Math.max(0, (STROKE_LIFE_MS - age) / STROKE_FADE_MS))
				if (alpha <= 0) continue
				context.strokeStyle = fadeRgba(this.style.pen, alpha * INK_SHARE)
				context.beginPath()
				context.moveTo(from.x, from.y)
				context.lineTo(to.x, to.y)
				context.stroke()
			}
			const only = stroke.length === 1 ? stroke[0] : undefined
			if (only) {
				const alpha = Math.min(
					1,
					Math.max(0, (STROKE_LIFE_MS - (now - only.at)) / STROKE_FADE_MS),
				)
				context.fillStyle = fadeRgba(this.style.pen, alpha * INK_SHARE)
				context.beginPath()
				context.arc(only.x, only.y, STROKE_WIDTH / 2, 0, Math.PI * 2)
				context.fill()
			}
		}
	}

	private drawDisc(context: CanvasRenderingContext2D): void {
		const pointer = this.pointer
		if (!pointer) return
		context.beginPath()
		context.arc(pointer.x, pointer.y, DISC_RADIUS, 0, Math.PI * 2)
		context.fillStyle = fadeRgba(this.style.pen, DISC_FILL)
		context.fill()
		context.strokeStyle = fadeRgba(this.style.pen, DISC_EDGE)
		context.lineWidth = 1
		context.stroke()
	}

	private drawFaller(context: CanvasRenderingContext2D, item: Faller, age: number): void {
		context.save()
		context.translate(item.x + item.vx * age, this.heightOf(item, age))
		context.rotate(item.spin * age)
		context.font = `${String(item.size)}px ${this.style.font}`
		context.textAlign = 'center'
		context.textBaseline = 'middle'
		context.fillText(item.glyph, 0, 0)
		context.restore()
	}
}

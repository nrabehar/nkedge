export type EffectMode = 'demonstration' | 'magic' | undefined

type Particle = {
	x: number
	y: number
	vx: number
	vy: number
	born: number
	life: number
	size: number
	hue: number
}

const TRAIL_MS = 450
const SPARK_MS = 700
const MAX_PARTICLES = 160

export class CursorEffects {
	private readonly canvas = document.createElement('canvas')
	private readonly context: CanvasRenderingContext2D | null
	private particles: Particle[] = []
	private trail: { x: number; y: number; at: number }[] = []
	private pointer: { x: number; y: number } | undefined
	private mode: EffectMode
	private frame: number | undefined
	private readonly resize: ResizeObserver

	private readonly host: HTMLElement

	constructor(host: HTMLElement) {
		this.host = host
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
	}

	setMode(mode: EffectMode): void {
		this.mode = mode
		this.particles = []
		this.trail = []
		if (mode === undefined) this.clear()
		else this.schedule()
	}

	dispose(): void {
		this.resize.disconnect()
		this.host.removeEventListener('pointermove', this.move)
		this.host.removeEventListener('pointerleave', this.leave)
		if (this.frame !== undefined) cancelAnimationFrame(this.frame)
		this.canvas.remove()
	}

	private fit(): void {
		const ratio = window.devicePixelRatio || 1
		this.canvas.width = Math.max(1, Math.round(this.host.clientWidth * ratio))
		this.canvas.height = Math.max(1, Math.round(this.host.clientHeight * ratio))
		this.context?.setTransform(ratio, 0, 0, ratio, 0, 0)
	}

	private readonly move = (event: PointerEvent): void => {
		if (this.mode === undefined) return
		const rect = this.host.getBoundingClientRect()
		const x = event.clientX - rect.left
		const y = event.clientY - rect.top
		const now = performance.now()
		this.pointer = { x, y }
		if (this.mode === 'demonstration') {
			this.trail.push({ x, y, at: now })
		} else {
			for (let index = 0; index < 2; index += 1) {
				this.particles.push({
					x,
					y,
					vx: (Math.random() - 0.5) * 1.6,
					vy: (Math.random() - 0.5) * 1.6 - 0.3,
					born: now,
					life: SPARK_MS * (0.6 + Math.random() * 0.6),
					size: 2 + Math.random() * 4,
					hue: Math.floor(Math.random() * 360),
				})
			}
			if (this.particles.length > MAX_PARTICLES) {
				this.particles.splice(0, this.particles.length - MAX_PARTICLES)
			}
		}
		this.schedule()
	}

	private readonly leave = (): void => {
		this.pointer = undefined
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
		this.trail = this.trail.filter((point) => now - point.at < TRAIL_MS)
		this.particles = this.particles.filter((particle) => now - particle.born < particle.life)
		if (this.mode === 'demonstration') this.drawLaser(context, now)
		else this.drawSparks(context, now)
		if (this.trail.length > 0 || this.particles.length > 0) this.schedule()
	}

	private drawLaser(context: CanvasRenderingContext2D, now: number): void {
		for (const point of this.trail) {
			const age = 1 - (now - point.at) / TRAIL_MS
			context.beginPath()
			context.fillStyle = `rgba(255, 40, 40, ${String(age * 0.35)})`
			context.arc(point.x, point.y, 4 + age * 5, 0, Math.PI * 2)
			context.fill()
		}
		const pointer = this.pointer
		if (!pointer) return
		const glow = context.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 16)
		glow.addColorStop(0, 'rgba(255, 60, 60, 0.9)')
		glow.addColorStop(1, 'rgba(255, 60, 60, 0)')
		context.fillStyle = glow
		context.beginPath()
		context.arc(pointer.x, pointer.y, 16, 0, Math.PI * 2)
		context.fill()
		context.fillStyle = '#ff2828'
		context.beginPath()
		context.arc(pointer.x, pointer.y, 4, 0, Math.PI * 2)
		context.fill()
	}

	private drawSparks(context: CanvasRenderingContext2D, now: number): void {
		for (const particle of this.particles) {
			const age = (now - particle.born) / particle.life
			const x = particle.x + particle.vx * (now - particle.born) * 0.06
			const y = particle.y + particle.vy * (now - particle.born) * 0.06
			context.save()
			context.translate(x, y)
			context.rotate(age * 3)
			context.fillStyle = `hsla(${String(particle.hue)}, 95%, 65%, ${String(1 - age)})`
			const size = particle.size * (1 - age * 0.5)
			context.beginPath()
			for (let point = 0; point < 8; point += 1) {
				const radius = point % 2 === 0 ? size : size * 0.4
				const angle = (point * Math.PI) / 4
				context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
			}
			context.closePath()
			context.fill()
			context.restore()
		}
	}
}

export class FrameScheduler {
	private frame: number | undefined

	private readonly run: () => void

	constructor(run: () => void) {
		this.run = run
	}

	request(): void {
		if (this.frame !== undefined) return
		this.frame = requestAnimationFrame(() => {
			this.frame = undefined
			this.run()
		})
	}

	cancel(): void {
		if (this.frame !== undefined) cancelAnimationFrame(this.frame)
	}
}

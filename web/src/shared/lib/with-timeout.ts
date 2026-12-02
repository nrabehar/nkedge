export const withTimeout = (task: Promise<unknown>, milliseconds: number): Promise<unknown> =>
	Promise.race([task, new Promise((resolve) => setTimeout(resolve, milliseconds))])

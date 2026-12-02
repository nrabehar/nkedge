export const hideBootSplash = () => {
	const splash = document.getElementById('boot')
	if (!splash) return

	requestAnimationFrame(() => {
		requestAnimationFrame(() => {
			splash.addEventListener('transitionend', () => splash.remove(), { once: true })
			splash.setAttribute('data-leaving', '')
		})
	})
}

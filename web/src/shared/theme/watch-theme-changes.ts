export const watchThemeChanges = (onChange: () => void) => {
	const observer = new MutationObserver(onChange)
	observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
	return () => observer.disconnect()
}

;(() => {
	let theme = 'dark'
	try {
		const stored = localStorage.getItem('nkedge-theme')
		if (stored === 'light' || stored === 'dark' || stored === 'system') theme = stored
	} catch {}
	const dark =
		theme === 'dark' ||
		(theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
	document.documentElement.classList.toggle('dark', dark)
})()

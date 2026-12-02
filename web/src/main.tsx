import '@/styles/globals.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '@/shared/i18n/instance'
import { App } from '@/app/app'
import { hideBootSplash } from '@/app/boot-splash'

const container = document.getElementById('root')

if (!container) {
	throw new Error('Root element not found')
}

createRoot(container).render(
	<StrictMode>
		<App />
	</StrictMode>,
)

hideBootSplash()

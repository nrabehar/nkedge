import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '')
	const usePolling = env.VITE_DEV_USE_POLLING === 'true'

	return {
		plugins: [
			tanstackRouter({
				target: 'react',
				autoCodeSplitting: true,
				routesDirectory: './src/routes',
				generatedRouteTree: './src/routeTree.gen.ts',
				routeFileIgnorePrefix: '-',
			}),
			react(),
			tailwindcss(),
		],
		resolve: {
			tsconfigPaths: true,
			alias: {
				'@nkedge/icons': fileURLToPath(
					new URL('../packages/icons/src/index.ts', import.meta.url),
				),
				'@nkedge/script': fileURLToPath(
					new URL('../packages/script/src/index.ts', import.meta.url),
				),
			},
		},
		test: {
			environment: 'node',
			include: ['src/**/*.test.ts'],
		},
		server: {
			host: true,
			port: 5173,
			strictPort: true,
			fs: { allow: ['..'] },
			watch: usePolling ? { usePolling: true, interval: 300 } : undefined,
			proxy: {
				'/api': {
					target: env.VITE_DEV_API_PROXY_TARGET ?? 'http://localhost:3000',
					changeOrigin: true,
					rewrite: (path) => path.replace(/^\/api/, ''),
				},
			},
		},
		preview: {
			host: true,
			port: 4173,
		},
		build: {
			target: 'es2023',
			sourcemap: false,
		},
	}
})

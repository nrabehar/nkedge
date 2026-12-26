module.exports = {
	forbidden: [
		{
			name: 'no-runtime-cycle',
			severity: 'error',
			from: {},
			to: {
				circular: true,
				viaOnly: { dependencyTypesNot: ['type-only'] },
			},
		},
		{
			name: 'feature-to-feature-through-index',
			severity: 'error',
			from: { path: '^src/features/([^/]+)/' },
			to: {
				path: '^src/features/[^/]+/',
				pathNot: ['^src/features/$1/', '^src/features/[^/]+/index\\.ts$'],
			},
		},
		{
			name: 'app-to-feature-through-index',
			severity: 'error',
			from: { path: '^src/', pathNot: '^src/features/' },
			to: {
				path: '^src/features/[^/]+/',
				pathNot: '^src/features/[^/]+/index\\.ts$',
			},
		},
		{
			name: 'shared-stays-generic',
			severity: 'error',
			from: { path: '^src/shared/' },
			to: { path: '^src/(features|app|routes)/' },
		},
		{
			name: 'features-ignore-app-and-routes',
			severity: 'error',
			from: { path: '^src/features/' },
			to: { path: '^src/(app|routes)/' },
		},
		{
			name: 'no-unresolvable',
			severity: 'error',
			from: {},
			to: { couldNotResolve: true },
		},
	],
	options: {
		doNotFollow: { path: 'node_modules' },
		exclude: { path: '^src/routeTree\\.gen\\.ts$' },
		tsPreCompilationDeps: true,
		tsConfig: { fileName: 'tsconfig.app.json' },
		enhancedResolveOptions: {
			exportsFields: ['exports'],
			conditionNames: ['import', 'require', 'node', 'default', 'types'],
			extensions: ['.ts', '.tsx', '.js', '.mjs', '.json'],
		},
	},
}

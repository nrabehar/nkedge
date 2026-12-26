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
      name: 'unit-to-unit-through-index',
      severity: 'error',
      from: { path: '^src/(modules|core)/([^/]+)/' },
      to: {
        path: '^src/(modules|core)/[^/]+/',
        pathNot: ['^src/$1/$2/', '^src/(modules|core)/[^/]+/index\\.ts$'],
      },
    },
    {
      name: 'entry-to-unit-through-index',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/(modules|core)/' },
      to: {
        path: '^src/(modules|core)/[^/]+/',
        pathNot: '^src/(modules|core)/[^/]+/index\\.ts$',
      },
    },
    {
      name: 'core-ignores-modules',
      severity: 'error',
      from: { path: '^src/core/' },
      to: { path: '^src/modules/' },
    },
    {
      name: 'common-stays-generic',
      severity: 'error',
      from: { path: '^src/common/' },
      to: { path: '^src/(modules|core)/' },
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
    exclude: { path: '^src/generated/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.js', '.mjs', '.json'],
    },
  },
};

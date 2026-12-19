const spfxProfile = require('@microsoft/eslint-config-spfx/lib/flat-profiles/react');

module.exports = [
  {
    ignores: [
      'preview/**',
      'scripts/**',
      'node_modules/**',
      'lib/**',
      'lib-commonjs/**',
      'lib-esm/**',
      'dist/**',
      'release/**',
      'temp/**',
      'jest-output/**',
      'sharepoint/**',
      'copilot/**'
    ]
  },
  ...spfxProfile,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: __dirname,
        project: './tsconfig.json'
      }
    }
  }
];

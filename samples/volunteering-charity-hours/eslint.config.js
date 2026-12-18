const spfxProfile = require('@microsoft/eslint-config-spfx/lib/flat-profiles/react');

const NON_TEST_SOURCE = ['src/**/*.ts', 'src/**/*.tsx'];
const TEST_FILES = ['**/*.test.ts', '**/*.test.tsx', '**/testing/**', '**/*.testing.ts', '**/*.testing.tsx'];
const TEST_HOOK_MESSAGE =
  'Test-only code must never be imported by shipped code. Use the service interface from createService instead.';

module.exports = [
  ...spfxProfile,
  // The visual-review harness is dev-only, built by esbuild and outside the shipped TypeScript program.
  { ignores: ['ux-review/**'] },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: __dirname,
        project: './tsconfig.json'
      }
    }
  },
  {
    // Demo data and logic must be deterministic: the only source of "now" is the injected Clock (clock.ts).
    files: NON_TEST_SOURCE,
    ignores: [...TEST_FILES, 'src/domain/clock.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Demo data must be deterministic. Do not use Math.random.' },
        { object: 'Date', property: 'now', message: 'Use the injected Clock instead of Date.now.' }
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'Use the injected Clock instead of new Date().'
        }
      ]
    }
  },
  {
    // Production code may not import test-only helpers or the stale-capacity fixture.
    files: NON_TEST_SOURCE,
    ignores: TEST_FILES,
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/*.testing', '**/*.testing.ts', '**/testing/**'], message: TEST_HOOK_MESSAGE }] }
      ]
    }
  },
  {
    // The concrete mock is wired in one place only, so components depend on the interface.
    files: NON_TEST_SOURCE,
    ignores: [...TEST_FILES, 'src/domain/createService.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/*.testing', '**/*.testing.ts', '**/testing/**'], message: TEST_HOOK_MESSAGE },
            {
              group: ['**/MockGiveTimeService', '**/MockGiveTimeService.ts'],
              message: 'Depend on IGiveTimeService; only createService.ts constructs the mock.'
            }
          ]
        }
      ]
    }
  }
];

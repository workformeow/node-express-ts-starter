// @ts-check
import eslint from '@eslint/js'
import prettier from 'eslint-config-prettier'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import importPlugin from 'eslint-plugin-import-x'
import n from 'eslint-plugin-n'
import unusedImports from 'eslint-plugin-unused-imports'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import { defineConfig } from 'eslint/config'

// ── Layer rules (AGENTS.md §2): what each layer may not import ─────────────────

const NO_EXPRESS = {
  name: 'express',
  message: 'Keep Express in *.controller.ts / *.routes.ts.',
}
const NO_HTTP_STATUS = {
  name: '@/shared/consts',
  importNames: ['HttpStatus'],
  message: 'Business logic must not pick HTTP status codes. Throw a domain error instead.',
}
// Closes the back door around NO_HTTP_STATUS: '@/shared/consts/http-status.const'
const NO_CONSTS_DEEP = {
  group: ['@/shared/consts/*'],
  message: 'Import consts from the @/shared/consts barrel.',
}
const NO_HTTP = {
  group: ['@/core/http', '@/core/http/*'],
  message: 'HTTP plumbing belongs in *.routes.ts.',
}
// Add your DB driver/ORM here when a project adopts one.
const NO_DB = {
  group: ['@/core/database', '@/core/database/*', 'node:sqlite'],
  allowTypeImports: true, // services may name Transaction / TransactionRunner, never the connection
  message: 'Only *.repository.ts talks to the DB; others may `import type` Transaction types.',
}
// Calls inside a module go one way: routes → controller → service → domain / repository
const NO_REPOSITORY = {
  group: ['./*.repository'],
  message: 'Only the service and index.ts reach the repository.',
}
const NO_DOMAIN = {
  group: ['./*.domain'],
  message: 'Only the service calls the domain.',
}
const NO_CALLERS = {
  group: ['./*.controller', './*.routes'],
  message: 'A lower layer never calls back up to the HTTP side.',
}
const NO_SERVICE = {
  group: ['./*.service'],
  message: 'A repository never calls back up to the service.',
}
const NO_MODULE_INTERNALS = {
  group: ['@/modules/*/*'],
  message: 'Import another module via its public API (@/modules/<name>).',
}

// ── Direction rules (AGENTS.md §2): app → modules → core → shared ─────────────

const NO_APP = {
  group: ['@/app', '@/routes', '@/tables', '@/main'],
  message: 'Only the app composes modules; nothing imports it back (e2e tests excepted).',
}
const NO_MODULES = {
  group: ['@/modules', '@/modules/*'],
  message: 'core and shared know no module. A module rule belongs in its module (ARCHITECTURE §2).',
}
const NO_CORE = {
  group: ['@/core', '@/core/*'],
  message: 'shared is pure building blocks: it imports only shared.',
}

// ── Pure module files: allow-list written as "ban all, then un-ban" ────────────

const DOMAIN_ONLY = {
  group: [
    // no bare '@/core' here: gitignore-style can't un-ban a file under a banned folder
    ...['@/core/*', '!@/core/error'],
    ...['@/modules', '@/modules/*'],
    ...['./*', '!./*.model', '!./*.type', '!./*.const'],
    ...['express', 'node:*'],
  ],
  message: 'Domain is pure: import only ./<m>.model, .type, .const, @/core/error and @/shared.',
}
const MODEL_ONLY = {
  group: ['@/core', '@/core/*', '@/modules', '@/modules/*', './*', 'express', 'node:*'],
  message: 'A model is the table and its type: import only @/shared.',
}
const EVENTS_ONLY = {
  group: [
    ...['@/core', '@/core/*', '@/modules', '@/modules/*'],
    ...['./*', '!./*.model'],
    ...['express', 'node:*'],
  ],
  message: 'Events declare names and payloads: import only ./<m>.model and @/shared.',
}
// Matches the written path, so `@/` aliases pass (import/no-relative-parent-imports
// judges the resolved path and flags them too)
const NO_PARENT_RELATIVE = {
  group: ['../*'],
  message: 'Use the `@/` alias instead of `../`.',
}
const NO_TESTING = {
  group: ['@/core/testing', '@/core/testing/*'],
  message: 'Test helpers are for *.test.ts only.',
}
const ALWAYS_BANNED = [NO_MODULE_INTERNALS, NO_PARENT_RELATIVE]
// Production code also may not reach test helpers; *.test.ts gets ALWAYS_BANNED only
const PROD_BANNED = [...ALWAYS_BANNED, NO_TESTING]

// typescript-eslint's version, because the core rule has no `allowTypeImports`
const RESTRICTED_IMPORTS = '@typescript-eslint/no-restricted-imports'

/**
 * (files, base, bans) → a config that bans base + bans in those files.
 * A later restricted-imports config replaces the earlier one instead of merging,
 * so every config repeats its base.
 * @param {string[]} files
 * @param {Record<string, unknown>[]} base
 * @param {Record<string, unknown>[]} bans
 * @returns {import('eslint').Linter.Config}
 */
const banImports = (files, base, bans) => ({
  files,
  rules: {
    [RESTRICTED_IMPORTS]: [
      'error',
      {
        paths: bans.filter((ban) => 'name' in ban),
        patterns: [...base, ...bans.filter((ban) => 'group' in ban)],
      },
    ],
  },
})

/**
 * Production files: (['src/core/**'], NO_MODULES) → PROD_BANNED + NO_MODULES.
 * @param {string[]} files
 * @param {...Record<string, unknown>} bans
 */
const restrictImports = (files, ...bans) => banImports(files, PROD_BANNED, bans)

/**
 * Test files: may reach @/core/testing, so the base is ALWAYS_BANNED.
 * @param {string[]} files
 * @param {...Record<string, unknown>} bans
 */
const restrictTestImports = (files, ...bans) => banImports(files, ALWAYS_BANNED, bans)

/**
 * Module files: (files, NO_DB) → PROD_BANNED + NO_APP + NO_DB, so no layer forgets NO_APP.
 * @param {string[]} files
 * @param {...Record<string, unknown>} bans
 */
const restrictModuleImports = (files, ...bans) => restrictImports(files, NO_APP, ...bans)

const BUSINESS = [NO_HTTP_STATUS, NO_CONSTS_DEEP] // no layer below the controller picks a status

const TESTS = ['**/*.test.ts']

export default defineConfig(
  { ignores: ['node_modules/**', 'dist/**', 'coverage/**', 'eslint.config.mjs'] },

  {
    files: ['src/**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      prettier, // last: turns off rules that fight Prettier
    ],
    languageOptions: {
      globals: globals.node,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { import: importPlugin, 'unused-imports': unusedImports, n },
    // Without these, import/no-cycle can't resolve `@/` or extensionless imports and skips
    // `.ts` files (import-x reads only `.js` by default), so it silently does nothing
    settings: {
      ...importPlugin.flatConfigs.typescript.settings,
      'import-x/resolver-next': [createTypeScriptImportResolver()],
    },
    rules: {
      // Correctness
      eqeqeq: 'error',
      curly: ['error', 'multi-line'],
      'no-eval': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: true },
      ],
      '@typescript-eslint/no-non-null-assertion': 'warn',
      '@typescript-eslint/no-unnecessary-condition': 'warn',
      '@typescript-eslint/promise-function-async': 'warn',
      '@typescript-eslint/require-await': 'off',
      complexity: ['warn', { max: 15 }],

      // Node — node:sqlite still flagged experimental by the plugin, but works on Node 26
      'n/no-deprecated-api': 'error',
      'n/no-extraneous-import': 'error',
      'n/no-unsupported-features/node-builtins': [
        'error',
        { version: '>=26', ignores: ['sqlite'] },
      ],

      // Logging & env — use the winston logger and the validated `env` (core/config)
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-process-env': 'warn',

      // Imports
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      'import/consistent-type-specifier-style': ['error', 'prefer-top-level'],
      'import/no-duplicates': 'error',
      'import/no-cycle': 'error', // modules may import each other, but only one way
      'import/order': [
        'error',
        {
          groups: [['builtin', 'external'], 'internal', ['parent', 'sibling', 'index'], 'type'],
          pathGroups: [{ pattern: '@/**', group: 'internal', position: 'after' }],
          pathGroupsExcludedImportTypes: ['builtin'],
          alphabetize: { order: 'asc', caseInsensitive: true },
          'newlines-between': 'never',
        },
      ],
      '@typescript-eslint/no-unused-vars': 'off', // handled by unused-imports (auto-fixable)
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'warn',
        { varsIgnorePattern: '^_', argsIgnorePattern: '^_' },
      ],
      'no-restricted-imports': 'off',
      [RESTRICTED_IMPORTS]: ['error', { patterns: PROD_BANNED }],
    },
  },

  // Directions (AGENTS.md §2)
  restrictImports(['src/shared/**/*.ts'], NO_CORE, NO_MODULES, NO_APP),
  restrictImports(['src/core/**/*.ts'], NO_MODULES, NO_APP),
  restrictModuleImports(['src/modules/**/*.ts']),

  // Module layers (AGENTS.md §2), top to bottom
  restrictModuleImports(
    ['src/modules/**/*.{controller,routes,schema}.ts'],
    NO_DB,
    NO_REPOSITORY,
    NO_DOMAIN
  ),
  restrictModuleImports(
    ['src/modules/**/*.{service,type}.ts'],
    ...BUSINESS,
    NO_EXPRESS,
    NO_HTTP,
    NO_DB,
    NO_CALLERS
  ),
  restrictModuleImports(
    ['src/modules/**/*.repository.ts'],
    ...BUSINESS,
    NO_EXPRESS,
    NO_HTTP,
    NO_CALLERS,
    NO_SERVICE,
    NO_DOMAIN
  ),
  restrictModuleImports(['src/modules/**/*.domain.ts'], ...BUSINESS, DOMAIN_ONLY),
  restrictModuleImports(['src/modules/**/*.model.ts'], MODEL_ONLY),
  restrictModuleImports(['src/modules/**/*.events.ts'], EVENTS_ONLY),

  // A repository queries on the open transaction: connectionFor(db).prepare(…), never db.prepare(…)
  {
    files: ['src/modules/**/*.repository.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.property.name=/^(prepare|exec)$/]:not([callee.object.callee.name='connectionFor'])",
          message: 'Query through connectionFor(db), or the call runs outside an open transaction.',
        },
      ],
    },
  },

  // env.ts loads env and logs before the logger exists
  {
    files: ['src/core/config/env.ts'],
    rules: { 'no-console': 'off', 'no-process-env': 'off' },
  },

  {
    files: TESTS,
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-console': 'off',
    },
  },

  // Last, so they win: tests may import @/core/testing, and module tests @/app (e2e),
  // but core and shared tests still keep their direction
  restrictTestImports(TESTS),
  restrictTestImports(['src/shared/**/*.test.ts'], NO_CORE, NO_MODULES, NO_APP),
  restrictTestImports(['src/core/**/*.test.ts'], NO_MODULES, NO_APP)
)

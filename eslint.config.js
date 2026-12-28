// @ts-check
const { defineConfig } = require('eslint/config');
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const prettierConfig = require('eslint-config-prettier');
const crgoldenAngular = require('@crgolden/modules/eslint-angular');
const sonar = require('./eslint-sonar.config.cjs');
const sourceFiles = require('./source-files.json');

const IGNORED_FOLDERS = ['.angular/', 'coverage/', 'dist/', 'out-tsc/'];

const SPEC_FILES = ['**/*.spec.ts'];

const TEMPLATE_FILES = ['**/*.html'];

const TYPESCRIPT_FILES = ['**/*.ts'];

const APPLICATION_RULES = {
  '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'app', style: 'camelCase' }],
  '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],
  '@typescript-eslint/unbound-method': ['error', { ignoreStatic: true }],
  '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
  'no-inline-comments': 'error',
  'crgolden/no-component-data-fetch': 'error',
  'crgolden/no-component-navigation': [
    'error',
    { exemptMethods: ['search', 'changeSort', 'changePageSize'] },
  ],
};

const SPEC_RULES = {
  '@typescript-eslint/no-unsafe-member-access': 'off',
  '@typescript-eslint/no-unsafe-call': 'off',
  '@typescript-eslint/no-unsafe-assignment': 'off',
  '@typescript-eslint/no-unsafe-argument': 'off',
  '@typescript-eslint/unbound-method': 'off',
  '@typescript-eslint/require-await': 'off',
  '@typescript-eslint/dot-notation': [
    'error',
    { allowPrivateClassPropertyAccess: true, allowProtectedClassPropertyAccess: true },
  ],
};

const TEMPLATE_RULES = {
  'crgolden/no-click-navigation': 'error',
};

module.exports = defineConfig(
  {
    ignores: IGNORED_FOLDERS,
  },
  {
    files: sourceFiles.application,
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommendedTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
      ...angular.configs.tsRecommended,
      prettierConfig,
    ],
    processor: angular.createProcessor(),
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: __dirname,
      },
    },
    rules: APPLICATION_RULES,
  },
  {
    files: SPEC_FILES,
    rules: SPEC_RULES,
  },
  {
    files: TEMPLATE_FILES,
    extends: [
      ...angular.configs.templateRecommended,
      ...angular.configs.templateAccessibility,
    ],
    plugins: { crgolden: crgoldenAngular },
    rules: TEMPLATE_RULES,
  },
  {
    files: TYPESCRIPT_FILES,
    plugins: { crgolden: crgoldenAngular },
  },
  ...sonar,
);

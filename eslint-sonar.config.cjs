const tseslint = require('typescript-eslint');

const interop = (module) => module.default ?? module;
const sonarjs = interop(require('eslint-plugin-sonarjs'));
const unicorn = interop(require('eslint-plugin-unicorn'));
const importX = interop(require('eslint-plugin-import-x'));
const angular = interop(require('@angular-eslint/eslint-plugin'));
const { blocks } = require('./eslint-sonar.rules.json');

const PLUGIN_NAMESPACES = { importX: 'import-x', typescriptEslint: '@typescript-eslint', angular: '@angular-eslint' };
const TYPED_PROJECTS = ['*.ts', '*.mts', '*.cts'];

const javascriptPlugins = { sonarjs, unicorn, [PLUGIN_NAMESPACES.importX]: importX, [PLUGIN_NAMESPACES.typescriptEslint]: tseslint.plugin };
const typescriptPlugins = { ...javascriptPlugins, [PLUGIN_NAMESPACES.angular]: angular };
const typescriptParserOptions = { projectService: { allowDefaultProject: TYPED_PROJECTS }, tsconfigRootDir: __dirname };

module.exports = blocks.map((block) => ({
  files: block.files,
  ignores: block.ignores,
  languageOptions: block.javascript
    ? { parser: tseslint.parser }
    : { parser: tseslint.parser, parserOptions: typescriptParserOptions },
  plugins: block.javascript ? javascriptPlugins : typescriptPlugins,
  rules: block.rules,
}));

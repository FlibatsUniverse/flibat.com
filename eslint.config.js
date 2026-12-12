import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import pluginAstro from 'eslint-plugin-astro';
import onlyWarn from 'eslint-plugin-only-warn';
import prettierPlugin from 'eslint-plugin-prettier/recommended';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import pluginSvelte from 'eslint-plugin-svelte';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** @type {import("eslint").Linter.Config[]} */
export default [
	js.configs.recommended,
	eslintConfigPrettier,
	prettierPlugin,
	...tseslint.configs.recommended,
	...pluginAstro.configs.recommended,
	...pluginSvelte.configs.recommended,
	{
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		plugins: { 'simple-import-sort': simpleImportSort, onlyWarn },
		rules: {
			'simple-import-sort/imports': 'error',
			'simple-import-sort/exports': 'error',
		},
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts'],
		languageOptions: { parserOptions: { parser: tseslint.parser } },
	},
	{
		files: ['**/*.astro'],
		rules: { 'prettier/prettier': 'off' },
	},
	{ ignores: ['dist/**', '.astro/**'] },
];

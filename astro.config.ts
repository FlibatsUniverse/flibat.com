import { fileURLToPath } from 'node:url';

import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import svelte from '@astrojs/svelte';
import { defineConfig } from 'astro/config';

import { LINKS } from './src/data/links';
import { markdownExtras } from './src/lib/markdown';

export default defineConfig({
	site: 'https://www.flibat.com',
	output: 'static',
	trailingSlash: 'never',
	build: { format: 'file' },
	// /merch/view is the shell server.ts serves for products newer than the build.
	integrations: [svelte(), mdx(), sitemap({ filter: (page) => !page.endsWith('/merch/view') })],
	server: { port: 5150, host: true },
	devToolbar: { enabled: false },
	// MDX picks these up too. GitHub Flavored Markdown is on by default.
	markdown: { shikiConfig: { theme: 'css-variables' }, processor: satteri({ hastPlugins: [markdownExtras] }) },
	redirects: LINKS,
	vite: {
		resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
		build: { sourcemap: true },
	},
});

---
name: flibat.com
description: Copilot agent for adding, changing and documenting pages on flibat.com, the official website of FlibatsUniverse.
---

# flibat.com Agent

This agent works on flibat.com, a static Astro site with Svelte islands, served at `www.flibat.com`.

## Core Architecture

- **Framework**: Astro on Bun with `output: 'static'`, Svelte 5 for interactive parts
- **Layout**: pages in `src/pages`, shared parts in `src/components`, content in `src/data` and `src/content`
- **Design**: the Aerolith tokens in `src/styles/tokens.css`, Inter, Remix Icon
- **Serving**: `server.ts`, an Elysia app as in Aerolith, serves `dist`, the store API and the short links in production

## Agent Capabilities

- Add or change a page, a component or a section of the home page
- Add a project to `src/data/projects.ts` or a short link to `src/data/links.ts`
- Write FAQ answers and keep legal pages in `src/content` up to date
- Keep `README.md` and `.rules` in step with code changes

## Rules

- Follow `.rules` and `.github/copilot-instructions.md`
- No AI generated comments, tabs for code, spaces for YAML, JSON and Markdown
- Run `bun prepr` and `bun run ci` before finishing
- Do not commit or push unless told to

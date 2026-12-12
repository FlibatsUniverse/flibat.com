Your purpose is to help build **flibat.com**, the official website of FlibatsUniverse, served at `www.flibat.com`. It is a static Astro site that introduces Aerolith (`app.flibat.com`) and lists every project we make.

## Coding Standards

- **No AI-generated comments or notes**: Do not add comments, annotations, or explanatory notes to code or files. Code should be clean and self-documenting. Use doc comments only where they document behavior.
- **Match existing code style**: Write code in the same style as the human-authored code already in the repository. Only deviate if a measurably better pattern can be justified.
- **Tabs, not spaces**: TypeScript, Astro, Svelte and CSS use tabs. YAML, JSON and Markdown use two spaces.
- **No heading comments** like `=== Helper methods ===`.
- **Remix Icon only**: through `src/components/Icons/Icon.astro`, never Heroicons, Lucide or Font Awesome.
- **Tokens only**: colors, fonts and radii come from `src/styles/tokens.css`, shared with Aerolith.

## Core Technology Stack

- **Astro** with `output: 'static'` and **Bun**.
- **Svelte 5** islands only where a page needs to react, such as the projects search and the theme toggle.
- Scoped CSS in each component, built on the Aerolith tokens.
- `server.ts` is an Elysia app, as in Aerolith. It serves `dist` in production, the store API under `/api/store` and the short links in `src/data/links.ts` as redirects.

## Project Structure

- `src/pages/` pages, `src/layouts/` the page shell, `src/components/` shared parts.
- `src/data/` projects and short links. `src/content/` FAQ answers and legal pages in Markdown.
- `src/styles/` the tokens and base styles.

## Security

- No accounts, cookies, analytics or trackers, and never call external services from the browser.
- Sign-in belongs in Aerolith and public endpoints belong in Monolith, never here.

## Commands

- `bun dev` runs the site at http://localhost:5150.
- `bun prepr` runs lint and typecheck. `bun run ci` runs lint, typecheck and a production build.

## Git

- Use Conventional Commits for commit messages and pull request titles.
- Do not commit or push unless told to in a message.

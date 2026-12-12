# flibat.com

[![Build](https://img.shields.io/github/actions/workflow/status/FlibatsUniverse/flibat.com/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=FF8AB6&label=Build&labelColor=101018)](https://github.com/FlibatsUniverse/flibat.com/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-AGPL--3.0-FF8AB6?style=for-the-badge&logo=astro&logoColor=FF8AB6&labelColor=101018)](LICENSE)
[![Discord](https://img.shields.io/badge/Discord-Join-FF8AB6?style=for-the-badge&logo=discord&logoColor=FF8AB6&labelColor=101018)](https://discord.com/invite/XszKXdqaZP)

The official website of FlibatsUniverse, served at [www.flibat.com](https://www.flibat.com). It introduces Aerolith, the everything app at [app.flibat.com](https://app.flibat.com), and lists every project we make.

## Features

- Home, projects, FAQ, contact and legal pages, all static
- Astro pages with Svelte only where the page needs to react
- The same colors, fonts and logo as Aerolith, in light and dark themes
- Short links such as `/discord`, `/github` and `/app`
- No analytics, trackers or cookies

## Instructions

#### Prerequisites

- [Git](https://git-scm.com/downloads)
- [Bun](https://bun.sh)

#### Steps

1. Clone the repo
   - `git clone https://github.com/FlibatsUniverse/flibat.com.git && cd flibat.com`
2. Install the dependencies
   - `bun install`
3. Run the site
   - `bun dev`
4. Open [http://localhost:5150](http://localhost:5150)

Other scripts:

- `bun prepr` runs lint and typecheck
- `bun run ci` runs lint, typecheck and a production build, as CI does
- `bun run format` runs Prettier
- `bun run build` builds into `dist/` and `bun start` serves it

## Editing content

| What                  | Where                                                     |
| --------------------- | --------------------------------------------------------- |
| Projects              | `src/data/projects.ts`                                    |
| Short links           | `src/data/links.ts`                                       |
| FAQ answers           | `src/content/faq/*.mdx`                                   |
| Legal pages           | `src/content/legal/*.mdx`                                 |
| Job listings          | `src/content/careers/*.mdx`                               |
| Components for MDX    | `src/components/mdx/` (such as `<Callout>` and `<Steps>`) |
| Merch                 | Managed in Fourthwall and read live by `src/lib/store/`   |
| Colors, fonts, radius | `src/styles/tokens.css`                                   |

All written content is MDX, so a page can use our components alongside Markdown.

## License

flibat.com is licensed under the [GNU Affero General Public License v3.0](LICENSE). If you publish a changed version, including running it as a website, you must share your source under the same license.

The Flibat's Universe name, logo and branding are not covered by this license.

## Credits

flibat.com is led by [Kuraa](https://github.com/ItzFlibat).

The flickering grid background is ported from [Magic UI](https://magicui.design), MIT License, Copyright (c) Magic UI.

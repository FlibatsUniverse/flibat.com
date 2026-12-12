# Contributing to flibat.com

## Branches and pull requests

main is the stable branch and is what www.flibat.com serves. Create feature branches from main and target main. Never force-push main. Every pull request runs the CI workflow, which lints, typechecks and builds the site.

## Conventional Commits

Use Conventional Commits for new commits and pull request titles:

```text
feat(projects): add a filter for archived projects
fix(nav): keep the menu on one line on small phones
docs(readme): describe the content folders
ci(deps): pin action versions
```

Format: type(optional-scope): description. Types include feat, fix, docs, style, refactor, perf, test, build, ci, chore and revert. Use ! or a BREAKING CHANGE: footer for breaking changes. Squash titles must follow this format. History-preserving merge commits keep their original messages.

## Layout

Pages are in `src/pages`, shared parts in `src/components` and `src/layouts`, and content in `src/data` and `src/content`. `server.ts` serves the built site in production.

## Code

Follow .rules for style, content and security. Keep pages static, and never add analytics, trackers or third-party embeds. Sign-in and account features belong in [Aerolith](https://github.com/FlibatsUniverse/Aerolith), and public endpoints belong in [Monolith](https://github.com/FlibatsUniverse/Monolith).

## Validation

Run `bun prepr` and `bun run ci`. For visual changes, run `bun dev` and check the pages you changed in both light and dark themes, on a wide window and a phone-sized one.

## License

By contributing, you agree that your changes are licensed under the AGPL-3.0, like the rest of the site.

## AI assistance

Disclose the tool and scope of AI assistance. Human contributors must review and understand submitted changes. Keep issues and pull request descriptions concise and relevant.

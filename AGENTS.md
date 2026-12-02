# AGENTS.md — bilibili-toy

> **Repo**: <https://github.com/imba97/bilibili-toy>
> Typed SDK for the Bilibili Toy platform creator APIs. Zero runtime deps.

## Scope

This repo is a **single-package TypeScript library**. It used to live as
`packages/bilibili-toy` inside the [bilibili-toy-starter](https://github.com/imba97/bilibili-toy-starter)
monorepo, but has since been split out so it can be installed from npm
independently of any Toy application.

## Hard rules for AI agents

- **Keep the repo a single package.** No `packages/*` or `workspace:*` deps.
  `pnpm-workspace.yaml` holds pnpm install settings for this package.
- **Run `pnpm check` before committing.** It runs ESLint and TypeScript.
- **`pnpm build` is the release build.** obuild emits `dist/index.mjs` and
  `dist/index.d.mts`, then copies the official SDK declaration to `dist/types/`.
  Rebuild after editing SDK sources so downstream Toy apps can use the changes.
- **Release flow**: `bumpp` (commit + tag + push) triggers GitHub Actions
  (`.github/workflows/release.yaml`), which runs `pnpm test`, `pnpm build`,
  and `pnpm publish --access public --no-git-checks`.
- **Pure TS, zero runtime deps.** Don't add runtime dependencies. The whole
  point of this SDK is to be a thin, typed wrapper over `window.toy`.
- **Don't create `toy.yaml`.** This repo has nothing to do with publishing
  to the Bilibili Toy platform — that's the starter repo's job.

## Useful commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Rebuild with obuild when SDK files change |
| `pnpm build` | Build the library and declarations |
| `pnpm run pack` | Alias for the library build |
| `pnpm test` | Run Vitest across `tests/` |
| `pnpm test:watch` | Run Vitest in watch mode |
| `pnpm check` | Check formatting, lint and types |
| `pnpm fmt` | Apply ESLint fixes |
| `pnpm staged` | Apply ESLint fixes to staged files through nano-staged |
| `pnpm release` | Bump the version, commit, tag and push with bumpp |

## Editing rules

- Edit `src/<file>.ts` to change the SDK behavior.
- Edit `src/types/toy-sdk.d.ts` only when the official Toy SDK gains new
  ambient declarations; the build copies this into `dist/types/`.
- Do **not** edit anything under `dist/` — it's a build artifact.
- Run standalone TypeScript scripts with `esno`.
- Use `eslint.config.ts` for formatting and lint rules. ESLint skips the
  vendored Toy declaration so the copy stays byte-for-byte identical.
- Tests live under `tests/` mirroring `src/`. Do not put `.test.ts` files
  inside `src/` — the publish filter is just `["dist"]`, so tests can't
  leak into the published tarball, but keeping them separate keeps the
  source tree tidy.

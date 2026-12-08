# Cohort-Generic — Plant 1 & 2 inventory control dashboard

A static dashboard (Vite + React + TypeScript) for stores managers and material planners of
Plant 1 (`HZL_DEMO_01`) and Plant 2 (`HZL_DEMO_02`), scope SAP material types `ZSPR` and `ZSPN`.
It is built only from the files under `public/data/` (documented by `public/data/SCHEMA.md` and
`public/data/manifest.json`, published by the Data seat). `public/data/` is never edited by hand.

Live site (GitHub Pages): https://mhdyaseensidhik.github.io/Cohort-Generic/

## Commands

| Task | Command |
| --- | --- |
| Install | `npm install` (`npm ci` once a lockfile is committed) |
| Dev server | `npm run dev` |
| Type-check | `npm run typecheck` |
| Tests | `npm test` |
| Production build | `npm run build` → `dist/` |
| Preview the build | `npm run preview` → http://localhost:4173/Cohort-Generic/ |
| Docker | `docker compose up --build` → http://localhost:4173/Cohort-Generic/ |

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_BASE` | `/Cohort-Generic/` | Base path the site is served under (GitHub Pages project site). |
| `PORT` | `4173` | Host port for docker compose. |

Copy `.env.example` to `.env` to override. No secrets are used or needed.

## Layout

- `src/` application code; `src/styles/tokens.css` is the only place colours, sizes and spacing are defined.
- `public/data/` published data (read-only for the dashboard).
- `docs/` data profile, dashboard plan and design notes.

## Publishing

Pages is published from the `gh-pages` branch containing only the contents of `dist/`
(repository Settings → Pages → Deploy from a branch → `gh-pages` / root).

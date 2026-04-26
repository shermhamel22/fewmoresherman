# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

- **`artifacts/painting-site`** — Elite Painting Solutions marketing site (React + Vite, served at `/`).
  - Build outputs SEO-prerendered HTML for every route (services, areas, blog, etc.) plus `sitemap.xml` via `scripts/postbuild.mjs`.
  - JSON-LD (Organization + LocalBusiness + WebSite) is baked into the static `index.html`; per-route Service / FAQ / Article / Breadcrumb JSON-LD is injected at prerender time.
  - Production canonical host is `https://elitepaintingsolutions.com` (override with `VITE_SITE_URL` at build time).
- **`artifacts/api-server`** — shared Express API at `/api`.
- **`artifacts/mockup-sandbox`** — internal design canvas.

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/painting-site run build` — build the marketing site (vite + post-build SEO)
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## SEO

- Static `index.html` ships full meta tags (canonical, robots, OG, Twitter, theme) and a JSON-LD `@graph` with Organization, LocalBusiness/Painter, and WebSite entities.
- `scripts/postbuild.mjs` runs after `vite build`:
  - generates `dist/public/sitemap.xml` from the route list
  - copies `robots.txt`
  - prerenders an `index.html` per route with route-specific `<title>`, `<meta description>`, canonical, OG/Twitter tags, and per-page JSON-LD (Service, FAQPage, Article, BreadcrumbList) injected before `</head>`
- Runtime `<SEO />` component still keeps the head in sync during client-side navigation.
- To change the production hostname used in canonical URLs, sitemap, and JSON-LD, set `VITE_SITE_URL` before building (e.g. `VITE_SITE_URL=https://your-domain.com pnpm --filter @workspace/painting-site run build`).

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

# Changelog

Dated record of work on AlphaBrief during the 2026 Bittensor Global Hackathon (Nov 27, 2026 to Jan 12, 2027). Newest first.

## 2026-12-02: Session 01, scaffold, CI and disclosure

First commit. Nothing existed before today.

- **Monorepo:** pnpm workspace with `apps/web` (Next.js 15 App Router, TypeScript strict, Tailwind CSS 4, ESLint), `services/chain` (FastAPI, `GET /health`) and `supabase/` (CLI config, empty `migrations/`).
- **UI base:** shadcn/ui on Base UI. The "paper and ink" design system is ported into the styling layer: tokens, element rules and component classes in `apps/web/src/styles/`, mapped onto Tailwind and shadcn names in `globals.css`. Layout shell with the AlphaBrief header, a theme toggle, a placeholder home page and a footer that names the four subnets.
- **Subnet module stubs:** `apps/web/src/lib/subnets/{registry,chutes,desearch,sn13,hippius}.ts` with typed functions that throw `NotImplementedError` until their sessions fill them in. `SUBNETS` already lists SN64, SN22, SN13 and SN75 with their roles.
- **Env:** `apps/web/.env.example` and `services/chain/.env.example` list every variable. `.gitignore` excludes all `.env*` files except the examples.
- **CI:** GitHub Actions runs lint, typecheck and Vitest for the web app, and ruff and pytest for the chain service.
- **Hygiene:** `DISCLOSURE.md`, MIT `LICENSE`, placeholder `README.md`, and `docs/integrations.md` with one empty section per data source.

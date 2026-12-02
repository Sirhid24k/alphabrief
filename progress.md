# AlphaBrief — Progress Tracker

> Claude: read this after CLAUDE.md at the start of every session; update it at the end of every session (see "End-of-session protocol" in CLAUDE.md).
> Status legend: ⬜ not started · 🔄 in progress · ✅ done · 🟡 done with gaps (see notes) · ❌ blocked

**Track:** Build with Bittensor Subnets · **Hackathon deadline:** Jan 12, 2027 (time TBC) · **Internal v1:** Dec 19 · **Final update:** Jan 9–10
**Live URL:** _tbd_ · **Repo:** https://github.com/Sirhid24k/alphabrief · **Demo video:** _tbd_ · **Pitch deck:** _tbd_ · **HackQuest page:** _tbd_

---

## Session log
| # | Date | Session | Keys & credits needed | Status | Commit | Notes / blockers |
|---|---|---|---|---|---|---|
| 00 | Dec 2 | Day 0 — accounts & keys (manual, see START-HERE.md) | All (create accounts; top up later) | 🔄 | – | GitHub account confirmed (`Sirhid24k`). The other accounts and keys are Sirhid's to confirm; Session 01 needed none of them. |
| 01 | Dec 2 (planned Dec 3) | Scaffold, CI, disclosure | GitHub | ✅ | `6c14ba1` | All 8 tasks done; pushed to the public repo; CI green (web + chain). See "Session 01 notes". |
| 02 | Dec 4 | Supabase schema + Taostats ingestion | Supabase, Taostats | ⬜ | | |
| 03 | Dec 5 | FastAPI chain service (bittensor SDK, Finney read-only) | none | ⬜ | | |
| 04 | Dec 6 | Subnet explorer UI + metrics | – | ⬜ | | |
| 05 | Dec 7 | **SN64 Chutes** LLM layer + subnet registry | Chutes ($10) | ⬜ | | |
| 06 | Dec 8 | **SN22 Desearch** evidence layer + GitHub activity | Desearch ($5 free) | ⬜ | | |
| 07 | Dec 9 | **SN13 Data Universe** social momentum | Macrocosmos ($5 free) | ⬜ | | |
| 08 | Dec 10 | **SN75 Hippius** receipts archive | Hippius (~$5) | ⬜ | | |
| 09 | Dec 11 | Due-diligence agent + traction score | – | ⬜ | | |
| 10 | Dec 12 | Report UI: streaming, receipts panel, share/OG | – | ⬜ | | |
| 11 | Dec 13 | Compare + Ask | – | ⬜ | | |
| 12 | Dec 14 | Auth, watchlists, Telegram alerts | Telegram bot token | ⬜ | | |
| 13 | Dec 15 | /stats, /advantage, testnet stake (stretch), SN1 Apex (stretch) | test TAO (free) | ⬜ | | |
| 14 | Dec 16 | Evals, degradation, security, budget guard | – | ⬜ | | |
| 15 | Dec 17 | README, docs, production deploy | Vercel, Render | ⬜ | | |
| 16 | Dec 18 | Demo video script + GTM pitch deck | – | ⬜ | | |
| 17 | Dec 19 | HackQuest submission + launch | – | ⬜ | | |
| – | Dec 20 → Jan 8 | Growth loop (daily: 1 fix, 1 public brief, refresh stats) | top-ups if needed | ⬜ | | |
| 18 | Jan 9 | Final refresh + resubmit | – | ⬜ | | |

---

## Subnet integration tracker (bonus: 2→+3, 3→+6, 4→+8, 5→+10)
| Subnet | Client module | Used in report flow | Visible in UI (Receipts panel) | Degrades gracefully | In demo video | In README table | Counts? |
|---|---|---|---|---|---|---|---|
| SN64 Chutes | ⬜ `lib/subnets/chutes.ts` (typed stub) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| SN22 Desearch | ⬜ `lib/subnets/desearch.ts` (typed stub) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| SN13 Data Universe | ⬜ `lib/subnets/sn13.ts` (typed stub) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| SN75 Hippius | ⬜ `lib/subnets/hippius.ts` (typed stub) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| SN1 Apex (stretch) | ⬜ `lib/subnets/apex.ts` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |

**Current distinct subnets shipped:** 0 → bonus +0 (Session 01 only added stubs that throw `NotImplementedError`; a stub is not an integration)

---

## Submission requirements tracker
| Requirement | Session | Status | Link / location |
|---|---|---|---|
| Public GitHub repo (MIT) | 01 | ✅ | https://github.com/Sirhid24k/alphabrief (public, MIT `LICENSE`) |
| DISCLOSURE.md + dated CHANGELOG | 01 → every session | ✅ | `DISCLOSURE.md`, `docs/CHANGELOG.md` (first entry 2026-12-02) |
| Setup instructions (README quickstart) | 15 | ⬜ | |
| Technical documentation (architecture, integrations, scoring) | 15 | ⬜ | |
| Working prototype (live URL) | 15 | ⬜ | |
| Demo video / walkthrough | 16 | ⬜ | |
| Pitch deck / GTM summary (PDF) | 16 | ⬜ | |
| HackQuest project description + form | 17 | ⬜ | |
| Community-vote launch posts | 17 → Jan 9 | ⬜ | |
| Final refresh of stats/video | 18 | ⬜ | |

---

## Track 3 self-assessment (update after sessions 10, 14, 17, 18)
| Criterion | Weight | Evidence so far | Self-score |
|---|---|---|---|
| Product relevance & utility | 20 | | /20 |
| Effective use of subnets | 20 | | /20 |
| Creativity & innovation | 15 | | /15 |
| Technical execution & reliability | 15 | | /15 |
| Design & UX | 10 | | /10 |
| Competitive advantage | 10 | | /10 |
| Growth & commercialization | 10 | | /10 |
| Bonus (subnets) | +10 | | /10 |
| **Total** | 110 | | **/110** |

---

## Cost tracker (USD)
| Date | Provider | Amount | Purpose | Running total |
|---|---|---|---|---|
| Dec 2 | – | 0 | Session 01: no paid calls, no credits bought | 0 |

## Usage tracker (for /stats, pitch and community vote)
| Date | Briefs generated | Unique users | Watchlists | Telegram subs | Notes |
|---|---|---|---|---|---|
| | | | | | |

## Open decisions / follow-ups
- [ ] Confirm deadline time, edit-after-submit, community-vote timing on HackQuest (before Dec 10)
- [ ] Decide on SN1 Apex 5th integration (Session 13) — only if it does a distinct job
- [ ] Sirhid: confirm Day 0 accounts and keys (row 00), then set it ✅
- [ ] Session 04: port the rest of the design system's motion as React components when a page first needs them (count-up, sequence demos, hash scramble, meter, magnetic buttons, arrow-key tabs, toast, nav sheet and mega menu). Their CSS is already in `apps/web/src/styles/components.css`.
- [ ] Session 04: build the header nav once real destinations exist; add the one primary action to the header.
- [ ] Session 14: the layout has two inline scripts (the `js` class, next-themes). A CSP needs a nonce or hashes for them.
- [ ] Session 15: set `metadataBase` in `apps/web/src/app/layout.tsx` once the production URL is known.

## Session 01 notes (Dec 2)
**Verified locally:** `pnpm -r lint`, `pnpm -r typecheck`, `pnpm -r test` (16 tests) and `pnpm build` pass; `ruff check` and `pytest` (1 test) pass in `services/chain`; `uvicorn app.main:app` answers `GET /health` with `{"ok": true}`. Layout checked in a real browser at 390 × 844, 768 × 1024, 1440 × 900 and at 960 / 961, in light and dark; no horizontal scroll at any size.

**CI:** green on `95a39f2`, both jobs: https://github.com/Sirhid24k/alphabrief/actions/runs/46933266397. GitHub started no run for `6c14ba1`, the push that created the repo; `95a39f2` is the same code plus a tracker edit, so that run covers the whole scaffold.

**Versions installed (checked on Dec 2):** Next.js 15.5.29 (pinned to 15 per CLAUDE.md; 16.5 is now `latest` on npm), React 19.1, Tailwind CSS 4, shadcn CLI 4.23 on Base UI (`base-nova` style), zod 4, Vitest 5, pnpm 12.4, Node 22, Python 3.12, FastAPI 0.165. The Supabase CLI now writes `supabase/config.jsonc`, not `config.toml`.

**Design system (`/product-designer` skill), where things live:**
- Tokens `apps/web/src/styles/tokens.css`, element rules `styles/base.css`, component classes `styles/components.css`, Tailwind and shadcn mapping `src/app/globals.css`.
- `--signal` (green) means **verified** and nothing else. `--cat-1..4` are the four subnets in registry order (Chutes, Desearch, Data Universe, Hippius), used only as dots and data lanes.
- shadcn names that differ from the tokens: `bg-muted` / `bg-accent` are surfaces (`--bg-2`), `text-muted-foreground` is the token `--muted`, `bg-primary` is the token `--accent`.
- `rounded-sm … rounded-3xl` map to the container scale 12 / 14 / 18 / 20 / 24 / 28. Breakpoints `tab:` (601px) and `desk:` (961px) match the system's two layout lines.

**Where the skill won over the prompt (tie-break rule):**
- "Dark-mode-first" became the skill's switch: dark is the base theme, a light OS gets the light theme, and the header toggle forces either.
- The footer line "Not financial advice · Built on Bittensor: Chutes SN64 · …" is split across the footer: the four subnets sit under a "Built on Bittensor" label with their roles, and the legal line carries "Not financial advice". All the required words are there.

**Named exceptions to the skill:** the footer wordmark is capped at 262px, not 270px ("AlphaBrief" overhangs the column by 15px at 270); the footer subnet grid runs 4 across, then 2 × 2, not 5 then 3.

**Other decisions:**
- `DISCLOSURE.md` says the project started **Dec 2, 2026**, the real date of the first commit, not the Dec 3 in the session prompt.
- Local branch renamed `master` → `main` (no commits existed) to match GitHub's default and the CI trigger.
- `.gitignore` keeps the private planning files ignored, as Sirhid asked, and now also ignores `.env*` (except `.env.example`), build output, virtualenvs and `.claude/`.
- `SUBNETS` in `registry.ts` has `key, name, netuid, role, job`. `docsUrl` is left for Session 05, which verifies each URL first.
- Tests use `httpx2` in the chain service: Starlette deprecated `httpx` for its test client.

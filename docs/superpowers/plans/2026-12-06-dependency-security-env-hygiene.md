# Dependency Security + Env Hygiene Implementation Plan (`fll_website`)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Evaluate all dependencies for security vulnerabilities, update every outdated dependency to latest (staged + verified), and add a safe `.env.example`, using **Bun**.

**Architecture:** Next.js 14.0.4 App Router app (`logistics_suite`, MUI + Radix). No test suite. Staged to latest: (1) semver-safe + security patch, verify, (2) majors in small batches, verify each, (3) re-scan. **Package manager: Bun** (`bun install` / `bun update` / `bun.lock`).

**Tech Stack:** Bun 1.4.4, Next.js (→16.x), React (→19.x), TypeScript (→7.x), Tailwind (→4.x), MUI. `fll_website` has no database of its own; server actions call the `freight-Genie-c4` HTTP API at `FREIGHT_API_URL` (optional `FREIGHT_API_KEY` / `x-freight-api-key`).

**Spec:** conversation approval; short design in prior message. Approach B (staged to latest). Package manager **Bun**. `.env.example` (names + safe placeholders only).

## Global Constraints

- **Package manager: Bun.** `bun install`, `bun update`, `bun update --latest`, `bunx`. Lockfile `bun.lock`. The pre-existing **untracked `bun.lock`** is used; do **not** read/edit/delete committed `pnpm-lock.yaml`; do not assume which PM CI uses — **flag** ambiguity in summary. No other package manager.
- **Staged + verified.** After each stage run `bun run build` (`next build`), `bunx tsc --noEmit`, `bun run lint`, then proceed. **No test suite exists; do not invent tests; verification = build + typecheck + lint + audit.** Stop and report on any regression rather than forcing.
- **Security eval on Bun.** Bun 1.4.4 `bun pm audit` unknown; `bun pm scan` needs a scanner. Add scanner + `bunfig.toml` `[install.security]`; re-scan before/after. **Cannot claim 0 vulns** unless a real scan says so. Prior read-only counts (156 on pnpm-lock) are pnpm-lock-based, not guaranteed under `bun.lock`.
- **Known vuln-bearing packages to re-check** (from read-only recon on pnpm-lock): `next@14.0.4`, `axios`, `zod`, `postcss`, `@hookform/resolvers`, `@mapbox/node-pre-gyp`, `cross-spawn`, `form-data`, `tar`, `@babel/runtime`, `ajv`, `js-yaml`, `minimatch`, `glob`, `brace-expansion`, `nanoid`, `browserslist`, `flatted`, `picomatch`, `source-map-js`, `ws`, `follow-redirects`, `yaml`, `postcss-selector-parser`. Prefer real upgrades; use `overrides` (Bun supports `overrides`/`resolutions`) only for residuals, flagged.
- **No app-code rewrites** except the minimum needed to compile/lint after a major (e.g. Next 16 `next lint` removal, React 19, Tailwind 4, zod 4 API changes, MUI 9 props, TS strictness). Flag every such code change.
- **No reading real `.env`.** `.env.example` = variable names + safe placeholders + public/server notes. **No secrets copied.** Do not rename tracked `env copy` to `.env.example`; do not commit real secrets. `.env` stays gitignored.
- **Do not delete** tracked `env copy`, untracked `bun.lock`, committed `pnpm-lock.yaml`. Do **not** commit; leave changes for `git diff` review.
- **Keep `install@0.13.0` / `@prisma/client` decisions to user** (unused `@prisma/client`, unusual `install` package) — flag, don't silently remove.
- **`.env.example` location:** repo root `fll_website/.env.example`.

## Review Focus

Most likely to bite; each pinned by a verification step below:

1. **No test suite** — regressions hidden; `next build` + `tsc --noEmit` + `next lint` are the only gates → Tasks 2/4/6 run all three.
2. **Framework major stack-up** Next 14→16 + React 18→19 + Tailwind 3→4 + zod 3→4 + TS→7 in one repo → staged batches, verify between; Next 16 **removes `next lint`** → Task 5.
3. **Next 16 + React 19 type drift** (`@types/react-dom`, `@types/node`, removed/renamed props) → `tsc --noEmit` separate because `next build` may not typecheck → Tasks 2/4/6.
4. **Lockfile/PM ambiguity** (`pnpm-lock.yaml` + untracked `bun.lock`, no `packageManager`) → switching to Bun changes resolution & re-scan; **flag** which PM CI uses → Task 1.
5. **Secrets in tracked `env copy`** + real `.env` + `FREIGHT_API_KEY` server-only secret → never read/copy secrets; `.env.example` names only; flag `env copy` → Task 7 + Task 8.

---

## File Structure

Modified: `package.json`, `bun.lock`, `bunfig.toml` (new), lockfile(s) unchanged `pnpm-lock.yaml`, app source only minimal major-fix edits. Created: `.env.example`, `docs/superpowers/plans/2026-12-06-dependency-security-env-hygiene.md`. Untouched: `env copy`, `pnpm-lock.yaml`, `.env`. No app feature code changes.

---

### Task 1: Baseline + switch to Bun

**Files:** Modify `package.json` (+`packageManager`, `overrides` later); Create `bunfig.toml`; Modify `bun.lock`; untouched `pnpm-lock.yaml`.

- [ ] **Step 1:** `git -C fll_website --no-optional-locks status`; record branch/clean; `cp package.json /tmp/fll_website.package.json.bak`; `cp pnpm-lock.yaml /tmp/fll_website.pnpm-lock.yaml.bak`; `cp bun.lock /tmp/fll_website.bun.lock.bak`. No reading `.env`/`env copy`.
- [ ] **Step 2:** Add `"packageManager": "bun@1.4.4"` to `package.json`. (Call; correct me if you don't want it.)
- [ ] **Step 3:** `cd fll_website && bun install`. Expect Bun layout `node_modules`, `bun.lock` updated. **Flag** which PM CI/deploy uses; committed `pnpm-lock.yaml` left intact.
- [ ] **Step 4 (baseline verify):** `bun run build`, `bunx tsc --noEmit`, `bun run lint`. Record pre-change failures (no tests). Expected baseline on current pins: build ok; typecheck may fail (not `ignoreBuildErrors` here); lint may warn. Record as baseline.

### Task 2: Stage 1 — semver-safe + security patch

**Files:** `package.json`, `bun.lock`.

- [ ] **Step 1:** `bun update` (no `--latest`) — update to `wanted` within ranges; apply security patches. `bun update` rewrites ranges? (Bun `bun update` updates lockfile + ranges to latest matching; `--latest` needed for majors.) Record diff.
- [ ] **Step 2:** Re-run `bun run build`, `bunx tsc --noEmit`, `bun run lint`. Fix fallout minimally. Expected PASS (or report).
- [ ] **Step 3:** Confirm `next` patched ≥15.5.24/15.5.28 **(only if moved out of 14; `next@14.0.4` patched versions 14.2.x may not cover all criticals — Stage 2 required for `next`. Record.)**

### Task 3: Security scan (before majors)

**Files:** `bunfig.toml`; add devDep scanner (verify name).

- [ ] **Step 1:** Verify scanner package exists read-only: `bun pm view @socketsecurity/bun-security-scanner` (or check registry). **If name differs, use actual name; don't guess silently.**
- [ ] **Step 2:** `bun add -d @socketsecurity/bun-security-scanner`; append to `bunfig.toml`: `[install.security]\nscanner = "@socketsecurity/bun-security-scanner"`.
- [ ] **Step 3:** `bun pm scan`. **Record all advisories** (package, severity, CVE/GHSA, range, patched, path, direct/transitive). Save counts. **Cannot claim 0 unless scan says so.**

### Task 4: Stage 2 — majors, small batches, verify each

**Files:** `package.json`, `bun.lock`, minimal app edits.

Update to `latest` (`bun update --latest <pkgs>` or `bun add <pkg>@latest`). Verify `bun run build` + `bunx tsc --noEmit` + `bun run lint` **after each batch**. Batches (framework first):

- [ ] **Batch A — Framework/React/TS:** `next@latest`, `react@latest`, `react-dom@latest`, `@types/react@latest`, `@types/react-dom@latest`, `@types/node@latest`, `eslint-config-next@latest`, `typescript@latest`. Fix Next 14→16 / React 18→19 breakage. **Verify.**
- [ ] **Batch B — Styling:** `tailwindcss@latest`, `autoprefixer@latest`, `postcss@latest`, `tailwind-merge@latest`, `class-variance-authority`, `@tailwindcss/*` as needed; `tailwindcss-animate`→`tw-animate-css` per Tailwind 4. **Verify.** (Tailwind 4 big.)
- [ ] **Batch C — Forms/validation:** `@hookform/resolvers@latest`, `react-hook-form@latest`, `zod@latest`. zod 3→4 API changes. **Verify.**
- [ ] **Batch D — UI libs:** `@mui/*@latest`, `@emotion/*@latest`, Radix `@radix-ui/*@latest`, `lucide-react@latest`, `react-icons@latest`, `react-resizable-panels@latest`, `cmdk`/`usehooks-ts@latest`. **Verify.**
- [ ] **Batch E — Misc deps:** `axios@latest`, `@tanstack/react-query@latest`, `@mapbox/node-pre-gyp@latest`, `@prisma/client@latest` (flag unused), `@hookform/resolvers` (done), `install` (flag), `embla`, `clsx`, `react-phone-number-input`, `react-phone-input-2`, `react-whatsapp-chat-widget`, `@emotion/*`. `bun update --latest` sweep; then re-verify. **Verify.**
- [ ] **Batch F — Dev/tooling:** `eslint@latest`, `@types/*`, `autoprefixer`, `postcss`, `@mapbox/node-pre-gyp`, `install`. `eslint-config-next@16` flat-config. **Verify.**
- [ ] **Confirm `npm`-style `pnpm-lock.yaml` untouched.**

### Task 5: Next 16 lint adjustment

**Files:** `package.json`, `.eslintrc.json`→`eslint.config.*`, `bun.lock`.

- [ ] **Step 1:** Next 16 removes `next lint`. If `bun run lint` fails, change `lint` script to `eslint .`, add `eslint@latest`, migrate `.eslintrc.json` → flat `eslint.config.mjs` + `eslint-config-next@16`. **Flag** this is a tooling change. **Verify `bun run lint`.**

### Task 6: Re-scan + re-audit

- [ ] **Step 1:** `bun pm scan`. Record advisories. **Step 2:** If residuals, add Bun `overrides`/`resolutions` forcing patched versions; `bun install`; re-scan. **Flag every override.** **Step 3:** Full verify `bun run build`, `bunx tsc --noEmit`, `bun run lint`. Confirm `next` ≥15.5.24/15.5.28, `axios` ≥1.16/1.18/1.20, `zod` ≥4.6.6, `postcss` ≥8.5.x, `@hookform/resolvers` patched, transitive `tar`/`cross-spawn`/`form-data`/`minimatch`/`glob`/`brace-expansion`/`nanoid`/`ws` patched. **Cannot claim 0 unless scan says so.**

### Task 7: Create `.env.example`

**Files:** Create `fll_website/.env.example`. No reading `.env`/`env copy`. No secrets. 

- [ ] **Step 1:** Write `.env.example` (names + safe placeholders + comments; `NEXT_PUBLIC_` = browser-exposed non-secret; server-only flagged):

```dotenv
# Freight API (freight-Genie-c4)
FREIGHT_API_URL=
FREIGHT_API_KEY=

# Deploy/runtime (set by PM2 in ecosystem.config.js; not secrets)
NODE_ENV=production
PORT=5000
```

- `FREIGHT_API_URL` — required; **server-only**; base URL of the `freight-Genie-c4` HTTP API; no fallback; `fll_website` reads it in `lib/freight-api.ts`.
- `FREIGHT_API_KEY` — optional; **server-only secret**; sent as `x-freight-api-key` when set; never `NEXT_PUBLIC_`, never commit.
- `fll_website` no longer holds any database connection or datastore keys; all data access is via `FREIGHT_API_URL`.
- `NODE_ENV`/`PORT` — optional; PM2 sets `production`/`5000`.
- [ ] **Step 2:** Ensure `.env` gitignored; **`.env.example` committable; no secrets.** **Step 3:** **Flag** tracked `env copy` (+ real `.env`): review; do NOT rename/copy; recommend removing `env copy` from tracking + rotating any secrets it contains (user decision; not read).

### Task 8: Final verify + report

- [ ] `bun run build`, `bunx tsc --noEmit`, `bun run lint`, `bun pm scan`. **`git diff` review; no `.env` read; nothing committed; no `pnpm-lock.yaml`/`env copy`/`bun.lock` deleted.** Summarize: updated packages, remaining advisories, open questions (PM for CI; `env copy`; `@prisma/client` unused; `install` pkg; `NEXT_PUBLIC_*` secrets; hardcoded-secret check; `NEXT_PUBLIC_TERMII_*` n/a here).

## Self-Review

- Coverage: eval→T3/T6; update-all→T2/T4/T6; `.env.example`→T7; Bun→T1/T2/T4; no-secrets→constraints+T7; verify→T2/T4/T5/T6/T8. Gaps flagged (no tests; no scanner name verified offline; `next lint` removal; `next@14` criticals need major; `env copy`). 
- No TDD (maintenance; no tests exist; no fake tests). Commits not added; not committing unless asked. 
- Type consistency; proportional. Review Focus 5 lines → pinned verifications.

## Execution Handoff

Plan saved. **Review + choose execution.** (Two repos; independent; this repo independent of `freight-Genie-c4` plan.) Recommend **Subagent-driven** (fresh subagent per task + reviewer; staged verify; no tests; shared machine two repos). Or **Native**. 

"Does the plan capture what you want, and which approach should we use?"

# Remove every trace of Supabase + rewire `fll_website` to `freight-Genie-c4` API — Design

**Date:** 2026-12-06
**Scope:** two separate git repos in `/home/olawole-olawale-martins/Projects/fll`
- `fll_website/` — Next.js 14 (App Router), Bun, package `logistics_suite`
- `freight-Genie-c4/` — Next.js 16, Bun, Drizzle ORM + `pg`, better-auth, package `my-v0-project`
**Chosen approach:** user selected **A (scrub) + rewire features to `freight-Genie-c4` API + implement missing APIs in `freight-Genie-c4`.**

## Intent / why

Remove **every trace of Supabase** from both repos — no `@supabase/*` dependency, no `SUPABASE_*`/`NEXT_PUBLIC_SUPABASE_*` env keys, no `lib/supabase.ts`, no Supabase comments/docs/artifacts, no committed Supabase credentials — **while keeping `fll_website`'s currently-working features working.** `fll_website` today is Supabase-only; the way to drop Supabase without dropping features is to make `fll_website` stop talking to a database and instead call HTTP APIs exposed by `freight-Genie-c4`, which has its own Postgres (Drizzle). Where `freight-Genie-c4` lacks the API, implement it there.

This is a prerequisite hygiene/architecture change, not a feature change. No UI/UX redesign.

## Goals

1. `grep -ri supabase` over both repos (excluding `node_modules`, `.next`, `.git`, generated `*.tsbuildinfo`, lockfiles) returns nothing. Lockfiles regenerated with no `@supabase/*`. Generated artifacts (`.next`, `node_modules`, `tsconfig.tsbuildinfo`) rebuilt/reinstalled.
2. `fll_website` keeps: pickup-request submission, order tracking, reviews (submit + list), stations list, states+cities list.
3. `fll_website` has **no** database connection of its own; it calls `freight-Genie-c4` over HTTP. No `DATABASE_URL`/`SUPABASE_*` in `fll_website`.
4. `freight-Genie-c4` exposes the required HTTP `route.ts` endpoints, backed by Drizzle/`DATABASE_URL` (non-Supabase Postgres).
5. No Supabase traces in docs/comments/scratch files. Committed credential in `freight-Genie-c4/text` removed; credential rotated out-of-band.
6. Both repos still typecheck/lint/build (verify with `bun run lint`, `tsc`, `bun run build` per repo) — **no test suite exists in `fll_website`; `freight-Genie-c4` has none for these paths.**

## Non-goals

- Not migrating data out of the old Supabase project **in this change** (see "Data migration" — flagged, separate).
- Not rewriting `order_info_view`'s unknown original SQL; re-implementing equivalent output for `fll_website`.
- Not changing `fll_website` UI, `pickupRequestSchema`, `Review` type, or `OrderData` shape consumed by pages.
- Not removing the **unused `@prisma/client`** from `fll_website` (not a Supabase trace; separate cleanup).
- Not purging git history (not confirmed; separate destructive step).
- Not adding `fll_website`'s own auth; parity with current public server-action exposure.

## Anti-goals (what would make this a failure even if it compiles)

- "Supabase" string gone but a Supabase project still required at runtime (`DATABASE_URL` → `*.supabase.co`, or a feature silently disabled).
- Supabase features dropped despite the rewiring promise.
- A new committed secret; re-exposing the leaked `text` credential.
- "Trace removal" achieved by breaking the build or gutting `track`/`review`/`pickup`/`stations`/`states`.
- Hiding that `order_info_view`'s exact original columns are unknown.

## Constraints

- `freight-Genie-c4` `reviews` schema: `order_id` uuid **NOT NULL FK → `orders.id`**; `reviewer` enum `sender|receiver`; `reviewer_name`, `feedback` NOT NULL; `rating` numeric NOT NULL; `approved` boolean default false; `created_at`. Reviewed order must exist in `freight-Genie-c4.orders`.
- `freight-Genie-c4` `pickup_requests`: required `first_name,last_name,email,phone,address,receiver_address,order_description,estimated_weight,state_id,destination_state_id,nearest_station_id`; `state_id`/`destination_state_id` bigint → `states.id`; `nearest_station_id` uuid → `stations.id`; `status` default `pending`. `fll_website.pickupRequestSchema` already aligns (`state_id` number, `nearest_station_id` uuid).
- `freight-Genie-c4` `orders`: `order_type` **nullable**; no `customer_name`/`customer_phone` on `orders` (join `customers`: `first_name`,`last_name`,`phone`); origin/destination city/state via `stations → cities → states`; `destination_address` = `orders.receiver_address`; `order_number` text.
- `freight-Genie-c4` `stations.id` uuid; `states.id`/`cities.id` bigint. (`fll_website` `pickup-form` `State`/`Station` interfaces say `string` but `pickupRequestSchema` says number — pre-existing fll inconsistency; align to freight.)
- Server-to-server: `fll_website` server actions run server-side; `freight-Genie-c4` routes that read/write must not require a `fll_website` user session.
- `fll_website` `fetch` base URL from env. New `fll_website` env: `FREIGHT_API_URL`. (No Supabase keys.)
- Existing `freight-Genie-c4` HTTP `route.ts` pattern (`app/api/setup/check/route.ts`, `app/api/staff/route.ts`); existing server-action logic (`app/api/pickup-requests/actions.ts`, `app/api/stations/actions.ts`, `contexts/action.ts`) is reusable logic for new routes.

## Approaches considered

1. **Scrub-only (my earlier "A")**: remove Supabase SDK/env/code; drop or stub the four `fll_website` server-action modules. Zero traces, builds — but pickup/track/review/stations stop working. **Rejected by user.**
2. **Scrub + own Postgres (my earlier "B")**: rewire `fll_website` to `pg`/Drizzle/Prisma on its own `DATABASE_URL`. Zero traces + features work, but `fll_website` needs its own DB + migrations + recreated `order_info_view`, duplicating `freight-Genie-c4`. **Rejected by user.**
3. **Chosen — scrub + rewire `fll_website` → `freight-Genie-c4` HTTP API; implement missing `freight-Genie-c4` APIs.** Single data owner (`freight-Genie-c4`), `fll_website` becomes a pure UI calling an API, zero Supabase. Cost: cross-repo contract + (separate) data migration + new routes.

## What gets removed (every trace checklist)

**`fll_website`:**
- `@supabase/ssr` from `package.json`; `bun.lock` regenerated; `node_modules` reinstalled; `.next` cleared; `tsconfig.tsbuildinfo` regenerated.
- delete `lib/supabase.ts`.
- remove `createAdminClient`/`createClient` imports incl. **unused** import in `app/(website)/(routes)/(unprotected)/pickup-request/page.tsx`.
- env removed from `.env` + `.env.example`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`. (Only `lib/supabase.ts` reads any of them today.)
- scrub Supabase mentions in `docs/superpowers/plans/2026-12-06-dependency-security-env-hygiene.md` (and any `@supabase/ssr`, `SUPABASE_*`, "Supabase" service references).
- the 6 server actions rewired (below) no longer reference Supabase.

**`freight-Genie-c4`:**
- scrub comments: `app/api/routes/actions.ts` ("RPC/Supabase join"); `app/api/staff/actions.ts` ("Original: await supabase.auth.admin.getUserById"); `db/schema.ts` ("match legacy Supabase types"); `components/layout/notification.tsx` ("Initialize Supabase realtime subscription" + commented-out Supabase realtime block; `RealtimeChannel` only in comments).
- scrub `diff_report.md` references to `supabase/schema.sql` / `supabase/migrations/` (no `supabase/` dir exists; report is stale). (Report itself not deleted unless builder prefers; **my call:** scrub words, keep file.)
- **delete `text`** scratch file containing a committed Supabase pooler `postgres://…:…@…supabase.com` credential. **Rotate that database password**; confirm runtime `DATABASE_URL` is not a Supabase host. (Credential value not reproduced.)
- `tsconfig.tsbuildinfo` regenerated. No `@supabase/*` package. No `supabase/` directory.
- (independent incidental bug fixes folded in — **my call**, flagged below.)

**Separate / not in repo:** Supabase service itself; runtime env values; git history (not purged unless confirmed).

## `freight-Genie-c4` API contract (new HTTP `route.ts`s)

Shared shape: JSON `{ success: boolean, data?, error? }` mirroring existing server actions. Optional server-to-server auth **my call:** header `x-freight-api-key` checked against `process.env.FREIGHT_API_KEY` **only if that env is set** (no-op when unset → parity with current unauthenticated `createPickupRequest`); `fll_website` sends `FREIGHT_API_KEY` when configured. Public reads/writes preserved otherwise. (See open question.)

1. `POST /api/pickup-requests` — body = `fll_website` pickup fields. Insert `pickup_requests`. Return created row. Reuse `createPickupRequest`. **Fix incidental bug:** existing returns `{data, success}` (not the inserted row); return `pickup_request`. Validate required fields. (`fll_website.submitPickupRequest` returns `{success, data}`.)
2. `GET /api/stations` — `stations.findMany({ with: { state: { columns: { name: true } }, city: { columns: { name: true } } } })`. Same as existing `getStations`. fll `getStations` shape `{…station, state:{name}, city:{name}}`.
3. `GET /api/states` (a.k.a. states-and-cities) — `states.findMany({ with: { cities: true } })`. Same as existing `getStatesAndCities`. `{ states: [...] }`. fll `getStatesAndCities`.
4. `GET /api/orders/tracking/:orderNumber` — recreate `order_info_view` for `order_number`. Returns `OrderData`:
   - `order_id`, `order_number`, `customer_name` (`customers.first_name + last_name`), `customer_phone` (`customers.phone`), `receiver_name`, `receiver_phone`, `destination_address` (`orders.receiver_address`), `status`, `order_type` (`orders.order_type ?? ''`), `delivery_type`, `origin_state`, `origin_city`, `destination_state`, `destination_city` (station→city→state joins), `items[]` (`order_items`: `{quantity,weight,description,value}`), `tracking_info_history[]` (`order_tracking_info`, ordered ascending: `{id,created_at,info}`).
   - not found → `{ success:false }`. (fll `track` maps to `{success,data,error}`; `[num]/page` uses fields.) **Caveat:** exact `order_info_view` columns unknown; guaranteeing fll `OrderData`, not byte-parity with old Supabase view. **`tracking_info_history` must be non-empty** for fll `latestTracking`; consider seeding a default tracking row when an order has none (**my call**, flagged).
5. `POST /api/reviews` — body `{order_id, reviewer, reviewer_name, rating, feedback}`. Insert `reviews`. `approved` default false. `reviewer` ∈ `sender|receiver`. Return created row. fll `review`.
6. `GET /api/reviews` — query `order_id?`, `approved?`, `limit` (fll uses 5). `approved` filter honored **including `approved=false`** (fll currently `if(approved)` drops false — **fix incidental bug in rewire**). `ORDER BY created_at`. fll `getReviews`. fll `[num]` calls `order_id`. 

## `fll_website` changes

Rewire server actions to `fetch(\`${FREIGHT_API_URL}/api/...\`)`, no DB:
- `app/(website)/(routes)/(unprotected)/pickup-request/action.ts` `submitPickupRequest` → `POST /api/pickup-requests`. Keep signature `{success,data,error}`. `'use server'`.
- `app/actions/track.ts` `track` → `GET /api/orders/tracking/:orderNumber`. Keep `{success,data,error}`.
- `app/actions/review.ts` `review` → `POST /api/reviews`; `getReviews` → `GET /api/reviews`. Keep signatures; honor `approved=false`.
- `context/actions.ts` `getStations` → `GET /api/stations`; `getStatesAndCities` → `GET /api/states`. Keep `{success,…}`.
- remove `import { createAdminClient } from "@/lib/supabase"`, delete `lib/supabase.ts`, drop `@supabase/ssr`, scrub env + docs. Add `FREIGHT_API_URL` (+ optional `FREIGHT_API_KEY`) to `.env.example`. A shared `lib/freight-api.ts` fetch helper **my call**.

## `freight-Genie-c4` changes
- Add `route.ts`s above; reuse Drizzle `db`. Add `freight` API-key check helper (optional). Fix `createPickupRequest` return. Reuse existing server-action queries. No schema change strictly required **unless** `order_info_view` needs a real SQL view (see open question; default = query-time assembly, no new view). 
- Scrub Supabase comments + `diff_report.md`; delete `text`; ensure `DATABASE_URL` not Supabase.
- Keep better-auth routes untouched.

## Data migration (flagged, separate hard-to-undo)
Removing Supabase-the-service requires `freight-Genie-c4`'s Postgres to contain `pickup_requests`, `reviews`, `stations`, `states`, `cities`, `orders`, `order_items`, `order_tracking_info`, `customers`. **Can't verify from repo whether `fll_website` and `freight-Genie-c4` currently share one Supabase DB.** If not, data must be migrated; reviewed orders' `order_id`s must match freight `orders.id`. Not in scope of code scrub; **do not run any destructive migration without confirmation.**

## Security
Committed `freight-Genie-c4/text` contained a live-looking Supabase pooler **username + password + host**. Delete file **and rotate the password.** Not repeating it. No Supabase keys read/copied; no secrets in docs.

## Known mismatches / open questions (ranked; flagged, not silently resolved)
1. **`order_info_view` exact columns unknown** (lives in Supabase DB, not repo). Implement to fll `OrderData`; verify against `track/[num]/page`. Can't guarantee 1:1 with old view.
2. **Shared-DB vs separate-DB** unknown; data migration may be required (above).
3. **Server-to-server auth**: currently fll used Supabase **service-role** (bypass RLS); freight uses better-auth on some routes, `createPickupRequest` unauthenticated. Chosen optional `FREIGHT_API_KEY`. Confirm acceptable; or make routes public.
4. **`freight-Genie-c4.orders.order_type` nullable** → `?? ''` (fll `.replace` would crash on null).
5. **`tracking_info_history` empty** → `latestTracking` undefined in fll; ensure non-empty or fll-guard. **My call** default-seed; confirm.
6. **`reviews`**: freight `approved` default false + `order_id` FK NOT NULL + `reviewer` enum + NOT NULL fields vs fll `Review` (no `approved`, `order_id` from tracked order). Confirm parity; `order_id` must be a freight order uuid.
7. **`getReviews` `if(approved)` bug** → fixed to honor `approved=false`. Confirm intended.
8. **`createPickupRequest` returns `data` not inserted row + `success` ordering** → fixed. Confirm no consumer relies.
9. **`pickup_requests` `estimated_weight` numeric** (drizzle returns string) vs fll number. Confirm.
10. **ID types**: `states.id`/`cities.id` number vs fll `State.id` string; `stations.id` uuid. Confirm; fll `pickupRequestSchema` uses number + uuid.
11. **`customer_name` source**: `customers.first_name + last_name`. Confirm formatting.
12. **`order_number` match**: `.eq('order_number', …).single()`. Confirm uniqueness.
13. **`FREIGHT_API_URL`** + optional key naming. Confirm.
14. **`order_info_view` as SQL view vs query assembly.** My call: query assembly, no schema change.
15. **Git history purge** not confirmed.
16. **`fll_website` unused `@prisma/client`** left (not supabase). Confirm ok.

## Builder calls (mine; correct me)
- Doc location; cross-repo contract.
- Optional `FREIGHT_API_KEY`; `FREIGHT_API_URL`.
- Scrub `diff_report.md` not delete; delete `text`.
- Query-time `OrderData` assembly; `order_type ?? ''`; default-seed tracking; `approved=false` honored; `created_at` order.
- `lib/freight-api.ts` helper; `{success,data,error}` shape preserved.
- Fold incidental bug fixes (#7,#8) into rewire; note separately.
- Keep `@prisma/client`; don't purge history; don't migrate data here.
- `order_type`/`destination_address`/`receiver_address` nullability handled with defaults at API layer, not fll.

## Size
**A project.** Two repos; one cross-repo API contract; ~6 rewires + ~6 new routes + scrub; verify builds. No tests exist → verify manually + add contract checks if desired. Order: scrub+remove supabase in `freight-Genie-c4` (+ its credential cleanup) → add routes + fixes → rewire `fll_website` + scrub → regenerate locks/artifacts → build/typecheck both → verify `grep -ri supabase` clean. Separate: data migration + credential rotation + history purge (each needs explicit confirmation).

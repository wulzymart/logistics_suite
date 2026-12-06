# Remove Supabase + Rewire `fll_website` → `freight-Genie-c4` API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove every trace of Supabase from both `fll_website` and `freight-Genie-c4`, while `fll_website`'s pickup / order-tracking / reviews / stations / states-cities features keep working via HTTP APIs on `freight-Genie-c4`, implementing missing `freight-Genie-c4` APIs.

**Architecture:** `fll_website` drops all DB/Supabase access and its 6 server actions `fetch` `freight-Genie-c4` HTTP `route.ts`s at `FREIGHT_API_URL`, optional `x-freight-api-key`. `freight-Genie-c4` keeps its Drizzle/Postgres `DATABASE_URL` (non-Supabase), gains `route.ts`s reusing existing queries, recreates `order_info_view` output at query time, and gets incidental bug fixes. Supabase SDK/env/comments/docs/scratch + a committed Supabase pooler credential are removed.

**Tech Stack:** TypeScript, Next.js 14 (`fll_website`, Bun), Next.js 16 + Drizzle ORM + `pg` + better-auth (`freight-Genie-c4`, Bun). Package manager Bun. `@supabase/*` removed. No test suite → verification via `tsc --noEmit`, `bun run lint`, `bun run build`, `grep -ri supabase`, `bun test` smoke for pure helpers, manual smoke against a scratch non-Supabase Postgres.

**Spec:** `fll_website/docs/superpowers/specs/2026-12-06-remove-supabase-design.md`

## Global Constraints

- Remove **every** trace of Supabase from both repos. After work, `grep -ri supabase` over both repos (excluding `node_modules`, `.next`, `.git`, generated `*.tsbuildinfo`, regenerated lockfiles) returns nothing. No `@supabase/*`. No `SUPABASE_*`/`NEXT_PUBLIC_SUPABASE_*`. No `lib/supabase.ts`. No `supabase/` dir. No Supabase comments/docs. No `fll_website` `DATABASE_URL`; `freight-Genie-c4.DATABASE_URL` must not be a Supabase host.
- Remove supabase keys from `fll_website/.env` + `.env.example`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`. Add `FREIGHT_API_URL`; optional `FREIGHT_API_KEY` (no secrets committed).
- Keep `fll_website` `pickupRequestSchema`, `Review`, `OrderData`, `{success,data,error}` action shapes, `track`/`review`/`getReviews`/`getStations`/`getStatesAndCities`/`submitPickupRequest` signatures unchanged.
- `freight-Genie-c4` `reviews`: `order_id` uuid NOT NULL FK→`orders.id`; `reviewer` enum `sender|receiver`; `reviewer_name`,`feedback` NOT NULL; `rating` numeric; `approved` default false; `created_at`. Reviewed order must exist in `freight-Genie-c4.orders`.
- `freight-Genie-c4` `pickup_requests` required: `first_name,last_name,email,phone,address,receiver_address,order_description,estimated_weight,state_id,destination_state_id,nearest_station_id`; `state_id`/`destination_state_id`→`states.id`(bigint); `nearest_station_id`→`stations.id`(uuid); `status` default `pending`. `fll_website.pickupRequestSchema` already aligns.
- `freight-Genie-c4` `orders`: `order_type` nullable; `customer_name`=`customers.first_name + last_name`; `customer_phone`=`customers.phone`; `destination_address`=`orders.receiver_address`; city/state via `stations→cities→states`; `order_number` text; `delivery_type`,`status`,`order_id`,`order_number`.
- `order_info_view` exact original columns unknown; implement to `fll_website` `OrderData`, not byte-parity with old Supabase view.
- Freight API `OrderData.tracking_info_history` ordered ascending `{id,created_at,info}`; `order_type ?? ''`. `getReviews` `approved` honored incl `approved=false`. Preserve currently-public exposure; add optional `x-freight-api-key` checked only if `FREIGHT_API_KEY` set on `freight-Genie-c4`.
- Two separate git repos. `fll_website` has **no test suite**; `freight-Genie-c4` has none for these paths. No secrets committed; do not print secrets. No git-history rewrite. No data migration run.
- Package manager `bun`; do not unilaterally restructure; match existing style (`"use server"`, `NextResponse.json`, `{success,data,error}`).

## Review Focus

Five input classes / failure modes most likely to bite, most likely first; each pinned in its owning task (no test suite → pinned by typecheck/build + `grep` + a `bun test` smoke where pure + manual smoke; flag automated API tests as follow-up):

1. **Order with empty `order_tracking_info`.** `fll_website` `latestTracking = tracking_info_history[len-1]` would be `undefined`. Reasonable behavior: `tracking_info_history` non-empty. → Task 6 test/verify seed-default + `[]`-safe shape; Review Focus pinned.
2. **`order_type` null in `freight-Genie-c4.orders`.** fll calls `order_type.replace`. Reasonable: `?? ''`. → Task 6.
3. **`approved=false` reviews filter.** fll old `if(approved)` drops false. Reasonable: `approved=false` returns unapproved. → Task 8.
4. **Review submission to non-existent order / invalid `order_id`.** `order_id` FK NOT NULL. Reasonable: `{success:false}` 400/404, no 500 crash. → Task 7.
5. **Order not found / pickup missing required fields.** `order_number` no match → `{success:false}`; pickup missing required → 400 `{success:false}`, no partial insert. → Tasks 3 & 6.

---

## File Structure

**`freight-Genie-c4/`:**
- Delete: `text`.
- Modify: `components/layout/notification.tsx`, `app/api/routes/actions.ts`, `app/api/staff/actions.ts`, `db/schema.ts`, `diff_report.md`, `app/api/pickup-requests/actions.ts`, `.env.example`(no supabase; ensure `DATABASE_URL` note), `package.json`(no change), `bun.lock`(no change).
- Create: `app/api/_lib/freight-auth.ts`, `app/api/pickup-requests/route.ts`, `app/api/stations/route.ts`, `app/api/states/route.ts`, `app/api/orders/tracking/[orderNumber]/route.ts`, `app/api/reviews/route.ts`.

**`fll_website/`:**
- Delete: `lib/supabase.ts`.
- Modify: `package.json` (drop `@supabase/ssr`), `bun.lock`(regen), `.env`, `.env.example`, `app/(website)/(routes)/(unprotected)/pickup-request/action.ts`, `app/(website)/(routes)/(unprotected)/pickup-request/page.tsx`, `app/actions/track.ts`, `app/actions/review.ts`, `context/actions.ts`, `docs/superpowers/plans/2026-12-06-dependency-security-env-hygiene.md`, `tsconfig.tsbuildinfo`(regen).
- Create: `lib/freight-api.ts`.

### Task interfaces (cross-task contract)
- `lib/freight-api.ts` (fll): `export async function freightFetch(path: string, init?: RequestInit): Promise<Response>` — prepends `process.env.FREIGHT_API_URL`, sets `content-type: application/json`, adds `x-freight-api-key` if `process.env.FREIGHT_API_KEY`. 
- freight `app/api/_lib/freight-auth.ts`: `export function freightKeyOk(req: Request): boolean` — true if `!process.env.FREIGHT_API_KEY`, else `req.headers.get('x-freight-api-key') === process.env.FREIGHT_API_KEY`. `export const FREIGHT_KEY_HEADER = 'x-freight-api-key'`.
- All new freight routes return `NextResponse.json({success:true,data|states,...})` / `{success:false,error}`; POST validation → `{success:false,error}` 400.

---

## Task 1: `freight-Genie-c4` scrub Supabase + remove exposed credential

**Files:** delete `text`; modify `components/layout/notification.tsx`, `app/api/routes/actions.ts`, `app/api/staff/actions.ts`, `db/schema.ts`, `diff_report.md`, `.env.example`.

**Interfaces:** none (non-functional edits).

- [ ] **Step 1: Delete scratch `text`.** `git rm text` (it contains a committed Supabase pooler credential; value not reproduced).
- [ ] **Step 2: Scrub comments.**
  - `components/layout/notification.tsx`: remove `// Initialize Supabase realtime subscription` + entire commented-out Supabase realtime `useEffect` block + commented `// const channelRef = useRef<RealtimeChannel | null>(null);`. (`RealtimeChannel` appears only in comments.)
  - `app/api/routes/actions.ts`: change `// The RPC/Supabase join returned \`route_stops\`.` → `// The join returned \`route_stops\`.`
  - `app/api/staff/actions.ts`: remove `// Original: await supabase.auth.admin.getUserById(data.user_id!)`.
  - `db/schema.ts`: `// App Tables (Use snake_case keys to match legacy Supabase types)` → `// App Tables (Use snake_case keys)`.
- [ ] **Step 3: Scrub `diff_report.md`.** Replace `supabase/schema.sql`, `supabase/migrations/`, `supabase/` references with neutral wording; no `supabase/` dir exists. Keep report otherwise.
- [ ] **Step 4: `.env.example`.** Confirm `DATABASE_URL` is not a Supabase host (`*.supabase.co`); no supabase keys.
- [ ] **Step 5: Verify.** `cd freight-Genie-c4 && grep -ri supabase . --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.git` → no output. `bun run lint` + `bunx tsc --noEmit` pass. 
- [ ] **Step 6: (out-of-band, confirm)** Rotate the exposed database password; confirm runtime `DATABASE_URL` is not Supabase. Commit.

## Task 2: `freight-Genie-c4` `app/api/_lib/freight-auth.ts`

**Files:** Create `app/api/_lib/freight-auth.ts`.

**Interfaces:**
- Produces: `FREIGHT_KEY_HEADER = 'x-freight-api-key'`; `freightKeyOk(req: Request): boolean`.

- [ ] **Step 1: Write failing test.** `bun test app/api/_lib/freight-auth.test.ts`: `freightKeyOk(new Request('http://x')) === true` when no `FREIGHT_API_KEY`; `=== true` when header matches; `=== false` when mismatched. Expected FAIL (not defined).
- [ ] **Step 2: Run** `bun test app/api/_lib/freight-auth.test.ts`. FAIL.
- [ ] **Step 3: Implement.** `export const FREIGHT_KEY_HEADER='x-freight-api-key'; export function freightKeyOk(req:Request){ const key=process.env.FREIGHT_API_KEY; if(!key) return true; return req.headers.get(FREIGHT_KEY_HEADER)===key; }`. (Note: a request without key passes when server has no key configured.)
- [ ] **Step 4: Run** `bun test app/api/_lib/freight-auth.test.ts`. PASS. `bunx tsc --noEmit`. 
- [ ] **Step 5: Commit.**

## Task 3: `freight-Genie-c4` `POST /api/pickup-requests`

**Files:** Create `app/api/pickup-requests/route.ts`; modify `app/api/pickup-requests/actions.ts`.

**Interfaces:**
- Consumes: `freightKeyOk`, `db`, `pickupRequests`.
- Produces: `POST(req): NextResponse` `{success:true,data:pickup_request}` / `{success:false,error}`. 
- Fix `createPickupRequest` in `actions.ts`: return `{data: pickup_request, success:true}` (currently returns `data`, the input). 

- [ ] **Step 1: Verify currently broken.** `grep -n 'return { data, success' app/api/pickup-requests/actions.ts`. 
- [ ] **Step 2: Fix `createPickupRequest`.** `[pickup_request] = await db.insert(pickupRequests).values(data).returning(); return { data: pickup_request, success: true }`. Keep `if(!pickup_request) return {success:false,error:'Not found'}`.
- [ ] **Step 3: Create `route.ts`.** `POST`: `if(!freightKeyOk(req)) return 401 {success:false,error:'Unauthorized'}`; parse JSON; require `first_name,last_name,email,phone,address,receiver_address,order_description,state_id,destination_state_id,nearest_station_id,estimated_weight` (400 if missing); insert `pickupRequests` `.returning()`; 200 `{success:true,data:row}`; `try/catch` → `{success:false,error}`. `estimated_weight` accept number → pass through (drizzle numeric). 
- [ ] **Step 4: Verify.** `bunx tsc --noEmit`. Smoke (scratch Postgres): `curl -X POST localhost:3001/api/pickup-requests -d '{...valid...}'` → `{success:true,data:{...}}`; missing field → 400. No partial insert. 
- [ ] **Step 5: Commit.**

## Task 4: `freight-Genie-c4` `GET /api/stations`

**Files:** Create `app/api/stations/route.ts`. (`app/api/stations/actions.ts` already has `getStations`.)

**Interfaces:** Produces `GET(req): {success:true,data}` `stations.findMany({with:{state:{columns:{name:true}},city:{columns:{name:true}}}})`. (fll `getStations`.)

- [ ] **Step 1: Create `route.ts`.** `if(!freightKeyOk(req)) 401`. reuse `getStations()` server action OR re-query `db.query.stations.findMany({with:{state:{columns:{name:true}},city:{columns:{name:true}}}})`. 200 `{success:true,data}`. `try/catch`. (Reusing `getStations` server action from a route handler is allowed; simpler to re-query — builder's choice; verify `stationsRelations` exposes `state`,`city`.)
- [ ] **Step 2: Verify.** `bunx tsc --noEmit`; smoke `curl localhost:3001/api/stations` → `data[].state.name`,`data[].city.name`. 
- [ ] **Step 3: Commit.**

## Task 5: `freight-Genie-c4` `GET /api/states`

**Files:** Create `app/api/states/route.ts`. (`freight-Genie-c4/contexts/action.ts` has `getStatesAndCities`.)

**Interfaces:** Produces `GET(req): {success:true,states}` `states.findMany({with:{cities:true}})`. (fll `getStatesAndCities`.)

- [ ] **Step 1: Create `route.ts`.** `if(!freightKeyOk(req)) 401`. `db.query.states.findMany({with:{cities:true}})`. 200 `{success:true,states}`. `try/catch`. 
- [ ] **Step 2: Verify.** `bunx tsc --noEmit`; smoke `curl localhost:3001/api/states` → `states[].cities[]`. 
- [ ] **Step 3: Commit.**

## Task 6: `freight-Genie-c4` `GET /api/orders/tracking/[orderNumber]` (recreate `order_info_view`)

**Files:** Create `app/api/orders/tracking/[orderNumber]/route.ts`.

**Interfaces:**
- Consumes: `freightKeyOk`, `db`, `orders,customers,stations,cities,states,orderItems,orderTrackingInfo`.
- Produces `GET(req,{params}): {success:true,data:OrderData}|{success:false}`. `OrderData` = fll `order_info_view` contract: `order_id,order_number,customer_name,customer_phone,receiver_name,receiver_phone,items[{quantity,weight,description,value}],tracking_info_history[{id,created_at,info}],origin_state,origin_city,destination_state,destination_city,destination_address,order_type,delivery_type,status`.
- params: `{ params: Promise<{ orderNumber: string }> }` (Next 16 async params).

- [ ] **Step 1: Write verification list** for Review Focus pins 1,2,5. 
- [ ] **Step 2: Create `route.ts`.** `orderNumber = (await params).orderNumber`. `if(!freightKeyOk(req)) 401`. Find order `db.query.orders.findFirst({where: eq(orders.order_number, orderNumber), with:{customer, originStation, destinationStation, orderItems, orderTrackingInfo}})`. (Verify relation names in `db/schema.ts` `ordersRelations`; adjust. If relations missing, do separate `db.select()` joins.) 
- [ ] **Step 3: Assemble.** `customer_name = trim(customers.first_name + ' ' + customers.last_name)`; `customer_phone=customers.phone`; `origin_city=originStation.city.name`, `origin_state=...state.name`, `destination_city`, `destination_state`; `destination_address=orders.receiver_address ?? ''`; `order_type=orders.order_type ?? ''`; `delivery_type`, `status`, `order_id`, `order_number`. `items` from `order_items` `{quantity,weight,description,value}`; `weight` numeric→number. `tracking_info_history` from `order_tracking_info` asc `created_at` `{id,created_at,info}`. 
- [ ] **Step 4: Non-empty history.** Review Focus pin 1: if `order_tracking_info` empty, **either** seed `{id, created_at: orders.created_at, info: 'Order placed'}` OR return `[]` **and** rely on fll guard. **Builder call (spec §5):** seed a default tracking row. Pin in verification. (`fll_website` `latestTracking` requires `[len-1]`.)
- [ ] **Step 5: Not found.** `!order → {success:false,error:'Order not found'}` (404). No 500.
- [ ] **Step 6: Verify.** `bunx tsc --noEmit`. Smoke scratch PG: order with no tracking → seeded history; order `order_type=null` → `''`; unknown orderNumber → `success:false`. Compare keys vs `fll_website` `OrderData`. 
- [ ] **Step 7: Commit.**

## Task 7: `freight-Genie-c4` `POST /api/reviews`

**Files:** Create `app/api/reviews/route.ts`.

**Interfaces:** `POST(req): {success:true,data:review}|{success:false}`. `reviews.order_id` FK→`orders.id` NOT NULL; `reviewer`∈`sender|receiver`; `reviewer_name`,`feedback` NOT NULL; `rating` numeric; `approved` default false.

- [ ] **Step 1: Create POST in `route.ts`.** `if(!freightKeyOk(req)) 401`. Require `order_id,reviewer,reviewer_name,rating,feedback`. `order_id` uuid + `reviewer` valid; `rating` number. Insert `reviews`. `.returning()`. 200 `{success:true,data}`. `try/catch` → `{success:false,error}` 400. Review Focus pin 4: order missing → `{success:false}` not 500. 
- [ ] **Step 2: Verify.** `bunx tsc --noEmit`. Smoke: valid → created `approved:false`; bad `reviewer`→400; unknown `order_id`→`success:false`. 
- [ ] **Step 3: Commit.**

## Task 8: `freight-Genie-c4` `GET /api/reviews`

**Files:** Modify `app/api/reviews/route.ts` (add `GET`).

**Interfaces:** `GET(req): {success:true,data:review[]}`. Query `order_id?`,`approved?`,`limit` (default **5**, fll uses 5). Order `created_at`. Honor `approved=false`. 

- [ ] **Step 1: Add GET.** `if(!freightKeyOk(req)) 401`. `new URL(req.url).searchParams`. `conditions=[]`. `order_id → eq(reviews.order_id, order_id)`. **`approved` present (`'true'`/`'false'`) → eq(reviews.approved, app==='true')** (Review Focus pin 3; note fll old `if(approved)` bug being fixed in rewire). `limit = Number(searchParams.get('limit') ?? 5)`. `db.select().from(reviews).where(and(...)).orderBy(asc(reviews.created_at)).limit(limit)`. `{success:true,data}`. `try/catch`.
- [ ] **Step 2: Verify.** `bunx tsc --noEmit`. Smoke: `?order_id=…`, `?approved=false`, `?approved=true`, `?limit=`. 
- [ ] **Step 3: Commit.**

## Task 9: `fll_website` scrub Supabase

**Files:** delete `lib/supabase.ts`; modify `package.json`, `.env`, `.env.example`, `docs/superpowers/plans/2026-12-06-dependency-security-env-hygiene.md`, `app/(website)/(routes)/(unprotected)/pickup-request/page.tsx`, regen `bun.lock` + `tsconfig.tsbuildinfo`.

**Interfaces:** none. (Rewiring is Task 10; do Task 9+10 together so tree compiles.)

- [ ] **Step 1:** `git rm lib/supabase.ts`.
- [ ] **Step 2:** `package.json` remove `"@supabase/ssr"`. `bun install` regenerate `bun.lock`; `bun pm cache rm` + `rm -rf node_modules && bun install`; clear `.next`.
- [ ] **Step 3: env.** Remove `SUPABASE_URL`,`SUPABASE_ANON_KEY`,`NEXT_PUBLIC_SUPABASE_URL`,`NEXT_PUBLIC_SUPABASE_ANON_KEY`,`SUPABASE_JWT_SECRET`,`SUPABASE_SERVICE_ROLE_KEY` from `.env` + `.env.example`. Add `FREIGHT_API_URL=`; optional `FREIGHT_API_KEY=`. Do not print existing secret values.
- [ ] **Step 4:** `pickup-request/page.tsx` remove unused `import { createAdminClient } from "@/lib/supabase";`.
- [ ] **Step 5: scrub docs.** In `2026-12-06-dependency-security-env-hygiene.md`: remove Supabase/`@supabase/ssr`, `SUPABASE_*`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `*.supabase.co`, service-role/RLS references; reflect rewire to `FREIGHT_API_URL`. 
- [ ] **Step 6:** run Task 10, then verify.

## Task 10: `fll_website` `lib/freight-api.ts` + rewire 6 server actions

**Files:** Create `lib/freight-api.ts`; modify `app/(website)/(routes)/(unprotected)/pickup-request/action.ts`, `app/actions/track.ts`, `app/actions/review.ts`, `context/actions.ts`.

**Interfaces:**
- Produces `freightFetch(path,init?): Promise<Response>`.
- Unchanged public signatures/return shapes.

- [ ] **Step 1: Create `lib/freight-api.ts`.** `const base=(process.env.FREIGHT_API_URL ?? '').replace(/\/$/,''); const key=process.env.FREIGHT_API_KEY; export async function freightFetch(path:string,init:RequestInit={}){ const headers=new Headers(init.headers); headers.set('content-type','application/json'); if(key) headers.set('x-freight-api-key',key); return fetch(\`${base}${path}\`,{...init,headers}); }`.
- [ ] **Step 2: `submitPickupRequest`.** `const res=await freightFetch('/api/pickup-requests',{method:'POST',body:JSON.stringify({first_name,last_name,phone,email,address,nearest_station_id,order_description,estimated_weight,state_id,destination_state_id,receiver_address})}); const json=await res.json(); if(!json.success) return {success:false,error:json.error ?? 'Error submitting pickup request'}; return {success:true,data:json.data};`. `'use server'`. Keep `pickupRequestSchema`.
- [ ] **Step 3: `track`.** `const res=await freightFetch('/api/orders/tracking/'+encodeURIComponent(trackingNumber)); const json=await res.json(); if(!json.success) return {success:false,error:json.error ?? 'Order not found'}; return {success:true,data:json.data};`.
- [ ] **Step 4: `review`.** `POST /api/reviews` body `{order_id,reviewer,reviewer_name,rating,feedback}`. `{success:true,data}` / `{success:false,error}`.
- [ ] **Step 5: `getReviews`.** `GET /api/reviews?...`. Build query: `if(orderId) p.set('order_id',orderId)`. **Fix `if(approved)` → `if(approved !== undefined) p.set('approved',String(approved))`.** `p.set('limit','5')`. `{success:true,data}` / `{success:false,error}`.
- [ ] **Step 6: `getStations`.** `GET /api/stations`. `{success:true,data}`.
- [ ] **Step 7: `getStatesAndCities`.** `GET /api/states`. `{success:true,states: json.states ?? []}`.
- [ ] **Step 8: Verify.** `grep -ri supabase fll_website ...` clean; `bunx tsc --noEmit`; `bun run lint`; `bun run build`. With `freight-Genie-c4` running + `FREIGHT_API_URL`, manual smoke `/track/<n>`, `/pickup-request`, reviews. 
- [ ] **Step 9: Commit.**

## Task 11: Verification sweep + locks/artifacts + regression notes

**Files:** both repos.

- [ ] **Step 1: `grep -ri supabase`** both repos `--exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.git --exclude=*.tsbuildinfo`; also `grep -ri supabase bun.lock`. → no output. (Generated `node_modules`/`.next` rebuilt.)
- [ ] **Step 2: `freight-Genie-c4`:** `bun install`, `bun run lint`, `bunx tsc --noEmit`, `bun run build`. `fll_website`: `bun install`, `bun run lint`, `bunx tsc --noEmit`, `bun run build`.
- [ ] **Step 3: no supabase in runtime env.** `fll_website` no `DATABASE_URL`/`SUPABASE_*`; `freight-Genie-c4.DATABASE_URL` non-Supabase. 
- [ ] **Step 4: no new committed secrets.** confirm `text` deleted; `FREIGHT_API_KEY` only in local env; `.env.example` placeholders empty. 
- [ ] **Step 5: Regression / open (confirm, do NOT auto-run):** (a) **data migration** old Supabase → `freight-Genie-c4` Postgres (`pickup_requests,reviews,stations,states,cities,orders,order_items,order_tracking_info,customers`; `order_id` alignment; `order_number`; `order_type` null; `reviews.order_id` FK); (b) **rotate** exposed `text` DB password; (c) `order_info_view` parity vs old Supabase view; (d) **git-history purge** of Supabase strings + `text` credential in both repos (destructive); (e) server-to-server `FREIGHT_API_KEY`. 
- [ ] **Step 6: Commit** per task; report `tsc`/`lint`/`build`/`grep` outputs honestly. **Not claimed complete** until verified; failures reported.

---

## Self-Review

**1. Spec coverage:** scrub checklist → T1+T9; `@supabase/ssr`/env/docs → T1+T9; `text`+rotate → T1; comments → T1; unused import → T9; pickup API → T3; stations → T4; states+cities → T5; order_info_view recreation → T6; reviews POST+GET → T7+T8; `approved=false` → T8; `createPickupRequest` fix → T3; `getReviews` `if(approved)` fix → T10; `order_type ?? ''` → T6; history non-empty → T6; `FREIGHT_API_URL`/key → T2+T9+T10; rewire 6 → T10; verification + regen + order → T11; data-migration/history → T11 (confirm). **Gaps:** none vs spec; honest unknowns retained.
**2. Step scan:** steps are single actions + checkable result. No `TBD`. 
**3. Type consistency:** `freightFetch`, `freightKeyOk`, `FREIGHT_KEY_HEADER`, `x-freight-api-key`, `FREIGHT_API_URL`, `FREIGHT_API_KEY`, `{success,data,error}`, `OrderData`, `reviewer sender|receiver`, `order_type ?? ''`, `approved=false`, `limit=5`, Next16 async `params`, `order_number` eq. match across tasks.
**4. Review Focus:** 5 pins each assigned to T3/T6/T8/T7/T6. 
**5. Proportion:** plan < spec; no full bodies; signatures + assertions + verify.

**Honest constraint:** no test suite; verification via typecheck+lint+build+grep+`bun test`(pure `freightKeyOk`)+manual scratch-PG smoke. **Automated API/integration tests recommended as follow-up.** Cross-repo ordering: freight routes before fll rewire; both verified. **Not implementing here** — plan only.

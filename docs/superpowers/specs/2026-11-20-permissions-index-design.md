# Permissions Index demo — design

Status: design complete, all sections decided. Pending final user sign-off
on the whole design before handoff to the writing-plans skill.

## Goal

Add a new top-level `/permissions-index` demo page (own nav item, no RBAC
gate — unconditional nav Button like `/mcp`) that teaches FGA's Permissions
Index concept, modeled on a reference prototype:
`/Users/violet.archer/Documents/FGA/swp-edu (permission Index)/permissions-index-demo.html`
(2554 lines, fully client-side mock — read in full during brainstorming).

The reference has 5 sub-tabs, all sharing one underlying permission dataset:
1. **Intro** — animated explainer (indirect path → flattening → direct path
   → airplane analogy), no backend, pure UI.
2. **Permissions Index Graph** — drag user onto team/folder node to write a
   relationship; right panel shows a live `permissions_index`-style table.
   Has a "Demo / Production" toggle that switches to a fake high-volume
   streaming simulation (`ProductionTable`, random ULIDs ticking up).
3. **Row-Level Security** — SQL-policy framing + analytics dashboard (doc
   count, storage, avg age, by-team bar chart) filtered by current demo user.
4. **Enterprise Search** — search box + SQL `JOIN` framing, results filtered
   to the current demo user's accessible documents.
5. **Chat With My Data** — RAG-style chat UI, canned search over doc
   name/preview/folder text, filtered to current user's access.

All 5 tabs in the reference use fake data: hardcoded users `alice`/`bob`/
`charlie`, a hand-built team→folder→document graph (`INITIAL_NODES`,
`STATIC_EDGES`, `ALL_DOCUMENTS`), and simulated SQL/chat responses with
`setTimeout` fake latency. **No real FGA/backend calls anywhere in the
reference** — it's a teaching mockup only.

## Decisions locked so far

1. **Nav/access**: new unconditional sidebar nav item, same pattern as the
   existing `/mcp` Button in `src/components/sidebar-nav.tsx:119-129` (no
   role/org gating).
2. **Backend depth**: real FGA `checkPermission()` / `listObjects()` calls
   (from `src/lib/fga-service.ts`) against the actual configured FGA store —
   **not** the real Permissions Index REST/streaming API (SDK `@openfga/sdk`
   0.9.5 has no client support for Read Expansions; that's a heavier,
   separate lift gated on an actual Enterprise + Permissions Index
   entitlement check, which the user confirmed they have, but we are
   deliberately not building the real streaming consumer for this demo).
3. **Demo dataset**: synthetic alice/bob/charlie, but as **real FGA tuples**
   written against a **new isolated module** (not reusing `core.fga`'s
   `folder`/`doc` types — user explicitly said "let's not piggyback off of
   the existing document management use-case... this can be a new module in
   this store").
4. **Type naming**: `pi_` prefix confirmed — `pi_team`, `pi_folder`,
   `pi_document` (vs. no-prefix names like `team`/`workspace` which the user
   passed on).
5. **Demo identities**: synthetic FGA-only strings (`user:pi-demo-alice`,
   `pi-demo-bob`, `pi-demo-charlie`) — not real Auth0 accounts, no login
   required to view the page.
6. **Write latency UX**: optimistic UI — update the graph/table immediately
   on a drag-drop write, fire the real `writeTuple()` in the background,
   then silently re-verify with `checkPermission()` shortly after and
   correct the UI if it disagrees. (Chosen over a "applying…" disabled
   state.)
7. **v1 tab scope**: **Intro + Permissions Index Graph + Enterprise Search
   only.** Row-Level Security and Chat With My Data are explicit fast-follow
   (same data layer, different framing/UI) — not in this build.
8. **FGA model drafted** (not yet deployed) — new file `fga/permissions-index.fga`,
   registered in `fga/fga.mod` alongside `core.fga`, `agents.fga`, `mcp.fga`:

   ```fga
   module permissions-index

   type pi_team
     relations
       define member: [user]

   type pi_folder
     relations
       define viewer: [user, pi_team#member]

   type pi_document
     relations
       define parent: [pi_folder]
       define can_view: viewer from parent
   ```

   **Confirmed by user.** Model is final as drafted above.

9. **Data access layer**: new file `src/lib/fga-permissions-index-service.ts`
   (deliberately separate from `fga-service.ts`, matching the "new module"
   isolation principle) with ID helpers `formatPiUserId('alice'|'bob'|'charlie')`
   → `user:pi-demo-{name}`, `formatPiTeamId`, `formatPiFolderId`,
   `formatPiDocumentId`, plus `checkPiAccess`, `listPiAccessibleDocuments`,
   `writePiEdge`/`deletePiEdge` (user→team or user→folder drag-drop writes),
   and `seedPiStaticGraph()` (idempotent — writes the static team→folder,
   folder→document backbone once if absent). Static demo graph data (teams/
   folders/documents, equivalent to reference's `INITIAL_NODES`/
   `STATIC_EDGES`/`ALL_DOCUMENTS`) lives in its own `src/lib/permissions-index-data.ts`
   as a plain TS const module — 3 teams, 6 folders, 10 documents, same
   labels/previews as the reference, `pi_`-prefixed FGA IDs.
10. **API routes**: `src/app/api/permissions-index/*`:
    - `POST /seed` — idempotent seed of the static graph.
    - `POST /edges` — write a user→team or user→folder tuple (drag-drop).
    - `DELETE /edges` — remove one.
    - `GET /check?user=alice&document=1-1` — real `checkPermission` call,
      used for the optimistic-UI reconciliation pass after a drag-drop write.
    - `GET /accessible-documents?user=alice` — real `listObjects`, backs the
      Enterprise Search tab.

    **Auth decision**: all routes wrapped in `withApiAuthRequired` (must be
    logged into Authskye — a real session) but with **no FGA/RBAC check on
    the route itself** — any authenticated user can call them. The
    acted-upon identity is always the synthetic `demo_user` request param
    (`alice`/`bob`/`charlie`), never `session.user`. User's own words: "we
    should still need to be logged into authskye but no additional
    authorization to access the demo. we may want to expand this demo to
    evaluate based on the logged in user after we test everything" — so each
    route should get a short comment noting this seam, since a later
    extension will likely add a 4th identity option or a toggle that swaps
    `demo_user` for `session.user.email` (via `formatUserId` from the
    existing `fga-service.ts`, not a new `pi_`-specific helper, since at
    that point it'd be a real Authskye identity, not a synthetic one).

11. **Page/component structure**: `src/app/permissions-index/page.tsx`, a
    client page using the same shadcn `Tabs` pattern as `/mcp`
    (`src/app/mcp/page.tsx:450-453`), 3 tabs for v1: Intro, Permissions
    Index (graph), Enterprise Search. Shared state (`demoUser`: 'alice' |
    'bob' | 'charlie', current edges) lives in the page, passed down.
    Components under `src/app/permissions-index/components/`:
    - `IntroPanel.tsx` — near-direct port of reference `IntroDemo`
      (phase-stepper animation), no backend calls, converted from inline
      styles to Tailwind/shadcn.
    - `GraphPanel.tsx` — drag-and-drop SVG graph (reusing reference's
      `frac`/`buildAdj`/drag-handler math). Drop → optimistic local edge add
      + `POST /edges`, then background `GET /check` reconciliation per the
      optimistic-UX decision above. Right panel: live tuple table via new
      `GET /edges?user=alice` route (added to the route list — table data is
      now server-sourced, not pure client state like the reference). The
      "Demo / Production" toggle is **kept as pure UI simulation** (ticking
      counter + fake ULID rows), explicitly labeled as simulated — there is
      no real streaming index behind it in this build.
    - `SearchPanel.tsx` — search box + result cards backed by real
      `GET /accessible-documents?user=alice` + client-side text filter (name/
      folder/preview), same as reference. **Includes the reference's
      side-by-side raw-tables panel** (full `documents` table + live
      `permissions_index`-style table) — user confirmed keeping this for v1
      rather than deferring it to the RLS tab. The SQL-`JOIN` block is
      labeled "illustrative SQL" (not a literally executed query).
12. **Route list final** (supersedes the earlier draft — adds `GET /edges`):
    `POST /seed`, `POST /edges`, `DELETE /edges`, `GET /edges?user=`,
    `GET /check?user=&document=`, `GET /accessible-documents?user=`.

13. **Testing approach**: confirmed no test framework exists anywhere in
    this repo (checked for jest/vitest/playwright config and `*.test.ts*`
    files — none found). This page is manually verified only, same as
    `/mcp` and every other demo page. No new test infra introduced.
14. **Error handling**: thin try/catch per route (matches existing
    `fga-service.ts` / `api/mcp/route.ts` style — plain thrown `Error`s, no
    retries/circuit breakers). Client-side:
    - `POST /edges` failure → `sonner` toast error, revert the optimistic
      edge add.
    - Background `GET /check` reconciliation failure → log to console only,
      leave optimistic state as-is (demo, not safety-critical).
    - `GET /accessible-documents` failure (Search tab) → toast error, show
      an explicit "couldn't load" empty state (not a silent empty list).
    - `POST /seed` failure on page load → toast error, page still renders
      with an empty graph.

## Final file/route list

- `fga/permissions-index.fga` (module `permissions-index`) — new model file,
  registered in `fga/fga.mod`.
- `src/lib/permissions-index-data.ts` — static demo graph data (teams,
  folders, documents — ported from reference `INITIAL_NODES`/`STATIC_EDGES`/
  `ALL_DOCUMENTS`).
- `src/lib/fga-permissions-index-service.ts` — `pi_*` ID helpers + FGA calls
  (`checkPiAccess`, `listPiAccessibleDocuments`, `writePiEdge`,
  `deletePiEdge`, `seedPiStaticGraph`).
- `src/app/api/permissions-index/seed/route.ts` — `POST`.
- `src/app/api/permissions-index/edges/route.ts` — `GET`, `POST`, `DELETE`.
- `src/app/api/permissions-index/check/route.ts` — `GET`.
- `src/app/api/permissions-index/accessible-documents/route.ts` — `GET`.
- `src/app/permissions-index/page.tsx` — top-level 3-tab client page.
- `src/app/permissions-index/components/IntroPanel.tsx`.
- `src/app/permissions-index/components/GraphPanel.tsx`.
- `src/app/permissions-index/components/SearchPanel.tsx`.
- `src/components/sidebar-nav.tsx` — add unconditional nav Button (pattern
  from existing `/mcp` entry at lines 119-129).
- `README.md` — add a "Permissions Index demo" module bullet alongside the
  existing `core.fga`/`agents.fga` description at lines 353-356 (note:
  `mcp.fga` is also currently undocumented there — pre-existing gap, not
  this task's responsibility to fix, but worth a one-line mention if touching
  that section anyway).

## Next step

Design is complete. Present full summary to user for final sign-off, then
invoke the **writing-plans** skill to produce the implementation plan. Do
not invoke any other implementation skill directly.

## Reference file inventory (for quick re-grep, not re-read)

- Lines 1-104: constants, `NODE_COLORS`, `USER_COLORS`, `INITIAL_NODES` (user/
  team/folder/document graph layout).
- Lines 106-165: `STATIC_EDGES`, `ALL_DOCUMENTS`, `DOC_META` (RLS analytics
  fields: sizeKB, daysAgo, type).
- Lines 213-377: `GraphNode`, `PermissionsTable` components.
- Lines 379-649: `IntroDemo` (Tab 0).
- Lines 651-769: `ProductionTable` (fake high-volume streaming sim).
- Lines 771-1214: `GraphApp` (Tab 1 — drag/drop graph + live table + prod
  toggle).
- Lines 1216-1738: `RLSDemo` (Tab 2).
- Lines 1740-2164: `EnterpriseSearchDemo` (Tab 2 in final nav, per grep at
  line 1740 comment says "Tab 2" — reference's own tab numbering in comments
  is inconsistent/stale, go by component name not comment number).
- Lines 2165-2554+: `ChatDemo` (Tab 4), `SAMPLE_QUESTIONS`, main app shell
  with `activeTab` switch (around line 2545).

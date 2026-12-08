# Permissions Index — real streaming integration: remaining work

Status: paused mid-brainstorm to pivot to a biopharma-theme rebrand. This doc
captures everything decided so far and everything still needed to finish.
Resume by re-entering superpowers:brainstorming at "Presenting the design"
with the decisions below already locked, then write a proper spec doc and
hand off to writing-plans — do not start implementing from this doc alone,
it is a checkpoint, not an approved spec.

## Context — what's already shipped (separate, earlier work)

The base Permissions Index demo tab (`/permissions-index`, 3 tabs: Intro,
Graph, Enterprise Search) is **fully built, verified, and committed to
`main`**. See `docs/superpowers/specs/2026-11-20-permissions-index-design.md`
and `docs/superpowers/plans/2026-11-23-permissions-index-demo.md` for that
work. It uses real `fgaClient.check()`/`listObjects()` calls against a
dedicated `pi_team`/`pi_folder`/`pi_document` FGA module — **not** the real
FGA Permissions Index product feature. That distinction is the entire
reason this new doc exists.

## Why this new work started

The user asked "where is our permissions index stored" and, on learning
the existing build only uses live `Check`/`ListObjects` calls (not the
actual FGA Permissions Index product — precomputed index + Read Expansions
stream + a colocated table), said: **"no, we need to actually use the
permissions index, we can update the sdk are you crazy."**

Initial assumption during this session was that the installed
`@openfga/sdk` (0.9.5, later confirmed up to the latest published 0.9.8)
has no dedicated client method for Read Expansions — true, but **irrelevant**,
because the SDK already exposes a generic streaming escape hatch:

```typescript
const resp = await fgaClient.executeStreamedApiRequest({
  operationName: "ReadExpansions",
  method: "GET",
  path: '/stores/{store_id}/indexes/{index_id}/expansions',
  pathParams: {
    store_id: process.env.FGA_STORE_ID,
    index_id: process.env.FGA_INDEX_ID,
  },
  queryParams: {
    authorization_model_id: process.env.FGA_MODEL_ID,
  },
})
for await (const item of parseNDJSONStream(resp)) { ... }
```

Confirmed via `grep` on `node_modules/@openfga/sdk/dist/client.d.ts` line
545: `executeStreamedApiRequest(...)` exists in the installed SDK. **No SDK
upgrade is needed.** This was a real correction from the user, not a
"you're wrong, let's redo it" — the first conclusion (SDK gap, scope this
out) was accurate for v1's Check/ListObjects approach but wrong for the
"did the SDK make this impossible" framing once the user pushed on it.

## Decisions locked so far

1. **This is additive, not a replacement.** The existing `pi_*` FGA module,
   routes (`seed`, `edges`, `check`, `accessible-documents`), and UI
   (Intro/Graph/Search tabs) stay exactly as-is. This work adds a second,
   parallel data path alongside the existing live-FGA one.
2. **FGA Index resource**: already created by the user in the FGA Dashboard
   (Permissions Index tab → Create Index), indexing `pi_document#can_view`.
   **Index ID: `01M89ZM9SK7JCC177GMA1073XG`** — needs to go into
   `.env.local` as `FGA_INDEX_ID`.
3. **Client credentials**: the consumer needs a client with **Read
   Permissions Index** + **Write and delete tuples** scopes (per the
   getting-started guide's Step 3). Not yet confirmed whether the existing
   `FGA_CLIENT_ID`/`FGA_CLIENT_SECRET` client already has the Read
   Permissions Index scope — needs to be checked/added in FGA Dashboard →
   Store Settings → Authorized Clients before the consumer can connect.
4. **Local persistence**: a new Firestore collection, **not** a new SQL
   database. This app already uses Firestore (`src/lib/firebase-admin.ts`,
   `FIREBASE_SERVICE_ACCOUNT_BASE64` env var) — reusing it avoids
   introducing Postgres/Snowflake just for a demo. Collection name not yet
   finalized in writing but discussed as `permissionsIndex`, keyed by the
   natural key from the docs' idempotency guidance: `subject_type`,
   `subject_id`, `subject_relation` (default `''`), `relation`,
   `object_type`, `object_id`.
5. **Consumer process model**: a **standalone Node script**
   (`scripts/permissions-index-consumer.ts`, run via a TS runner — need to
   check if `tsx` or `ts-node` is already a devDependency, or add one),
   started by the user in a second terminal alongside `npm run dev`. Chosen
   explicitly over "an API route that opens the stream per-request" because
   the stream is long-lived (server closes it every ~5 min; the docs' own
   example runs it as a standalone `curl` process) and Next.js API routes
   are request-scoped, not built for a background worker that outlives a
   single request.
6. **Startup/reconnect behavior**: **no special backfill logic.** On
   startup, load the last saved `from` continuation token from Firestore if
   one exists; omit `from` (full replay from the beginning) if not. This is
   explicitly correct per the docs because the consumer's upsert/delete
   logic is idempotent — replaying the whole index on a cold start produces
   the same end state as an incremental catch-up. User confirmed this is
   sufficient for the demo ("Just reconnect from scratch each start").
7. **UI integration**: **side-by-side comparison**, not a silent cutover.
   The existing live-FGA path in `SearchPanel` (`GET
   /api/permissions-index/accessible-documents`, backed by
   `listPiAccessibleDocumentIds`) stays. A **new** route,
   `GET /api/permissions-index/accessible-documents-indexed?user=alice`,
   queries the new Firestore collection instead. `SearchPanel` calls both
   and displays them side-by-side with timing, since showing "same results,
   different latency/architecture" is the actual teaching point of the
   whole Permissions Index feature — user explicitly chose this over a full
   cutover specifically because a demo should show the comparison, not hide
   the old path.

## What's NOT yet decided / must be resolved before writing a spec

- **Firestore collection name**: confirm `permissionsIndex` (discussed,
  never formally locked in a question/answer).
- **Continuation token storage**: where exactly does the `from` token get
  saved? Options discussed in passing but not decided: a single doc (e.g.
  `permissionsIndexMeta/consumerState`) updated after each batch, vs. a
  per-row timestamp field. The docs' best-practices (already fetched into
  this session's context earlier — see the big pasted doc under "Best
  Practices — Colocated Permissions Index") say to save the token in the
  *same transaction* as the row writes when possible. Firestore batched
  writes can do this atomically — worth designing explicitly, not winging
  it.
- **Idempotent upsert mechanics in Firestore**: Firestore doesn't have a
  native multi-field composite primary key constraint the way SQL does —
  the natural key needs to become a deterministic **document ID** (e.g.
  `${subject_type}:${subject_id}:${subject_relation}:${relation}:${object_type}:${object_id}`)
  so that `.set()` is naturally an upsert and duplicate INSERT events are
  harmless. This needs to be spelled out, not left implicit.
- **Freshness tracking**: the docs describe `event.as_fresh_as` and
  `freshness.as_fresh_as` events the consumer should track to know how
  stale the Firestore copy is, and a recommended `MAX_ACCEPTABLE_FRESHNESS`
  fallback pattern. Not yet discussed for this demo at all — needs its own
  decision: do we show a freshness indicator in the UI (nice teaching
  value, matches the docs' own "Evaluating Freshness on Every Request"
  section), or skip it as unnecessary demo polish?
- **Error/crash behavior of the consumer script**: the docs' idempotency
  best-practices are detailed (safe vs. unsafe replay ordering, what
  happens if the process crashes between applying an event and saving the
  token). Needs an explicit decision on how much of that rigor this demo
  consumer actually implements vs. a simplified "good enough for a demo"
  version — consistent with this repo's stated preference (CLAUDE.md: "no
  error handling for impossible scenarios") but a crashed long-running
  process is NOT an impossible scenario here, so this needs real thought,
  not a reflexive "keep it simple."
- **UI design for the comparison panel**: wireframe/layout not discussed at
  all yet — where do the two result sets + timings actually render in
  `SearchPanel`? Side-by-side columns? Stacked with a divider? Needs its
  own short design pass.
- **`.env.local` additions**: `FGA_INDEX_ID` (value known: see decision 2),
  plus confirming `FGA_API_TOKEN_ISSUER`/`FGA_API_AUDIENCE` are already set
  (required for the consumer's own client-credentials token fetch — the
  existing `fga-client.ts` only wires these up conditionally, so it's
  possible they're currently unset if not needed by the existing
  Check/ListObjects-only paths).
- **README/CLAUDE.md updates**: once built, this needs its own
  documentation pass (how to start the consumer, what `FGA_INDEX_ID` is,
  link to the FGA Permissions Index docs) — not started.

## Relevant background already gathered this session (don't re-fetch)

The user pasted three large FGA doc pages into this conversation earlier,
which remain available in conversation history if resumed in the same
session, or should be re-fetched from `https://docs.fga.dev/llms.txt` if
resumed fresh:
- **FGA Permissions Index** (concept overview — materialized view pattern,
  index locations: colocated vs. hosted, entitlements, limitations:
  conditions/contextual tuples/wildcard-but-not unsupported on the indexable
  path, eventual consistency).
- **Best Practices — Colocated Permissions Index** (idempotency/dedup
  patterns, continuation token management incl. safe-vs-unsafe replay
  ordering, freshness formula and fallback strategies, migrating between
  authorization models, querying inside managed data platforms incl. SQL
  examples and row-level-security policy patterns).
- **Permissions Index Terminology** (Search With Permissions, Indexable
  Path, Expansions, Expansion Events, Freshness definitions).
- **Getting Started with the FGA Permissions Index** (the step-by-step
  guide this whole design is based on — store/index/client setup, the
  curl-based Read Expansions walkthrough, the SQL permissions table DDL,
  and the per-language `executeStreamedApiRequest`/equivalent code samples
  that confirmed the Node SDK already supports this without an upgrade).

## Next steps when resuming

1. Re-open brainstorming at "Presenting the design" — the architecture
   decisions above are locked; what's missing is the implementation-level
   detail (collection schema, token storage transaction shape, freshness
   UI decision, error-handling rigor level, comparison UI layout).
2. Write the full spec to
   `docs/superpowers/specs/<date>-permissions-index-real-streaming-design.md`
   once those remaining decisions are made, following the same
   structure/rigor as the 2026-11-20 spec.
3. Hand off to writing-plans for a task-by-task implementation plan, same
   as the original build.
4. Before implementing: user needs to (a) confirm/add the Read Permissions
   Index scope on the FGA client credentials, (b) confirm `FGA_INDEX_ID` is
   in `.env.local`, (c) confirm a TS script runner (`tsx`/`ts-node`) is
   available or add one as a devDependency.

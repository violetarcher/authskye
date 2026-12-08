# SAML IdP-Initiated SSO + User-Info Authorization Demo

## Context

The dashboard already demonstrates several Auth0 authorization patterns as
separate nav tabs (CIBA push approval, FGA-gated MCP tools, OBO token
exchange, Kong gateway). Violet wants a new tab that demonstrates an
**IdP-initiated SAML SSO** login (her SAML enterprise connection is already
configured in Auth0 — out of scope here) and then proves two different ways
an app can go from "a user just signed in via SAML" to "extracted user info,"
gated by a new RBAC-issued scope.

This was initially pitched using a client-credentials grant for the login
itself, which doesn't fit (client credentials carries no user identity, so it
can't produce SAML-derived user claims). The corrected shape: the SAML login
remains a normal user-authentication flow bridged through Auth0's existing
OIDC redirect into this app; client credentials shows up instead as a
*separate, legitimate* second mechanism — a machine-to-machine call to the
Auth0 Management API — placed side by side with the user-delegated,
scope-gated call so the contrast between the two is obvious on screen.

The connection itself, and the RBAC role/permission wiring that puts
`read:user_info` on the Admin role, are configured by Violet directly in the
Auth0 Dashboard and are **not** part of this change.

## Scope of this change

Three small, independent pieces, all inside the existing Next.js app:

1. Request the new scope on normal logins through this app.
2. A route that enforces that scope before returning anything (proves the
   scope gates access).
3. A route that fetches the same kind of info a completely different way —
   M2M, no user token — to contrast with #2.
4. A new tab wiring both together with an explanation of the real
   architecture (SAML IdP → Auth0 → this app), told honestly: this app is a
   passive recipient of an IdP-initiated login, not the initiator.

## Design

### 1. Scope request

`src/app/api/auth/[...auth0]/route.ts`, line 46. Append `read:user_info` to
the existing inline scope string (`'openid profile email offline_access
read:reports create:reports edit:reports delete:reports read:analytics'`),
matching the existing flat-string convention for this API (no scopes-constants
file exists for the main API, unlike the MCP demo's `TOOL_SCOPES`).

This only affects **normal logins initiated through this app's own `/login`
route**. An IdP-initiated SAML login never hits that route (that's what makes
it IdP-initiated) — whatever scope/claims land on that session's access token
are governed entirely by Violet's Connection/RBAC configuration in the Auth0
Dashboard. The new tab must work correctly regardless of which path produced
the current session, so it only ever reads `session.accessTokenScope`, never
assumes a particular login path put it there.

### 2. Method 1 — user-delegated, scope-gated (`src/app/api/saml-sso/user-info/route.ts`)

`GET`, wrapped in `withApiAuthRequired`. Pattern:

```ts
const session = await getSession();
const scopes = session?.accessTokenScope?.split(' ') ?? [];
if (!scopes.includes('read:user_info')) {
  return Response.json({ error: 'Missing required scope: read:user_info', scopes }, { status: 403 });
}
const { accessToken } = await getAccessToken();
const claims = decodeJwtPayload(accessToken!); // local helper, Buffer/base64url, same shape as obo-token-exchange.ts's version
return Response.json({ scopes, claims });
```

This is the actual enforcement check — same shape as `tokenHasScope` in
`src/lib/mcp-token-validator.ts`, just reading the Next.js session's own
access token instead of a bearer header, since this route is called from the
app's own page, not an external client. The 403 branch is real and reachable
(if RBAC/role config on Violet's side doesn't grant the scope, this correctly
denies), not a decorative check — that reachability is what "proves" the
scope is doing something.

### 3. Method 2 — machine-to-machine (`src/app/api/saml-sso/user-info-m2m/route.ts`)

`GET`, wrapped in `withApiAuthRequired` *only* to know which user's profile to
fetch (`session.user.sub`) — no scope check, no user access token involved in
the actual data fetch. Uses the existing `managementClient`
(`src/lib/auth0-mgmt-client.ts`, already a client-credentials M2M client
against the Management API — no new M2M plumbing needed):

```ts
const session = await getSession();
const userId = session!.user.sub;
const { data: user } = await managementClient.users.get({ id: userId });
return Response.json({ name: user.name, email: user.email, identities: user.identities });
```

`identities` is the field worth surfacing — for a SAML-federated user it shows
the connection name/strategy, making the "this came from your SAML IdP"
provenance visible without decoding any token at all.

### 4. New tab (`src/app/saml-sso/page.tsx`, nav entry "SAML SSO" / `Fingerprint` icon)

Client component page (`'use client'`, matching `/mcp`'s pattern), not
auth-gated at the page level (`withPageAuthRequired` is NOT used) so the
explanation is visible even logged out — only the two method buttons need a
session, and show a login prompt if there isn't one.

Layout:
- **Explanation card** (static): numbered steps — (1) user authenticates at
  the external SAML IdP (outside this app), (2) IdP posts an unsolicited SAML
  Response to Auth0 for the configured connection, (3) Auth0 validates the
  assertion and bridges to a normal OIDC redirect, (4) this app receives the
  session via its existing `/api/auth/callback`. Explicitly states steps 1–3
  happen outside this codebase.
- **Method 1 card**: explains the scope-gated mechanism in one sentence, a
  button that calls `/api/saml-sso/user-info` and renders either the 403 body
  or the returned `{ scopes, claims }` (scope list with `read:user_info`
  highlighted, claims in a `<pre>` block — same collapsible-JSON convention
  `billing-form.tsx` already uses).
- **Method 2 card**: explains the M2M mechanism in one sentence, a button
  that calls `/api/saml-sso/user-info-m2m` and renders the returned profile/
  identities, labeled clearly as "no user token involved" to contrast with
  Method 1.

`src/components/sidebar-nav.tsx`: one new `Button`/`Link` entry following the
existing pattern (icon + label + active-route highlight), placed near the
other demo tabs (Agents / MCP Server / API Gateway).

### Error handling

- Method 1's 403 is a first-class, expected response, not an error path to
  swallow — the UI renders it as a clear "access denied, missing scope"
  state, not a generic failure.
- Method 2: if `managementClient.users.get` fails (network/config issue),
  return 500 with the error message, rendered as a simple error state in that
  card — no special handling needed beyond what other routes in this repo
  already do (e.g. `src/app/api/user/preferences/route.ts`'s catch block).
- Decode failures in Method 1's `decodeJwtPayload` follow the same
  try/catch-returns-null-or-error-object convention already used in
  `src/app/inspector/page.tsx` / `src/lib/obo-token-exchange.ts`.

## Out of scope

- The Auth0 Dashboard SAML connection itself (already configured by Violet).
- The RBAC permission (`read:user_info`) and its assignment to the Admin
  role (Violet's side).
- Any Auth0 Action to inject additional custom claims — not needed for this
  design, since both methods source their data from APIs that already know
  how to produce user info (the access token's own claims for Method 1, the
  Management API user record for Method 2) without requiring extra
  claims-stamping.

## Verification

- `npx tsc --noEmit` and `npm run build` after implementation.
- Manually log in through the app's normal login (now requesting
  `read:user_info`), visit `/saml-sso`, click both buttons:
  - Method 1 should return 200 with claims once the Admin role actually
    grants the scope on Violet's tenant; returns 403 before that's wired up
    tenant-side, which is correct, expected behavior, not a bug.
  - Method 2 should return profile/identities regardless of scope, proving
    it's a genuinely separate path.
- Once Violet's IdP-initiated SAML login lands a session in the app, revisit
  `/saml-sso` and confirm both methods behave identically regardless of which
  login path produced the session (SP-initiated through this app vs.
  IdP-initiated from the external IdP).

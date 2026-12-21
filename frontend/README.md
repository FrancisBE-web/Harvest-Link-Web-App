# HarvestLink Web

React frontend for the HarvestLink API. It covers all 61 API operations across buyer, supplier and coordinator roles.

Stack: React 19, TypeScript, Vite 8, React Router 8, TanStack Query 5, axios.

## Run locally

This folder is the web app of the HarvestLink repo. From the repo root:

```bash
npm --prefix web ci
npm run dev        # API on :4000
npm run dev:web    # app on http://localhost:5173
```

The API's `.env` needs `APP_URL=http://localhost:5173`.

Vite proxies `/v1` and `/dev-storage` to `DEV_API_PROXY_TARGET` (default `http://localhost:4000`), so the browser sees one origin, as in production.

Use `http://localhost:5173`, not `http://127.0.0.1:5173`: the API checks the `Origin` header, and those are different origins.

### Run only the frontend, against a deployed API

You don't need the API or a database on your machine. Point the proxy at the deployed service:

```bash
cd web
npm ci
cp .env.example .env
```

In `.env`, set `DEV_API_PROXY_TARGET` to the deployed URL, with no path:

```
DEV_API_PROXY_TARGET=https://demo-production-72ddab7d.up.railway.app
```

Then run `npm run dev` and open http://localhost:5173.

The proxy sends the API the deployed site's own `Origin` and `Host`, so the API treats the requests as same-site. Keep `VITE_API_URL` empty: setting it makes the browser call the API directly, which the API rejects as a foreign origin.

Accounts, emails and batches you create this way are real data in that deployment.

## Scripts (run in `web/`)

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server with proxy |
| `npm run build` | Typecheck, then production build to `dist/` |
| `npm run typecheck` | TypeScript only |
| `npm run api:types` | Regenerate `src/api/schema.d.ts` from the API's `../openapi.json` |

When an API route changes:
1. Run `npm run openapi:export` at the repo root.
2. Run `npm run api:types` here.
3. `npm run build` now fails at every screen whose request or response shape changed.

CI fails if `schema.d.ts` is out of date.

## Production

There is no separate frontend deploy. The repo's `Dockerfile` builds this app and copies `dist/` into the API image, and the API serves it.
- App routes get `index.html` with `Cache-Control: no-cache` and a Content-Security-Policy.
- Hashed files in `assets/` are cached for a year as immutable.
- Unknown `/v1` paths and missing files still return JSON 404s.

`VITE_API_URL` stays empty: the app calls `/v1` on its own origin.

After a deploy, a tab opened earlier may request JS chunks that no longer exist. The app reloads once automatically to pick up the new version.

## How the API layer works

- `src/api/client.ts` is the single axios instance.
  - The request interceptor adds the bearer token, and refreshes first if the token expires within 15 s.
  - The response interceptor turns every failure into an `ApiError`.
  - On `401 UNAUTHENTICATED` it refreshes once and retries the request once. Concurrent 401s share one refresh (single flight).
  - `409 REFRESH_RACE` (another tab just rotated the cookie) is retried once after a short jittered delay.
  - If refresh fails, the session ends everywhere: other tabs are signed out through `BroadcastChannel`, and the user is sent to `/login?next=…`.
- The access token lives in memory only (`src/api/tokens.ts`), never in `localStorage`. The refresh token is the API's HttpOnly cookie, scoped to `/v1/auth`.
- `src/api/errors.ts` defines `ApiError` with `status`, `code`, `message`, `details`, `requestId`, `retryAfterSeconds` and `field`.
  - Network failures and timeouts get their own codes with plain-language messages.
  - 5xx messages are replaced with a generic one, plus the request ID for support.
- `src/lib/useFormErrors.ts` maps server errors to form fields. It handles both `details.field` and TypeBox `details.fields[]` validation errors; anything that isn't a field error shows as a banner.
- `src/lib/queryClient.ts` sets the retry and error-display policy.
  - No retries on 4xx. Up to 2 retries on network errors and 5xx, honouring `Retry-After`.
  - Failed background refreshes show a toast. Mutations without their own error handling also show a toast.
- `src/api/upload.ts` sends issue photos straight to the presigned URL from a separate axios instance, so the bearer token never goes to the storage host.
- `src/api/endpoints/*` has one typed function per operation, all typed from `schema.d.ts`.

## Error-handling layers

1. A field error or banner inside the form that caused it.
2. A global toast for background failures and mutations not handled in place.
3. A per-route `ErrorBoundary`, so one broken screen doesn't blank the app, plus a root boundary.
4. A session-expiry banner on the login page after a forced logout.

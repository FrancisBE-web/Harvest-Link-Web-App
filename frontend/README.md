# HarvestLink frontend

React and Vite frontend for HarvestLink. Start the development server with:

```sh
npm install
npm run dev
```

Source is organized by responsibility: `src/pages/` contains role and journey screens,
`src/components/` contains shared UI and layout elements, `src/context/` owns shared delivery
zone state, `src/hooks/` contains reusable state, `src/api.js` is the backend boundary, and
`src/utils/` contains formatting and route helpers. Use `npm run format` to format source or
`npm run format:check` to verify Prettier formatting.

Set `VITE_API_BASE_URL` for the backend origin. The only backend endpoint currently implemented is `GET /api/health`.

## Inspect Buyer and Supplier screens without an account

Run `npm run dev`, then open `http://localhost:5173/#/dev-preview`. Choose **Preview as
Buyer** or **Preview as Supplier**. The preview uses isolated Figma sample records from
`src/data.js`, clearly labels itself as local development, and does not authenticate a
user or submit changes. Reservation, receipt, rollover, and produce-post actions only
show preview feedback; they do not call the backend.

You can also open the role previews directly:

- Buyer: `http://localhost:5173/?preview=buyer#/buyer`
- Supplier: `http://localhost:5173/?preview=supplier#/supplier`

The preview route and sample data are disabled in production builds. Live sign-in and
account flows require the backend session contract; protected API dependencies are in
[BACKEND_DEPENDENCIES.md](./BACKEND_DEPENDENCIES.md).

Coordinator accounts are not offered in public registration. Outside local development
preview mode, route guards require a backend-authenticated user with the matching role
before protected dashboards render.

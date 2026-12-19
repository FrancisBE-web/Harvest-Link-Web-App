# Backend dependencies and API integration status

## API Contract v1 review

The shared API contract now gives the frontend a route and method inventory, the Bearer
authorization convention, UUID identifiers, ISO 8601 dates, JSON bodies, role rules, and
some business rules. It does **not** yet give request-body examples, success-response
examples, validation rules, or a common error shape. Its implementation agreement says
those details must be agreed before integration.

The backend source in this repository currently registers only `GET /api/health`. The
documented auth, zone, produce, batch, reservation, order, and coordinator routes are not
implemented in the backend source yet. A documented route is a plan for the server; it
does not mean the route is already available to the frontend.

For these reasons the frontend API boundary remains explicit about unavailable capabilities.
Wiring guessed payloads now could make the UI report false success, mishandle a real session,
or send data the backend rejects. No backend files were changed.

## Details still required before connecting screens

For **each** endpoint, the backend/frontend agreement needs:

- A sample request body, or confirmation that the request has no body.
- A sample successful response, including field names and nullable fields.
- Validation and error response examples with HTTP status codes.
- Whether authentication is required and which roles may call it.
- Query parameters, filtering, sorting, and pagination, if applicable.

Authentication also needs to specify the login response fields, access-token lifetime,
refresh or re-login behavior, logout/session revocation, and how the frontend obtains the
authenticated user's role and profile. The contract says `Authorization: Bearer <access_token>`
but does not identify the token field returned by login or its lifecycle.

The current UI has several exact mapping questions to settle:

- Registration UI submits `fullName`, `business`, `phoneNumber`, `zone`, `password`, and
  `role`. Full name and business name are now collected separately. Confirm whether the
  registration request expects `business` or a different business-name field before wiring
  the live endpoint.
  The database model has `fullName`, `phoneNumber`, `zoneId`, and `role`, but no business-name
  field. Agree whether business name is supported and the exact request fields.
- The registration and recovery UI needs to know how OTP requests, verification, resend, and
  verified-user state connect. In particular, define the request/response for both OTP flows.
- The location service needs the `/api/zones` success shape and active-zone rules. The Prisma
  `Zone` model has `id`, `name`, optional `description`, and `isActive`; the current UI can
  consume `id` plus `name` or `label`.
- Marketplace browse needs the batch/produce response shape and filters (especially selected
  `zoneId`), plus pagination if the backend uses it.
- Supplier posting spans two documented operations: create a produce listing, then create a
  batch using its listing ID. Define both payloads and whether these should be one UI submit.
- Reservation needs the quantity request and reservation response; rollover needs both the
  reservation ID and the destination batch if applicable.
- Buyer receipt confirmation and issue reporting need order IDs. The current issue form accepts
  a photo, but the contract has no file-upload endpoint or upload mechanism for `imageUrl`.
- Supplier confirmation and coordinator status/issue actions need their request and response
  shapes so the frontend can update screens from server results.

## What the contract already specifies

The route inventory is in the attached copy of `backend/API_CONTRACT.md`. It covers:

- Authentication and user/profile operations under `/api/auth` and `/api/users/me`.
- Delivery-zone lookup at `GET /api/zones`.
- Produce listing create/browse/detail/update under `/api/produce`.
- Batch browse/detail, supplier batches, pause/resume, reservations, and supply confirmation.
- Buyer orders, receipt confirmation, and delivery issue creation.
- Coordinator dashboard, batch, and issue review routes.

The contract also specifies buyer/supplier public registration, coordinator invitation-only
accounts, an 80% pooling threshold, backend-owned capacity calculations, rollover/release for
unfilled reservations, and pay-on-delivery for this MVP.

## Location support

The frontend now treats a delivery zone as a backend-owned record with an opaque `id` and a
display name. The shared location context supplies the selected zone across marketplace,
registration, reservation, and supplier listing screens. Production has no location choices
until the backend publishes them. Figma location records remain confined to the clearly
labeled development preview.

The current database model cannot describe where a zone belongs or represent different
administrative structures. To support expansion without imposing a universal country/state/
city hierarchy, the backend needs a stable zone identity, active-service status, and optional
location metadata or a flexible parent/child location model. The globally unique `Zone.name`
constraint should be reviewed because zone names can repeat in different areas. Batch browse
responses should include their `zoneId` and display metadata so location filters use the
selected backend ID.

The frontend service boundary is `locationApi.listZones()` in `src/api.js`; the route is now
documented, but it remains unavailable in the backend implementation. Once the endpoint is
implemented and its response/error shapes are agreed, connect it there. The location selector
accepts a zone `id` plus either a `name` or `label`; it does not infer a location hierarchy
from field names.

## Frontend integration approach

Once the request/response contracts are confirmed and backend routes exist, add each operation
to the matching service in `src/api.js`. Components should call that service, handle loading
and errors, and render the returned backend data. The backend remains the source of truth for
authentication, roles, locations, availability, and business rules. Do not put raw `fetch`
calls in page components or treat development preview records as live data.

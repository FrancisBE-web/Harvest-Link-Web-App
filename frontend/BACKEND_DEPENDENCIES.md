# Backend dependencies

The backend source currently routes only `GET /api/health`. The Prisma schema also defines
`Zone` with `id`, globally unique `name`, optional `description`, and `isActive`; users and
batches reference a zone by `zoneId`. No route currently publishes the active zones or their
response contract.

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

The frontend service boundary is `locationApi.listZones()` in `src/api.js`; it intentionally
returns an explicit unavailable error until the route and payload are documented. Before
connecting it, publish the route, auth requirements, active-zone filtering rules, response
schema, and error format. The frontend selector accepts zone `id` plus either a `name` or
`label`; it does not infer a location hierarchy from field names.

## Other required API contracts

Before connecting real account or marketplace operations, publish route paths, payload and
response schemas, error format, and session mechanism for:

- Buyer and supplier sign-in, public buyer/supplier registration, session lookup, and sign-out.
  Coordinator accounts remain administrator-provisioned.
- Public batch browse and batch details.
- Buyer reservations, order history, receipt confirmation, delivery issues, and unfilled-batch
  rollover or release choices.
- Supplier listings, batch creation, supply confirmation, and dispatch updates.
- Coordinator batch and issue review, delivery recording, and issue resolution.
- Account/business details, zone changes, and password updates.

Unsupported operations stay behind explicit service boundaries; they do not report success or
send requests to guessed routes. The backend remains the source of truth for authentication,
availability, and business rules.

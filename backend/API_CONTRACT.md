HARVESTLINK API CONTRACT

Project: HarvestLink
Version: 1.0
Status: Team API Reference
Backend: Node.js, Express.js, PostgreSQL, Prisma
Base path: "/api"

1. Project Overview

HarvestLink is a platform that connects food vendors and restaurants with suppliers of fresh produce through pooled bulk orders.

The application allows buyers to browse produce, reserve quantities, monitor batch progress and track deliveries. Suppliers manage produce listings and batches. Coordinators oversee batches, deliveries and reported issues.

2. User Roles

Role| Responsibility
BUYER| Browse produce, reserve quantities and receive deliveries.
SUPPLIER| Create produce listings, manage batches and confirm supply.
COORDINATOR| Monitor batches, deliveries and reported issues.

Coordinator accounts: Coordinators cannot register publicly. Invitation creation is a separate restricted operation.

3. API Conventions

Development base URL:

"http://localhost:5000/api"

Authentication:

Protected endpoints use:

"Authorization: Bearer <access_token>"

General conventions:

- IDs use UUIDs.
- Dates use ISO 8601 format.
- JSON is used for request and response bodies.
- The backend validates incoming requests and enforces role-based permissions.

---

4. DEVELOPER A — AUTHENTICATION, USERS, ZONES AND PRODUCE

Responsible developer: Developer A

Authentication

Method| Endpoint| Purpose
POST| "/api/auth/register"| Register a buyer or supplier
POST| "/api/auth/verify-phone"| Verify user's phone number
POST| "/api/auth/resend-otp"| Resend phone verification OTP
POST| "/api/auth/login"| Authenticate a user
POST| "/api/auth/forgot-password"| Initiate password recovery
POST| "/api/auth/verify-reset-otp"| Verify password reset OTP
POST| "/api/auth/reset-password"| Reset user password
POST| "/api/auth/accept-invite"| Accept coordinator invitation

User management

Method| Endpoint| Purpose
GET| "/api/users/me"| View authenticated user's profile
PATCH| "/api/users/me"| Update authenticated user's profile
PATCH| "/api/users/me/password"| Change authenticated user's password

Delivery zones

Method| Endpoint| Purpose
GET| "/api/zones"| Retrieve available delivery zones

Produce listings

Method| Endpoint| Purpose
POST| "/api/produce"| Create a produce listing
GET| "/api/produce"| Browse available produce
GET| "/api/produce/:listingId"| View a specific produce listing
PATCH| "/api/produce/:listingId"| Update a produce listing

Important: Coordinator invitation creation must be handled through a separate restricted operation, not public registration.

---

5. DEVELOPER B — BATCHES AND RESERVATIONS

Responsible developer: Developer B

Batch management

Method| Endpoint| Purpose
POST| "/api/produce/:listingId/batches"| Create a batch from a produce listing
GET| "/api/batches"| Browse available batches
GET| "/api/batches/:batchId"| View batch details and pooling progress
GET| "/api/supplier/batches"| View supplier's batches
PATCH| "/api/batches/:batchId"| Edit batch details
PATCH| "/api/batches/:batchId/pause"| Pause new reservations
PATCH| "/api/batches/:batchId/resume"| Resume reservations

Reservations

Method| Endpoint| Purpose
POST| "/api/batches/:batchId/reservations"| Reserve a quantity of produce
GET| "/api/reservations/me"| View buyer reservations
POST| "/api/reservations/:reservationId/rollover"| Move reservation to another batch
POST| "/api/reservations/:reservationId/release"| Release reservation

Supplier confirmation

Method| Endpoint| Purpose
POST| "/api/batches/:batchId/confirm-supply"| Supplier confirms available supply

Batch and reservation business rules

- A batch represents one crop, one delivery zone, one pickup date and one target quantity.
- The pooling confirmation threshold is 80%.
- Reservations must not exceed available batch capacity.
- The backend calculates pooling progress.
- The batch deadline must be enforced.
- Suppliers can pause and resume reservations.
- When a batch fails, buyers choose whether to roll over or release their reservations.
- Suppliers confirm available supply when the batch is ready.

---

6. DEVELOPER C — ORDERS, DELIVERY AND COORDINATOR

Responsible developer: Developer C

Orders and delivery

Method| Endpoint| Purpose
GET| "/api/orders/me"| View buyer's orders
GET| "/api/orders/:orderId"| View order details
POST| "/api/orders/:orderId/confirm-receipt"| Buyer confirms receipt
POST| "/api/orders/:orderId/issues"| Report a delivery issue

Coordinator operations

Method| Endpoint| Purpose
GET| "/api/coordinator/dashboard"| View coordinator dashboard
GET| "/api/coordinator/batches"| Monitor batches
PATCH| "/api/coordinator/batches/:batchId/status"| Update batch/delivery status
GET| "/api/coordinator/issues"| View reported delivery issues
PATCH| "/api/coordinator/issues/:issueId"| Review and update a delivery issue

Only authenticated coordinators can access coordinator endpoints.

---

7. SHARED BUSINESS RULES

1. Buyers and suppliers can register publicly.
2. Coordinators are invitation-only.
3. Authentication uses phone number and password.
4. Phone verification uses OTP.
5. Buyers and suppliers provide business information.
6. Buyers browse produce and batches available in their delivery zone.
7. A batch reaches its pooling threshold at 80%.
8. The backend controls reservation capacity and pooling calculations.
9. Suppliers confirm available supply.
10. Buyers choose rollover or release when a batch fails.
11. Buyers confirm receipt of delivered orders.
12. Delivery issues can be reported within 24 hours of receipt.
13. Coordinators monitor batches, deliveries and reported issues.
14. Payment is pay-on-delivery. Online payment integration is excluded from this MVP.

---

8. DEVELOPER RESPONSIBILITIES

Developer| Assigned modules
Developer A| Authentication, users, zones and produce
Developer B| Batches and reservations
Developer C| Orders, delivery and coordinator

9. IMPLEMENTATION AGREEMENT

- All developers must follow the agreed endpoint paths and HTTP methods.
- Frontend developers should use this document as their API integration reference.
- Backend developers must enforce authentication and role-based authorization.
- Request bodies, response structures and validation rules must be agreed between frontend and backend before integration.
- Any proposed endpoint changes must be communicated to the team before implementation.

HarvestLink API Contract — Shared reference for frontend and backend development.
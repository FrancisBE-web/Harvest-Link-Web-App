# HarvestLink — Backend

HarvestLink is a mobile-first platform that connects small food businesses
(buyers) with farmers and produce aggregators (suppliers) through pooled bulk orders.

Buyers combine their produce requirements into shared batches, helping them
access competitive prices and share delivery costs, while giving suppliers
more predictable demand.

This repository contains the backend API for the HarvestLink MVP.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Environment Variables](#environment-variables)
- [Database & Prisma 7](#database--prisma-7)
- [Running the Server](#running-the-server)
- [Authentication](#authentication)
- [API Reference](#api-reference)
- [Background Jobs](#background-jobs)
- [Data Models](#data-models)
- [Branch Workflow](#branch-workflow)
- [Troubleshooting](#troubleshooting)

---

## Tech Stack

- **Runtime:** Node.js (v18+)
- **Framework:** Express.js v5 (ES Modules, `"type": "module"`)
- **Database:** PostgreSQL
- **ORM:** Prisma v7.10.1 + `@prisma/adapter-pg` + `pg`
- **Auth:** JWT (`jsonwebtoken`) + `bcryptjs`
- **Validation:** `joi` (to be added)
- **Jobs:** `setInterval` (hourly deadline checker)
- **Dev:** `nodemon`

## Project Structure
backend/
├── prisma/
│   ├── schema.prisma
│   └── prisma7.config.ts
├── src/
│   ├── config/
│   │   └── prisma.js  # Prisma Client singleton (Prisma 7 + adapter-pg)
│   ├── middlewares/
│   │   └── auth.js # protect + authorize(temporary JWT)
│   ├── modules/
│   │   ├── orders/
│   │   │   ├── orders.service.js
│   │   │   ├── orders.controller.js
│   │   │   └── orders.routes.js
│   │   └── coordinator/
│   │       ├── coordinator.service.js
│   │       ├── coordinator.controller.js
│   │       ├── coordinator.routes.js
│   │       ├── issues.service.js
│   │       └── issues.controller.js
│   ├── jobs/
│   │   └── batchDeadline.job.js   # Hourly deadline checker
│   ├── app.js        # Express app + route registration
│   └── server.js      # Server entry + job starter
├── .env                # NEVER commit this
├── .env.example        # Safe template - commit this
├── package.json
└── README.mdjavascript
## Prerequisites

- Node.js v18 or higher
- npm
- PostgreSQL (local or hosted e.g. Supabase / Neon / Railway)
- Git

## Setup

### 1. Clone

```bash
git clone https://github.com/FrancisBE-web/Harvest-Link-Web-App.git
cd Harvest-Link-Web-App/backend2. Installbashnpm installEnvironment Variables
Copy example:bashcp .env.example .envFill in your real values in .env:envDATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/harvestlink?schema=public"
PORT=5000
JWT_SECRET=your-super-secret-jwt-key-here⚠️ SECURITY: Never commit your real .env.
.gitignore already has:javascript.env
.env.*
!.env.exampleOnly .env.example should be pushed.Database & Prisma 7
This project uses Prisma 7. The client is generated to node_modules/@prisma/client.
IMPORTANT: Prisma 7 needs DATABASE_URL even just to generate. If your .env has DATABASE_URL= empty, generate will fail with:javascriptCannot resolve environment variable: DATABASE_URLFix: put at least a dummy URL in .env for generation, then replace with the real one later.
Generate Clientbashnpx prisma generateYou should see:javascript✔ Generated Prisma Client (v7.10.1) to .\node_modules\@prisma\clientCreate Database (local only)
If you use a local Postgres:bashcreatedb harvestlink
# or
psql -U postgres -c "CREATE DATABASE harvestlink;"Migrate bash npx prisma migrate dev --name initPrisma Studiobash npx prisma studioRunning the Server
Development:bash npm run devProduction:bash npm startServer runs on:javascripthttp://localhost:5000Health check:javascriptGET /api/healthResponse:json
{
  "success": true,
  "message": "HarvestLink API is running"
}
Note: GET /favicon.ico 404 in logs is normal — it's just the browser asking for an icon.Authentication
All /api/orders and /api/coordinator routes require JWT:javascriptAuthorization: Bearer <your-jwt-token>Route GroupWho can access/api/orders/*Any logged-in user (protect)/api/coordinator/*COORDINATOR only (protect + authorize('COORDINATOR'))There is NO ADMIN role in this project. UserRole is only BUYER, SUPPLIER, COORDINATOR.There is NO email field in User. Login is by phoneNumber. When Dev A builds login, token must be signed as:jsjwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET)src/middlewares/auth.js is a temporary minimal JWT middleware. It will be replaced by Dev A's full Auth module.API Reference
Base URL: http://localhost:5000/api
Orders (Buyer)
1. Get My OrdershttpGET /api/orders/me?status=IN_TRANSIT&page=1&limit=20Response:json{
  "success": true,
  "data": 
  [
    {
      "id": "order_123",
      "quantity": "20.00",
      "status": "IN_TRANSIT",
      "batch": {
        "id": "batch_123",
        "listing": {
          "produceName": "TOMATO",
          "supplier": { "fullName": "Green Farms" }
        }
      },
      "issues": []
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
2. Get One OrderhttpGET /api/orders/:orderIdReturns order + batch + listing + supplier + zone + batch status timeline (batch.statusEvents) + issues.
Note: Status history lives on Batch, not on BatchOrder. BatchOrder has no statusEvents relation in this schema.3. Confirm ReceipthttpPOST /api/orders/:orderId/confirm-receiptWho: Buyer who owns the order.
Rules:
Only IN_TRANSIT orders can be confirmed in this schemaRESERVED → cannot confirm yetDELIVERED → already delivered (400)There is no CONFIRMED / SHIPPED in ReservationStatusReal ReservationStatus: RESERVED, IN_TRANSIT, DELIVERED, RELEASED, CANCELLED
What happens:
Order status → DELIVEREDSets deliveredAt = now()No StatusEvent is created here because StatusEvent in this schema is batch-level only (BatchStatus). Creating one would mark the whole batch delivered when only one buyer confirms.Response:json
{
  "success": true,
  "message": "Delivery confirmed",
  "data": { "id": "order_123", "status": "DELIVERED", "deliveredAt": "..." }
}
4. Report an IssuehttpPOST /api/orders/:orderId/issuesBody:json
{
  "description": "Tomatoes arrived damaged and soft",
  "imageUrl": "https://storage.example.com/issues/photo-123.jpg"
}
Only imageUrl is stored in PostgreSQL. The actual image file is stored in image storage. imageUrl is required in the schema (String, not optional).Creates a DeliveryIssue with status OPEN.
Coordinator
1. DashboardhttpGET /api/coordinator/dashboardResponse:json
{
  "success": true,
  "data": 
  {
    "activeBatches": 5,
    "confirmedBatches": 2,
    "pooledBatches": 2,
    "openIssues": 3,
    "totalOrders": 42
  }
}
confirmedBatches is kept for frontend compatibility, but it counts POOLED batches. There is no CONFIRMED in BatchStatus.Real BatchStatus: OPEN, POOLED, IN_TRANSIT, DELIVERED, RELEASED
2. View BatcheshttpGET /api/coordinator/batches
GET /api/coordinator/batches?status=OPEN
GET /api/coordinator/batches?status=POOLEDEach batch includes:json
{
  "id": "batch_123",
  "status": "OPEN",
  "targetQuantity": "100.00",
  "reservedQuantity": "65.00",
  "minimumPercentage": 80,
  "minimumRequired": 80,
  "pooledQuantity": 65,
  "totalBuyers": 4,
  "progress": 65,
  "deadline": "2026-12-15T00:00:00.000Z",
  "listing": { "produceName": "TOMATO" }
}
pooledQuantity = reservedQuantity (real DB field)targetQuantity = full target (real DB field)minimumRequired = targetQuantity _ minimumPercentage / 100 (e.g. 100 _ 80% = 80)progress = reservedQuantity / targetQuantity * 1003. Update Batch StatushttpPATCH /api/coordinator/batches/:batchId/statusBody:json{
  "status": "IN_TRANSIT",
  "note": "Truck left farm"
}Allowed: OPEN, POOLED, IN_TRANSIT, DELIVERED, RELEASED
What happens:
Updates Batch.statusCreates StatusEvent with changedById (coordinator id), previousStatus, newStatusIssues (Coordinator)
1. View All IssueshttpGET /api/coordinator/issues
GET /api/coordinator/issues?status=OPENReal IssueStatus: OPEN, UNDER_REVIEW, RESOLVED, REJECTED
Note: UNDER_REVIEW, not IN_REVIEW.2. Update Issue StatushttpPATCH /api/coordinator/issues/:issueIdBody:json
{
  "status": "RESOLVED",
  "resolutionNote": "Refunded buyer"
}
⚠️ Corrected endpoint: PATCH /api/coordinator/issues/:issueId — NOT /issues/:issueId/status.What happens:
Updates DeliveryIssue.statusIf RESOLVED or REJECTED → sets resolvedById + resolvedAtIf reopened to OPEN / UNDER_REVIEW → clears resolverBackground Jobs
File: src/jobs/batchDeadline.job.js
Function: checkDeadlines()
Runs every hour via setInterval in server.js, plus once on startup. Wrapped in try/catch so a job failure never crashes the server.
Logic
Find batches where deadline <= now AND status = OPENFor each batch:javascript   minimumRequired = targetQuantity * minimumPercentage / 100If reservedQuantity < minimumRequired:Batch → RELEASEDAll RESERVED orders in batch → RELEASEDElse:Batch → POOLED (NOT CONFIRMED)Create StatusEvent:js   {
     batchId,
     changedById: <real coordinator id>, // NOT 'SYSTEM'
     previousStatus: 'OPEN',
     newStatus: 'POOLED' | 'RELEASED',
     note: 'Deadline reached...'
   }Why not changedBy: 'SYSTEM'? StatusEvent.changedById is a foreign key to User.id and is required. There is no User with id 'SYSTEM', so Prisma would throw a FK violation. The job uses the first COORDINATOR user as the system actor. If you want true SYSTEM events, Dev B must make changedById nullable (String?) in the schema.Data Models
Reused existing Prisma models — no new models created for this feature:Prisma ModelUsed AsBatchBatch / pooled group. Fields: targetQuantity, reservedQuantity, minimumPercentage, deadline, pickupDate, statusBatchOrderOrder / Reservation. Fields: buyerId, quantity, status, deliveredAt. Relation issues (not deliveryIssues)StatusEventBatch status history. Fields: batchId, previousStatus: BatchStatus?, newStatus: BatchStatus, changedById, note. No batchOrderId, no changedByDeliveryIssueIssue. Fields: batchOrderId, buyerId, description, imageUrl, status, resolutionNote, resolvedById, resolvedAtProduceListingListing. Fields: produceName: TOMATO | PEPPER, supplier, quantityAvailable, pricePerUnit. Batch accesses it via batch.listingUserFields: fullName, phoneNumber (unique, login key), passwordHash, role: BUYER | SUPPLIER | COORDINATOR, isActive. No email, no ADMINBranch Workflow
Never work directly on main or dev.bashgit fetch origin
git switch dev
git pull origin dev
git switch -c feature/orders
git add .
git commit -m "feat(orders): add orders, coordinator, issues"
git push -u origin feature/ordersThen open PR on GitHub: Base: dev ← Compare: feature/orders
Troubleshooting
Cannot resolve environment variable: DATABASE_URL on prisma generate:
Your .env has DATABASE_URL= empty. Put a dummy URL for generation:javascript  DATABASE_URL="postgresql://postgres:postgres@localhost:5432/harvestlink?schema=public"PrismaClient is not exported from @prisma/client:
You haven't generated yet. Run npx prisma generate.Database 'harvestlink' does not exist on startup:
Expected with dummy URL. Create it: createdb harvestlink then npx prisma migrate dev --name init, or replace .env with the real hosted URL from your teammate.Unknown argument 'email' / 'changedBy' / 'orders' / 'produce':
Those fields don't exist in this schema. See Data Models for real field names.Port already in use:
Change PORT in .env to 5001.Unauthorized on coordinator routes:
Token must have role COORDINATOR. Buyer tokens cannot access /api/coordinator/*.Team
Dev A: Auth + UsersDev B: Produce + Suppliers + BatchesDev C (this PR): Orders + Coordinator + Issues + Background JobsDev D: FrontendLicense
For educational / MVP use — HarvestLink Team.
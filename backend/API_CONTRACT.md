Orders, Coordinator (dashboard / batches / issues), Batch Deadline Job
Right now only GET /api/health is live because the other modules are still in PRs / not merged to dev yet. My modules are code-complete — they become testable as soon as my PR is merged + DATABASE_URL is real.

1. Base format for ALL endpoints
Base URL: http://localhost:5000/api (prod: our deployed URL)

Success envelope:
{
  "success": true,
  "message": "Orders fetched",
  "data": { "...": "..." }
}

Error envelope:

{
  "success": false,
  "message": "Order not found",
  "error": "NOT_FOUND"
}

Auth header (for all protected routes)
Authorization: Bearer <accessToken>

2. MY MODULES - Full JSON contract

A) Orders - Buyer

1. GET /api/orders/me?status=&page=1&limit=10
Auth: Yes, BUYER only
Request body: NoneSuccess 200:json{
  "success": true,
  "data": {
    "orders": [
      {
        "id": "ord_1",
        "status": "RESERVED",
        "quantity": 10,
        "totalPrice": 50000,
        "createdAt": "2026-12-14T10:00:00.000Z",
        "batch": {
          "id": "batch_1",
          "status": "POOLED",
          "deadline": "2026-12-20T00:00:00.000Z",
          "listing": {
            "produceName": "Tomatoes",
            "unit": "kg",
            "pricePerUnit": 5000
          }
        }
      }
    ],
    "pagination": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 }
  }
}
Errors: 401 no token, 403 not BUYER

2. GET /api/orders/:orderId
Auth: Yes, BUYER (must own order), COORDINATOR can also view
Request body: None

Success 200:
{
  "success": true,
  "data": {
    "id": "ord_1",
    "status": "IN_TRANSIT",
    "quantity": 10,
    "batch": {
      "id": "batch_1",
      "status": "IN_TRANSIT",
      "statusEvents": [
        { "status": "OPEN", "createdAt": "2026-12-10T10:00:00Z", "changedById": "coord_1" },
        { "status": "POOLED", "createdAt": "2026-12-12T10:00:00Z", "changedById": "coord_1" }
      ]
    }
  }
}
Errors: 404 - Order not found, 403 - Not your order

3. POST /api/orders/:orderId/confirm-receipt
Auth: Yes, BUYER only
Request body: None (confirmation is the action)

Success 200:
{
  "success": true,
  "message": "Delivery confirmed",
  "data": { "id": "ord_1", "status": "DELIVERED", "deliveredAt": "2026-12-15T09:00:00.000Z" }
}
Errors:
400 - {message: "Only IN_TRANSIT orders can be confirmed"}
404 - Order not found
403 - Not your order

4. POST /api/orders/:orderId/issues - Delivery Issue
Auth: Yes, BUYER only
Request body:
{
  "description": "Tomatoes arrived spoilt, 3kg damaged",
  "imageUrl": "https://res.cloudinary.com/.../spoilt.jpg"
}

Success 201:

{
  "success": true,
  "message": "Issue reported",
  "data": {
    "id": "iss_1",
    "orderId": "ord_1",
    "description": "Tomatoes arrived spoilt, 3kg damaged",
    "imageUrl": "https://res.cloudinary.com/.../spoilt.jpg",
    "status": "PENDING",
    "createdAt": "2026-12-15T09:10:00.000Z"
  }
}
Errors:
400 - {message: "description and imageUrl are required"}
404 - Order not found
403 - Not your order

B) Coordinator - Dashboard, Batches, Issues

5. GET /api/coordinator/dashboard
Auth: Yes, COORDINATOR only
Request body: None

Success 200:
{
  "success": true,
  "data": {
    "activeBatches": 5,
    "pooledBatches": 2,
    "openIssues": 3,
    "totalOrders": 42,
    "confirmedBatches": 2
  }
}
Note: confirmedBatches = POOLED batches. There is NO CONFIRMED status in the schema.

6. GET /api/coordinator/batches?status=OPEN
Auth: Yes, COORDINATOR
Request body: None
Query: status can be OPEN, POOLED, IN_TRANSIT, DELIVERED, RELEASED, CANCELLED

Success 200:
{
  "success": true,
  "data": [
    {
      "id": "batch_1",
      "status": "OPEN",
      "targetQuantity": 100,
      "reservedQuantity": 45,
      "minimumPercentage": 70,
      "progress": 45,
      "pooledQuantity": 0,
      "deadline": "2026-12-20T00:00:00.000Z",
      "listing": { "produceName": "Tomatoes", "unit": "kg" }
    }
  ]
}

7. PATCH /api/coordinator/batches/:batchId/status
Auth: Yes, COORDINATOR
Request body:
{
  "status": "IN_TRANSIT",
  "note": "Truck left Mile 12"
}

Success 200:

{
  "success": true,
  "data": {
    "id": "batch_1",
    "status": "IN_TRANSIT",
    "statusEvents": [
      { "status": "IN_TRANSIT", "changedById": "coord_1", "createdAt": "2026-12-15T10:00:00Z" }
    ]
  }
}
Errors: 400 - Invalid status transition, 404 - Batch not found

8. GET /api/coordinator/issues?status=PENDING
Auth: Yes, COORDINATOR
Request body: None

Success 200:
{
  "success": true,
  "data": [
    {
      "id": "iss_1",
      "description": "Tomatoes arrived spoilt",
      "imageUrl": "https://...",
      "status": "PENDING",
      "orderId": "ord_1",
      "createdAt": "2026-12-15T09:10:00Z"
    }
  ]
}

9. PATCH /api/coordinator/issues/:issueId
Auth: Yes, COORDINATOR
Request body:
{
  "status": "RESOLVED"
}
Allowed: PENDING, UNDER_REVIEW, RESOLVED, REJECTED — Note: it's UNDER_REVIEW, NOT IN_REVIEW.
Success 200:
{
  "success": true,
  "data": {
    "id": "iss_1",
    "status": "RESOLVED",
    "resolvedById": "coord_1",
    "resolvedAt": "2026-12-15T11:00:00.000Z"
  }
}
Errors: 400 - Invalid issue status, 404 - Issue not 

4. PHOTO UPLOAD - Special Clarification (Issue Flow)

Frontend collects a photo, but my contract expects imageUrl (string), not a file. Here is why + what to do:
Current contract (no backend upload yet):
Frontend uploads photo directly to Cloudinary/Supabase Storage from the browser
Get back a URLSend that URL as imageUrl in POST /api/orders/:orderId/issues

Do NOT do this for now:
Do NOT send multipart/form-data to /issues — it will fail, it expects JSON
Do NOT send base64 string — it will break DB (too long) and be slow

If we add backend upload later, it will be:

POST /api/uploads/issue-photo
Content-Type: multipart/form-data
Body: photo: <file>
Response 201: { success: true, data: { imageUrl: "https://..." }}

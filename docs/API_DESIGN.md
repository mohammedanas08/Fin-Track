# FinTrack API Design

**Version:** v1.0  
**Base URL (Production):** `https://fin-track.vercel.app/api/v1`  
**Base URL (Development):** `http://localhost:8000/api/v1`  
**Protocol:** HTTPS (enforced in production)  
**Data Format:** JSON (unless otherwise noted for file uploads)  
**Authentication:** JWT Bearer Token (see [Authentication](#authentication))

---

## Table of Contents

1. [Versioning Strategy](#versioning-strategy)
2. [Authentication](#authentication)
   - [JWT Token Structure](#jwt-token-structure)
   - [Token Lifecycle](#token-lifecycle)
3. [Error Response Format](#error-response-format)
4. [Pagination Format](#pagination-format)
5. [Rate Limiting](#rate-limiting)
6. [Common Headers](#common-headers)
7. [Endpoints](#endpoints)
   - [/api/v1/auth — Authentication](#apiv1auth--authentication)
   - [/api/v1/users — User Profile](#apiv1users--user-profile)
   - [/api/v1/accounts — Financial Accounts](#apiv1accounts--financial-accounts)
   - [/api/v1/categories — Categories](#apiv1categories--categories)
   - [/api/v1/transactions — Transactions](#apiv1transactions--transactions)
   - [/api/v1/budgets — Budgets](#apiv1budgets--budgets)
   - [/api/v1/savings — Savings Goals](#apiv1savings--savings-goals)
   - [/api/v1/borrowed-lent — Borrowed & Lent](#apiv1borrowed-lent--borrowed--lent)
   - [/api/v1/receipts — Receipts](#apiv1receipts--receipts)
   - [/api/v1/reports — Reports](#apiv1reports--reports)
   - [/api/v1/import — Data Import](#apiv1import--data-import)
   - [/api/v1/sync — Offline Sync](#apiv1sync--offline-sync)
8. [Shared Schemas Reference](#shared-schemas-reference)

---

## Versioning Strategy

FinTrack uses **URL path versioning**. All API endpoints are prefixed with `/api/v1/`.

```
https://fin-track.vercel.app/api/v1/<resource>
```

### Versioning Rules

| Rule | Detail |
|---|---|
| **Current stable version** | `v1` |
| **Breaking changes** | Bump to `v2`, keep `v1` running for 90 days |
| **Non-breaking additions** | Added within `v1` (new fields, new optional params) |
| **Deprecation notice** | Returned in `Deprecation` response header |
| **Sunset header** | `Sunset: <RFC 7231 date>` signals end-of-life |

The Vercel `vercel.json` rewrites map `/api/v1/*` to the FastAPI Vercel Function handler:

```json
{
  "rewrites": [
    { "source": "/api/v1/(.*)", "destination": "/api/index.py" }
  ]
}
```

Future versions will use `/api/v2/*` mapped to a separate function or the same function with internal routing.

---

## Authentication

FinTrack uses **JWT (JSON Web Token)** Bearer authentication for all protected endpoints. Tokens are issued at login and registration.

### JWT Token Structure

#### Access Token

```json
{
  "header": {
    "alg": "HS256",
    "typ": "JWT"
  },
  "payload": {
    "sub": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "type": "access",
    "iat": 1700000000,
    "exp": 1700000900,
    "jti": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
  }
}
```

| Claim | Type | Description |
|---|---|---|
| `sub` | UUID string | User ID |
| `email` | string | User email address |
| `type` | string | `"access"` or `"refresh"` |
| `iat` | Unix timestamp | Issued at |
| `exp` | Unix timestamp | Expiry (access: 15 min, refresh: 30 days) |
| `jti` | UUID string | Unique token ID (for revocation) |

#### Refresh Token

```json
{
  "header": {
    "alg": "HS256",
    "typ": "JWT"
  },
  "payload": {
    "sub": "550e8400-e29b-41d4-a716-446655440000",
    "type": "refresh",
    "session_id": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
    "iat": 1700000000,
    "exp": 1702592000,
    "jti": "c3d4e5f6-a7b8-9012-cdef-123456789012"
  }
}
```

### Token Lifecycle

```
Register/Login → Access Token (15 min) + Refresh Token (30 days)
         │
         ├─ Access Token expires → POST /api/v1/auth/refresh
         │         → New Access Token (15 min)
         │
         └─ Refresh Token expires → User must log in again
```

### Authorization Header Format

```
Authorization: Bearer <access_token>
```

---

## Error Response Format

All API errors follow a consistent structure.

### Error Response Schema

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "email",
        "message": "Invalid email format",
        "type": "value_error"
      }
    ],
    "request_id": "req_a1b2c3d4e5f6",
    "timestamp": "2024-11-29T10:30:00Z"
  }
}
```

| Field | Type | Description |
|---|---|---|
| `error.code` | string | Machine-readable error code |
| `error.message` | string | Human-readable summary |
| `error.details` | array | Field-level validation errors (optional) |
| `error.request_id` | string | Unique request identifier for support |
| `error.timestamp` | ISO 8601 | When the error occurred |

### Standard Error Codes

| HTTP Status | Error Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Request body / query param failed validation |
| 400 | `BAD_REQUEST` | Malformed request |
| 401 | `UNAUTHORIZED` | Missing or invalid JWT |
| 401 | `TOKEN_EXPIRED` | JWT has expired |
| 401 | `INVALID_CREDENTIALS` | Wrong email/password |
| 403 | `FORBIDDEN` | Authenticated but not authorised |
| 404 | `NOT_FOUND` | Resource does not exist |
| 409 | `CONFLICT` | Duplicate resource (e.g., email taken) |
| 413 | `PAYLOAD_TOO_LARGE` | File exceeds size limit |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Wrong content type for upload |
| 422 | `UNPROCESSABLE_ENTITY` | Semantic validation failure |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Unexpected server error |
| 503 | `SERVICE_UNAVAILABLE` | Downstream service (Neon DB) unavailable |

---

## Pagination Format

List endpoints that may return large datasets support cursor- and offset-based pagination via query parameters.

### Request Parameters

| Parameter | Type | Default | Description |
|---|---|---|---|
| `page` | integer | `1` | Page number (1-indexed) |
| `page_size` | integer | `20` | Items per page (max: `100`) |
| `sort_by` | string | resource-specific | Column to sort by |
| `sort_order` | string | `desc` | `asc` or `desc` |

### Paginated Response Envelope

```json
{
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "page_size": 20,
    "total_items": 342,
    "total_pages": 18,
    "has_next": true,
    "has_prev": false,
    "next_page": 2,
    "prev_page": null
  },
  "meta": {
    "request_id": "req_a1b2c3d4",
    "timestamp": "2024-11-29T10:30:00Z"
  }
}
```

---

## Rate Limiting

FinTrack uses **slowapi** (Starlette middleware wrapping `limits`) for rate limiting on the FastAPI backend. Rate limit state is stored in Vercel KV (Redis-compatible).

### Default Limits

| Tier | Limit | Window |
|---|---|---|
| Anonymous | 20 req | 1 minute |
| Authenticated | 200 req | 1 minute |
| File Upload endpoints | 10 req | 1 minute |
| Report / Export endpoints | 5 req | 1 minute |
| Auth endpoints (login/register) | 10 req | 1 minute |

### Rate Limit Response Headers

Every response includes these headers:

```
X-RateLimit-Limit: 200
X-RateLimit-Remaining: 187
X-RateLimit-Reset: 1700000060
X-RateLimit-Window: 60
Retry-After: 15        (only on 429 responses)
```

### 429 Response Body

```json
{
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many requests. Please try again in 15 seconds.",
    "request_id": "req_a1b2c3",
    "timestamp": "2024-11-29T10:30:00Z"
  }
}
```

---

## Common Headers

### Request Headers

| Header | Required | Description |
|---|---|---|
| `Authorization` | On protected routes | `Bearer <access_token>` |
| `Content-Type` | On POST/PUT/PATCH | `application/json` or `multipart/form-data` |
| `Accept` | Optional | `application/json` (default) |
| `X-Request-ID` | Optional | Client-provided idempotency / tracing ID |
| `X-Client-Version` | Optional | Frontend app version (for analytics) |

### Response Headers

| Header | Description |
|---|---|
| `Content-Type` | `application/json` or appropriate MIME type |
| `X-Request-ID` | Echoed or generated request ID |
| `X-RateLimit-*` | Rate limit information (see above) |
| `Deprecation` | ISO 8601 date when endpoint is deprecated |
| `Sunset` | ISO 8601 date when endpoint will be removed |

---

## Endpoints

---

## `/api/v1/auth` — Authentication

### POST `/api/v1/auth/register`

Register a new FinTrack user account.

- **Auth Required:** No
- **Rate Limit:** 10/minute per IP

#### Request Body

```json
{
  "full_name": "Rahul Sharma",
  "email": "rahul@example.com",
  "password": "StrongP@ssw0rd",
  "currency": "INR",
  "timezone": "Asia/Kolkata"
}
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `full_name` | string | Yes | 2–100 chars |
| `email` | string | Yes | Valid email, unique |
| `password` | string | Yes | Min 8 chars, 1 uppercase, 1 digit, 1 special |
| `currency` | string | No | ISO 4217 (default: `"INR"`) |
| `timezone` | string | No | IANA tz (default: `"Asia/Kolkata"`) |

#### Response `201 Created`

```json
{
  "data": {
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "full_name": "Rahul Sharma",
      "email": "rahul@example.com",
      "currency": "INR",
      "timezone": "Asia/Kolkata",
      "created_at": "2024-11-29T10:30:00Z"
    },
    "tokens": {
      "access_token": "<jwt_access_token>",
      "refresh_token": "<jwt_refresh_token>",
      "token_type": "bearer",
      "expires_in": 900
    }
  }
}
```

| Status | Meaning |
|---|---|
| `201` | Account created, tokens issued |
| `400` | Validation error |
| `409` | Email already registered |
| `429` | Rate limited |

---

### POST `/api/v1/auth/login`

Authenticate with email and password.

- **Auth Required:** No
- **Rate Limit:** 10/minute per IP

#### Request Body

```json
{
  "email": "rahul@example.com",
  "password": "StrongP@ssw0rd"
}
```

#### Response `200 OK`

```json
{
  "data": {
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "full_name": "Rahul Sharma",
      "email": "rahul@example.com",
      "currency": "INR",
      "timezone": "Asia/Kolkata",
      "last_login_at": "2024-11-29T10:30:00Z"
    },
    "tokens": {
      "access_token": "<jwt_access_token>",
      "refresh_token": "<jwt_refresh_token>",
      "token_type": "bearer",
      "expires_in": 900
    }
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Authenticated, tokens issued |
| `400` | Validation error |
| `401` | Invalid credentials |
| `423` | Account locked (too many failed attempts) |
| `429` | Rate limited |

---

### POST `/api/v1/auth/refresh`

Exchange a valid refresh token for a new access token.

- **Auth Required:** No (refresh token in body)
- **Rate Limit:** 30/minute per IP

#### Request Body

```json
{
  "refresh_token": "<jwt_refresh_token>"
}
```

#### Response `200 OK`

```json
{
  "data": {
    "access_token": "<new_jwt_access_token>",
    "token_type": "bearer",
    "expires_in": 900
  }
}
```

| Status | Meaning |
|---|---|
| `200` | New access token issued |
| `401` | Invalid or expired refresh token |
| `429` | Rate limited |

---

### POST `/api/v1/auth/logout`

Revoke the current session's tokens.

- **Auth Required:** Yes
- **Rate Limit:** 30/minute

#### Request Body

```json
{
  "refresh_token": "<jwt_refresh_token>"
}
```

#### Response `200 OK`

```json
{
  "data": {
    "message": "Logged out successfully"
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Session revoked |
| `401` | Unauthorized |

---

### POST `/api/v1/auth/forgot-password`

Request a password reset email.

- **Auth Required:** No
- **Rate Limit:** 5/minute per IP

#### Request Body

```json
{
  "email": "rahul@example.com"
}
```

#### Response `200 OK`

```json
{
  "data": {
    "message": "If the email exists, a reset link has been sent."
  }
}
```

---

### POST `/api/v1/auth/reset-password`

Reset password using the token from email.

- **Auth Required:** No

#### Request Body

```json
{
  "token": "<password_reset_token>",
  "new_password": "NewP@ssw0rd!"
}
```

#### Response `200 OK`

```json
{
  "data": {
    "message": "Password reset successfully. Please log in."
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Password reset |
| `400` | Weak password |
| `401` | Invalid or expired reset token |

---

## `/api/v1/users` — User Profile

### GET `/api/v1/users/me`

Get the current authenticated user's profile.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "full_name": "Rahul Sharma",
    "email": "rahul@example.com",
    "avatar_url": null,
    "currency": "INR",
    "timezone": "Asia/Kolkata",
    "language": "en",
    "notification_preferences": {
      "email_reports": true,
      "budget_alerts": true,
      "savings_reminders": false
    },
    "created_at": "2024-11-01T08:00:00Z",
    "updated_at": "2024-11-29T10:30:00Z"
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Profile returned |
| `401` | Unauthorized |

---

### PATCH `/api/v1/users/me`

Update the current user's profile. All fields are optional.

- **Auth Required:** Yes

#### Request Body

```json
{
  "full_name": "Rahul K. Sharma",
  "currency": "INR",
  "timezone": "Asia/Kolkata",
  "language": "hi",
  "notification_preferences": {
    "email_reports": false,
    "budget_alerts": true,
    "savings_reminders": true
  }
}
```

#### Response `200 OK`

Returns the updated user object (same schema as GET `/api/v1/users/me`).

| Status | Meaning |
|---|---|
| `200` | Profile updated |
| `400` | Validation error |
| `401` | Unauthorized |

---

### PATCH `/api/v1/users/me/password`

Change the authenticated user's password.

- **Auth Required:** Yes

#### Request Body

```json
{
  "current_password": "OldP@ssw0rd!",
  "new_password": "NewP@ssw0rd!"
}
```

#### Response `200 OK`

```json
{
  "data": {
    "message": "Password changed successfully. All other sessions have been revoked."
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Password changed, sessions invalidated |
| `400` | Weak new password |
| `401` | Current password incorrect |

---

### DELETE `/api/v1/users/me`

Permanently delete the user's account and all associated data.

- **Auth Required:** Yes

#### Request Body

```json
{
  "password": "StrongP@ssw0rd",
  "confirm": "DELETE"
}
```

#### Response `200 OK`

```json
{
  "data": {
    "message": "Account deleted successfully."
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Account and all data deleted |
| `400` | Confirmation string mismatch |
| `401` | Password incorrect |

---

## `/api/v1/accounts` — Financial Accounts

### GET `/api/v1/accounts`

List all financial accounts for the current user.

- **Auth Required:** Yes

#### Query Parameters

| Parameter | Type | Default | Description |
|---|---|---|---|
| `is_active` | boolean | — | Filter by active/inactive |
| `account_type` | string | — | Filter: `bank`, `cash`, `wallet`, `credit_card` |

#### Response `200 OK`

```json
{
  "data": [
    {
      "id": "acct-uuid-001",
      "name": "HDFC Savings",
      "account_type": "bank",
      "balance": 85000.00,
      "currency": "INR",
      "bank_name": "HDFC Bank",
      "account_number_last4": "4321",
      "color": "#2196F3",
      "icon": "bank",
      "is_active": true,
      "include_in_net_worth": true,
      "created_at": "2024-11-01T08:00:00Z",
      "updated_at": "2024-11-29T10:00:00Z"
    }
  ],
  "meta": {
    "total_balance": 95000.00,
    "currency": "INR"
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Accounts list |
| `401` | Unauthorized |

---

### POST `/api/v1/accounts`

Create a new financial account.

- **Auth Required:** Yes

#### Request Body

```json
{
  "name": "Paytm Wallet",
  "account_type": "wallet",
  "initial_balance": 1500.00,
  "currency": "INR",
  "bank_name": null,
  "account_number_last4": null,
  "color": "#4CAF50",
  "icon": "wallet",
  "include_in_net_worth": true
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | Display name |
| `account_type` | string | Yes | `bank`, `cash`, `wallet`, `credit_card` |
| `initial_balance` | float | No | Opening balance (default `0.00`) |
| `currency` | string | No | ISO 4217 (inherits user default) |
| `bank_name` | string | No | Bank name (for bank/credit_card) |
| `account_number_last4` | string | No | Last 4 digits |
| `color` | string | No | Hex color for UI |
| `icon` | string | No | Icon identifier |
| `include_in_net_worth` | boolean | No | Default `true` |

#### Response `201 Created`

Returns the created account object.

| Status | Meaning |
|---|---|
| `201` | Account created |
| `400` | Validation error |
| `401` | Unauthorized |
| `409` | Account name already exists |

---

### GET `/api/v1/accounts/{account_id}`

Get a single account by ID.

- **Auth Required:** Yes

#### Path Parameters

| Parameter | Type | Description |
|---|---|---|
| `account_id` | UUID | Account identifier |

#### Response `200 OK`

Returns the account object (same schema as list item).

| Status | Meaning |
|---|---|
| `200` | Account found |
| `401` | Unauthorized |
| `404` | Account not found |

---

### PUT `/api/v1/accounts/{account_id}`

Fully update an account.

- **Auth Required:** Yes

#### Request Body

Same schema as POST `/api/v1/accounts`.

#### Response `200 OK`

Returns the updated account object.

---

### PATCH `/api/v1/accounts/{account_id}`

Partially update an account.

- **Auth Required:** Yes

#### Request Body (all fields optional)

```json
{
  "name": "HDFC Savings Account",
  "color": "#1565C0",
  "is_active": false
}
```

#### Response `200 OK`

Returns the updated account object.

| Status | Meaning |
|---|---|
| `200` | Account updated |
| `400` | Validation error |
| `401` | Unauthorized |
| `404` | Account not found |

---

### DELETE `/api/v1/accounts/{account_id}`

Soft-delete an account (marks as inactive). Cannot delete if it has transactions.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": {
    "message": "Account deactivated successfully.",
    "id": "acct-uuid-001"
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Account soft-deleted |
| `401` | Unauthorized |
| `404` | Account not found |
| `409` | Account has transactions; use deactivate |

---

## `/api/v1/categories` — Categories

### GET `/api/v1/categories`

List all categories for the current user (system defaults + custom).

- **Auth Required:** Yes

#### Query Parameters

| Parameter | Type | Description |
|---|---|---|
| `type` | string | Filter: `income`, `expense` |
| `is_system` | boolean | Filter system vs custom |

#### Response `200 OK`

```json
{
  "data": [
    {
      "id": "cat-uuid-001",
      "name": "Food & Dining",
      "type": "expense",
      "icon": "restaurant",
      "color": "#FF5722",
      "is_system": true,
      "parent_id": null,
      "children": [
        {
          "id": "cat-uuid-002",
          "name": "Groceries",
          "type": "expense",
          "icon": "shopping_cart",
          "color": "#FF5722",
          "is_system": true,
          "parent_id": "cat-uuid-001"
        }
      ],
      "created_at": "2024-11-01T08:00:00Z"
    }
  ]
}
```

---

### POST `/api/v1/categories`

Create a custom category.

- **Auth Required:** Yes

#### Request Body

```json
{
  "name": "Chai & Coffee",
  "type": "expense",
  "icon": "local_cafe",
  "color": "#795548",
  "parent_id": "cat-uuid-001"
}
```

#### Response `201 Created`

Returns the created category object.

| Status | Meaning |
|---|---|
| `201` | Category created |
| `400` | Validation error |
| `401` | Unauthorized |
| `404` | Parent category not found |
| `409` | Category name already exists |

---

### GET `/api/v1/categories/{category_id}`

Get a single category.

- **Auth Required:** Yes

#### Response `200 OK`

Returns the category object.

---

### PATCH `/api/v1/categories/{category_id}`

Update a custom category (system categories cannot be modified).

- **Auth Required:** Yes

#### Request Body (all optional)

```json
{
  "name": "Beverages",
  "color": "#6D4C41"
}
```

#### Response `200 OK`

Returns updated category.

| Status | Meaning |
|---|---|
| `200` | Updated |
| `403` | Cannot modify system category |
| `404` | Not found |

---

### DELETE `/api/v1/categories/{category_id}`

Delete a custom category. Transactions linked to it are re-assigned to parent or "Uncategorized".

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": {
    "message": "Category deleted. 12 transactions reassigned to 'Uncategorized'.",
    "reassigned_count": 12
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Deleted |
| `403` | Cannot delete system category |
| `404` | Not found |

---

## `/api/v1/transactions` — Transactions

### GET `/api/v1/transactions`

List transactions with filtering and pagination.

- **Auth Required:** Yes

#### Query Parameters

| Parameter | Type | Default | Description |
|---|---|---|---|
| `page` | integer | `1` | Page number |
| `page_size` | integer | `20` | Items per page (max 100) |
| `sort_by` | string | `date` | `date`, `amount`, `created_at` |
| `sort_order` | string | `desc` | `asc` or `desc` |
| `type` | string | — | Filter: `income`, `expense`, `transfer` |
| `account_id` | UUID | — | Filter by account |
| `category_id` | UUID | — | Filter by category |
| `date_from` | date | — | ISO 8601 date `YYYY-MM-DD` |
| `date_to` | date | — | ISO 8601 date `YYYY-MM-DD` |
| `amount_min` | float | — | Minimum amount |
| `amount_max` | float | — | Maximum amount |
| `search` | string | — | Full-text search on `note`, `merchant` |
| `tags` | string | — | Comma-separated tag names |
| `has_receipt` | boolean | — | Filter transactions with/without receipts |
| `is_recurring` | boolean | — | Filter recurring transactions |

#### Response `200 OK`

```json
{
  "data": [
    {
      "id": "txn-uuid-001",
      "type": "expense",
      "amount": 450.00,
      "currency": "INR",
      "date": "2024-11-29",
      "account_id": "acct-uuid-001",
      "account_name": "HDFC Savings",
      "category_id": "cat-uuid-002",
      "category_name": "Groceries",
      "merchant": "Dmart",
      "note": "Weekly grocery shopping",
      "tags": ["groceries", "essentials"],
      "receipt_id": null,
      "is_recurring": false,
      "created_at": "2024-11-29T10:00:00Z",
      "updated_at": "2024-11-29T10:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "page_size": 20,
    "total_items": 342,
    "total_pages": 18,
    "has_next": true,
    "has_prev": false
  },
  "summary": {
    "total_income": 50000.00,
    "total_expense": 18450.00,
    "net": 31550.00,
    "currency": "INR",
    "filtered_count": 342
  }
}
```

---

### POST `/api/v1/transactions`

Create a new transaction.

- **Auth Required:** Yes

#### Request Body

```json
{
  "type": "expense",
  "amount": 450.00,
  "currency": "INR",
  "date": "2024-11-29",
  "account_id": "acct-uuid-001",
  "category_id": "cat-uuid-002",
  "merchant": "Dmart",
  "note": "Weekly grocery shopping",
  "tags": ["groceries"],
  "is_recurring": false,
  "recurring_config": null,
  "transfer_to_account_id": null
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `type` | string | Yes | `income`, `expense`, `transfer` |
| `amount` | float | Yes | Positive amount |
| `currency` | string | No | ISO 4217, defaults to account currency |
| `date` | date | Yes | `YYYY-MM-DD` |
| `account_id` | UUID | Yes | Source account |
| `category_id` | UUID | Yes (non-transfer) | Category |
| `merchant` | string | No | Merchant/payee name |
| `note` | string | No | Additional notes |
| `tags` | array | No | String tags |
| `is_recurring` | boolean | No | Default `false` |
| `recurring_config` | object | No | See recurring schema |
| `transfer_to_account_id` | UUID | Yes (transfer type) | Destination account |

#### Recurring Config Schema

```json
{
  "frequency": "monthly",
  "interval": 1,
  "day_of_month": 5,
  "end_date": "2025-12-31"
}
```

| Field | Values |
|---|---|
| `frequency` | `daily`, `weekly`, `monthly`, `yearly` |
| `interval` | Repeat every N units |
| `day_of_month` | 1–28 (for monthly) |
| `end_date` | Optional end date |

#### Response `201 Created`

Returns the created transaction object.

| Status | Meaning |
|---|---|
| `201` | Transaction created |
| `400` | Validation error |
| `401` | Unauthorized |
| `404` | Account or category not found |
| `422` | Transfer to same account |

---

### GET `/api/v1/transactions/{transaction_id}`

Get a single transaction.

- **Auth Required:** Yes

#### Response `200 OK`

Returns the transaction object (full schema).

---

### PUT `/api/v1/transactions/{transaction_id}`

Fully update a transaction.

- **Auth Required:** Yes

#### Request Body

Same schema as POST `/api/v1/transactions`.

#### Response `200 OK`

Returns the updated transaction object.

---

### PATCH `/api/v1/transactions/{transaction_id}`

Partially update a transaction.

- **Auth Required:** Yes

#### Request Body (all optional)

```json
{
  "note": "Updated note",
  "tags": ["groceries", "monthly"],
  "category_id": "cat-uuid-003"
}
```

#### Response `200 OK`

Returns the updated transaction.

---

### DELETE `/api/v1/transactions/{transaction_id}`

Soft-delete a transaction.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": {
    "message": "Transaction deleted.",
    "id": "txn-uuid-001"
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Transaction deleted |
| `401` | Unauthorized |
| `404` | Not found |

---

### POST `/api/v1/transactions/bulk`

Create multiple transactions at once (used for import, offline sync).

- **Auth Required:** Yes

#### Request Body

```json
{
  "transactions": [
    { "type": "expense", "amount": 100, "date": "2024-11-28", "account_id": "...", "category_id": "..." },
    { "type": "income",  "amount": 5000, "date": "2024-11-28", "account_id": "...", "category_id": "..." }
  ]
}
```

#### Response `207 Multi-Status`

```json
{
  "data": {
    "created": 2,
    "failed": 0,
    "results": [
      { "index": 0, "status": "created", "id": "txn-uuid-new-001" },
      { "index": 1, "status": "created", "id": "txn-uuid-new-002" }
    ]
  }
}
```

---

## `/api/v1/budgets` — Budgets

### GET `/api/v1/budgets`

List all budgets with current progress.

- **Auth Required:** Yes

#### Query Parameters

| Parameter | Type | Description |
|---|---|---|
| `period` | string | `current`, `YYYY-MM` |
| `status` | string | `on_track`, `at_risk`, `exceeded` |

#### Response `200 OK`

```json
{
  "data": [
    {
      "id": "budget-uuid-001",
      "name": "Groceries Budget",
      "category_id": "cat-uuid-002",
      "category_name": "Groceries",
      "amount": 5000.00,
      "currency": "INR",
      "period": "monthly",
      "period_month": "2024-11",
      "spent": 3200.00,
      "remaining": 1800.00,
      "progress_percent": 64.0,
      "status": "on_track",
      "alert_at_percent": 80,
      "rollover_unspent": false,
      "created_at": "2024-11-01T08:00:00Z"
    }
  ],
  "summary": {
    "total_budgeted": 25000.00,
    "total_spent": 12400.00,
    "total_remaining": 12600.00,
    "over_budget_count": 0
  }
}
```

---

### POST `/api/v1/budgets`

Create a new budget.

- **Auth Required:** Yes

#### Request Body

```json
{
  "name": "Groceries Budget",
  "category_id": "cat-uuid-002",
  "amount": 5000.00,
  "period": "monthly",
  "start_date": "2024-11-01",
  "end_date": null,
  "alert_at_percent": 80,
  "rollover_unspent": false
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | Budget name |
| `category_id` | UUID | Yes | Linked category |
| `amount` | float | Yes | Budget limit |
| `period` | string | Yes | `monthly`, `weekly`, `custom` |
| `start_date` | date | Yes | Budget start |
| `end_date` | date | No | For custom period |
| `alert_at_percent` | integer | No | Alert threshold (default `80`) |
| `rollover_unspent` | boolean | No | Rollover unused amount |

#### Response `201 Created`

Returns the created budget with progress fields.

---

### GET `/api/v1/budgets/{budget_id}`

Get a single budget with detailed progress.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": {
    "id": "budget-uuid-001",
    "name": "Groceries Budget",
    "category_id": "cat-uuid-002",
    "category_name": "Groceries",
    "amount": 5000.00,
    "currency": "INR",
    "period": "monthly",
    "period_month": "2024-11",
    "spent": 3200.00,
    "remaining": 1800.00,
    "progress_percent": 64.0,
    "status": "on_track",
    "alert_at_percent": 80,
    "rollover_unspent": false,
    "daily_budget": 166.67,
    "days_remaining": 1,
    "projected_spend": 3400.00,
    "recent_transactions": [
      {
        "id": "txn-uuid-001",
        "amount": 450.00,
        "date": "2024-11-29",
        "merchant": "Dmart"
      }
    ],
    "created_at": "2024-11-01T08:00:00Z",
    "updated_at": "2024-11-29T10:00:00Z"
  }
}
```

---

### PATCH `/api/v1/budgets/{budget_id}`

Update a budget.

- **Auth Required:** Yes

#### Request Body (all optional)

```json
{
  "amount": 6000.00,
  "alert_at_percent": 75
}
```

#### Response `200 OK`

Returns the updated budget object.

---

### DELETE `/api/v1/budgets/{budget_id}`

Delete a budget.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": { "message": "Budget deleted.", "id": "budget-uuid-001" }
}
```

---

### GET `/api/v1/budgets/{budget_id}/progress`

Get detailed progress breakdown for a budget.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": {
    "budget_id": "budget-uuid-001",
    "period": "2024-11",
    "amount": 5000.00,
    "spent": 3200.00,
    "remaining": 1800.00,
    "progress_percent": 64.0,
    "status": "on_track",
    "daily_average_spend": 116.36,
    "projected_spend": 3400.00,
    "days_in_period": 30,
    "days_elapsed": 29,
    "days_remaining": 1,
    "weekly_breakdown": [
      { "week": "2024-W48", "spent": 800.00 },
      { "week": "2024-W47", "spent": 1200.00 }
    ]
  }
}
```

---

## `/api/v1/savings` — Savings Goals

### GET `/api/v1/savings`

List all savings goals.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": [
    {
      "id": "sav-uuid-001",
      "name": "Emergency Fund",
      "target_amount": 100000.00,
      "current_amount": 42000.00,
      "currency": "INR",
      "target_date": "2025-06-30",
      "account_id": "acct-uuid-001",
      "icon": "savings",
      "color": "#4CAF50",
      "progress_percent": 42.0,
      "monthly_required": 9666.67,
      "status": "active",
      "created_at": "2024-11-01T08:00:00Z"
    }
  ]
}
```

---

### POST `/api/v1/savings`

Create a new savings goal.

- **Auth Required:** Yes

#### Request Body

```json
{
  "name": "Emergency Fund",
  "target_amount": 100000.00,
  "initial_amount": 10000.00,
  "currency": "INR",
  "target_date": "2025-06-30",
  "account_id": "acct-uuid-001",
  "icon": "savings",
  "color": "#4CAF50"
}
```

#### Response `201 Created`

Returns the created savings goal with progress calculations.

---

### GET `/api/v1/savings/{goal_id}`

Get a single savings goal with contribution history.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": {
    "id": "sav-uuid-001",
    "name": "Emergency Fund",
    "target_amount": 100000.00,
    "current_amount": 42000.00,
    "currency": "INR",
    "target_date": "2025-06-30",
    "account_id": "acct-uuid-001",
    "progress_percent": 42.0,
    "monthly_required": 9666.67,
    "status": "active",
    "contributions": [
      {
        "id": "contrib-uuid-001",
        "amount": 5000.00,
        "date": "2024-11-01",
        "note": "Monthly savings",
        "created_at": "2024-11-01T08:00:00Z"
      }
    ],
    "created_at": "2024-11-01T08:00:00Z",
    "updated_at": "2024-11-29T10:00:00Z"
  }
}
```

---

### PATCH `/api/v1/savings/{goal_id}`

Update a savings goal.

- **Auth Required:** Yes

#### Request Body (all optional)

```json
{
  "name": "Emergency Fund - Updated",
  "target_amount": 150000.00,
  "target_date": "2025-12-31"
}
```

---

### DELETE `/api/v1/savings/{goal_id}`

Delete a savings goal.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": { "message": "Savings goal deleted.", "id": "sav-uuid-001" }
}
```

---

### POST `/api/v1/savings/{goal_id}/contribute`

Add a contribution to a savings goal.

- **Auth Required:** Yes

#### Request Body

```json
{
  "amount": 5000.00,
  "date": "2024-11-29",
  "note": "November savings contribution",
  "source_account_id": "acct-uuid-001"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `amount` | float | Yes | Positive contribution amount |
| `date` | date | Yes | Contribution date |
| `note` | string | No | Optional note |
| `source_account_id` | UUID | No | Deduct from account balance |

#### Response `201 Created`

```json
{
  "data": {
    "id": "contrib-uuid-new",
    "goal_id": "sav-uuid-001",
    "amount": 5000.00,
    "date": "2024-11-29",
    "note": "November savings contribution",
    "new_total": 47000.00,
    "new_progress_percent": 47.0,
    "created_at": "2024-11-29T10:00:00Z"
  }
}
```

---

### DELETE `/api/v1/savings/{goal_id}/contributions/{contribution_id}`

Remove a contribution from a savings goal.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": {
    "message": "Contribution removed.",
    "new_total": 42000.00,
    "new_progress_percent": 42.0
  }
}
```

---

## `/api/v1/borrowed-lent` — Borrowed & Lent

### GET `/api/v1/borrowed-lent`

List all borrowed/lent records.

- **Auth Required:** Yes

#### Query Parameters

| Parameter | Type | Description |
|---|---|---|
| `type` | string | `borrowed`, `lent` |
| `status` | string | `active`, `settled`, `overdue` |
| `page` | integer | Page number |
| `page_size` | integer | Items per page |

#### Response `200 OK`

```json
{
  "data": [
    {
      "id": "bl-uuid-001",
      "type": "lent",
      "person_name": "Priya Patel",
      "person_contact": "+91-9876543210",
      "amount": 2000.00,
      "currency": "INR",
      "date": "2024-11-15",
      "due_date": "2024-12-15",
      "note": "Movie ticket advance",
      "account_id": "acct-uuid-001",
      "account_name": "HDFC Savings",
      "status": "active",
      "settled_amount": 0.00,
      "outstanding_amount": 2000.00,
      "is_overdue": false,
      "created_at": "2024-11-15T18:00:00Z"
    }
  ],
  "summary": {
    "total_lent": 5000.00,
    "total_borrowed": 1500.00,
    "net_receivable": 3500.00,
    "currency": "INR"
  }
}
```

---

### POST `/api/v1/borrowed-lent`

Create a borrowed or lent record.

- **Auth Required:** Yes

#### Request Body

```json
{
  "type": "lent",
  "person_name": "Priya Patel",
  "person_contact": "+91-9876543210",
  "amount": 2000.00,
  "currency": "INR",
  "date": "2024-11-15",
  "due_date": "2024-12-15",
  "note": "Movie ticket advance",
  "account_id": "acct-uuid-001"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `type` | string | Yes | `borrowed` or `lent` |
| `person_name` | string | Yes | Counterparty name |
| `person_contact` | string | No | Phone or email |
| `amount` | float | Yes | Amount |
| `currency` | string | No | ISO 4217 |
| `date` | date | Yes | Transaction date |
| `due_date` | date | No | Expected repayment date |
| `note` | string | No | Context |
| `account_id` | UUID | Yes | Source/destination account |

#### Response `201 Created`

Returns the created record.

---

### GET `/api/v1/borrowed-lent/{record_id}`

Get a single borrowed/lent record.

- **Auth Required:** Yes

---

### PATCH `/api/v1/borrowed-lent/{record_id}`

Update a borrowed/lent record (excluding settled records).

- **Auth Required:** Yes

#### Request Body (all optional)

```json
{
  "due_date": "2025-01-15",
  "note": "Extended deadline"
}
```

---

### DELETE `/api/v1/borrowed-lent/{record_id}`

Delete a record.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": { "message": "Record deleted.", "id": "bl-uuid-001" }
}
```

---

### PATCH `/api/v1/borrowed-lent/{record_id}/settle`

Mark a borrowed/lent record as settled (fully or partially).

- **Auth Required:** Yes

#### Request Body

```json
{
  "settled_amount": 2000.00,
  "settlement_date": "2024-11-29",
  "settlement_account_id": "acct-uuid-001",
  "note": "Repaid via UPI"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `settled_amount` | float | Yes | Amount settled (≤ outstanding) |
| `settlement_date` | date | Yes | Date of settlement |
| `settlement_account_id` | UUID | Yes | Account where money received/paid |
| `note` | string | No | Settlement note |

#### Response `200 OK`

```json
{
  "data": {
    "id": "bl-uuid-001",
    "status": "settled",
    "settled_amount": 2000.00,
    "outstanding_amount": 0.00,
    "settlement_date": "2024-11-29",
    "settlement_note": "Repaid via UPI"
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Settlement recorded |
| `400` | Settled amount exceeds outstanding |
| `404` | Record not found |
| `409` | Already fully settled |

---

## `/api/v1/receipts` — Receipts

### POST `/api/v1/receipts/upload`

Upload a receipt image or PDF.

- **Auth Required:** Yes
- **Content-Type:** `multipart/form-data`
- **Rate Limit:** 10 uploads/minute
- **Max File Size:** 10 MB
- **Allowed MIME Types:** `image/jpeg`, `image/png`, `image/webp`, `application/pdf`

#### Request Form Data

| Field | Type | Required | Description |
|---|---|---|---|
| `file` | file | Yes | Receipt file |
| `transaction_id` | UUID | No | Link to a transaction |
| `note` | string | No | Optional label |

#### Response `201 Created`

```json
{
  "data": {
    "id": "receipt-uuid-001",
    "filename": "receipt_dmart_20241129.jpg",
    "mime_type": "image/jpeg",
    "size_bytes": 245000,
    "transaction_id": "txn-uuid-001",
    "note": "Dmart receipt",
    "upload_url": null,
    "created_at": "2024-11-29T10:30:00Z"
  }
}
```

| Status | Meaning |
|---|---|
| `201` | Receipt uploaded |
| `400` | Invalid file type |
| `401` | Unauthorized |
| `413` | File too large |
| `415` | Unsupported media type |

---

### GET `/api/v1/receipts/{receipt_id}/download`

Get a signed download URL for a receipt.

- **Auth Required:** Yes
- **URL Validity:** 60 seconds (Vercel Blob signed URL)

#### Response `200 OK`

```json
{
  "data": {
    "id": "receipt-uuid-001",
    "download_url": "https://blob.vercel-storage.com/receipts/...<signed>",
    "expires_at": "2024-11-29T10:31:00Z",
    "mime_type": "image/jpeg",
    "filename": "receipt_dmart_20241129.jpg"
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Signed URL returned |
| `401` | Unauthorized |
| `404` | Receipt not found |

---

### DELETE `/api/v1/receipts/{receipt_id}`

Delete a receipt (from storage and database).

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": {
    "message": "Receipt deleted.",
    "id": "receipt-uuid-001"
  }
}
```

---

### GET `/api/v1/receipts`

List receipts for the current user.

- **Auth Required:** Yes

#### Query Parameters

| Parameter | Type | Description |
|---|---|---|
| `transaction_id` | UUID | Filter by transaction |
| `page` | integer | Page number |
| `page_size` | integer | Items per page |

#### Response `200 OK`

Paginated list of receipt objects (without download URL; use `/download` endpoint for URLs).

---

## `/api/v1/reports` — Reports

### GET `/api/v1/reports/summary`

Get a financial summary for a given period.

- **Auth Required:** Yes
- **Rate Limit:** 5/minute

#### Query Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `period` | string | Yes | `this_month`, `last_month`, `this_year`, `custom` |
| `date_from` | date | If custom | Start date `YYYY-MM-DD` |
| `date_to` | date | If custom | End date `YYYY-MM-DD` |
| `account_id` | UUID | No | Filter by account |

#### Response `200 OK`

```json
{
  "data": {
    "period": "2024-11",
    "date_from": "2024-11-01",
    "date_to": "2024-11-30",
    "currency": "INR",
    "total_income": 55000.00,
    "total_expense": 22450.00,
    "net_savings": 32550.00,
    "savings_rate": 59.18,
    "expense_by_category": [
      { "category_id": "cat-uuid-002", "category_name": "Groceries", "amount": 4800.00, "percent": 21.4 },
      { "category_id": "cat-uuid-005", "category_name": "Transport", "amount": 2200.00, "percent": 9.8 }
    ],
    "income_by_category": [
      { "category_id": "cat-uuid-010", "category_name": "Salary", "amount": 50000.00, "percent": 90.9 }
    ],
    "daily_expense_trend": [
      { "date": "2024-11-01", "expense": 500.00, "income": 0.00 },
      { "date": "2024-11-02", "expense": 200.00, "income": 50000.00 }
    ],
    "top_merchants": [
      { "merchant": "Dmart", "total": 4800.00, "count": 4 }
    ],
    "account_balances": [
      { "account_id": "acct-uuid-001", "account_name": "HDFC Savings", "balance": 85000.00 }
    ],
    "total_net_worth": 95000.00
  }
}
```

---

### GET `/api/v1/reports/statement`

Get a detailed transaction statement for a period.

- **Auth Required:** Yes
- **Rate Limit:** 5/minute

#### Query Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `period` | string | Yes | `this_month`, `last_month`, `this_year`, `custom` |
| `date_from` | date | If custom | Start date |
| `date_to` | date | If custom | End date |
| `account_id` | UUID | No | Filter by account |
| `type` | string | No | `income`, `expense`, `all` |

#### Response `200 OK`

```json
{
  "data": {
    "period": "2024-11",
    "currency": "INR",
    "opening_balance": 55000.00,
    "closing_balance": 85000.00,
    "total_income": 55000.00,
    "total_expense": 22450.00,
    "transactions": [
      {
        "date": "2024-11-01",
        "type": "income",
        "category": "Salary",
        "merchant": "Employer",
        "note": "November salary",
        "amount": 50000.00,
        "balance": 105000.00
      }
    ]
  }
}
```

---

### GET `/api/v1/reports/export-pdf`

Generate and download a PDF statement.

- **Auth Required:** Yes
- **Rate Limit:** 5/minute

#### Query Parameters

Same as `/api/v1/reports/statement` plus:

| Parameter | Type | Description |
|---|---|---|
| `include_charts` | boolean | Include pie/bar charts (default `true`) |
| `include_transactions` | boolean | Include transaction table (default `true`) |
| `template` | string | `standard`, `detailed`, `minimal` |

#### Response `200 OK`

```
Content-Type: application/pdf
Content-Disposition: attachment; filename="fintrack_statement_2024-11.pdf"
```

Binary PDF file stream.

| Status | Meaning |
|---|---|
| `200` | PDF returned |
| `401` | Unauthorized |
| `429` | Rate limited |
| `500` | PDF generation failed |

---

### GET `/api/v1/reports/export-excel`

Export transactions as an Excel (.xlsx) file.

- **Auth Required:** Yes
- **Rate Limit:** 5/minute

#### Query Parameters

Same as statement endpoint plus:

| Parameter | Type | Description |
|---|---|---|
| `include_summary_sheet` | boolean | Add summary worksheet |

#### Response `200 OK`

```
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="fintrack_statement_2024-11.xlsx"
```

---

### GET `/api/v1/reports/export-csv`

Export transactions as a CSV file.

- **Auth Required:** Yes
- **Rate Limit:** 5/minute

#### Query Parameters

Same as statement endpoint plus:

| Parameter | Type | Description |
|---|---|---|
| `delimiter` | string | `,` (default), `;`, `\t` |
| `encoding` | string | `utf-8` (default), `utf-8-bom` |

#### Response `200 OK`

```
Content-Type: text/csv; charset=utf-8
Content-Disposition: attachment; filename="fintrack_transactions_2024-11.csv"
```

CSV columns: `Date,Type,Category,Merchant,Note,Amount,Currency,Account,Balance`

---

## `/api/v1/import` — Data Import

### POST `/api/v1/import/bank-statement`

Upload a bank statement CSV/Excel for parsing and importing transactions.

- **Auth Required:** Yes
- **Content-Type:** `multipart/form-data`
- **Rate Limit:** 5/minute
- **Max File Size:** 5 MB
- **Allowed MIME Types:** `text/csv`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `text/plain`

#### Request Form Data

| Field | Type | Required | Description |
|---|---|---|---|
| `file` | file | Yes | Bank statement file |
| `account_id` | UUID | Yes | Target account |
| `bank_format` | string | No | Auto-detect or: `hdfc`, `sbi`, `icici`, `axis`, `kotak`, `generic_csv` |
| `date_format` | string | No | Date format hint (e.g., `DD/MM/YYYY`) |

#### Response `200 OK`

```json
{
  "data": {
    "import_id": "import-uuid-001",
    "status": "preview",
    "total_rows": 45,
    "parsed_rows": 43,
    "failed_rows": 2,
    "preview": [
      {
        "row": 1,
        "date": "2024-11-01",
        "description": "SALARY CREDIT",
        "amount": 50000.00,
        "type": "income",
        "suggested_category": "Salary",
        "confidence": 0.95
      }
    ],
    "failures": [
      { "row": 12, "reason": "Could not parse date: '29-Nov-24'" }
    ]
  }
}
```

---

### POST `/api/v1/import/{import_id}/confirm`

Confirm and persist a parsed bank statement import.

- **Auth Required:** Yes

#### Request Body

```json
{
  "row_overrides": [
    {
      "row": 1,
      "category_id": "cat-uuid-010",
      "type": "income",
      "note": "November salary"
    }
  ],
  "skip_rows": [12],
  "default_category_id": "cat-uuid-999"
}
```

#### Response `200 OK`

```json
{
  "data": {
    "import_id": "import-uuid-001",
    "status": "completed",
    "imported_count": 42,
    "skipped_count": 1,
    "failed_count": 2,
    "created_transaction_ids": ["txn-uuid-100", "txn-uuid-101"]
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Import confirmed and persisted |
| `400` | Validation error in overrides |
| `404` | Import ID not found |
| `409` | Import already confirmed |

---

### GET `/api/v1/import/{import_id}/status`

Check the status of an import job.

- **Auth Required:** Yes

#### Response `200 OK`

```json
{
  "data": {
    "import_id": "import-uuid-001",
    "status": "completed",
    "created_at": "2024-11-29T10:00:00Z",
    "completed_at": "2024-11-29T10:01:00Z",
    "imported_count": 42
  }
}
```

---

## `/api/v1/sync` — Offline Sync

### POST `/api/v1/sync/push`

Push offline queue of mutations from the client to the server.

- **Auth Required:** Yes

#### Request Body

```json
{
  "client_id": "device-uuid-abc123",
  "last_sync_at": "2024-11-28T08:00:00Z",
  "operations": [
    {
      "operation_id": "op-local-001",
      "operation_type": "CREATE",
      "resource": "transactions",
      "payload": {
        "local_id": "local-txn-001",
        "type": "expense",
        "amount": 150.00,
        "date": "2024-11-29",
        "account_id": "acct-uuid-001",
        "category_id": "cat-uuid-002",
        "note": "Auto rickshaw",
        "created_at": "2024-11-29T09:00:00Z"
      },
      "created_at": "2024-11-29T09:00:00Z"
    },
    {
      "operation_id": "op-local-002",
      "operation_type": "UPDATE",
      "resource": "transactions",
      "resource_id": "txn-uuid-existing-001",
      "payload": {
        "note": "Updated note from offline"
      },
      "created_at": "2024-11-29T09:05:00Z"
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| `client_id` | string | Unique device/client identifier |
| `last_sync_at` | ISO 8601 | Last successful sync timestamp |
| `operations` | array | Ordered list of offline operations |
| `operation_type` | string | `CREATE`, `UPDATE`, `DELETE` |
| `resource` | string | `transactions`, `accounts`, `budgets`, etc. |
| `resource_id` | UUID | Required for UPDATE and DELETE |
| `payload` | object | Resource-specific data |

#### Response `200 OK`

```json
{
  "data": {
    "sync_token": "sync-token-xyz",
    "server_time": "2024-11-29T10:30:00Z",
    "results": [
      {
        "operation_id": "op-local-001",
        "status": "created",
        "server_id": "txn-uuid-new-001",
        "local_id": "local-txn-001"
      },
      {
        "operation_id": "op-local-002",
        "status": "updated",
        "server_id": "txn-uuid-existing-001"
      }
    ],
    "conflicts": []
  }
}
```

**Conflict Schema:**

```json
{
  "operation_id": "op-local-003",
  "status": "conflict",
  "server_id": "txn-uuid-003",
  "conflict_type": "update_conflict",
  "server_version": {
    "note": "Server note",
    "updated_at": "2024-11-29T09:30:00Z"
  },
  "client_version": {
    "note": "Client note",
    "updated_at": "2024-11-29T09:00:00Z"
  },
  "resolution": "server_wins"
}
```

| Status | Meaning |
|---|---|
| `200` | Push processed (may include conflicts) |
| `400` | Malformed operation payload |
| `401` | Unauthorized |
| `422` | Invalid resource or operation type |

---

### GET `/api/v1/sync/pull`

Pull all changes from the server since the client's last sync.

- **Auth Required:** Yes

#### Query Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `since` | ISO 8601 | Yes | Pull changes after this timestamp |
| `client_id` | string | Yes | Device identifier |
| `resources` | string | No | Comma-separated resource names to pull (default: all) |

#### Response `200 OK`

```json
{
  "data": {
    "server_time": "2024-11-29T10:30:00Z",
    "sync_token": "sync-token-xyz-new",
    "changes": {
      "transactions": {
        "created": [ { "id": "txn-uuid-new-002", ... } ],
        "updated": [ { "id": "txn-uuid-003", ... } ],
        "deleted": [ "txn-uuid-old-001" ]
      },
      "accounts": {
        "created": [],
        "updated": [ { "id": "acct-uuid-001", "balance": 85000.00, ... } ],
        "deleted": []
      },
      "budgets": {
        "created": [],
        "updated": [],
        "deleted": []
      },
      "categories": {
        "created": [],
        "updated": [],
        "deleted": []
      }
    },
    "has_more": false,
    "next_since": "2024-11-29T10:30:00Z"
  }
}
```

| Status | Meaning |
|---|---|
| `200` | Changes returned |
| `400` | Missing or invalid `since` parameter |
| `401` | Unauthorized |

---

## Shared Schemas Reference

### User Object

```json
{
  "id": "UUID",
  "full_name": "string",
  "email": "string",
  "currency": "INR",
  "timezone": "Asia/Kolkata",
  "language": "en",
  "created_at": "ISO 8601",
  "updated_at": "ISO 8601"
}
```

### Account Object

```json
{
  "id": "UUID",
  "name": "string",
  "account_type": "bank | cash | wallet | credit_card",
  "balance": "float",
  "currency": "INR",
  "bank_name": "string | null",
  "account_number_last4": "string | null",
  "color": "#HEX",
  "icon": "string",
  "is_active": "boolean",
  "include_in_net_worth": "boolean",
  "created_at": "ISO 8601",
  "updated_at": "ISO 8601"
}
```

### Transaction Object

```json
{
  "id": "UUID",
  "type": "income | expense | transfer",
  "amount": "float",
  "currency": "INR",
  "date": "YYYY-MM-DD",
  "account_id": "UUID",
  "account_name": "string",
  "category_id": "UUID | null",
  "category_name": "string | null",
  "merchant": "string | null",
  "note": "string | null",
  "tags": ["string"],
  "receipt_id": "UUID | null",
  "is_recurring": "boolean",
  "transfer_to_account_id": "UUID | null",
  "created_at": "ISO 8601",
  "updated_at": "ISO 8601"
}
```

### Category Object

```json
{
  "id": "UUID",
  "name": "string",
  "type": "income | expense",
  "icon": "string",
  "color": "#HEX",
  "is_system": "boolean",
  "parent_id": "UUID | null",
  "created_at": "ISO 8601"
}
```

### Budget Object

```json
{
  "id": "UUID",
  "name": "string",
  "category_id": "UUID",
  "amount": "float",
  "currency": "INR",
  "period": "monthly | weekly | custom",
  "spent": "float",
  "remaining": "float",
  "progress_percent": "float",
  "status": "on_track | at_risk | exceeded",
  "alert_at_percent": "integer",
  "rollover_unspent": "boolean",
  "created_at": "ISO 8601"
}
```

### Savings Goal Object

```json
{
  "id": "UUID",
  "name": "string",
  "target_amount": "float",
  "current_amount": "float",
  "currency": "INR",
  "target_date": "YYYY-MM-DD | null",
  "account_id": "UUID",
  "progress_percent": "float",
  "monthly_required": "float | null",
  "status": "active | completed | paused",
  "icon": "string",
  "color": "#HEX",
  "created_at": "ISO 8601"
}
```

### Borrowed/Lent Object

```json
{
  "id": "UUID",
  "type": "borrowed | lent",
  "person_name": "string",
  "person_contact": "string | null",
  "amount": "float",
  "currency": "INR",
  "date": "YYYY-MM-DD",
  "due_date": "YYYY-MM-DD | null",
  "note": "string | null",
  "account_id": "UUID",
  "status": "active | settled | overdue",
  "settled_amount": "float",
  "outstanding_amount": "float",
  "is_overdue": "boolean",
  "created_at": "ISO 8601"
}
```

### Receipt Object

```json
{
  "id": "UUID",
  "filename": "string",
  "mime_type": "string",
  "size_bytes": "integer",
  "transaction_id": "UUID | null",
  "note": "string | null",
  "created_at": "ISO 8601"
}
```

---

## API Endpoint Summary

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/v1/auth/register` | No | Register new user |
| POST | `/api/v1/auth/login` | No | Login |
| POST | `/api/v1/auth/refresh` | No | Refresh access token |
| POST | `/api/v1/auth/logout` | Yes | Logout and revoke session |
| POST | `/api/v1/auth/forgot-password` | No | Request password reset |
| POST | `/api/v1/auth/reset-password` | No | Reset password |
| GET | `/api/v1/users/me` | Yes | Get own profile |
| PATCH | `/api/v1/users/me` | Yes | Update profile |
| PATCH | `/api/v1/users/me/password` | Yes | Change password |
| DELETE | `/api/v1/users/me` | Yes | Delete account |
| GET | `/api/v1/accounts` | Yes | List accounts |
| POST | `/api/v1/accounts` | Yes | Create account |
| GET | `/api/v1/accounts/{id}` | Yes | Get account |
| PUT | `/api/v1/accounts/{id}` | Yes | Full update account |
| PATCH | `/api/v1/accounts/{id}` | Yes | Partial update account |
| DELETE | `/api/v1/accounts/{id}` | Yes | Deactivate account |
| GET | `/api/v1/categories` | Yes | List categories |
| POST | `/api/v1/categories` | Yes | Create category |
| GET | `/api/v1/categories/{id}` | Yes | Get category |
| PATCH | `/api/v1/categories/{id}` | Yes | Update category |
| DELETE | `/api/v1/categories/{id}` | Yes | Delete category |
| GET | `/api/v1/transactions` | Yes | List transactions |
| POST | `/api/v1/transactions` | Yes | Create transaction |
| POST | `/api/v1/transactions/bulk` | Yes | Bulk create |
| GET | `/api/v1/transactions/{id}` | Yes | Get transaction |
| PUT | `/api/v1/transactions/{id}` | Yes | Full update |
| PATCH | `/api/v1/transactions/{id}` | Yes | Partial update |
| DELETE | `/api/v1/transactions/{id}` | Yes | Delete transaction |
| GET | `/api/v1/budgets` | Yes | List budgets |
| POST | `/api/v1/budgets` | Yes | Create budget |
| GET | `/api/v1/budgets/{id}` | Yes | Get budget |
| PATCH | `/api/v1/budgets/{id}` | Yes | Update budget |
| DELETE | `/api/v1/budgets/{id}` | Yes | Delete budget |
| GET | `/api/v1/budgets/{id}/progress` | Yes | Budget progress |
| GET | `/api/v1/savings` | Yes | List savings goals |
| POST | `/api/v1/savings` | Yes | Create savings goal |
| GET | `/api/v1/savings/{id}` | Yes | Get savings goal |
| PATCH | `/api/v1/savings/{id}` | Yes | Update savings goal |
| DELETE | `/api/v1/savings/{id}` | Yes | Delete savings goal |
| POST | `/api/v1/savings/{id}/contribute` | Yes | Add contribution |
| DELETE | `/api/v1/savings/{id}/contributions/{cid}` | Yes | Remove contribution |
| GET | `/api/v1/borrowed-lent` | Yes | List borrowed/lent |
| POST | `/api/v1/borrowed-lent` | Yes | Create record |
| GET | `/api/v1/borrowed-lent/{id}` | Yes | Get record |
| PATCH | `/api/v1/borrowed-lent/{id}` | Yes | Update record |
| DELETE | `/api/v1/borrowed-lent/{id}` | Yes | Delete record |
| PATCH | `/api/v1/borrowed-lent/{id}/settle` | Yes | Mark settled |
| GET | `/api/v1/receipts` | Yes | List receipts |
| POST | `/api/v1/receipts/upload` | Yes | Upload receipt |
| GET | `/api/v1/receipts/{id}/download` | Yes | Signed download URL |
| DELETE | `/api/v1/receipts/{id}` | Yes | Delete receipt |
| GET | `/api/v1/reports/summary` | Yes | Financial summary |
| GET | `/api/v1/reports/statement` | Yes | Transaction statement |
| GET | `/api/v1/reports/export-pdf` | Yes | Export PDF |
| GET | `/api/v1/reports/export-excel` | Yes | Export Excel |
| GET | `/api/v1/reports/export-csv` | Yes | Export CSV |
| POST | `/api/v1/import/bank-statement` | Yes | Upload bank statement |
| POST | `/api/v1/import/{id}/confirm` | Yes | Confirm import |
| GET | `/api/v1/import/{id}/status` | Yes | Import status |
| POST | `/api/v1/sync/push` | Yes | Push offline queue |
| GET | `/api/v1/sync/pull` | Yes | Pull server changes |

---

*FinTrack API Design Document — v1.0 — Generated for Phase 1 (Requirements & Design)*

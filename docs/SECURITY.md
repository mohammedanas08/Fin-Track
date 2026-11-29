# FinTrack Security Design

This document describes the complete security architecture of FinTrack — a personal finance tracker built on Next.js (Vercel) + FastAPI + Neon (PostgreSQL). It covers authentication, authorization, transport security, input validation, file handling, OWASP mitigations, and operational practices.

---

## Table of Contents

1. [Authentication](#1-authentication)
2. [Authorization & Row-Level Security](#2-authorization--row-level-security)
3. [API Security](#3-api-security)
4. [File Upload Security](#4-file-upload-security)
5. [OWASP Top 10 Mitigations](#5-owasp-top-10-mitigations)
6. [SQL Injection Prevention](#6-sql-injection-prevention)
7. [XSS Prevention](#7-xss-prevention)
8. [CSRF Protection](#8-csrf-protection)
9. [Sensitive Data Handling](#9-sensitive-data-handling)
10. [Neon Database Security](#10-neon-database-security)
11. [Vercel Environment Variable Management](#11-vercel-environment-variable-management)
12. [Audit Logging Design](#12-audit-logging-design)
13. [Session Management & Logout](#13-session-management--logout)
14. [Account Lockout Policy](#14-account-lockout-policy)
15. [Security Checklist](#15-security-checklist)

---

## 1. Authentication

### 1.1 Token Strategy

FinTrack uses a **dual-token** scheme:

| Token | Lifetime | Storage | Purpose |
|---|---|---|---|
| Access Token (JWT) | **15 minutes** | `httpOnly` cookie | Authenticate every API request |
| Refresh Token (opaque) | **30 days** | `httpOnly` cookie | Obtain new access tokens |

Short-lived access tokens limit the blast radius of a leaked token. The refresh token is rotated on every use (refresh-token rotation), so a stolen refresh token can be detected and invalidated.

### 1.2 JWT Structure

```json
{
  "header": { "alg": "HS256", "typ": "JWT" },
  "payload": {
    "sub": "<user_uuid>",
    "iat": 1700000000,
    "exp": 1700000900,
    "jti": "<unique-token-id>"
  }
}
```

- `sub` — stable user UUID (never an auto-increment integer to avoid enumeration).
- `jti` — JWT ID stored server-side; revocation is done by deleting the `jti` record.
- Signed with a 256-bit secret (`JWT_SECRET`) kept in environment variables.

### 1.3 Password Hashing — Argon2id

All passwords are hashed with **Argon2id** (winner of the Password Hashing Competition) before storage. Plain-text passwords are never logged, stored, or transmitted beyond the initial login/register request.

**Parameters (OWASP recommended minimum):**

```python
from argon2 import PasswordHasher

ph = PasswordHasher(
    time_cost=2,        # number of iterations
    memory_cost=65536,  # 64 MB
    parallelism=2,      # threads
    hash_len=32,
    salt_len=16,
)

def hash_password(plain: str) -> str:
    return ph.hash(plain)

def verify_password(plain: str, hashed: str) -> bool:
    try:
        return ph.verify(hashed, plain)
    except Exception:
        return False
```

### 1.4 Cookie Configuration

```python
response.set_cookie(
    key="access_token",
    value=access_jwt,
    httponly=True,       # JavaScript cannot read
    secure=True,         # HTTPS only
    samesite="strict",   # sent only on same-site requests
    max_age=900,         # 15 minutes
    path="/api",
)

response.set_cookie(
    key="refresh_token",
    value=refresh_opaque,
    httponly=True,
    secure=True,
    samesite="strict",
    max_age=2592000,     # 30 days
    path="/api/auth/refresh",  # scoped to refresh endpoint only
)
```

Scoping the refresh token cookie to `/api/auth/refresh` means the browser never sends it to other API routes — reducing the attack surface if any route is compromised.

### 1.5 Refresh Token Rotation

1. Client sends the refresh token cookie to `POST /api/auth/refresh`.
2. Server validates the token against the `refresh_tokens` table (checks not revoked, not expired, correct user).
3. Server **immediately invalidates** the old refresh token and issues a new pair.
4. If the same refresh token is presented a second time (replay), the server detects reuse (token already revoked) and invalidates **all** sessions for that user (breach assumed).

---

## 2. Authorization & Row-Level Security

### 2.1 Principle of Least Privilege

Every API endpoint extracts `user_id` exclusively from the validated access token — never from request body or query parameters supplied by the client.

```python
from fastapi import Depends, HTTPException, status
from app.core.auth import get_current_user

@router.get("/transactions")
async def list_transactions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),  # decoded from JWT
):
    result = await db.execute(
        select(Transaction)
        .where(Transaction.user_id == current_user.id)  # enforced server-side
        .order_by(Transaction.date.desc())
    )
    return result.scalars().all()
```

### 2.2 SQLAlchemy Query Filtering

Every database query that touches user data includes a `WHERE user_id = :current_user_id` clause added by the ORM layer. This is enforced in a central helper:

```python
def user_scope(query, model, user_id: UUID):
    """Apply row-level ownership filter to any query."""
    return query.where(model.user_id == user_id)
```

No endpoint returns data without this filter. Code-review rules enforce this.

### 2.3 Object-Level Authorization

Before returning or modifying a specific record (e.g., `GET /transactions/{id}`), the server checks that the record's `user_id` matches the authenticated user:

```python
transaction = await db.get(Transaction, transaction_id)
if transaction is None or transaction.user_id != current_user.id:
    raise HTTPException(status_code=404)  # 404, not 403, to avoid enumeration
```

Returning `404` rather than `403` for another user's resource prevents an attacker from learning that a resource with a given ID exists.

### 2.4 Role Separation (Future)

The schema includes a `role` column (`user` | `admin`) with admin routes protected by an additional `require_admin` dependency. Currently, all users have the `user` role.

---

## 3. API Security

### 3.1 CORS Configuration

CORS is configured to allow only the production Vercel domains and the local development origin:

```python
from fastapi.middleware.cors import CORSMiddleware

ALLOWED_ORIGINS = [
    "https://fin-track.vercel.app",
    "https://fin-track-git-main-username.vercel.app",
    "http://localhost:3000",   # dev only — excluded in production build
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,          # required for cookies
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
    max_age=600,
)
```

Wildcard `*` origins are **never** used when `allow_credentials=True`, as that would allow any website to make credentialed requests on behalf of the user.

### 3.2 Rate Limiting — `slowapi`

Rate limiting protects against brute-force, credential stuffing, and denial-of-service attacks.

```python
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

# Authentication endpoints — strict limits
@router.post("/auth/login")
@limiter.limit("5/minute")
async def login(request: Request, ...): ...

@router.post("/auth/register")
@limiter.limit("3/minute")
async def register(request: Request, ...): ...

# Data endpoints — generous limits
@router.get("/transactions")
@limiter.limit("60/minute")
async def list_transactions(request: Request, ...): ...

# File upload — conservative
@router.post("/receipts/upload")
@limiter.limit("10/minute")
async def upload_receipt(request: Request, ...): ...
```

Rate-limit counters are stored in Redis (or in-process for development). When the limit is exceeded the API returns `429 Too Many Requests` with a `Retry-After` header.

### 3.3 Input Validation — Pydantic

All request bodies are validated by **Pydantic v2** schemas before reaching business logic. This prevents malformed data from ever touching the database layer.

```python
from pydantic import BaseModel, Field, field_validator
from decimal import Decimal
from datetime import date

class TransactionCreate(BaseModel):
    amount: Decimal = Field(gt=0, le=Decimal("999999999.99"))
    description: str = Field(min_length=1, max_length=500)
    category_id: int = Field(gt=0)
    date: date
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("description", "notes", mode="before")
    @classmethod
    def strip_and_sanitize(cls, v: str | None) -> str | None:
        if v is None:
            return v
        return v.strip()
```

Unknown fields are rejected (`model_config = ConfigDict(extra="forbid")`), preventing parameter pollution attacks.

### 3.4 Security Headers

Applied globally via middleware:

```python
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"
    return response
```

---

## 4. File Upload Security

### 4.1 MIME Type Validation

Client-supplied `Content-Type` headers are **not trusted**. The server inspects the file's magic bytes using the `python-magic` library:

```python
import magic

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB

async def validate_upload(file: UploadFile) -> bytes:
    content = await file.read()

    # Size check
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(400, "File too large (max 10 MB)")

    # Magic-byte MIME check
    detected = magic.from_buffer(content, mime=True)
    if detected not in ALLOWED_MIME_TYPES:
        raise HTTPException(400, f"Unsupported file type: {detected}")

    return content
```

### 4.2 Filename Sanitization

Original filenames are discarded. The server generates a UUID-based filename to prevent path traversal:

```python
import uuid

def safe_filename(original: str) -> str:
    ext_map = {"image/jpeg": ".jpg", "image/png": ".png",
               "image/webp": ".webp", "application/pdf": ".pdf"}
    mime = magic.from_buffer(content, mime=True)
    ext = ext_map.get(mime, ".bin")
    return f"{uuid.uuid4()}{ext}"
```

### 4.3 Vercel Blob — Private URLs with Signed Access

Receipts are stored in **Vercel Blob** with `access: "private"`. The file is never publicly accessible by URL alone. To serve a file, the backend generates a short-lived signed URL:

```python
from vercel_blob import put, generate_download_url

# Upload
blob = await put(
    path=f"receipts/{user_id}/{safe_filename}",
    data=content,
    options={"access": "private", "contentType": detected_mime},
)

# Serve (called on demand, not stored)
signed_url = generate_download_url(blob["url"], expires_in=300)  # 5 minutes
```

The signed URL is generated fresh on every `GET /receipts/{id}/download` request and expires in 5 minutes, limiting the window in which a leaked URL can be misused.

### 4.4 Virus Scanning (Recommended)

For production deployments handling untrusted files, integrating a ClamAV scan step (or a third-party API such as VirusTotal) before persisting the blob is recommended.

---

## 5. OWASP Top 10 Mitigations

| # | Category | Mitigation in FinTrack |
|---|---|---|
| A01 | Broken Access Control | Per-user query filters, object-level auth checks, 404 on unauthorized resources |
| A02 | Cryptographic Failures | Argon2id hashing, TLS everywhere, no secrets in code, encrypted receipts at rest |
| A03 | Injection | SQLAlchemy parameterized queries, Pydantic input validation, no raw SQL |
| A04 | Insecure Design | Threat model reviewed; defense-in-depth layering; least-privilege DB user |
| A05 | Security Misconfiguration | Security headers, CORS whitelist, debug mode off in production, secrets in env vars |
| A06 | Vulnerable Components | Dependabot enabled; `pip-audit` and `npm audit` in CI pipeline |
| A07 | Auth & Session Failures | Short-lived JWTs, refresh rotation, account lockout, secure httpOnly cookies |
| A08 | Software & Data Integrity | Dependency pinning (`requirements.txt` locked), signed Vercel deployments |
| A09 | Security Logging & Monitoring | Structured audit log, alerting on repeated failures, Neon query logs |
| A10 | SSRF | No user-controlled URL fetching; Vercel Blob URLs are server-generated only |

---

## 6. SQL Injection Prevention

### 6.1 SQLAlchemy Parameterized Queries

All database interaction goes through **SQLAlchemy Core or ORM**, which always uses parameterized queries. User input is never string-interpolated into SQL.

```python
# SAFE — parameterized via ORM
result = await db.execute(
    select(Transaction)
    .where(Transaction.user_id == user_id)
    .where(Transaction.description.ilike(f"%{search_term}%"))  # still parameterized
)

# NEVER done
await db.execute(
    text(f"SELECT * FROM transactions WHERE description LIKE '%{search_term}%'")
)
```

### 6.2 No Raw `text()` with User Input

If raw SQL is ever needed (e.g., for performance), it must use `bindparams`:

```python
from sqlalchemy import text

stmt = text("SELECT * FROM categories WHERE name = :name")
result = await db.execute(stmt, {"name": user_input})
```

### 6.3 Database User Privilege Restriction

The application connects as a Neon role that has only `SELECT`, `INSERT`, `UPDATE`, `DELETE` on application tables. It cannot `DROP`, `CREATE`, or modify schema — limiting damage from any SQL injection that bypasses the ORM layer.

---

## 7. XSS Prevention

### 7.1 React Auto-Escaping

React escapes all values rendered via JSX by default. String data from the API is never rendered as raw HTML unless explicitly done with `dangerouslySetInnerHTML` (which is banned in this codebase via ESLint rule `no-danger`).

### 7.2 Content Security Policy (CSP) Headers

CSP is set in `next.config.js` via `headers()`:

```js
// next.config.js
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self'",             // no inline scripts
      "style-src 'self' 'unsafe-inline'",  // inline styles needed for Tailwind
      "img-src 'self' blob: data: https://public.blob.vercel-storage.com",
      "font-src 'self'",
      "connect-src 'self' https://api.fin-track.vercel.app",
      "frame-ancestors 'none'",        // disallows framing (clickjacking)
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];
```

### 7.3 Output Encoding

Any server-generated strings placed in HTML attributes or JSON responses are encoded at the boundary layer (FastAPI's JSON serialization handles this automatically for API responses).

### 7.4 Subresource Integrity (SRI)

Third-party scripts (if any) must include `integrity` and `crossorigin` attributes to prevent CDN-based supply chain attacks.

---

## 8. CSRF Protection

### 8.1 SameSite Cookies

All authentication cookies use `SameSite=Strict`. The browser will not attach these cookies to requests that originate from a different site (e.g., a malicious page that tries to submit a form to FinTrack's API). This is the primary CSRF defense.

### 8.2 Custom Request Headers

For state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`), the Next.js client sends a custom header:

```ts
// client/lib/api.ts
export async function apiFetch(path: string, options: RequestInit = {}) {
  return fetch(`/api${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",  // CSRF signal
      ...options.headers,
    },
  });
}
```

The FastAPI middleware verifies this header on mutating requests:

```python
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}

@app.middleware("http")
async def csrf_check(request: Request, call_next):
    if request.method not in SAFE_METHODS:
        if request.headers.get("x-requested-with") != "XMLHttpRequest":
            return JSONResponse({"detail": "CSRF check failed"}, status_code=403)
    return await call_next(request)
```

### 8.3 Origin Validation

The middleware also checks that the `Origin` header (for cross-origin requests) matches the CORS allowlist, providing a second layer of CSRF protection.

---

## 9. Sensitive Data Handling

### 9.1 No Plaintext Passwords

- Passwords are hashed with Argon2id before storage. The hash is a one-way function.
- Password fields are never logged (FastAPI's request logging is configured to redact `password`, `token`, `secret` keys).
- Password reset uses a one-time token (UUID, 1-hour expiry, hashed in DB) — the original plain-text token is sent only in the email and never stored.

### 9.2 Receipt Encryption at Rest

Receipt files stored in Vercel Blob are encrypted at the storage layer (Vercel Blob uses AES-256 at rest). Sensitive metadata (extracted amounts, merchant names from OCR) stored in the database is encrypted at the application layer using **Fernet** (AES-128-CBC + HMAC-SHA256):

```python
from cryptography.fernet import Fernet

RECEIPT_FERNET_KEY = settings.RECEIPT_ENCRYPTION_KEY  # from env var

fernet = Fernet(RECEIPT_FERNET_KEY)

def encrypt_text(plain: str) -> str:
    return fernet.encrypt(plain.encode()).decode()

def decrypt_text(cipher: str) -> str:
    return fernet.decrypt(cipher.encode()).decode()
```

### 9.3 PII Data Minimization

FinTrack collects the minimum PII required:
- Email (for login/notifications)
- Display name (optional)
- Financial transaction data (amounts, categories, dates, notes)

No government IDs, payment card numbers, or bank credentials are stored. Users connecting bank accounts do so via a third-party (e.g., Plaid) that stores credentials — FinTrack stores only the access token (encrypted).

### 9.4 Data Retention

Deleted accounts trigger a 30-day soft-delete window. After 30 days, all user data (transactions, receipts, categories) is purged permanently via a scheduled Neon SQL job. Receipt blobs are deleted from Vercel Blob storage at the same time.

---

## 10. Neon Database Security

### 10.1 Connection String in Environment Variables

The database URL is stored in Vercel environment variables and in a local `.env` file (never committed to version control):

```env
# .env.local (gitignored)
DATABASE_URL=postgresql://neondb_owner:<password>@ep-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require
```

`.env*` files are listed in `.gitignore`. CI/CD uses Vercel's encrypted environment variable store.

### 10.2 SSL Enforced

The connection string always includes `sslmode=require`. SQLAlchemy is configured to refuse connections that do not use TLS:

```python
engine = create_async_engine(
    settings.DATABASE_URL,
    connect_args={"ssl": "require"},
    pool_pre_ping=True,
)
```

Neon enforces TLS on all connections at the infrastructure level regardless, but the application enforces it as a defense-in-depth measure.

### 10.3 Branch-Based Isolation

Neon database branches are used to isolate environments:
- `main` branch — production
- `preview` branch — Vercel preview deployments (auto-created per PR)
- `dev` branch — local development

Preview and dev branches have separate credentials. A breach of a dev credential does not expose production data.

### 10.4 Connection Pooling

The application uses **Neon's built-in connection pooler** (PgBouncer in transaction mode) via the pooled connection string to prevent connection exhaustion. Direct connections (for migrations) use the non-pooled URL.

### 10.5 Principle of Least Privilege (DB Role)

```sql
-- Application role: no DDL, no TRUNCATE, no COPY
CREATE ROLE fintrack_app WITH LOGIN PASSWORD '<strong-password>';
GRANT CONNECT ON DATABASE neondb TO fintrack_app;
GRANT USAGE ON SCHEMA public TO fintrack_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO fintrack_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO fintrack_app;

-- Migrations are run by a separate role with CREATE privileges
```

---

## 11. Vercel Environment Variable Management

### 11.1 Variable Classification

| Variable | Environment | Exposure |
|---|---|---|
| `DATABASE_URL` | Production, Preview | Server-only (no `NEXT_PUBLIC_` prefix) |
| `JWT_SECRET` | Production, Preview | Server-only |
| `RECEIPT_ENCRYPTION_KEY` | Production, Preview | Server-only |
| `VERCEL_BLOB_READ_WRITE_TOKEN` | Production, Preview | Server-only |
| `NEXT_PUBLIC_API_URL` | All | Client-safe (public URL only) |

### 11.2 Secret Rotation Policy

- `JWT_SECRET` and `RECEIPT_ENCRYPTION_KEY` are rotated every 90 days.
- Rotating `JWT_SECRET` invalidates all existing access tokens (users must re-login). A grace period using two simultaneous secrets can be implemented if needed.
- `DATABASE_URL` passwords are rotated via Neon's credential management, with zero downtime using connection string swaps.

### 11.3 Preventing Secret Leakage

- `git-secrets` or `gitleaks` pre-commit hooks prevent accidental commits of secrets.
- Vercel automatically redacts secret values from build logs.
- Server-side `console.log` statements are audited in CI to prevent secret logging.

---

## 12. Audit Logging Design

### 12.1 Audit Log Schema

```sql
CREATE TABLE audit_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
    action      TEXT NOT NULL,          -- e.g. 'LOGIN_SUCCESS', 'TRANSACTION_DELETE'
    resource    TEXT,                   -- e.g. 'transaction:uuid'
    ip_address  INET,
    user_agent  TEXT,
    metadata    JSONB DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_user_id   ON audit_logs (user_id);
CREATE INDEX idx_audit_action    ON audit_logs (action);
CREATE INDEX idx_audit_created   ON audit_logs (created_at DESC);
```

### 12.2 Logged Events

| Event | Severity |
|---|---|
| `LOGIN_SUCCESS` | Info |
| `LOGIN_FAILURE` | Warning |
| `LOGOUT` | Info |
| `PASSWORD_CHANGE` | High |
| `PASSWORD_RESET_REQUEST` | Info |
| `ACCOUNT_LOCKED` | High |
| `TRANSACTION_CREATE` | Info |
| `TRANSACTION_UPDATE` | Info |
| `TRANSACTION_DELETE` | High |
| `RECEIPT_UPLOAD` | Info |
| `RECEIPT_DOWNLOAD` | Info |
| `ACCOUNT_DELETE` | Critical |
| `SETTINGS_CHANGE` | Info |

### 12.3 Logging Middleware

```python
async def audit_log(
    db: AsyncSession,
    user_id: UUID | None,
    action: str,
    resource: str | None = None,
    request: Request | None = None,
    metadata: dict | None = None,
):
    entry = AuditLog(
        user_id=user_id,
        action=action,
        resource=resource,
        ip_address=request.client.host if request else None,
        user_agent=request.headers.get("user-agent") if request else None,
        metadata=metadata or {},
    )
    db.add(entry)
    await db.commit()
```

Audit logs are append-only. Application code never `UPDATE` or `DELETE` from `audit_logs`. A separate read-only DB role is used for log review.

### 12.4 Alerting

High and Critical severity events trigger email/Slack notifications via a background task. Repeated `LOGIN_FAILURE` events (5+ in 10 minutes from one IP) trigger an automatic IP block reviewed by the admin.

---

## 13. Session Management & Logout

### 13.1 Active Session Tracking

The `refresh_tokens` table tracks all active sessions:

```sql
CREATE TABLE refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  TEXT NOT NULL UNIQUE,   -- SHA-256 of the opaque token
    issued_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL,
    last_used   TIMESTAMPTZ,
    ip_address  INET,
    user_agent  TEXT,
    revoked     BOOLEAN NOT NULL DEFAULT FALSE
);
```

The raw refresh token is never stored. Only its SHA-256 hash is persisted (similar to password hashing, though the random token already has sufficient entropy).

### 13.2 Logout Flow

1. Client calls `POST /api/auth/logout`.
2. Server reads the `refresh_token` cookie, hashes it, and marks the row `revoked = TRUE`.
3. Server clears both cookies by setting them with `max_age=0` and `expires` in the past.
4. The access token becomes useless within its remaining lifetime (≤15 minutes). To force immediate invalidation, the access token's `jti` can be added to a short-lived Redis blocklist.

### 13.3 Logout Everywhere

`POST /api/auth/logout-all` revokes **all** refresh tokens for the user:

```python
await db.execute(
    update(RefreshToken)
    .where(RefreshToken.user_id == current_user.id)
    .values(revoked=True)
)
```

This is surfaced in the UI as "Sign out of all devices" and is recommended after a password change.

### 13.4 Session Expiry Cleanup

A nightly Neon scheduled query purges expired and revoked refresh tokens older than 7 days to keep the table lean:

```sql
DELETE FROM refresh_tokens
WHERE (revoked = TRUE OR expires_at < now())
  AND issued_at < now() - INTERVAL '7 days';
```

---

## 14. Account Lockout Policy

### 14.1 Failed Attempt Tracking

```sql
ALTER TABLE users ADD COLUMN failed_login_attempts INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN locked_until TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN last_failed_login TIMESTAMPTZ;
```

### 14.2 Lockout Logic

```python
MAX_ATTEMPTS = 5
LOCKOUT_DURATION_MINUTES = 15

async def check_lockout(user: User) -> None:
    if user.locked_until and user.locked_until > datetime.utcnow():
        raise HTTPException(
            status_code=429,
            detail=f"Account locked. Try again after {user.locked_until.isoformat()}.",
        )

async def record_failure(db: AsyncSession, user: User) -> None:
    user.failed_login_attempts += 1
    user.last_failed_login = datetime.utcnow()
    if user.failed_login_attempts >= MAX_ATTEMPTS:
        user.locked_until = datetime.utcnow() + timedelta(minutes=LOCKOUT_DURATION_MINUTES)
        await audit_log(db, user.id, "ACCOUNT_LOCKED")
    await db.commit()

async def record_success(db: AsyncSession, user: User) -> None:
    user.failed_login_attempts = 0
    user.locked_until = None
    await db.commit()
```

### 14.3 Progressive Lockout

After the first lockout, subsequent lockouts double the duration (up to 24 hours), implementing an exponential back-off for persistent attackers:

| Lockout # | Duration |
|---|---|
| 1st | 15 minutes |
| 2nd | 30 minutes |
| 3rd | 1 hour |
| 4th+ | 24 hours |

### 14.4 Unlock Mechanism

Accounts can be unlocked by:
1. **Time** — the lockout expires automatically.
2. **Password reset** — completing the email-based reset flow resets `failed_login_attempts` and `locked_until`.
3. **Admin action** — an admin can manually unlock via the internal admin panel.

### 14.5 Timing-Attack Resistance

Even when an account does not exist, the login handler performs a dummy Argon2id hash to ensure the response time is indistinguishable from a real failed login. This prevents user enumeration via timing:

```python
DUMMY_HASH = ph.hash("dummy_password_to_normalize_timing")

user = await get_user_by_email(db, email)
if user is None:
    ph.verify(DUMMY_HASH, "wrong")  # consume ~same time as real verify
    raise HTTPException(status_code=401, detail="Invalid credentials")
```

---

## 15. Security Checklist

Use this checklist before every production deployment:

- [ ] All environment variables are set in Vercel (not hardcoded)
- [ ] `DEBUG=False` in production FastAPI settings
- [ ] CORS `allow_origins` does not contain `*`
- [ ] Rate limiting is active on auth endpoints
- [ ] Database role has only DML privileges (no DDL)
- [ ] `sslmode=require` in `DATABASE_URL`
- [ ] Argon2id parameters meet OWASP minimums
- [ ] `httpOnly`, `secure`, `SameSite=Strict` on all auth cookies
- [ ] CSP header configured in `next.config.js`
- [ ] `no-danger` ESLint rule enabled
- [ ] `git-secrets` / `gitleaks` pre-commit hook active
- [ ] `pip-audit` and `npm audit` pass with no high/critical CVEs
- [ ] Audit log table is append-only (no DELETE grants to app role)
- [ ] File upload MIME validation uses magic bytes, not client headers
- [ ] Vercel Blob receipts stored with `access: "private"`
- [ ] Signed receipt URLs expire within 5 minutes
- [ ] Account lockout tested end-to-end
- [ ] "Logout everywhere" tested and revokes all sessions
- [ ] Password reset tokens expire within 1 hour
- [ ] Dependabot alerts reviewed and resolved

---

*Last updated: 2024 — FinTrack Security Team*

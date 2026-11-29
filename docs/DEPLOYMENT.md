# FinTrack Deployment Guide

> Complete deployment strategy for FinTrack — a personal finance PWA — using **Vercel** (frontend + serverless backend) and **Neon** (PostgreSQL database).

---

## Table of Contents

1. [Repository Structure](#1-repository-structure)
2. [Vercel Project Setup — Frontend](#2-vercel-project-setup--frontend)
3. [Vercel Project Setup — Backend](#3-vercel-project-setup--backend)
4. [Neon Integration via Vercel Marketplace](#4-neon-integration-via-vercel-marketplace)
5. [Environment Variables](#5-environment-variables)
6. [Vercel Blob Setup](#6-vercel-blob-setup)
7. [Vercel Cron Jobs](#7-vercel-cron-jobs)
8. [GitHub Integration](#8-github-integration)
9. [Custom Domain Setup](#9-custom-domain-setup)
10. [Vercel Free Tier Limits & Usage Estimates](#10-vercel-free-tier-limits--usage-estimates)
11. [Local Development Setup](#11-local-development-setup)
12. [Database Migration Workflow](#12-database-migration-workflow)
13. [Zero-Downtime Deployment Strategy](#13-zero-downtime-deployment-strategy)
14. [Monitoring and Logging](#14-monitoring-and-logging)

---

## 1. Repository Structure

FinTrack uses a **monorepo** layout with two independently-deployable sub-projects under a single GitHub repository.

```
Fin-Track/                          ← root of the git repository
├── .github/
│   └── workflows/
│       ├── ci.yml                  ← GitHub Actions CI (lint, test, type-check)
│       └── deploy-check.yml        ← PR deployment smoke tests
├── frontend/                       ← Vite + React + TypeScript PWA
│   ├── public/
│   │   ├── manifest.json
│   │   └── icons/
│   ├── src/
│   │   ├── api/                    ← TanStack Query hooks
│   │   ├── components/
│   │   ├── pages/
│   │   ├── stores/                 ← Zustand slices
│   │   ├── workers/                ← Service Worker
│   │   ├── db/                     ← Dexie.js IndexedDB schema
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── vercel.json                 ← frontend Vercel config
│   └── package.json
├── backend/                        ← Python FastAPI (Vercel Functions)
│   ├── api/                        ← Vercel Functions entry points
│   │   └── index.py                ← main ASGI handler
│   ├── app/
│   │   ├── auth/
│   │   ├── accounts/
│   │   ├── transactions/
│   │   ├── budgets/
│   │   ├── savings/
│   │   ├── borrowed_lent/
│   │   ├── receipts/
│   │   ├── reports/
│   │   ├── sync/
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── database.py
│   │   │   └── security.py
│   │   └── main.py                 ← FastAPI app factory
│   ├── alembic/
│   │   ├── env.py
│   │   ├── script.py.mako
│   │   └── versions/
│   ├── tests/
│   ├── alembic.ini
│   ├── requirements.txt
│   ├── vercel.json                 ← backend Vercel config
│   └── pyproject.toml
├── docs/                           ← all documentation (this file)
│   ├── IDEA.md
│   ├── REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API_DESIGN.md
│   ├── SECURITY.md
│   ├── DEPLOYMENT.md
│   ├── TESTING.md
│   └── PLANNING.md
└── README.md
```

### Why a Monorepo?

| Benefit | Detail |
|---|---|
| Single source of truth | One PR changes frontend + backend together |
| Shared tooling | ESLint, Prettier, pre-commit hooks apply to all code |
| Coordinated versioning | Git tags describe the whole product, not just one half |
| Simpler CI | One GitHub Actions workflow validates everything |
| Independent Vercel projects | Each sub-folder is linked to its own Vercel project |

Each sub-project (`frontend/` and `backend/`) is linked to its **own separate Vercel project** in the Vercel dashboard. This allows independent build pipelines, separate environment variables, and independent scaling.

---

## 2. Vercel Project Setup — Frontend

### 2.1 Vite Build Configuration

**`frontend/vite.config.ts`**

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icons/*.png'],
      manifest: {
        name: 'FinTrack — Personal Finance Manager',
        short_name: 'FinTrack',
        description: 'Track your income, expenses, budgets, and savings in INR',
        theme_color: '#1a56db',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'icons/icon-72x72.png',   sizes: '72x72',   type: 'image/png' },
          { src: 'icons/icon-96x96.png',   sizes: '96x96',   type: 'image/png' },
          { src: 'icons/icon-128x128.png', sizes: '128x128', type: 'image/png' },
          { src: 'icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/api\.fintrack\.app\/api\//,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              networkTimeoutSeconds: 10,
              expiration: { maxEntries: 100, maxAgeSeconds: 300 },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,          // disabled in production; enable in staging
    rollupOptions: {
      output: {
        manualChunks: {
          vendor:  ['react', 'react-dom', 'react-router-dom'],
          charts:  ['recharts'],
          query:   ['@tanstack/react-query'],
          ui:      ['@headlessui/react', 'lucide-react'],
          db:      ['dexie'],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
});
```

### 2.2 Frontend `vercel.json`

**`frontend/vercel.json`**

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "installCommand": "npm ci",
  "devCommand": "npm run dev",
  "rewrites": [
    { "source": "/((?!assets|icons|manifest.json|sw.js|workbox-.*|favicon.ico).*)", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/sw.js",
      "headers": [
        { "key": "Cache-Control", "value": "no-cache, no-store, must-revalidate" },
        { "key": "Service-Worker-Allowed", "value": "/" }
      ]
    },
    {
      "source": "/assets/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
      ]
    },
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options",    "value": "nosniff" },
        { "key": "X-Frame-Options",           "value": "DENY" },
        { "key": "X-XSS-Protection",          "value": "1; mode=block" },
        { "key": "Referrer-Policy",           "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy",        "value": "camera=(), microphone=(), geolocation=()" },
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.vercel-storage.com; connect-src 'self' https://api.fintrack.app wss://api.fintrack.app; font-src 'self'; frame-ancestors 'none';"
        }
      ]
    }
  ]
}
```

### 2.3 Vercel Dashboard — Frontend Project Settings

1. Go to [vercel.com/new](https://vercel.com/new) → **Import Git Repository** → select `Fin-Track`
2. Set **Root Directory** → `frontend`
3. Framework: **Vite** (auto-detected)
4. Build Command: `npm run build`
5. Output Directory: `dist`
6. Node.js version: **20.x**
7. Add the environment variables listed in [Section 5](#5-environment-variables)
8. Click **Deploy**

---

## 3. Vercel Project Setup — Backend

FinTrack's FastAPI backend is deployed as **Vercel Serverless Functions** using the Python runtime. All `/api/*` routes are served from a single ASGI entry point.

### 3.1 Entry Point

**`backend/api/index.py`**

```python
"""
Vercel Serverless Functions entry point.
Vercel calls this module's `app` object for all /api/* requests.
"""
from app.main import create_app

app = create_app()
```

**`backend/app/main.py`** (abbreviated)

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.core.config import settings
from app.core.database import engine
from app.auth.router import router as auth_router
from app.accounts.router import router as accounts_router
from app.transactions.router import router as transactions_router
# ... other routers

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    yield
    # Shutdown — close DB connections
    await engine.dispose()

def create_app() -> FastAPI:
    app = FastAPI(
        title="FinTrack API",
        version="1.0.0",
        docs_url="/api/docs" if settings.ENVIRONMENT != "production" else None,
        redoc_url=None,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth_router,         prefix="/api/auth",         tags=["auth"])
    app.include_router(accounts_router,     prefix="/api/accounts",     tags=["accounts"])
    app.include_router(transactions_router, prefix="/api/transactions",  tags=["transactions"])
    # ... additional routers

    return app
```

### 3.2 Backend `vercel.json`

**`backend/vercel.json`**

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "version": 2,
  "builds": [
    {
      "src": "api/index.py",
      "use": "@vercel/python",
      "config": {
        "maxLambdaSize": "50mb",
        "runtime": "python3.12"
      }
    }
  ],
  "routes": [
    {
      "src": "/api/(.*)",
      "dest": "api/index.py"
    },
    {
      "src": "/health",
      "dest": "api/index.py"
    }
  ],
  "functions": {
    "api/index.py": {
      "maxDuration": 30,
      "memory": 1024
    }
  },
  "crons": [
    {
      "path": "/api/cron/process-recurring",
      "schedule": "0 1 * * *"
    },
    {
      "path": "/api/cron/sync-cleanup",
      "schedule": "0 3 * * 0"
    }
  ]
}
```

### 3.3 `requirements.txt`

```
fastapi==0.115.5
uvicorn[standard]==0.32.1
sqlalchemy[asyncio]==2.0.36
asyncpg==0.30.0
alembic==1.14.0
pydantic==2.10.3
pydantic-settings==2.6.1
python-jose[cryptography]==3.3.0
passlib[argon2]==1.7.4
python-multipart==0.0.17
httpx==0.28.1
slowapi==0.1.9
pillow==11.0.0
python-magic==0.4.27
reportlab==4.2.5
openpyxl==3.1.5
pandas==2.2.3
```

### 3.4 Vercel Dashboard — Backend Project Settings

1. Go to [vercel.com/new](https://vercel.com/new) → **Import Git Repository** → select `Fin-Track`
2. Set **Root Directory** → `backend`
3. Framework: **Other**
4. Build Command: *(leave empty — Python functions need no build step)*
5. Output Directory: *(leave empty)*
6. Add all environment variables from [Section 5](#5-environment-variables)
7. Click **Deploy**

> **Important:** Vercel Python runtime bundles `requirements.txt` automatically at build time. Keep dependencies lean to stay within the 50 MB Lambda size limit.

---

## 4. Neon Integration via Vercel Marketplace

### 4.1 Installing the Neon Integration

1. In the Vercel Dashboard open your **backend** project
2. Go to **Storage** tab → **Connect Store** → **Browse Marketplace**
3. Find **Neon** and click **Add Integration**
4. Authenticate with your Neon account (or create one — free)
5. Select **Create New Database** → name it `fintrack-prod`
6. Choose region: **AWS ap-south-1 (Mumbai)** — closest to Indian users
7. Click **Connect**

Vercel automatically injects `DATABASE_URL` and `DATABASE_URL_UNPOOLED` as environment variables into your backend project.

### 4.2 Connection Pooling with PgBouncer

Neon provides two connection strings per project:

| Variable | Endpoint | Use For |
|---|---|---|
| `DATABASE_URL` | Pooled (pgBouncer port 5432) | All application queries |
| `DATABASE_URL_UNPOOLED` | Direct (port 5432) | Alembic migrations only |

**`backend/app/core/database.py`**

```python
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from app.core.config import settings

# Use pooled URL for all application queries
engine = create_async_engine(
    settings.DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://"),
    pool_size=5,
    max_overflow=10,
    pool_timeout=30,
    pool_recycle=1800,       # Neon auto-suspends; recycle before idle timeout
    pool_pre_ping=True,      # validate connections before use
    connect_args={
        "ssl": "require",    # Neon enforces SSL
        "server_settings": {
            "application_name": "fintrack-api",
        },
    },
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

class Base(DeclarativeBase):
    pass

async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()
```

### 4.3 Neon Branch Strategy

```
main branch      → fintrack-prod    (production database)
staging branch   → fintrack-staging (mirrors prod schema)
dev branch       → fintrack-dev     (developer testing)
PR branches      → fintrack-pr-{N}  (created on PR open, destroyed on merge)
```

Create branches via the Neon CLI:

```bash
# Install Neon CLI
npm install -g neonctl

# Authenticate
neonctl auth

# Create staging branch from main
neonctl branches create \
  --project-id <PROJECT_ID> \
  --name staging \
  --parent main

# Create a PR branch (run in CI)
neonctl branches create \
  --project-id <PROJECT_ID> \
  --name pr-${PR_NUMBER} \
  --parent staging
```

---

## 5. Environment Variables

All variables are managed in Vercel's **Environment Variables** settings for each project. Variables can be scoped to `Production`, `Preview`, and `Development` environments.

### 5.1 Backend Environment Variables

| Variable | Dev | Staging | Prod | Description |
|---|---|---|---|---|
| `ENVIRONMENT` | `development` | `staging` | `production` | App environment tag |
| `DATABASE_URL` | Neon dev branch URL | Neon staging branch URL | Neon prod branch URL | Pooled connection string |
| `DATABASE_URL_UNPOOLED` | Neon direct dev URL | Neon direct staging URL | Neon direct prod URL | Direct URL for migrations |
| `SECRET_KEY` | `dev-secret-min-32-chars` | Random 64-char hex | Random 64-char hex | JWT signing key |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | `15` | `15` | JWT access token TTL |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `30` | `30` | `30` | JWT refresh token TTL |
| `CORS_ORIGINS` | `http://localhost:5173` | `https://staging.fintrack.app` | `https://fintrack.app` | Allowed origins |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob dev token | Vercel Blob staging token | Vercel Blob prod token | Receipt file storage |
| `BLOB_STORE_ID` | Dev store ID | Staging store ID | Prod store ID | Vercel Blob store identifier |
| `ARGON2_TIME_COST` | `2` | `3` | `3` | Argon2id time cost |
| `ARGON2_MEMORY_COST` | `65536` | `65536` | `65536` | Argon2id memory in KiB |
| `RATE_LIMIT_DEFAULT` | `1000/minute` | `100/minute` | `60/minute` | API rate limit |
| `MAX_UPLOAD_SIZE_MB` | `10` | `10` | `10` | Receipt upload size limit |
| `CRON_SECRET` | Random string | Random string | Random string | Protects cron endpoints |
| `SENTRY_DSN` | *(empty)* | Sentry DSN | Sentry DSN | Error tracking |
| `LOG_LEVEL` | `DEBUG` | `INFO` | `WARNING` | Python logging level |

### 5.2 Frontend Environment Variables

| Variable | Dev | Staging | Prod | Description |
|---|---|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8000` | `https://api-staging.fintrack.app` | `https://api.fintrack.app` | Backend API base URL |
| `VITE_APP_ENV` | `development` | `staging` | `production` | Injected into app bundle |
| `VITE_SENTRY_DSN` | *(empty)* | Sentry DSN | Sentry DSN | Frontend error tracking |
| `VITE_BLOB_BASE_URL` | Blob dev URL | Blob staging URL | Blob prod URL | Receipt CDN base URL |

### 5.3 Generating Secrets

```bash
# Generate a secure SECRET_KEY
python -c "import secrets; print(secrets.token_hex(64))"

# Generate CRON_SECRET
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

### 5.4 Vercel CLI — Syncing Env Vars

```bash
# Install Vercel CLI
npm install -g vercel

# Link backend project
cd backend && vercel link

# Pull env vars to local .env file
vercel env pull .env.local

# Add a new secret
vercel env add SECRET_KEY production

# List all vars
vercel env ls
```

---

## 6. Vercel Blob Setup

Vercel Blob stores receipt images and PDF attachments as private, URL-signed objects.

### 6.1 Creating the Blob Store

1. In Vercel Dashboard → **backend** project → **Storage** → **Create Database**
2. Select **Blob** → name it `fintrack-receipts`
3. Click **Create**
4. Vercel injects `BLOB_READ_WRITE_TOKEN` automatically

### 6.2 Backend Upload Handler

**`backend/app/receipts/service.py`**

```python
import httpx
import os
import uuid
from fastapi import UploadFile, HTTPException
from app.core.config import settings

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
MAX_FILE_SIZE = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

async def upload_receipt(file: UploadFile, user_id: str) -> str:
    """Upload a receipt to Vercel Blob and return the blob URL."""
    # Validate MIME type
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=400, detail="Invalid file type")

    contents = await file.read()

    # Validate size
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File too large")

    # Generate a unique path scoped to the user
    ext = file.filename.rsplit(".", 1)[-1] if "." in file.filename else "bin"
    blob_path = f"receipts/{user_id}/{uuid.uuid4()}.{ext}"

    # Upload via Vercel Blob REST API
    async with httpx.AsyncClient() as client:
        response = await client.put(
            f"https://blob.vercel-storage.com/{blob_path}",
            content=contents,
            headers={
                "Authorization": f"Bearer {settings.BLOB_READ_WRITE_TOKEN}",
                "Content-Type": file.content_type,
                "x-vercel-blob-access": "private",    # private — requires signed URL
            },
        )
        response.raise_for_status()
        blob_data = response.json()

    return blob_data["url"]

async def get_signed_receipt_url(blob_url: str, expires_in: int = 3600) -> str:
    """Generate a time-limited signed URL for a private blob."""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://blob.vercel-storage.com/download-url",
            json={"url": blob_url, "expiresIn": expires_in},
            headers={"Authorization": f"Bearer {settings.BLOB_READ_WRITE_TOKEN}"},
        )
        response.raise_for_status()
        return response.json()["url"]
```

### 6.3 Access Control Rules

- All blobs are **private** (`x-vercel-blob-access: private`)
- Download URLs are signed and expire in **1 hour** by default
- Server validates that `user_id` matches the receipt owner before issuing a signed URL
- Blob paths follow `receipts/{user_id}/{uuid}.{ext}` — users cannot guess each other's paths

---

## 7. Vercel Cron Jobs

Vercel Cron Jobs call an HTTP endpoint on a schedule. FinTrack uses two cron jobs.

### 7.1 Cron Job Definitions

Defined in **`backend/vercel.json`** (shown in Section 3.2):

| Path | Schedule | Purpose |
|---|---|---|
| `/api/cron/process-recurring` | `0 1 * * *` | 01:00 UTC daily — create transactions from recurring rules |
| `/api/cron/sync-cleanup` | `0 3 * * 0` | 03:00 UTC every Sunday — purge stale sync queue entries |

> **Note:** Vercel Hobby plan supports 2 cron jobs with a minimum interval of 1 day. The Pro plan supports unlimited crons down to 1-minute intervals.

### 7.2 Securing Cron Endpoints

Vercel sets the `Authorization` header to `Bearer <CRON_SECRET>` on all cron invocations. Reject calls without the correct secret.

**`backend/app/core/cron_auth.py`**

```python
from fastapi import Header, HTTPException, Depends
from app.core.config import settings

async def verify_cron_secret(authorization: str = Header(...)):
    expected = f"Bearer {settings.CRON_SECRET}"
    if authorization != expected:
        raise HTTPException(status_code=401, detail="Unauthorized")
```

### 7.3 Recurring Transaction Processor

**`backend/app/cron/recurring.py`**

```python
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.cron_auth import verify_cron_secret
from app.transactions.service import process_due_recurring_transactions
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/cron/process-recurring", dependencies=[Depends(verify_cron_secret)])
async def run_recurring_processor(db: AsyncSession = Depends(get_db)):
    """
    Called daily at 01:00 UTC.
    Creates transactions from every recurring rule whose next_due_date <= today.
    """
    count = await process_due_recurring_transactions(db)
    logger.info("Recurring processor: created %d transactions", count)
    return {"processed": count}
```

### 7.4 Sync Queue Cleanup

**`backend/app/cron/sync_cleanup.py`**

```python
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import delete, text
from datetime import datetime, timedelta, timezone
from app.core.database import get_db
from app.core.cron_auth import verify_cron_secret
from app.sync.models import SyncQueue

router = APIRouter()

@router.post("/cron/sync-cleanup", dependencies=[Depends(verify_cron_secret)])
async def run_sync_cleanup(db: AsyncSession = Depends(get_db)):
    """
    Called weekly on Sunday at 03:00 UTC.
    Removes sync_queue entries that have been successfully applied
    or are older than 30 days.
    """
    cutoff = datetime.now(timezone.utc) - timedelta(days=30)
    result = await db.execute(
        delete(SyncQueue)
        .where(SyncQueue.status == "applied")
        .where(SyncQueue.created_at < cutoff)
    )
    await db.commit()
    return {"deleted": result.rowcount}
```

---

## 8. GitHub Integration

### 8.1 Connecting Repository to Vercel

1. In Vercel Dashboard → **frontend** project → **Settings** → **Git**
2. Click **Connect Git Repository** → select `Fin-Track` from GitHub
3. Set **Production Branch** → `main`
4. Enable **Automatically expose System Environment Variables**
5. Repeat for the **backend** project

### 8.2 Auto-Deploy on Push to `main`

```
Push to main
    ↓
GitHub webhook fires
    ↓
Vercel builds frontend project (Root: /frontend)
Vercel builds backend project  (Root: /backend)
    ↓
Both deploy to production URLs
    ↓
Vercel sends deployment success/failure notification
```

Build times are typically:
- Frontend: **60–90 seconds** (npm install + Vite build)
- Backend:  **45–60 seconds** (pip install dependencies)

### 8.3 Preview Deployments for Pull Requests

Every PR automatically gets unique preview URLs:

```
PR #42 opens
    ↓
Vercel creates preview deployments:
  Frontend: https://fin-track-frontend-git-feature-42-{team}.vercel.app
  Backend:  https://fin-track-backend-git-feature-42-{team}.vercel.app
    ↓
Neon PR branch created (via GitHub Action):
  fintrack-pr-42
    ↓
PR preview environment uses:
  VITE_API_BASE_URL = https://fin-track-backend-git-feature-42-{team}.vercel.app
  DATABASE_URL      = Neon PR branch connection string
```

### 8.4 GitHub Action — Neon Branch Lifecycle

**`.github/workflows/neon-branch.yml`**

```yaml
name: Neon Branch Lifecycle

on:
  pull_request:
    types: [opened, synchronize, reopened, closed]
    branches: [main]

jobs:
  create-neon-branch:
    if: github.event.action != 'closed'
    runs-on: ubuntu-latest
    steps:
      - name: Create Neon Branch
        uses: neondatabase/create-branch-action@v5
        with:
          project_id: ${{ secrets.NEON_PROJECT_ID }}
          branch_name: pr-${{ github.event.pull_request.number }}
          api_key: ${{ secrets.NEON_API_KEY }}
          username: fintrack

      - name: Run Migrations on PR Branch
        env:
          DATABASE_URL_UNPOOLED: ${{ steps.create-branch.outputs.db_url_with_pooler }}
        run: |
          cd backend
          pip install alembic asyncpg sqlalchemy
          alembic upgrade head

  delete-neon-branch:
    if: github.event.action == 'closed'
    runs-on: ubuntu-latest
    steps:
      - name: Delete Neon Branch
        uses: neondatabase/delete-branch-action@v3
        with:
          project_id: ${{ secrets.NEON_PROJECT_ID }}
          branch: pr-${{ github.event.pull_request.number }}
          api_key: ${{ secrets.NEON_API_KEY }}
```

### 8.5 GitHub Action — CI Pipeline

**`.github/workflows/ci.yml`**

```yaml
name: CI

on:
  push:
    branches: [main, staging]
  pull_request:
    branches: [main]

jobs:
  frontend-checks:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npm run type-check
      - run: npm run lint
      - run: npm run test -- --run
      - run: npm run build

  backend-checks:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: backend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
          cache: pip
      - run: pip install -r requirements.txt
      - run: pip install ruff mypy pytest pytest-asyncio httpx
      - run: ruff check .
      - run: mypy app/ --ignore-missing-imports
      - run: pytest tests/ -x -q
        env:
          DATABASE_URL: ${{ secrets.TEST_DATABASE_URL }}
          SECRET_KEY: test-secret-key-for-ci-only-32ch
```

---

## 9. Custom Domain Setup

### 9.1 Domain Architecture

```
fintrack.app              → Frontend (Vercel)
api.fintrack.app          → Backend  (Vercel)
staging.fintrack.app      → Frontend staging
api-staging.fintrack.app  → Backend staging
```

### 9.2 Adding Domains in Vercel

**Frontend:**

1. Vercel Dashboard → **frontend** project → **Settings** → **Domains**
2. Click **Add** → enter `fintrack.app`
3. Also add `www.fintrack.app` → redirect to `fintrack.app`
4. Copy the provided DNS records

**Backend:**

1. Vercel Dashboard → **backend** project → **Settings** → **Domains**
2. Click **Add** → enter `api.fintrack.app`
3. Copy the provided DNS records

### 9.3 DNS Records (Cloudflare / Your Registrar)

| Type | Name | Value | TTL | Note |
|---|---|---|---|---|
| `A` | `@` | `76.76.21.21` | Auto | Vercel Anycast IP |
| `CNAME` | `www` | `cname.vercel-dns.com` | Auto | www redirect |
| `CNAME` | `api` | `cname.vercel-dns.com` | Auto | Backend API |
| `CNAME` | `staging` | `cname.vercel-dns.com` | Auto | Frontend staging |
| `CNAME` | `api-staging` | `cname.vercel-dns.com` | Auto | Backend staging |

> **TLS:** Vercel provisions Let's Encrypt certificates automatically. No manual SSL configuration required.

### 9.4 Vercel Edge Network

All domains are automatically served through Vercel's global edge network (100+ PoPs). Indian users are served from the **Singapore** or **Mumbai** edge nodes, achieving <50 ms TTFB for static assets.

---

## 10. Vercel Free Tier Limits & FinTrack Usage Estimates

### 10.1 Vercel Hobby Plan Limits

| Resource | Limit | FinTrack Estimate | Status |
|---|---|---|---|
| Bandwidth | 100 GB / month | ~2 GB / month (500 active users) | ✅ Well within |
| Serverless Function Invocations | 100,000 / month | ~15,000 / month (30 req/user/day) | ✅ Within |
| Serverless Function Duration | 100 GB-hours / month | ~5 GB-hours / month | ✅ Within |
| Edge Function Invocations | 500,000 / month | Minimal (headers only) | ✅ Within |
| Build Minutes | 6,000 / month | ~200 / month (10 deployments) | ✅ Within |
| Cron Jobs | 2 jobs, daily minimum | 2 jobs (daily + weekly) | ✅ Exactly 2 |
| Blob Storage | 1 GB | ~500 MB (receipts) | ✅ Within |
| Blob Requests | 10,000 / month | ~3,000 / month | ✅ Within |
| Deployments | Unlimited | ~20–30 / month | ✅ Fine |
| Team members | 1 (Hobby) | Solo project | ✅ Fine |

### 10.2 Neon Free Tier Limits

| Resource | Limit | FinTrack Estimate | Status |
|---|---|---|---|
| Storage | 0.5 GB | ~100 MB (500 users, 2 years data) | ✅ Within |
| Compute (active hours) | 191.9 hours / month | ~20 hours / month (auto-suspend) | ✅ Within |
| Branches | 10 | 4 (prod, staging, dev, 1 PR) | ✅ Within |
| Projects | 1 | 1 | ✅ Within |
| Connection pooling | Included | Required | ✅ Available |
| Read replicas | 0 (Free) | Not needed at this scale | ✅ Fine |

### 10.3 When to Upgrade

**Upgrade to Vercel Pro ($20/month) when:**
- Monthly active users exceed ~2,000
- Need cron jobs more frequent than daily
- Need more than 1 team member
- Require Vercel Analytics or Web Vitals dashboard

**Upgrade to Neon Launch ($19/month) when:**
- Database exceeds 0.5 GB storage
- Need more than 10 branches (many simultaneous PRs)
- Need read replicas for query performance

---

## 11. Local Development Setup

### 11.1 Prerequisites

```
Node.js    >= 20.x    (frontend)
Python     >= 3.12    (backend)
Git        >= 2.40
Neon CLI   latest     (database branching)
Vercel CLI latest     (env var sync)
```

### 11.2 Setup Without Docker

#### Step 1 — Clone & install

```bash
git clone https://github.com/your-org/Fin-Track.git
cd Fin-Track
```

#### Step 2 — Backend setup

```bash
cd backend

# Create virtual environment
python -m venv .venv

# Activate (Windows)
.venv\Scripts\activate
# Activate (macOS / Linux)
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt
pip install -r requirements-dev.txt  # pytest, ruff, mypy, etc.

# Copy environment template
cp .env.example .env.local
# Edit .env.local with your Neon dev branch URL and other vars
```

**`.env.local` for backend development:**

```ini
ENVIRONMENT=development
DATABASE_URL=postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/fintrack?sslmode=require
DATABASE_URL_UNPOOLED=postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/fintrack?sslmode=require&pgbouncer=false
SECRET_KEY=dev-secret-key-at-least-32-chars-long!!
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=30
CORS_ORIGINS=http://localhost:5173
BLOB_READ_WRITE_TOKEN=vercel_blob_rw_xxx
BLOB_STORE_ID=store_xxx
CRON_SECRET=dev-cron-secret
RATE_LIMIT_DEFAULT=1000/minute
MAX_UPLOAD_SIZE_MB=10
LOG_LEVEL=DEBUG
```

#### Step 3 — Run database migrations

```bash
cd backend
alembic upgrade head
```

#### Step 4 — Start backend server

```bash
cd backend
uvicorn app.main:app --reload --port 8000
# API available at http://localhost:8000
# Interactive docs at http://localhost:8000/api/docs
```

#### Step 5 — Frontend setup

```bash
cd frontend

# Install dependencies
npm ci

# Copy environment template
cp .env.example .env.local
```

**`.env.local` for frontend development:**

```ini
VITE_API_BASE_URL=http://localhost:8000
VITE_APP_ENV=development
VITE_SENTRY_DSN=
VITE_BLOB_BASE_URL=https://xxx.public.blob.vercel-storage.com
```

#### Step 6 — Start frontend dev server

```bash
cd frontend
npm run dev
# App available at http://localhost:5173
```

### 11.3 Optional Docker Compose Setup

For teams that prefer containerised local development or want to avoid installing Python/Node locally.

**`docker-compose.yml`** (project root)

```yaml
version: "3.9"

services:
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile.dev
    ports:
      - "8000:8000"
    volumes:
      - ./backend:/app
    environment:
      - ENVIRONMENT=development
      - DATABASE_URL=${DATABASE_URL}
      - DATABASE_URL_UNPOOLED=${DATABASE_URL_UNPOOLED}
      - SECRET_KEY=${SECRET_KEY}
      - ACCESS_TOKEN_EXPIRE_MINUTES=60
      - REFRESH_TOKEN_EXPIRE_DAYS=30
      - CORS_ORIGINS=http://localhost:5173
      - BLOB_READ_WRITE_TOKEN=${BLOB_READ_WRITE_TOKEN}
      - LOG_LEVEL=DEBUG
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
    depends_on: []    # No local DB — uses Neon cloud branch

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.dev
    ports:
      - "5173:5173"
    volumes:
      - ./frontend:/app
      - /app/node_modules
    environment:
      - VITE_API_BASE_URL=http://localhost:8000
      - VITE_APP_ENV=development
    command: npm run dev -- --host 0.0.0.0
```

**`backend/Dockerfile.dev`**

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
```

**`frontend/Dockerfile.dev`**

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
EXPOSE 5173
```

**Running with Docker Compose:**

```bash
# Copy root .env from template and fill in Neon credentials
cp .env.example .env

# Start all services
docker compose up

# Stop
docker compose down
```

> **Note:** FinTrack uses Neon (cloud PostgreSQL) even in local development. There is intentionally no local PostgreSQL container because Neon's free tier with auto-suspend has negligible cost and keeps the local setup lightweight.

---

## 12. Database Migration Workflow

FinTrack uses **Alembic** for schema migrations with SQLAlchemy async models.

### 12.1 Alembic Configuration

**`backend/alembic.ini`** (key settings)

```ini
[alembic]
script_location = alembic
file_template = %%(year)d%%(month).2d%%(day).2d_%%(hour).2d%%(minute).2d_%%(rev)s_%%(slug)s
timezone = UTC

[loggers]
keys = root,sqlalchemy,alembic

[handlers]
keys = console

[formatters]
keys = generic
```

**`backend/alembic/env.py`**

```python
import asyncio
from logging.config import fileConfig
from sqlalchemy.ext.asyncio import create_async_engine
from alembic import context
from app.core.config import settings
from app.core.database import Base

# Import all models so Alembic can detect them
from app.auth.models import User, UserSession
from app.accounts.models import Account
from app.transactions.models import Transaction, Category
from app.budgets.models import Budget, BudgetPeriod
from app.savings.models import SavingsGoal, SavingsContribution
from app.borrowed_lent.models import BorrowedLent
from app.receipts.models import Receipt
from app.sync.models import SyncQueue

config = context.config
target_metadata = Base.metadata

def run_migrations_offline() -> None:
    context.configure(
        url=settings.DATABASE_URL_UNPOOLED,
        target_metadata=target_metadata,
        literal_binds=True,
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()

async def run_migrations_online() -> None:
    engine = create_async_engine(
        settings.DATABASE_URL_UNPOOLED.replace("postgresql://", "postgresql+asyncpg://"),
        connect_args={"ssl": "require"},
    )
    async with engine.begin() as conn:
        await conn.run_sync(
            lambda sync_conn: context.configure(
                connection=sync_conn,
                target_metadata=target_metadata,
                compare_type=True,
            )
        )
        async with context.begin_transaction():
            await conn.run_sync(lambda _: context.run_migrations())
    await engine.dispose()

if context.is_offline_mode():
    run_migrations_offline()
else:
    asyncio.run(run_migrations_online())
```

### 12.2 Common Alembic Commands

```bash
# Navigate to backend directory first
cd backend

# Ensure UNPOOLED URL is set (required for Alembic)
export DATABASE_URL_UNPOOLED="postgresql://..."

# --- Creating Migrations ---

# Auto-generate a migration from model changes
alembic revision --autogenerate -m "add budget_periods table"

# Create an empty migration (for data migrations or complex DDL)
alembic revision -m "seed default categories"

# --- Applying Migrations ---

# Apply all pending migrations
alembic upgrade head

# Apply a specific number of steps forward
alembic upgrade +1

# Apply to a specific revision
alembic upgrade abc123def456

# --- Rolling Back ---

# Roll back one migration
alembic downgrade -1

# Roll back to a specific revision
alembic downgrade abc123def456

# Roll back all migrations (WARNING: destroys all data)
alembic downgrade base

# --- Inspection ---

# Show current revision
alembic current

# Show migration history
alembic history --verbose

# Show pending migrations
alembic heads
```

### 12.3 Running Migrations on Deploy

**Option A — GitHub Action (Recommended)**

Add a migration step to your CI/CD pipeline that runs before Vercel deploys:

**`.github/workflows/deploy.yml`**

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  migrate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - name: Install migration deps
        run: pip install alembic asyncpg sqlalchemy pydantic-settings
        working-directory: backend
      - name: Run migrations
        env:
          DATABASE_URL_UNPOOLED: ${{ secrets.PROD_DATABASE_URL_UNPOOLED }}
          ENVIRONMENT: production
        run: alembic upgrade head
        working-directory: backend

  # Vercel deploys automatically via GitHub integration after this job succeeds
```

**Option B — Vercel Build Command Hook**

In the backend Vercel project, set the **Build Command** to:

```bash
pip install alembic asyncpg sqlalchemy && alembic upgrade head
```

> **Warning:** Option B runs migrations during the Vercel build phase. If the migration fails, the deployment is blocked (which is good), but it also means your build minutes are consumed. Option A is preferred for production.

### 12.4 Migration Best Practices

```
✅ DO:
  - Always generate migrations, never hand-write them
  - Review auto-generated migrations before committing
  - Test migrations on staging branch before production
  - Write a corresponding downgrade() for every upgrade()
  - Add database indexes in migrations, not in model definitions
  - Use data migrations for seeding reference data (categories)

❌ DON'T:
  - Edit a migration file after it has been applied anywhere
  - Drop columns in the same migration that removes them from the model
    (use a 2-step process: deploy without column → migrate to drop)
  - Run migrations with the pooled DATABASE_URL (use UNPOOLED)
  - Run alembic downgrade base in production
```

---

## 13. Zero-Downtime Deployment Strategy

Vercel's serverless architecture inherently supports zero-downtime deployments, but database schema changes require care.

### 13.1 Why Vercel Deployments Are Zero-Downtime

```
Old deployment (functions still serving traffic)
         ↓
New build completes
         ↓
Vercel atomically swaps the deployment
         ↓
New functions serve all new requests instantly
Old functions complete in-flight requests then drain
         ↓
Zero requests dropped
```

### 13.2 Database Migration Strategy — Expand-Contract Pattern

Avoid breaking changes by using the **Expand → Migrate → Contract** pattern:

```
Phase 1 — EXPAND (backward-compatible migration):
  - Add new column with a default or nullable
  - Add new table
  - Add new index
  - Deploy app code that writes to both old and new structures

Phase 2 — MIGRATE (data backfill):
  - Run a background job or migration to populate new column/table
  - Both old and new code work during this phase

Phase 3 — CONTRACT (remove old structure):
  - Remove old column, old index, or old table
  - Deploy app code that only uses new structure
```

### 13.3 Practical Example — Renaming a Column

```
❌ WRONG (causes downtime):
  Single migration: ALTER TABLE transactions RENAME COLUMN amount TO amount_inr;
  → Old code that references `amount` breaks immediately

✅ CORRECT (zero downtime):
  Migration 1: ALTER TABLE transactions ADD COLUMN amount_inr NUMERIC(15,2);
  Deploy 1: Code writes to both `amount` AND `amount_inr`, reads from `amount`
  
  Migration 2: UPDATE transactions SET amount_inr = amount WHERE amount_inr IS NULL;
  
  Deploy 2: Code writes to both, reads from `amount_inr`
  
  Migration 3: ALTER TABLE transactions DROP COLUMN amount;
  Deploy 3: Code only uses `amount_inr`
```

### 13.4 Pre-Deploy Checklist

```
[ ] Migration is backward-compatible with the previous app version
[ ] Migration has been tested on the staging Neon branch
[ ] alembic current shows the expected current revision on staging
[ ] New code handles the case where new columns may be NULL (migration in progress)
[ ] No lock-acquiring DDL (e.g., ALTER TABLE ... ADD CONSTRAINT) on large tables
[ ] Long-running migrations have been tested for duration
[ ] Rollback plan documented
```

### 13.5 Rollback Procedure

```bash
# 1. Roll back the deployment in Vercel (instant)
vercel rollback [deployment-url]

# 2. Roll back the database migration
export DATABASE_URL_UNPOOLED="postgresql://..."
alembic downgrade -1

# 3. Verify application health
curl https://api.fintrack.app/health
```

---

## 14. Monitoring and Logging

### 14.1 Vercel Function Logs

**Accessing Logs:**

```bash
# Stream live logs via CLI
vercel logs https://api.fintrack.app --follow

# Filter by function
vercel logs https://api.fintrack.app --filter api/index.py

# Last 100 lines
vercel logs https://api.fintrack.app -n 100
```

**In-Dashboard:** Vercel Dashboard → **backend** project → **Logs** tab
- Filter by: status code, path, method, date range
- Logs retained for **1 day** (Hobby) or **30 days** (Pro)

### 14.2 Structured Logging in FastAPI

**`backend/app/core/logging_config.py`**

```python
import logging
import json
from datetime import datetime, timezone

class StructuredFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        log_data = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level":     record.levelname,
            "logger":    record.name,
            "message":   record.getMessage(),
            "module":    record.module,
            "function":  record.funcName,
        }
        if record.exc_info:
            log_data["exception"] = self.formatException(record.exc_info)
        # Include extras passed via log.info("msg", extra={"user_id": ...})
        for key, value in record.__dict__.items():
            if key not in logging.LogRecord.__dict__ and key not in log_data:
                log_data[key] = value
        return json.dumps(log_data)

def configure_logging(level: str = "INFO") -> None:
    handler = logging.StreamHandler()
    handler.setFormatter(StructuredFormatter())
    logging.basicConfig(level=getattr(logging, level), handlers=[handler])
    # Silence noisy third-party loggers
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)
```

### 14.3 Request Logging Middleware

```python
import time
import uuid
from fastapi import Request

async def logging_middleware(request: Request, call_next):
    request_id = str(uuid.uuid4())[:8]
    start = time.perf_counter()
    
    response = await call_next(request)
    
    duration_ms = round((time.perf_counter() - start) * 1000, 2)
    logger.info(
        "HTTP request",
        extra={
            "request_id":  request_id,
            "method":      request.method,
            "path":        request.url.path,
            "status_code": response.status_code,
            "duration_ms": duration_ms,
            "user_agent":  request.headers.get("user-agent", ""),
        },
    )
    response.headers["X-Request-ID"] = request_id
    return response
```

### 14.4 Neon Database Metrics

**In Neon Console:** [console.neon.tech](https://console.neon.tech) → your project → **Monitoring**

| Metric | What to Watch | Alert Threshold |
|---|---|---|
| Active connections | Should stay < pool_size (5) | > 4 sustained connections |
| Query latency (p95) | < 200 ms for indexed queries | > 500 ms |
| Storage used | Monitor growth rate | > 400 MB (80% of free tier) |
| Compute active time | Auto-suspend behaviour | > 150 hours / month |
| Replication lag | 0 for single primary | N/A (no replicas on free tier) |

**Neon Metrics via API:**

```bash
# Get project metrics (requires Neon API key)
curl -H "Authorization: Bearer $NEON_API_KEY" \
  "https://console.neon.tech/api/v2/projects/$NEON_PROJECT_ID/metrics"
```

### 14.5 Error Tracking with Sentry (Optional but Recommended)

**Backend setup:**

```bash
pip install sentry-sdk[fastapi]
```

```python
# backend/app/core/sentry.py
import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration
from sentry_sdk.integrations.sqlalchemy import SqlalchemyIntegration
from app.core.config import settings

def init_sentry():
    if settings.SENTRY_DSN:
        sentry_sdk.init(
            dsn=settings.SENTRY_DSN,
            environment=settings.ENVIRONMENT,
            integrations=[
                FastApiIntegration(transaction_style="endpoint"),
                SqlalchemyIntegration(),
            ],
            traces_sample_rate=0.1,    # 10% of requests traced
            send_default_pii=False,    # never send PII to Sentry
        )
```

**Frontend setup:**

```bash
npm install @sentry/react
```

```typescript
// frontend/src/main.tsx
import * as Sentry from "@sentry/react";

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.VITE_APP_ENV,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({ maskAllText: true, blockAllMedia: false }),
    ],
    tracesSampleRate: 0.1,
    replaysSessionSampleRate: 0.05,
    replaysOnErrorSampleRate: 1.0,
  });
}
```

### 14.6 Health Check Endpoint

**`backend/app/health.py`**

```python
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from app.core.database import get_db

router = APIRouter()

@router.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    """
    Returns 200 if the API and database are healthy.
    Used by Vercel deployment smoke tests and uptime monitors.
    """
    try:
        await db.execute(text("SELECT 1"))
        db_status = "ok"
    except Exception as e:
        db_status = f"error: {str(e)}"

    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "database": db_status,
        "version": "1.0.0",
    }
```

**Uptime monitoring:**

Use a free service such as [UptimeRobot](https://uptimerobot.com) or [Better Stack](https://betterstack.com):

- Monitor `https://api.fintrack.app/health` every **5 minutes**
- Alert via email/Telegram on 2 consecutive failures
- Monitor `https://fintrack.app` for the frontend

---

## Appendix A — Quick-Reference Checklist

### First-Time Deployment

```
Backend (Vercel)
[ ] Create Vercel project, root directory = backend
[ ] Connect Neon via Vercel Marketplace
[ ] Add all backend environment variables
[ ] Run: alembic upgrade head (via GitHub Action or manual)
[ ] Deploy backend, verify /health returns 200

Frontend (Vercel)
[ ] Create Vercel project, root directory = frontend
[ ] Add all frontend environment variables
[ ] Deploy frontend, verify app loads and can reach API

Domains
[ ] Add fintrack.app to frontend project
[ ] Add api.fintrack.app to backend project
[ ] Add DNS records at registrar
[ ] Verify SSL certificates issued

Integrations
[ ] Connect GitHub repo to both Vercel projects
[ ] Enable preview deployments for PRs
[ ] Add Neon branch lifecycle GitHub Action
[ ] Set up UptimeRobot monitors
```

### Every Deploy

```
[ ] Migrations are backward-compatible
[ ] Staging deploy tested first
[ ] alembic upgrade head run on production DB
[ ] Vercel deploy succeeds (green checkmark)
[ ] /health endpoint returns 200
[ ] Spot-check a critical flow (login → add transaction)
```

---

## Appendix B — Useful Commands Reference

```bash
# --- Vercel ---
vercel                        # Deploy current directory
vercel --prod                 # Force production deploy
vercel logs --follow          # Stream live logs
vercel env ls                 # List environment variables
vercel env pull .env.local    # Pull env vars to local file
vercel rollback               # Roll back to previous deployment
vercel domains ls             # List configured domains

# --- Neon ---
neonctl projects list         # List all Neon projects
neonctl branches list         # List branches in current project
neonctl branches create --name pr-42 --parent staging
neonctl branches delete pr-42
neonctl connection-string     # Print connection string for current branch

# --- Alembic ---
alembic upgrade head          # Apply all pending migrations
alembic downgrade -1          # Roll back one migration
alembic revision --autogenerate -m "description"
alembic current               # Show current revision
alembic history               # Show migration history

# --- Development ---
uvicorn app.main:app --reload --port 8000  # Start backend
npm run dev                                 # Start frontend (from /frontend)
npm run build                              # Production build
npm run test -- --run                      # Run tests once
npm run type-check                         # TypeScript check
```

---

*Last updated: 2024 — FinTrack v1.0 Documentation*

# FinTrack – Personal Finance & Expense Management System

FinTrack is an offline-first Progressive Web Application (PWA) designed for individuals, freelancers, and families to track income, daily expenses, accounts, budgets, savings goals, and personal debts (borrowed & lent money).

Deployed on **Vercel** with serverless **Python FastAPI** and **Neon PostgreSQL**.

---

## Architecture Overview

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Shadcn UI, Zustand, TanStack Query, Lucide Icons.
- **Backend**: Python 3.11+, FastAPI REST API, SQLAlchemy 2.0 ORM, Alembic migrations, Pydantic v2.
- **Database**: Serverless PostgreSQL on [Neon](https://neon.tech) via pooled connection.
- **Authentication**: JWT access tokens (short-lived), refresh token rotation, Argon2id password hashing, and role-based access control (`Administrator` vs `User`).
- **Deployment**: Vercel Serverless Functions (`api/index.py`) + Vercel Static Hosting (`frontend/dist`).

---

## Directory Structure

```
Fin-Track/
├── backend/
│   ├── alembic/              # Database migration scripts
│   ├── api/index.py          # Vercel Python serverless entrypoint
│   ├── app/
│   │   ├── api/v1/           # REST endpoints (auth, users, admin)
│   │   ├── core/             # Argon2 password hashing & JWT security
│   │   ├── models/           # SQLAlchemy models (User, RefreshToken, PasswordResetToken)
│   │   ├── schemas/          # Pydantic validation schemas
│   │   ├── config.py         # Settings & environment validation
│   │   ├── database.py       # Neon PostgreSQL connection pooling
│   │   └── main.py           # FastAPI application
│   ├── tests/                # Pytest automated test suite
│   ├── requirements.txt      # Python dependencies
│   └── alembic.ini           # Alembic configuration
├── frontend/
│   ├── src/
│   │   ├── components/       # Layouts, Navbar, Sidebar, BottomNav, ProtectedRoute
│   │   ├── pages/            # Login, Register, Forgot Password, Dashboard, Profile, Admin
│   │   ├── services/         # API fetch client with auto refresh rotation
│   │   ├── store/            # Zustand auth state store
│   │   └── types/            # TypeScript interfaces
│   ├── package.json          # Node dependencies
│   └── vite.config.ts        # Vite configuration with API proxy
├── docs/                     # Complete Phase 1 technical blueprint (13 documents)
└── vercel.json               # Vercel deployment & routing configuration
```

---

## Local Development Setup

### 1. Backend Setup
```bash
cd backend
python -m venv venv
# On Windows:
.\venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
API Documentation will be available at `http://localhost:8000/api/v1/docs`.

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
The PWA application will run on `http://localhost:3000` and proxy API calls to port 8000.

### 3. Running Backend Tests
```bash
cd backend
pytest tests/ -v
```

---

## Deployment to Vercel

1. Push this repository to GitHub.
2. In the Vercel Dashboard, import the repository.
3. Configure the following environment variables:
   - `DATABASE_URL`: Your pooled Neon PostgreSQL connection string.
   - `SECRET_KEY`: A secure random secret key for JWT signing.
   - `ENVIRONMENT`: `production`
4. Deploy! Vercel will automatically build the React Vite bundle and provision the Python serverless endpoints.

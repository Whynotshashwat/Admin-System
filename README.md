# College Management System

A single, unified ERP-style platform that runs an entire college — from the
Board/Management and Principal down to Accounts, Registrar, Departments (HODs),
Teachers, Librarian, Admin staff, Students, Parents, Alumni, and System
Administrators. One database, one codebase, role-based access control (RBAC).

## Architecture

The system is split into two independently deployable services:

| Service | Tech | Responsibility | Port |
|---------|------|----------------|------|
| **Backend** | Python 3.13 + FastAPI + SQLAlchemy 2.0 + pg8000 + PostgreSQL | REST API, RBAC, auth (JWT), business logic | 8000 |
| **Frontend** | React 18 + TypeScript + Vite + Tailwind CSS | SPA UI, role-based views | 5173 |

They communicate over HTTP/JSON. CORS is configured for the frontend origin.
Secrets live in environment variables — nothing is hardcoded.

## Directory layout

```
college system/
├── backend/              # Python FastAPI API (deployed separately)
│   ├── app/
│   │   ├── api/          # route modules (auth, ...)
│   │   ├── core/         # config, database, security
│   │   ├── db/           # init_db seeding
│   │   ├── models/       # SQLAlchemy models (42 tables)
│   │   ├── schemas/      # Pydantic request/response schemas
│   │   ├── utils/        # exceptions, dependencies
│   │   └── main.py       # FastAPI app
│   ├── alembic/          # DB migrations
│   ├── requirements.txt
│   └── .env.example
├── frontend/             # React SPA (deployed separately)
│   ├── src/
│   │   ├── api/          # API client + auth helpers
│   │   ├── components/   # UI design system + layout
│   │   ├── context/      # AuthContext
│   │   ├── pages/        # Login, Dashboard, ...
│   │   ├── routes.tsx    # role-guarded routes
│   │   └── types/
│   ├── index.html
│   ├── tailwind.config.js
│   └── package.json
├── COLLEGE_MANAGEMENT_SYSTEM_PLAN.md   # detailed functional plan (roles, perms, workflows)
└── README.md
```

## Roles & access (summary)

From the plan's permission matrix. Every API call is checked against
`role → module → action → scope` (own / department / all).

- **Board / Management** — read everything across all modules; approve budgets & policies.
- **Principal / Director** — full manage + approve across all modules.
- **Vice Principal / Dean** — academic operations; approve within scope.
- **HOD** — department faculty, subjects, timetable, internal marks (department-scoped).
- **Teacher** — own classes only: attendance, lesson plans, marks entry.
- **Examination Controller** — exams, hall tickets, marks consolidation, result publishing.
- **Accounts / Finance Officer** — fees, payroll, vendor payments, financial reports.
- **Cashier** — create fee receipts only (no edit/delete of posted receipts).
- **Librarian** — catalog, issue/return, fines, procurement.
- **Registrar / Admin Staff** — admissions, certificates, official correspondence.
- **System Administrator (IT)** — users, roles, permissions, backups, integrations.
  - *Privacy wall:* cannot view examination marks or fee amounts.
- **Student / Parent / Alumni** — own/ward records only (read).

Segregation of duties: receipt creator ≠ approver; marks entry ≠ result publication.

## Database

42 tables covering: users/roles/permissions/audit, departments/courses/branches,
semesters/subjects/classes/timetable, students/staff, attendance, examinations
(marks/results), library, finance (fees/payments/scholarships), HR (payroll/leave),
notices, transport, hostel, placement, assets.

Single source of truth: one student record, one staff record, one fee ledger,
one timetable across the college. Immutable `audit_logs` table records every
create/update/delete (who, what, when, old/new values).

## Prerequisites

- **Backend:** Python 3.10+, PostgreSQL server (the app connects via
  `DATABASE_URL`; no bundled DB). `pip install -r backend/requirements.txt`
- **Frontend:** Node 18+, `npm install` in `frontend/`

## Running locally

### Backend
```powershell
cd backend
cp .env.example .env
# edit .env: set DATABASE_URL to your PostgreSQL, SECRET_KEY, CORS_ORIGINS
.venv\Scripts\Activate.ps1   # or: python -m venv .venv && pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```
The `lifespan` runs `init_db()` which creates tables and seeds default roles +
a system admin (`admin@college.edu` / `Admin@123` — change in production).

> **Note:** PostgreSQL is required at runtime. This environment does not have a
> PostgreSQL server, so DB initialization could not be runtime-tested here, but
> the app imports cleanly, all 42 tables register on SQLAlchemy metadata, and
> the auth routes are mounted.

### Frontend
```powershell
cd frontend
cp .env.example .env   # create with VITE_API_URL=http://localhost:8000
npm install
npm run dev            # http://localhost:5173
```
The dev server proxies `/api` to `http://localhost:8000`.

## Security

- JWT access (15 min) + refresh (7 day) tokens; refresh tokens hashed & stored.
- bcrypt password hashing (12 rounds).
- Server-side authorization on every endpoint; client never trusted.
- Role-based access control + row-level scope (own/department/all).
- Privacy walls (system admin cannot see marks/fees amounts).
- Immutable audit logging.
- CORS restricted to frontend origin; secrets only in env vars.

## Verification performed

- Backend: imports cleanly; all 42 SQLAlchemy tables register; auth routes mounted
  (`/api/v1/auth/{login,refresh,logout,register,me}`).
- Frontend: `tsc --noEmit` passes (strict); `npm run build` produces a production
  bundle (242 KB JS gzipped).
- Runtime DB init could not be executed (no PostgreSQL server in this
  environment).

## Next steps

1. Provision PostgreSQL and set `DATABASE_URL`.
2. Run Alembic migrations for schema versioning (`alembic init`, `alembic upgrade head`).
3. Implement remaining module route handlers (students, academics, attendance,
   examinations, library, accounts, HR, notices, transport, hostel, placement,
   inventory) wired to the existing SQLAlchemy models.
4. Add unit/integration tests (pytest) and Playwright E2E for primary journeys.
5. Configure production CORS origins, rate limiting, and HTTPS.

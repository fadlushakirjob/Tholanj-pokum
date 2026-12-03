# Tholanju Pokum

> **“Money disappears. Make sure your savings don’t.”**  
> *Save before it tholanju pokum.*

A full-stack personal finance, expense tracking, savings accountability, and analytics web application built with **Python, Django, Django REST Framework, PostgreSQL, React, TypeScript, Tailwind CSS, and Recharts**.

---

## Architecture & Tech Stack

### Backend (`backend/`)
- **Python 3.12+**, **Django 5.1**, **Django REST Framework**, **SimpleJWT** (with token rotation & blacklisting)
- **PostgreSQL** (primary production database via `DATABASE_URL` or `USE_POSTGRES=True`; local SQLite fallback when Postgres isn't running locally)
- **Decimal-first accounting** (`Decimal` & `DecimalField` across all budgets, expenses, incomes, savings, and transactions)
- Modular Django apps:
  - `accounts`: Custom email-based `User`, JWT auth, password reset, profile, account deletion
  - `finance`: `FinancialProfile`, onboarding, `MonthlyBudget`, `CategoryBudget`, `Income` (non-double-counting salary logic), daily spending limit engine
  - `expenses`: 12 default categories + custom user categories, `Expense` CRUD, search, filter, sort, receipt image uploads
  - `savings`: `SavingsGoal`, `SavingsCheckIn`, comparison engine (increase, decrease roast, unchanged, depleted, goal achieved), historical trends
  - `payments`: `Transaction` ledger synced with manual expenses, search/filter/pagination, and CSV export
  - `analytics`: Dashboard summary, multi-period analytics overview, month-end financial reports, CSV export
  - `notifications`: Contextual alerts (overspending, budget warnings, mid-month, milestones, savings decrease), 11 achievements, discipline streak tracking

### Frontend (`frontend/`)
- **React 18**, **TypeScript**, **Vite**, **Tailwind CSS** (light/white theme by default + dark/system modes)
- **Axios** with automatic JWT access token injection and refresh queue
- **Recharts** for daily/monthly spending, category breakdown, income vs expense, monthly comparison, and savings trajectory charts
- **Lucide React** icons and responsive Desktop Sidebar + Mobile Bottom Navigation

---

## Local Setup Instructions

### 1. Backend Setup (Python & Django)

```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
```

Copy `backend/.env.example` to `backend/.env` and configure your environment variables:

```env
SECRET_KEY=your-strong-random-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1

# PostgreSQL (set USE_POSTGRES=True when PostgreSQL is running)
USE_POSTGRES=True
DB_NAME=tholanju_pokum
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_HOST=localhost
DB_PORT=5432

CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
FRONTEND_URL=http://localhost:5173
```

> **Note:** If PostgreSQL is not running locally, set `USE_POSTGRES=False` in `backend/.env` to use the local SQLite database for quick development.

Run migrations and start the Django server:

```powershell
python manage.py migrate
python manage.py runserver
```

The API will run at `http://localhost:8000/api`.

### 2. Frontend Setup (React + Vite)

```powershell
cd frontend
cp .env.example .env
npm install
npm run dev
```

*(On Windows PowerShell with script execution restricted, use `npm.cmd install` and `npm.cmd run dev`.)*

The frontend will run at `http://localhost:5173`.

---

> **Transparency Note:** The savings check-in feature tracks **user-reported** savings balances and does not access or verify bank balances or scrape external UPI apps.

---

## Running Tests & Production Build

### Backend Tests
```powershell
cd backend
.\venv\Scripts\python.exe manage.py test accounts finance savings payments analytics notifications expenses --verbosity=2
```

### Frontend Production Build
```powershell
cd frontend
npm.cmd run build
```

---

## Deployment Notes

1. **PostgreSQL**: Provision a managed PostgreSQL instance and set `DATABASE_URL` (or `USE_POSTGRES=True` with `DB_*` credentials).
2. **Django Production (`backend/`)**:
   - Copy `backend/.env.example` and set:
     - `DEBUG=False`
     - A strong, unique `SECRET_KEY` (50+ random characters — startup refuses insecure defaults when `DEBUG=False`)
     - `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, and `FRONTEND_URL` to your public domains
     - `SECURE_SSL_REDIRECT=True` and `SECURE_HSTS_SECONDS=31536000` behind HTTPS
   - Run `python manage.py collectstatic --noinput` and `python manage.py migrate --noinput`.
   - Verify deployment readiness: `python manage.py check --deploy`.
   - Serve via [backend/Procfile](backend/Procfile) (`gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 2`).
3. **Frontend Production (`frontend/`)**:
   - Set `VITE_API_BASE_URL=https://api.yourdomain.com/api` in your hosting environment variables.
   - Run `npm run build` and deploy `frontend/dist/` to Cloudflare Pages, Vercel, Netlify, or Nginx (configure SPA fallback rewrite to `index.html`).

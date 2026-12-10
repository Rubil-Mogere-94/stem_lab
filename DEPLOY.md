# Deploy STEMLAB

Frontend: React (Vite) on Vercel.
Backend: Python FastAPI with its own accounts, sessions and database.
Files: Supabase Storage only. Supabase does not run the Python code.

## 1. Supabase (files only)

1. Make a project at https://supabase.com/dashboard.
2. Open **SQL Editor**, run `backend/supabase/schema.sql`.
   This makes the public `course-materials` bucket.
3. Copy the Project URL and the `service_role` key.
4. Keep the service key on the server. It is used only to upload files.

Accounts, courses, enrollment and progress stay in the API database.

## 2. Python API on Render

1. Put the folder in a GitHub repository.
2. In Render, choose **New → Blueprint** and pick the repository. It reads `render.yaml`.
3. Set these environment variables:
   - `AUTH_SECRET` — a long random string (32+ characters)
   - `INSTRUCTOR_INVITE_CODE` — the private code you give to teachers
   - `INSTRUCTOR_EMAIL` and `INSTRUCTOR_PASSWORD` — the first instructor account
   - `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`
   - `ALLOWED_ORIGINS` — your Vercel URL, for example `https://stemlab.vercel.app`
4. Deploy. Open `https://YOUR-API.onrender.com/api/health`.
   It must return `{"status":"ok","storage":"supabase",...}`.

The database is a SQLite file. On Render free tier the disk is temporary, so data
resets when the service restarts. Add a persistent disk, or move to Postgres,
before you use it with real learners.

Local run:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
AUTH_SECRET=dev-secret-change-me INSTRUCTOR_INVITE_CODE=JOI-TEACH \
INSTRUCTOR_EMAIL=teacher@example.com INSTRUCTOR_PASSWORD=change-me-now \
backend/.venv/bin/uvicorn app.main:app --app-dir backend --reload --port 8000
```

Without Supabase keys the API saves files in `backend/uploads`.

## 3. React app on Vercel

1. Import the repository. Vercel uses `vercel.json` (build `npm run build`, output `dist`).
2. Set `VITE_API_URL` to the Render URL.
3. Deploy.
4. Add the Vercel URL to `ALLOWED_ORIGINS` on Render, then redeploy the API.

Without `VITE_API_URL` the app shows a login screen with a demo button. Demo data
stays in the browser and the account is a learner account.

## Accounts and roles

- New accounts are learners.
- A teacher becomes an instructor only with the invite code.
- The API checks the signed token on every write route. A learner token gets 403.
- Passwords are hashed with PBKDF2-SHA256 and a random salt. The API never stores plain text.

## Limits to know

- There is no password reset email yet. Add an email service before real use.
- The token sits in browser storage. Keep the app free of unknown scripts.
- Rate limiting on the login route is not added yet.

# Deploy STEMLAB

- Frontend: React (Vite) on Vercel.
- API: Supabase Edge Function in TypeScript (Deno). No Python server.
- Database: Turso.
- Files: Supabase Storage.

## Live now

- Site: https://stem-lab-rouge.vercel.app
- API: https://aaxrxuearhzfuewhvnzo.supabase.co/functions/v1/stemlab

The API allows only the site origin (`ALLOWED_ORIGINS`). If you add a custom domain,
add it to that secret and deploy the function again.

## 1. Turso database

1. Make an account at https://app.turso.tech and create a database.
2. Copy the database URL (`libsql://...`) and make an auth token.
3. Keep both for step 2.

The function creates the tables and six starter courses on the first request.

## 2. Supabase

1. Make a project at https://supabase.com/dashboard.
2. The function makes the public `course-materials` bucket on its first start.
   To make it yourself, run `supabase/storage.sql` in the SQL Editor.
3. Link the local folder to the project:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
```

4. Set the function secrets:

```bash
npx supabase secrets set \
  AUTH_SECRET=YOUR_LONG_RANDOM_STRING \
  MENTOR_INVITE_CODE=YOUR_MENTOR_CODE \
  MENTOR_EMAIL=mentor@example.com \
  MENTOR_PASSWORD=change-me-now \
  TURSO_DATABASE_URL=libsql://YOUR_DB.turso.io \
  TURSO_AUTH_TOKEN=YOUR_TURSO_TOKEN \
  ALLOWED_ORIGINS=https://YOUR_APP.vercel.app
```

5. Deploy the function:

```bash
npx supabase functions deploy stemlab --no-verify-jwt --yes --use-api
```

`--use-api` sends the files to Supabase without Docker. Run the command again after
you change a secret.

The API URL is `https://YOUR_PROJECT_REF.supabase.co/functions/v1/stemlab`.
Check `.../api/health`. It must return `{"status":"ok","storage":"supabase"}`.

Supabase adds `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the function.
They are used to upload files. Do not put the service role key in the React app.

## 3. React app on Vercel

1. Import the repository. Vercel uses `vercel.json` (build `npm run build`, output `dist`).
2. Set `VITE_API_URL` to the function URL from step 2.
3. Deploy.
4. Add the Vercel URL to `ALLOWED_ORIGINS` on Supabase, then redeploy the function.

Without `VITE_API_URL` the app shows a login screen with a demo button. Demo data
stays in the browser.

## Local development

Frontend:

```bash
npm install
npm run dev
```

API (needs Docker for the Supabase CLI):

```bash
cp supabase/functions/.env.example supabase/functions/.env
# fill the values, then:
npx supabase functions serve stemlab --env-file supabase/functions/.env --no-verify-jwt
```

Set `VITE_API_URL=http://127.0.0.1:54321/functions/v1/stemlab` in `.env.local`.

Tests and type check for the function:

```bash
npm run check:api
npm run test:api
```

## Accounts and roles

- New accounts are learners.
- Only people with the invite code get a technical mentor account.
- The function checks the signed token on every write route. A learner token gets 403.
- Passwords are hashed with PBKDF2-SHA256 and a random salt.

## Limits to know

- There is no password reset email yet.
- The token sits in browser storage. Keep the app free of unknown scripts.
- Login rate limiting is not added yet.
- Edge Functions have a short cold start. Turso free tier gives 5 GB storage.

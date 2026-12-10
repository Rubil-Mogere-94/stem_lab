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
  ALLOWED_ORIGINS=https://YOUR_APP.vercel.app \
  APP_URL=https://YOUR_APP.vercel.app \
  RESEND_API_KEY=re_xxxxxxxx \
  RESEND_FROM="STEMLAB <reset@yourdomain.com>"
```

`APP_URL` is the site the reset link points at. `RESEND_FROM` must use a domain you
checked in Resend. Without `RESEND_API_KEY`, the reset endpoint answers but sends no email.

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

## Password reset

1. The learner clicks "Forgot your password?" on the login screen.
2. The API makes a one-time token and sends a link: `https://YOUR_APP/reset?token=...`.
3. The link opens a page that asks for a new password. The link works once, for 30 minutes.
4. The answer is always the same, so nobody can test which emails have an account.

The database stores only a SHA-256 hash of the token. A new request deletes the old link.

### Email setup for the reset flow

1. Make an account at https://resend.com and add your domain under Domains.
   Add the DNS records that Resend shows, then wait for "Verified".
2. Make an API key under https://resend.com/api-keys. Copy it once.
3. Set the key and the sender on Supabase (see step 2.4), then deploy the function again:

```bash
npx supabase secrets set RESEND_API_KEY=re_xxxxxxxx "RESEND_FROM=STEMLAB <reset@yourdomain.com>" --yes
npx supabase functions deploy stemlab --no-verify-jwt --yes --use-api
```

No domain yet? Use `RESEND_FROM="STEMLAB <onboarding@resend.dev>"` for a test.
That sender writes only to the email of your own Resend account.

## Accounts and roles

- New accounts are learners.
- Only people with the invite code get a technical mentor account.
- The function checks the signed token on every write route. A learner token gets 403.
- Passwords are hashed with PBKDF2-SHA256 and a random salt.

## Limits to know

- The token sits in browser storage. Keep the app free of unknown scripts.
## Reset email limits

- Reset email: 3 requests for one email in 15 minutes.
- Reset email: 10 requests from one IP in 15 minutes.
- The API answers 429. The learner waits 15 minutes, or uses a link already in the inbox.

## Login limits

The API keeps counters in the `rate_limits` table, so all function instances share them.

- Wrong password: 8 tries for one email in 15 minutes. A good login clears the count.
- Wrong password: 25 tries from one IP in 15 minutes.
- New accounts: 10 from one IP in one hour.
- Reset email: 3 for one email in 15 minutes. 10 from one IP in 15 minutes.
- The API answers 429 with a short message. The login screen shows that message.
- The IP comes from `x-forwarded-for`. Change the numbers in `app.ts` if they are too tight.
- Edge Functions have a short cold start. Turso free tier gives 5 GB storage.

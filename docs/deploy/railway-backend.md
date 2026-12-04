# Deploying the backend on Railway

Status: **planned, not done yet** (written 2026-12-04).

The backend runs on Railway (free plan, from your own Railway account) and redeploys on every push to `main` once the CI checks pass. The WhatsApp worker and the frontend keep running on your laptop.

## What goes where

| Part | Runs on | Why |
|---|---|---|
| Backend (`backend/`) | Railway, free plan | Uses about 140 MB of RAM. The free plan allows 0.5 GB per service. The database is already Turso (remote). |
| WhatsApp worker (`whatsapp-worker/`) | Your laptop | Its Chrome uses about 1.5 GB of RAM, over the free plan's 0.5 GB. Its control API also has no login, so it must not get a public URL. |
| Frontend | Your laptop (devtunnel: `https://0hwh4bhx-5173.inc1.devtunnels.ms`) | Unchanged. |

Railway free plan (checked 2026-12-04): $5 of usage credit per month, up to 0.5 GB RAM and 1 vCPU per service, 3 services, 0.5 GB of volume storage. Services sleep after 5–10 minutes without traffic and wake on the next request.

## Files already in the repo

- `backend/railway.json`: Railway settings.
  - Start command: `bun run start`.
  - Health check: `/api/health`.
  - Redeploys only when files under `backend/` change.
  - Before each deploy it runs `bun prisma/migrate-turso.ts`, which applies any new migration to Turso.
- `.github/workflows/ci.yml`: runs on every push.
  - Backend: typecheck.
  - Frontend: lint and build.
  - Worker: bundle check.
  - Railway waits for these checks before deploying.

## Step 0: push the code

Railway deploys from GitHub `main`, so the commits must be on GitHub first. Run in `ai-job-hunter-agent/`:

```bash
git checkout web/backend
git merge --ff-only feat/email-railway-ci
cd backend && bunx --bun prisma generate && bun prisma/migrate-turso.ts && cd ..
git push origin web/backend
git branch -f main web/backend && git push origin main
```

- `migrate-turso.ts` adds the `email` column to Turso (migration `20261204230000_user_email`). It is additive, so code that is already running keeps working. Without it, the local backend's login breaks after the merge.
- Fully restart the local backend and worker afterwards: Ctrl+C, then start again.
- When the worker restarts, check that its old Chrome has closed. A watch reload leaves the old Chrome holding the WhatsApp session lock.

## Step 1: Bilal gives Railway access to the repo (one time)

The repo `iambilalshahid/ai-job-hunter-agent` is private and owned by Bilal. Only the owner can install a GitHub app on it. Bilal does **not** need a Railway account, and you never share your Railway login with him.

Message to send him:

> Hi Bilal, I'm deploying our backend on Railway (my account). Railway needs read access to our repo, and only the owner can grant it. Could you do this once:
> 1. Open https://github.com/apps/railway-app (or search "Railway" in GitHub Marketplace).
> 2. Click **Install** (or **Configure** if it's already installed).
> 3. Choose your account `iambilalshahid` → **Only select repositories** → `ai-job-hunter-agent` → **Install**.
>
> You don't need a Railway account. Railway will deploy the backend from `main` after the CI checks pass. Thanks!

## Step 2: create the Railway project

1. Go to railway.com → **New Project** → **Deploy from GitHub repo**.
2. If Railway asks, connect your GitHub (`MernDevelopers1`) or click **Configure GitHub App**.
3. Select `iambilalshahid/ai-job-hunter-agent`.
   - If it is missing, click **Configure GitHub App** in that list and refresh.
   - If it is still missing, Bilal has not finished Step 1.
4. The first build starts at once and will fail. That is expected.

## Step 3: service settings

Click the service box, then **Settings**:

- **Source → Root Directory:** `/backend`
- **Source → Branch:** `main`, and turn **Wait for CI** on
- **Config-as-code → Railway config file path:** `/backend/railway.json`
- Optional: rename the service to `backend`.

## Step 4: variables

Open the **Variables** tab → **Raw Editor**, paste the lines below, then click **Update Variables**.

Copy these values from `backend/.env` on your laptop. Never commit them, and never put them in this file:

```
DATABASE_URL=<from backend/.env>
TURSO_AUTH_TOKEN=<from backend/.env>
AGENT_API_KEY=<from backend/.env>
RESEND_API_KEY=<from backend/.env>
CLOUDINARY_URL=<from backend/.env>
INGEST_KEY_SECRET=<from backend/.env>
```

Then add these production settings as they are:

```
NODE_ENV=production
CORS_ORIGIN=https://0hwh4bhx-5173.inc1.devtunnels.ms
COOKIE_SECURE=true
TRUST_PROXY=1
API_DOCS_ENABLED=false
GEMINI_MODEL=gemini-3.5-flash-lite
```

What each setting does:

- **`INGEST_KEY_SECRET`** must be exactly the same as your local value. Otherwise the worker's personal ingest key stops working.
- **`CORS_ORIGIN`** must match the frontend's address exactly. Separate several addresses with commas, e.g. `http://localhost:5173,https://….devtunnels.ms`. If the devtunnel address changes, update it here or login will fail.
- **`COOKIE_SECURE=true`** makes the login cookie `SameSite=None; Secure`. It is needed because the frontend and the backend are on different sites.
- **`TRUST_PROXY=1`** makes the rate limits see each visitor's real IP behind Railway's proxy. Use `1`, not `true`.
- **`GEMINI_MODEL`**: on 2026-12-04, `gemini-3.8-flash` (the code default) did not answer even a one-word prompt. `gemini-3.5-flash-lite` answered in about 3 seconds but returned "high demand" 503s on full scoring requests. Re-test before you choose.
- **Optional, `AUTH_ALLOW_SIGNUP=false`**: only the first account can register. By default, anyone with the URL can sign up.
- **Leave out `PORT`**. Railway sets it itself.

## Step 5: volume

Right-click the service on the canvas → **Attach Volume** → mount path **`/app/data`**.

Resume records live in `data/resumes/u<id>/index.json` on disk (see QA-059). Without a volume, they are wiped on every deploy. The free plan allows a 0.5 GB volume.

## Step 6: public URL

**Settings → Networking → Generate Domain**, then copy the URL (`https://<name>.up.railway.app`).

## Step 7: deploy and check

1. Go to **Deployments** → **Deploy**, or wait for the automatic redeploy after the settings change.
2. In **Deploy Logs**, check that:
   - the pre-deploy step prints `applied 20261204230000_user_email` (or `0 new migrations` if Step 0 already applied it);
   - the start step prints `Backend running on …`.
3. Open `https://<name>.up.railway.app/api/health`. It should return `{"status":"ok", …}`.

## Step 8: point the laptop at Railway

`frontend/.env`:

```
VITE_API_URL=https://<name>.up.railway.app
```

`whatsapp-worker/.env`:

```
INGEST_URL=https://<name>.up.railway.app/api/jobs/ingest
WORKER_CORS_ORIGINS=http://localhost:5173,https://0hwh4bhx-5173.inc1.devtunnels.ms
```

Restart the frontend and fully restart the worker. The worker's `INGEST_API_KEY` stays the same, because it is the same database and the same `INGEST_KEY_SECRET`.

## After setup

- Every push to `main` runs the CI checks, and Railway deploys the backend when they pass.
- New Prisma migrations are applied to Turso automatically before each deploy. Turso is shared with Bilal, so tell him before pushing a migration.
- If a deploy fails, read **Deploy Logs** first. Missing or invalid variables make the backend exit at startup with `Invalid environment variables`.

## Fallback without Bilal: deploy by hand

This needs no GitHub permission, but there is no auto-deploy:

```bash
bun add -g @railway/cli
railway login          # opens your browser
railway link           # pick your project and service
cd backend && railway up --service backend
```

Create an **Empty Service** instead of "Deploy from GitHub repo". Steps 3–8 stay the same, except skip Root Directory, Branch and Wait for CI. Run `railway up` each time you want to deploy.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Repo not in Railway's list | Bilal has not installed or configured the Railway GitHub app for this repo. |
| Build fails at `prisma generate` | `DATABASE_URL` is missing from the variables. |
| Login works, then every request returns 401 | `COOKIE_SECURE` is not `true`, or the browser blocks cross-site cookies (Safari, Brave, incognito). |
| Requests fail with 403 "Cross-site request blocked" | The frontend's address is not in `CORS_ORIGIN`. |
| No jobs arrive from WhatsApp | The worker's `INGEST_URL` still points to localhost, its `INGEST_API_KEY` is not your personal key, or Gemini is not answering. |
| First request after a while is slow | The free plan's sleep. The backend wakes on the request. |

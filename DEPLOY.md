# Deploying to Vercel

The site is static — plain HTML, CSS and ES modules. There is no build step, no
server, and no database. Vercel serves the folder as-is.

`vercel.json` and `.vercelignore` are already set up:

- **`framework: null`, empty build/install commands, `outputDirectory: "."`** —
  these are load-bearing, don't remove them. Without them Vercel spots
  `package.json` + `server.js`, decides this is a Node app, and deploys
  `server.js` as a serverless entrypoint instead of serving the folder. The
  symptom is every page returning 404 except `/`.
- `/r/CODE` → `/?ref=CODE` so referral links work
- long cache on fonts and images
- `X-Robots-Tag: noindex` plus `robots.txt`, so the prototype doesn't turn up in
  Google while Kenneth is reviewing it. **Remove both when the site goes live.**
- `.vercelignore` keeps `package.json`, `server.js`, `tests/`, `tools/`,
  `data/` and the docs out of the deployment. Its paths are **anchored with a
  leading slash on purpose** — a bare `data/` also matches `assets/js/data/`,
  which is the generated plan list the entire site depends on.

Internal links all use `.html`, so `cleanUrls` is deliberately off: no redirect
hop on every click, and `/` serves the homepage.

## Option 1 — drag and drop (no CLI)

1. Go to https://vercel.com/new
2. Choose the **deploy without Git** option and drop this whole folder on it
3. Vercel gives you a `*.vercel.app` URL — send that to Kenneth

## Option 2 — the CLI (better, gives you one-command redeploys)

From this folder, in PowerShell or Command Prompt:

```
npx vercel login
npx vercel --prod
```

First run asks a few questions; accept the defaults (framework: Other, build
command: none, output directory: `.`). Every later deploy is just
`npx vercel --prod`.

## Option 3 — connect it to GitHub (best once things settle)

Push this folder to a GitHub repo, then import it at https://vercel.com/new.
Vercel redeploys on every push, and you get a preview URL per branch.

## Redeploying

From this folder: `npx vercel --prod`. Before you do, if you changed any
`import` lines, run `npm run preload` — it rewrites the
`<link rel="modulepreload">` block in every page so the browser fetches all the
JS in parallel instead of five round trips deep.

## Publishing from GitHub (market news, and later the price check)

Since 22 Oct 2026 the daily market news runs on GitHub, and approved changes
are published by a GitHub Action instead of this PC. Vercel is still not
connected to GitHub: the Action deploys with a Vercel token.

1. **Collect** — `.github/workflows/news-collect.yml`, daily 08:30 SGT. Runs
   `tools/news/collect.py` and commits `news-checks/<date>/`. Never publishes.
2. **Approve** — the staff Review page, `/staff/review.html` (admins only; also
   linked from `/__gate/admin`). Approve or reject each headline; undecided ones
   keep waiting. `api/review.mjs` saves the decision (who, what, when) as
   `news-checks/<date>/approved-news-<date>-<time>.json` and starts step 3.
3. **Publish** — `.github/workflows/publish.yml` runs `tools/publish.py`
   (apply the approvals, `npm run seo`, `npm run preload`, `npm test`), commits,
   then `vercel deploy --prod`. A failing step means nothing deploys and GitHub
   emails the owner. The same script publishes on this PC:
   `python tools/publish.py news <date> --approved <file>` (or `price`).
4. **Alerts** — GitHub issues, which GitHub emails: "Market news waiting for
   review" while headlines wait, and "Market news sources failing" when a source
   fails 3 runs running. Both close themselves when cleared.
5. **Price check reminder** (since 9 Dec 2026) — `.github/workflows/price-alerts.yml`,
   daily 09:30 SGT and on every push to `price-checks/`. The Monday task on the
   PC pushes its run folder; `tools/price_check/alerts.py` then keeps "Price check
   waiting for approval" and "Price check didn't run" issues up to date.
6. **Site health** (since 9 Dec 2026) — `.github/workflows/health.yml`, Mondays
   10:00 SGT. `tools/health/run.mjs` checks all pages in headless Chrome at 390px
   and 1280px, saves `health-checks/<date>.json`, and keeps one "Site health
   problems" issue up to date. Known false alarms go in `tools/health/ignore.json`
   with a reason. Run it on the PC with `node tools/health/run.mjs --no-save`.

**Before deploying from this PC, `git pull`.** The Action commits published
news to the site branch; deploying an older copy from here would take it down.

| Where | Name | What |
|---|---|---|
| GitHub → repo → Settings → Secrets and variables → Actions → Secrets | `VERCEL_TOKEN` | Vercel token (vercel.com/account/tokens), scope: team eutility2 |
| Vercel → Project → Settings → Environment Variables (Production, Sensitive) | `REVIEW_GITHUB_TOKEN` | GitHub fine-grained token, only this repo: Contents read/write, Actions read/write |
| GitHub → Actions → Variables (optional) | `SITE_BRANCH` | the branch the site is published from (default `feature/app-crm-v2`) |

GitHub only runs scheduled and dispatched workflows from the default branch,
so the files in `.github/workflows/` must also be on `main`; they always check
out and commit to `SITE_BRANCH`.

## Production hardening already in place

- **Content-Security-Policy** in `vercel.json`: scripts, fonts, images and
  connections are same-origin only. `server.js` sends the same headers locally,
  so a violation shows up in dev before it ships.
- **Link previews**: every page has Open Graph title and description tags. There is
  no preview image for now (Removed 15 Oct 2026: the blurred skyline backdrop, the link-preview image and the unused hero illustration came from a photo whose source couldn't be confirmed.) Add a licensed 1200×630 image and an
  `og:image` tag (in `tools/seo.mjs`) when one is chosen.
- **No layout shift**: `<main>` isn't painted until the page script has rendered
  into it (with a CSS failsafe at 1.2 s). Measured CLS is ≤ 0.001 on every page.
- **Lazy QR code**: the 57 KB QR library only loads when the desktop WhatsApp
  modal opens.
- `site.webmanifest` for add-to-home-screen.

## Before this stops being a prototype

- Delete `robots.txt` and the `X-Robots-Tag` header in `vercel.json` (Lighthouse
  SEO jumps from 69 to ~100 — "page is blocked from indexing" is the only
  failing SEO check, and it's deliberate for now)
- Point a real domain at it (Vercel → Project → Settings → Domains), then
  find-and-replace `https://eutility-savings.vercel.app` across the HTML — it's
  the canonical and Open Graph URL on every page
- Everything under "What still needs a backend" in `README.md`

## Private-preview password gate

While the site is in development it's locked behind a sign-in page.
`middleware.js` (Vercel Routing Middleware) runs on Vercel before any file is
served, so pages, scripts and the plan data are all unreachable until you sign
in. There's no database: accounts live in two environment variables in
Vercel (Project → Settings → Environment Variables, Production and Preview).

| Variable | What it holds |
|---|---|
| `GATE_SECRET` | Random string that signs the session cookie. Change it to sign everyone out. |
| `GATE_USERS` | Comma-separated accounts, each `name:role:salt:hash`. Role is `admin` or `viewer`. Passwords are stored only as salted PBKDF2 hashes. |
| `GATE_USERS_EXTRA` | Optional, same format. One-off accounts (e.g. `testuser1` for the lawyers' review, 23 Nov) added without rewriting `GATE_USERS`. Set it with `node tools/gate-user.mjs --extra ebin:admin testuser1:viewer` (asks each password, hidden, and saves it in Vercel; list every account that should stay). An account here replaces the same name in `GATE_USERS`, which is how to reset one person's password. Avoid copying lines by hand: a stray line break breaks the login. |

**Website Switch (`switch.html` → `api/web-switch.mjs`, 24 Nov).** Without these, the page says online switching isn't set up and offers WhatsApp instead. Production, Sensitive:

| Variable | What it is |
|---|---|
| `FXMEDIA_BASE_URL` | FXMedia's API, e.g. `https://dev-eutility-wa.fxwebapps.com` |
| `FXMEDIA_API_KEY` | FXMedia's key for that environment (same as the local `.env`) |
| `FXMEDIA_TEST_PHONES` | Numbers Eutility owns, comma-separated, e.g. `+6584818562`. Only these can switch: FXMedia's dev API writes to the LIVE Freshworks account, and no SMS is sent yet (the code shows on screen). |
| `WEB_SWITCH_SECRET` | Long random string that signs the switch codes, e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

Real SMS codes (and switching for any number) wait for Kenneth's OK on the SMS cost.

- **Sign in:** any page shows the sign-in form; you land back on that page afterwards. Sessions last 14 days.
- **Admin page:** `/__gate/admin` (admins only) lists accounts and how to manage them.
- **Sign out:** `/__gate/logout`.
- **Add, change or remove accounts:** always rewrite the whole list in one go, listing **every** account, e.g. `node tools/gate-user.mjs --set kenneth:viewer ebin:admin`. It asks each password (hidden, twice), replaces `GATE_USERS` in Vercel, then redeploy (`npx vercel --prod`). Don't edit `GATE_USERS` in the Vercel dashboard: it's encrypted, so you can't see the existing accounts and saving wipes them. Anyone left out of the list is locked out straight away.
- **New secret:** `node tools/gate-user.mjs --secret`.
- If either variable is missing, the site shows "Not available yet" to everyone. It fails closed, never open.
- Local preview (`npm start`) isn't gated; the gate only runs on Vercel.
- **Going public:** don't delete `middleware.js`. The staff Review page (`/staff/review.html`)
  signs in through it and `api/review.mjs` imports it, so deleting it breaks news approvals.
  Keep the file, `GATE_SECRET` and the accounts, and change the middleware so that:
  1. public pages and files are served without signing in, even if the gate settings are missing;
  2. `/staff/`, `/api/review` and `/__gate` still need a sign-in, and stay shut if the settings are missing;
  3. `tests/gate.test.mjs` covers both. Then redeploy and check signed out: the home page opens,
     `/staff/review.html` asks for a sign-in.

The in-site customer login (`login.html`) is a separate, mock customer feature.
It is not part of the gate.

### Vercel Authentication (Deployment Protection)

This is set to **Standard Protection**. The main address
(eutility-savings.vercel.app) goes through the password gate above. Preview
links and one-off deployment URLs (`eutility-savings-xxxx-….vercel.app`) still
need your Vercel login. Don't set it to "All deployments": that puts a Vercel
login in front of the main address too, and Kenneth has no Vercel account.

## Keeping the numbers current (do this every quarter)

SP Group changes the household tariff on 1 January, 1 April, 1 July and 1 October.
Every saving on the site is measured against it, so update it the week it changes.

1. Open `data/price-comparison-sheet.xlsx`, Plans tab, row **SP Group · Regulated Tariff**.
   Put the new rate **including GST** in "Rate (¢/kWh)". For example, Oct–Dec 2026 is 31.16
   (28.59 before GST). Put the new period in "Time / Usage", e.g. "1 Jan 2027 – 31 Mar 2027":
   the site's quarter label comes from it.
2. Re-check retailer rates and promotions in the sheet. Promotions with an Expiry Date
   in the past are dropped automatically. The site also hides them the day after they end.
3. Rebuild the data, giving the date you checked the retailer rates:
   `python3 tools/build_data.py --rates-date YYYY-MM-DD`
   The script prints the plan count, the tariff and its quarter. Check them.
4. Run `npm run seo` (rewrites the pages built from the prices), then `npm test`, then `vercel deploy --prod --yes`.

The site shows "rates as at <date>" and the tariff quarter wherever it gives an
estimate, so a stale sheet is visible rather than silent.


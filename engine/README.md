# nolangrout.com engine

Node 24 service on Railway: project `nolangrout-engine`, services `engine` + `Postgres`, volume `engine-volume` at `/data`.
Public URL: https://engine-production-fcb3.up.railway.app. Adapted from the back2sleep engine (`/Users/groot/mom317/engine`).

It does two jobs:
- **API** (`src/api.js`): `GET /api/health`, `POST /api/event` (cookieless, no IP stored), `POST /api/lead` (header `x-site-secret`), admin endpoints.
- **Scheduler** (`src/scheduler.js`, jobs in `src/jobs.js`): builds the portfolio and writing from real evidence and publishes it **fully automatically** (owner's choice) through a gate.

## Jobs (America/New_York)

| Job | When | What it does |
|---|---|---|
| ingest | daily 2:00 | Runs every source adapter in `config/sources.json` and stores new items in `evidence` (deduped on stable ids) |
| discover | daily 3:00 | Codex groups new evidence into `accomplishments` (problem, supported outcome, evidence ids, project, executive-interest score). Deduped by evidence fingerprint and title Jaccard (≥0.6) against existing accomplishments and `content/articles` |
| draft | **Every day 4:00** | Reserve one Eastern day and choose from up to three privately vetted articles. Open the owned PR, independently recheck, and merge only if the exact approved head passes required CI. Confirm the public article, canonical and sitemap before counting it as live. |
| gate | hourly | Checks eligible portfolio PRs. The daily job exclusively owns and gates its scheduled article PRs; old unreserved article PRs are never auto-merged. |
| portfolio | Sun 5:00 | Bumps `updated` in `content/projects/<slug>.md` for projects with new evidence and adds outcomes from published accomplishments. Same lint → content-check → PR → gate path |
| monitor | daily 6:00 | Events + leads by first-touch source; GSC/Bing only if their credentials are set (else noted `skipped`) |
| report | Mon 8:00 | Weekly issue `weekly-report`: leads and qualified leads by source/page, published/held content, drafts not pushed, job health |
| audit | Sat 4:00 | Re-fact-checks up to 2 published articles not audited in 30 days (`AUDIT_EVERY_DAYS`, `AUDIT_MAX_PER_RUN`); failure → `needs-review` issue |
| codex_keepalive | Sat 6:00 | One tiny `codex exec` so the login refreshes in quiet weeks |

Every run is recorded in `job_runs`. The daily article job retries transient failures within the current Eastern day (at least 15 minutes between runs), including after restart. Missed dates are reported rather than replayed. Other jobs retain their normal catch-up windows. Postgres locks serialize each job across engine instances.

## Quality bar

- **Discover** scores each accomplishment 1-10 for executive relevance (rubric in `src/jobs/discover.js`: 9-10 costly operating problem solved with evidenced outcome across several items/days; 7-8 clear business problem/outcome an executive recognises; 4-6 narrow/engineer-only; 1-3 tool-internal configuration, toggles, refactors, minor features). Code caps single-evidence clusters at 6 and takes 1 off single-day clusters without a worklog outcome. Score + rationale are stored (`exec_score`, `score_rationale`). **Below 7 is never drafted.**
- **Dedupe**: an accomplishment is `covered` when half its evidence refs are already cited by any `content/articles` file (any status, drafts included) or its title matches one; it is never redrafted.
- **Writer**: problem -> what changed -> outcome -> what it means for you; one seed article (`WRITER_EXEMPLAR`, default `content/articles/portfolio-risk-review-in-minutes-with-chatgpt.md`) is passed as a style exemplar. Local checks reject claims stated twice, answer/FAQ sentences copied from the body, repeated sentences, hedging chains and footnote definitions (the site renders footnotes from evidence titles).
- **Editor gate** (fresh Codex call, separate from the fact-check): executive relevance, distinctiveness, clarity, repetition, 1-10 each with reasons, posted on the PR. Pass only if every score >= 7 and the average >= 8. A failure self-revises (shares the 3-round limit); still failing -> the PR is **closed**, the branch deleted, and the accomplishment marked `rejected_quality`. Nothing merges.
- `/api/admin/status` shows `counts.accomplishments` (draftable, best_open_score, covered, rejected_quality), `counts.topAccomplishments`, `counts.lastEditor` and `config.quality`.

## Codex-only AI

All text runs through `codex exec` on the owner's ChatGPT subscription (`CODEX_MODEL=gpt-6.1-sol`, `CODEX_REASONING_EFFORT=high`, `LLM_PROVIDER_ORDER=codex`). There is no paid fallback. Images use the same subscription through the Codex gpt-image-2 endpoint (`src/image.js`). Login lives in `$CODEX_HOME/auth.json` (`/data/codex`). The engine only reads `auth_mode` and `last_refresh` from it and never prints or copies it. Usage limit → 24 h back-off; weekly cap `CODEX_MAX_CALLS_PER_WEEK` (default 80); per-call timeout `CODEX_TIMEOUT_MS` (default 25 min). The fact-checker is a separate fresh Codex session with its own skeptical prompt, but the same model family as the writer.

## Confidentiality (Gahroot/bookin is public)

`src/lint.js` runs before any push and again in the gate. It checks:
- the contract's secret patterns and internal hosts;
- email addresses, fenced or indented code, and file paths;
- dollar figures not present in a public evidence item;
- capitalised names that appear only in private evidence;
- URLs that are neither public evidence nor approved public sites;
- unresolved markers, and private evidence that has a URL or a repo path.

Source adapters store commit messages, PR titles/bodies, releases and README summaries only (never file contents), redacted. Private evidence gets opaque refs (`repo@sha`, `repo#pr-N`, `wl-…`) and no URL. The writer prompt forbids presenting worklog `activeMinutes`/sessions as hours Nolan worked (they include unattended agent runs).

## Lead qualification (`src/qualify.js`)

A visitor reaches Nolan's calendar when **all** of these hold: budget at least $25,000, role owner or executive, a described problem, and the business is already selling. "Not sure" fails its rule. The booking form and the front-desk demo use the same rule.

`leads` is a summary, one row per email. PII is never logged.

## Inquiries to the CRM (`src/inquiries.js`)

`POST /api/lead` writes the inquiry to `inquiries` before it answers `stored: true`. One row per `submission_id`. The engine then delivers it to The Tribunal, signed, right away and every 30 seconds, with an hourly job as backup.

- Partial forms (email given, not finished) wait 20 minutes, so a visitor who finishes is sent once.
- Failures retry with backoff from 1 minute to 6 hours, 16 attempts, about two days. Then the row is `dead`. A body The Tribunal refuses (400, 413, 422) is `dead` at once.
- `GET /api/admin/status` shows `inquiries.state`: `ok`, `failing` or `not_configured`, with counts and error codes. The weekly report shows the same. Stuck inquiries open one `engine-alert` issue.
- After fixing the cause: `POST /api/admin/inquiries/retry` (or `?id=<submission_id>` for one).
- `GET /api/admin/conversions?since=YYYY-MM-DD`: visits, form starts, finished, qualified and booked by source, campaign and content.
- Local run with a fake Tribunal: `node engine/test/dev-stack.mjs`.

## Approving articles

Unless `AUTO_PUBLISH=true`, nothing publishes until the owner approves it. A new article opens one `needs-review` issue. Then, with `ENGINE_URL` and `ADMIN_TOKEN` set:

```
node engine/scripts/articles.mjs                  # what is waiting
node engine/scripts/articles.mjs show <slug>
node engine/scripts/articles.mjs approve <slug>   # or: reject <slug>
```

An approved article publishes in the next daily slot, after the usual checks. Portfolio-refresh pull requests wait for a manual merge.

## Variables

Set from `engine/` with `railway variables --service engine --set "NAME=value"`.

| Name | Set? | Notes |
|---|---|---|
| DATABASE_URL | yes | `${{Postgres.DATABASE_URL}}` |
| ADMIN_TOKEN | yes | random; copy in `~/.ezcoder/goals/personal-site/.secrets/admin_token` |
| SITE_INGEST_SECRET | yes | random; copy in `.secrets/site_ingest_secret`. **Set the same value on the Vercel site** with `ENGINE_URL=https://engine-production-fcb3.up.railway.app` |
| SITE_URL, GITHUB_REPO, TZ | yes | `https://nolangrout.com`, `Gahroot/bookin`, `America/New_York` |
| CODEX_HOME, LLM_PROVIDER_ORDER, CODEX_MODEL, CODEX_REASONING_EFFORT | yes | `/data/codex`, `codex`, `gpt-6.1-sol`, `high` |
| AUTO_PUBLISH | yes | Must be exactly `true` to publish without approval. Anything else = articles wait for the owner |
| TRIBUNAL_BASE_URL, TRIBUNAL_INQUIRY_KEY, TRIBUNAL_INQUIRY_SECRET | **owner** | CRM intake. HTTPS only. Unset = inquiries are stored and wait |
| GITHUB_TOKEN | **owner** | see below |
| GITHUB_TOKEN_BMIG | optional | token for `Black-Mountain-Investment-Group/black-mountain-fund` if `GITHUB_TOKEN` can't read that org |
| GITHUB_BASE_BRANCH | optional | default `master` |
| GATE_MAX_REVISIONS, GATE_CI_TIMEOUT_MS, GATE_CI_POLL_MS | optional | 3, 20 min, 30 s |
| CODEX_MAX_CALLS_PER_WEEK, CODEX_TIMEOUT_MS | optional | 80, 25 min |
| GSC_SERVICE_ACCOUNT_JSON, GSC_SITE_URL, BING_API_KEY | optional | monitor; skipped when unset |
| GIT_AUTHOR_NAME / GIT_AUTHOR_EMAIL | optional | commit identity |
| SCHEDULER | optional | `off` = API only |

### GitHub token (owner action)

Create a **fine-grained personal access token** (resource owner `Gahroot`) with these repositories and permissions:

- **Gahroot/bookin**:
  - Contents: Read and write (push `engine/*` branches, squash-merge, delete branches)
  - Pull requests: Read and write
  - Issues: Read and write (alerts, `needs-review`, weekly report, labels)
  - Commit statuses: Read-only, and Checks: Read-only, if offered (the gate reads check-runs to wait for CI)
  - Metadata: Read (automatic)
- **Read-only** (Contents: Read, Metadata: Read): Gahroot/triten-os, Gahroot/easefolio, Gahroot/amg-portal, Gahroot/mom317, Gahroot/Prestyj-website, Gahroot/ezcoder, Gahroot/dave, Gahroot/nolan-worklog. Pull requests: Read is also needed on these to collect merged PR titles/bodies.
- **Black-Mountain-Investment-Group/black-mountain-fund** belongs to another org. Either a second fine-grained token with resource owner that org (Contents + Pull requests: Read) set as `GITHUB_TOKEN_BMIG`, or the org must approve the main token. Until then that source logs `error` in ingest and the others continue.

`railway variables --service engine --set "GITHUB_TOKEN=github_pat_…"`

Also: if `master` has branch protection requiring reviews, the engine can't merge. Allow the token owner to bypass, or require status checks only.

### Codex login (owner action, one time)

```bash
cd /Users/groot/bookin/engine
railway ssh --service engine
codex login --device-auth      # open the URL, enter the code (ChatGPT settings → Security may need "device code login" enabled)
```
A separate server login; never copy `~/.codex/auth.json` from the Mac. Afterwards `/api/admin/status` shows `codex.loggedIn: true`. If the login goes stale, the engine opens one `engine-alert` issue "Codex login needs renewing" and AI jobs defer until you log in again.

## Run by hand

```bash
T=$(cat ~/.ezcoder/goals/personal-site/.secrets/admin_token)
U=https://engine-production-fcb3.up.railway.app
curl -H "Authorization: Bearer $T" $U/api/admin/status
curl -X POST -H "Authorization: Bearer $T" $U/api/admin/run/ingest   # any job name above
```

## Develop and deploy

```bash
cd engine && npm ci && npm test     # offline: pg-mem, mocked GitHub/Codex, real scripts/content-check.mjs
# Production rollout uses the separate migration and deploy gates below.
railway logs --service engine
```

## Add a source

1. Create `src/sources/<kind>.js` exporting `kind` and `async collect({ since, config, env, fetchImpl })`. It returns evidence items `{ id (stable), source_id: config.id, kind, project, client, title, text, date, ref, url, public }` and throws `{ skip: true }` when not configured.
2. Add `{ "id": "...", "kind": "<kind>", ... }` to `config/sources.json`.

Nothing else changes: adapters are loaded from the directory.

## Recovery

- **Job failing**: inspect authenticated `/api/admin/status` first. `jobs.draft` shows the schedule, next slot and most recent attempt; `publication` shows missed days, live outcomes, pending reservations and reserve depth. Ordinary quality failures do not page; two missed days trigger a deduplicated `engine-alert`.
- **Held PR**: the daily job never overrides a hold, draft, change request or human-edited head. Remove a label once resolved, or close an unwanted PR to let the next eligible item proceed. Never reopen #31 or #33.
- **Service down**: Railway restarts it on failure (10 tries) and health-checks `/api/health`. Use `railway logs`, then `railway redeploy` if needed.
- **Data**: do not clear the ledger or replay old slots during recovery. A pending merge is reconciled against GitHub and the public site before another goes out. If pausing or rolling back, use a separately approved `AUTO_PUBLISH=false` change first and keep all evidence and reservations.

### Daily release gates

1. Verify the exact PR head and its required GitHub Actions `check` and EZ checks. Keep protected
   branches and any required review settings unchanged. Verify a production backup/PITR point and the
   existing schema ledger before the separately approved migration from the exact release checkout:
   `node src/migrate.js` inside `engine/`, using only the identified Railway Postgres target. The
   migration refuses a missing baseline and makes only additive changes. Production boot only checks
   the schema ledger. Do not run this command from an unlinked or ambiguous shell.
2. Through the normal approval gates, merge the release and deploy that exact merge revision to
   Railway project `nolangrout-engine`, production service `engine`, and verify Vercel promoted the
   same revision for `nolangrout.com`. For manual Railway uploads record the full reviewed revision in
   `BOOKIN_RELEASE_SHA` through a separate configuration approval. For rollback record the previous
   deployment IDs before changing either service; rolling back code does not roll back reservations.
3. Enable only owner-cleared first-party source IDs in `EDITORIAL_PUBLIC_SOURCES`; each evidence row
   must also have been marked public. `worklog` is excluded even if configured. Public repo visibility
   is not editorial clearance. Set `PRESTYJ_EDITORIAL_INVENTORY=github` only if Prestyj's relevant
   blog, pending-draft tree and open PRs cover its entire editorial queue; otherwise keep publication
   paused. Bookin owns owner decisions, not Prestyj implementation instructions. Neither Acquisition.com
   nor copied material belongs in either lane. No additional provider or budget is used.
4. Read `/api/admin/status` with the configured admin credential; confirm the revision and next
   4 a.m. Eastern slot. Do not manually trigger a production test article. On the next due slot,
   independently check the real URL returns 200 with its own canonical and occurs in `/sitemap.xml`.
   Final review can rewrite its owned draft using the editor and fact-check findings. Attempts are
   recorded before calling Codex (`GATE_MAX_REVISIONS`); only a separately checked revision is pushed
   for approval and its exact head must pass CI. No revision overrides an owner edit or hold.
   A final editorial, fact or duplicate rejection leaves the current slot available for the next
   eligible reserve item in the same run. If a duplicate appears after the PR opens, the engine
   rechecks human holds and must confirm the unchanged, owned PR closed without merging before
   releasing its reservation. A hold, unconfirmed close or pending CI keeps the reservation.
   If no eligible item remains, leave the slot unfilled rather than publishing an unverified claim.
   `liveAt` is first public observation, not a backdated publication timestamp.

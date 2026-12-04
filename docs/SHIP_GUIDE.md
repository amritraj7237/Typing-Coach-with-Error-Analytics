# KeyTrail shipping guide

Audited December 4, 2026. KeyTrail is a working local typing app with feedback, accounts, a portal, and ranked scores. The [accounts and ranking guide](ACCOUNTS_AND_RANKING.md) tracks the current milestone and the Google OAuth setup. The sections below cover the earlier guest-feedback Vercel and Supabase plan. A full hosted account release needs durable storage for the auth and ranking tables too.

## 1. Where KeyTrail started and where it stands

Commit `cd61909` is the local starting point. The cinematic redesign is in local commit `7032afd` on `design/cinematic-redesign`. The new portal and leaderboard are in the working copy. The editable site is in `dist/`, its HTTP server is `serve.py`, and accounts and rankings are implemented in `accounts.py`. Verify the remote branch before starting a deployment. The configured repository is [amritraj7237/Typing-Coach-with-Error-Analytics](https://github.com/amritraj7237/Typing-Coach-with-Error-Analytics).

### Features available locally

| Area | What a visitor can do today | Where it lives |
| --- | --- | --- |
| Practice | Run timed, word-count, quote, custom, and Zen sessions. Adjust punctuation and numbers, use quick restart and focus mode, and see speed and accuracy. | `dist/engine.js`, `dist/app.js` |
| Code Practice | Practice functions, symbols, and mixed snippets in ten languages. Paste a custom snippet. Use syntax highlighting, line numbers, a four-space Tab, and the US QWERTY finger guide. | `dist/code-practice.js`, `dist/app.js` |
| Results and Error Lab | See net and raw WPM, accuracy, first-try errors, clean stretch, typo recovery cost, and mistake replay. Drill missed or slow words, weak letters, and a most-missed code symbol pair. | `dist/engine.js`, `dist/app.js` |
| Structured practice | Complete the Python and JavaScript project packs, follow a previous pace on a matching built-in code exercise, or check a letter or a symbol pair at baseline, immediately after training, and the next day. | `dist/code-practice.js`, `dist/app.js` |
| Progress | Reopen results, filter history by mode, see trends, and track daily active time and goal streaks. The illustrated guide shows the latest scores and next action. | `dist/app.js`, `dist/guide.js` |
| Site and feedback | Read the ten-tool comparison, switch between Studio and Warm Paper, and submit visitor feedback to SQLite through the local Python server. The operator can export responses. | `dist/index.html`, `dist/styles.css`, `dist/feedback.js`, `serve.py` |

Practice, settings, history, guided checks, and pack progress currently live in browser storage under `keytrail.studio.v1`. The live hostname starts with its own browser storage. A user who wants to carry existing sessions over will need export and import.

### Release readiness

**Four of ten launch checks are met locally.** This measures the checks below, with equal weight, rather than an estimate of remaining work. The first four cover the present working app. The final six are the public guest release work.

| Check | Status on December 4 |
| --- | --- |
| 1. Prose practice finishes and records a result | Passed in a clean local browser session |
| 2. Code practice scores a corrected pair and opens its drill | Passed, including four-space Tab |
| 3. History persists and the comparison works on a narrow viewport | Passed after reload and at 390 px |
| 4. Feedback persists through a server restart | Passed on a disposable SQLite database, including duplicate submission, conflicting ID, invalid rating, and wrong-origin cases |
| 5. The application is committed and on a GitHub release branch | Pending. The working tree contains the site and GitHub `main` contains the starter README. |
| 6. Production feedback uses a versioned, durable database | Pending. Current storage is local SQLite. |
| 7. A feedback-enabled preview passes end-to-end tests | Pending |
| 8. CI runs the required tests on every launch PR | Pending |
| 9. Public HTTPS deploy, privacy notice, backups, and operational checks are in place | Pending |
| 10. An external pilot verifies the public or protected URL on separate devices | Pending |

Accounts, cross-device sync, saved-data export and deletion, and a moderated leaderboard are further product milestones. A guest release can ship after the ten checks above.

## 2. What to take from Monkeytype

The project is **`monkeytypegame/monkeytype`**, repository ID **`263983855`**. Its TypeScript and Node backend uses Express, MongoDB for durable user data, Redis for short-lived state and jobs, and Firebase Authentication. The backend imports shared workspace contracts, schemas, and utilities. A standalone copy of `backend/` would need those workspace packages, infrastructure, credentials, and configuration to run. [Repository](https://github.com/monkeytypegame/monkeytype) · [Backend manifest](https://github.com/monkeytypegame/monkeytype/blob/master/backend/package.json) · [Workspace definition](https://github.com/monkeytypegame/monkeytype/blob/master/pnpm-workspace.yaml) · [Contributor architecture](https://github.com/monkeytypegame/monkeytype/blob/master/docs/CONTRIBUTING.md)

| Source to inspect | Design to apply in KeyTrail |
| --- | --- |
| [Server entry point](https://github.com/monkeytypegame/monkeytype/blob/master/backend/src/server.ts) | The upstream server initializes the database, auth, Redis, workers, and jobs. For the guest release, give KeyTrail a small request-driven feedback function and one durable database. |
| [Results contract](https://github.com/monkeytypegame/monkeytype/blob/8757ee0fb85de5afede079cc2a6cdee7aa100c1e/packages/contracts/src/results.ts), [route](https://github.com/monkeytypegame/monkeytype/blob/8757ee0fb85de5afede079cc2a6cdee7aa100c1e/backend/src/api/routes/results.ts), and [data access](https://github.com/monkeytypegame/monkeytype/blob/8757ee0fb85de5afede079cc2a6cdee7aa100c1e/backend/src/dal/result.ts) | Give each endpoint a documented request, response, error shape, and validation tests. Keep database access out of the HTML and typing engine. |
| [Authentication middleware](https://github.com/monkeytypegame/monkeytype/blob/8757ee0fb85de5afede079cc2a6cdee7aa100c1e/backend/src/middlewares/auth.ts) | Verify identity on the server before reading or writing private activity. Use Supabase Auth for KeyTrail's signed-in phase. |
| [Public API documentation](https://api.monkeytype.com/docs/) | Persist completed result summaries and their test settings. Compare WPM and accuracy within the same mode, language, and exercise. |
| [Advanced setup guide](https://github.com/monkeytypegame/monkeytype/blob/master/docs/CONTRIBUTING_ADVANCED.md) | Separate application code, authentication, database, and deployment settings. Use separate credentials for development, preview, and production. |

The upstream repository and backend manifest identify GPL-3.0. Review the license’s notice, licensing, and corresponding-source terms if you distribute a fork or a combined release containing upstream code. KeyTrail’s proposed Python and Postgres design applies the architectural ideas with its own endpoints and data model. [Repository license](https://github.com/monkeytypegame/monkeytype/blob/master/LICENSE) · [GPLv3 terms](https://www.gnu.org/licenses/gpl-3.0.html)

The separate `../monkeytype-reference` checkout contains the upstream backend, shared workspace packages, and docs at commit `8757ee0fb85de5afede079cc2a6cdee7aa100c1e`. It is a source reference. To run the complete upstream project, expand that checkout with `git -C ../monkeytype-reference sparse-checkout disable` and follow the upstream setup guide. For a fresh reference checkout elsewhere, run the following from a KeyTrail repository whose parent does not already contain `monkeytype-reference`.

```powershell
git clone --depth 1 --filter=blob:none --sparse https://github.com/monkeytypegame/monkeytype.git ../monkeytype-reference
git -C ../monkeytype-reference sparse-checkout set backend packages docs
git -C ../monkeytype-reference rev-parse HEAD
```

## 3. Ship the first feedback-enabled guest release

```mermaid
flowchart LR
  A[Visitor] --> B[KeyTrail static site on Vercel]
  B --> C[Practice and progress in browser storage]
  B -->|Submit feedback| D[Vercel Python function]
  D --> E[Private Supabase Postgres table]
```

### Step 1. Create a reviewable GitHub snapshot

1. Run the current app from the KeyTrail repository with `python serve.py`. Finish a prose test and a code test, correct a symbol mistake, and check the resulting drill.
2. Create a branch from your current checkout. Stage the files used by the site and the guide by name. Decide separately whether to publish the editable Blender materials in `art/`.
3. Review the staged diff and commit. Confirm the branch appears on GitHub before connecting Vercel. A public GitHub branch makes its committed files publicly readable.

```powershell
git status --short --branch
git switch -c ship/keytrail-beta
git add .gitignore README.md docs/SHIP_GUIDE.md dist serve.py
git diff --cached --stat
git diff --cached --check
git commit -m "Snapshot KeyTrail local beta"
git push -u origin ship/keytrail-beta
```

Keep `var/`, database exports, environment files, and credentials outside the staged changes. Extend `.gitignore` for your chosen environment and Vercel local files before adding those files.

**Done when:** GitHub shows `dist/index.html`, the scripts and assets, and the reviewed server source on the shipping branch.

### Step 2. Build the hosted feedback backend

Keep `serve.py` and SQLite for local development. Extract feedback validation and behavior into a shared Python module. Add `api/feedback.py` as a Vercel Python Function and start with a simple `api/health.py` route to prove that the preview runs Python alongside the static site. Declare and lock Python dependencies in an appropriate project file. Vercel documents a `BaseHTTPRequestHandler` entry point as well as WSGI and ASGI apps. Its function filesystem has temporary scratch space, so use Postgres for durable responses. [Vercel Python runtime](https://vercel.com/docs/functions/runtimes/python) · [Vercel filesystem support](https://vercel.com/docs/functions/runtimes#file-system-support)

1. Create a staging Supabase project. Add the first migration under `supabase/migrations/`. Start with a private feedback table with a UUID primary key, a server-generated timestamp, a 1–5 rating check, a permitted topic, an optional comparison field capped at 80 characters, and a message limited to 3–1,200 characters after trimming. Apply the migration to staging first.
2. Use a dedicated database credential for the feedback function with the privileges needed to insert a record and compare a retry. Keep the table outside public browser access. Put the TLS connection string in a server-only `DATABASE_URL` variable. Choose the Supabase transaction pooler for serverless requests and configure the Python driver to disable prepared statements for that pooler. Store staging and production credentials in different deployment environments. [Supabase connections](https://supabase.com/docs/guides/database/connecting-to-postgres) · [Prepared statements](https://supabase.com/docs/guides/troubleshooting/disabling-prepared-statements-qL8lEL)
3. Keep the same-origin `POST /api/feedback` contract so `dist/feedback.js` can use it. Carry over body-size and field checks, stable receipt IDs, and JSON error messages. Convert the SQLite write to parameterized Postgres queries. An identical retry must succeed with one row. A changed payload using the same UUID must return `409`.
4. Replace the development server’s process-local limiter with a rate limit shared across hosted invocations. Keep submission as an anonymous action and keep reviewing rows inside your authenticated Supabase dashboard for the beta.
5. Test persistence after independent invocations and a redeploy. Verify that attempts to read the feedback endpoint or a database file return no feedback data.

The health check below confirms that the Python runtime is connected to the preview. The feedback submission checks the database separately.

```python
# api/health.py
from http.server import BaseHTTPRequestHandler


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        body = b'{"status":"ok"}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
```

```powershell
supabase init
supabase migration new create_feedback
# Write and review the SQL migration before applying it.
supabase link --project-ref YOUR_STAGING_PROJECT_REF
supabase db push --dry-run
supabase db push
```

**Done when:** Staging accepts a valid form and stores exactly one row after a retry. Validation, privacy, and rate-limit tests pass. [Supabase database migrations](https://supabase.com/docs/guides/deployment/database-migrations)

### Step 3. Deploy a Vercel preview

1. In Vercel, import `amritraj7237/Typing-Coach-with-Error-Analytics`. Pick the repository root, choose **Other** for the plain frontend, and set `dist` as the static output. Skip a frontend build command. Commit the static output setting to `vercel.json` so future builds use the same root.
2. Use `main` as the eventual production branch. Put the staging `DATABASE_URL` in **Preview**. Keep production database variables scoped to **Production**. Push updates to your shipping branch and open a PR to get the preview.
3. Confirm the preview serves `/`, `/#code`, `/#why`, styles, and images. Add and test a hosted route for `/why-keytrail` if sharing that address. The current friendly path is supplied by `serve.py` in local development.
4. Confirm `GET /api/health` returns `200`. Open the feedback form in the preview, submit a clearly marked test response, and verify it in the staging database. Repeat the same submission ID using an API test and compare row count.

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "outputDirectory": "dist"
}
```

**Done when:** The preview serves both the typing app and the feedback API, backed by staging data. [Vercel build configuration](https://vercel.com/docs/builds/configure-a-build) · [Git deployments](https://vercel.com/docs/git) · [Environment variables](https://vercel.com/docs/environment-variables)

**Netlify option.** Publish `dist` and supply the feedback route through a Netlify Function written for its supported runtime or through a separately hosted Python API. Keep the form posting to a same-origin route with the same validation and Postgres contract. [Netlify build settings](https://docs.netlify.com/build/configure-builds/overview/) · [Netlify Functions](https://docs.netlify.com/build/functions/overview/)

### Step 4. Add launch checks and release

1. Turn the local probes into repeatable tests. Add scoring tests for corrected symbols, Backspace recovery, Tab, and custom-code summaries. Add next-day tests that cover same-day lock, local midnight, and reload. Add backend tests for validation, duplicates, private reads, and throttling. Run them on every PR.
2. In the preview, verify Practice → Results → drill and Code Practice → Results → symbol-pair drill. Test keyboard navigation, visible focus, mobile layout, saved results after reload, and a successful and failed feedback submission. Check clear guidance for keyboard-focused exercises on phones.
3. Add a short privacy page explaining browser storage and what feedback reaches your database. Include a contact route, decide when to remove feedback, and document owner access and backup recovery. Use a stable host for the pilot so saved checks still resolve during return visits.
4. Create production Postgres, review and apply the same migration, and add the production secret in Vercel. Merge the verified PR to `main`. Open the production address in a clean browser and repeat the core flows with a marked test response. Record the release commit and production address.
5. Run a small pilot. Ask each tester to finish a test, drill a mistake, and leave feedback. Ask returning testers to finish the next-day step in the same browser. Record completions and recurring usability issues before a wider release. Keep a previous working deployment ready and keep database migrations compatible with the previous build. [Vercel rollback](https://vercel.com/docs/instant-rollback)

**Done when:** An external user opens the HTTPS site, completes practice and a drill, and sends feedback that you can read privately. A returning user can retrieve the matched next-day check.

### Step 5. Add the invited pilot if you want cohort measurements

The original KeyTrail brief specified 10–15 testers and a separate QA invite. The current general feedback button can support an informal pilot. Build the invited version if you need to measure the number of people who start, finish practice, rate the site, and return the next day.

1. Add private `pilot_invites`, `pilot_sessions`, `pilot_events`, and `pilot_feedback` tables. Generate individual codes, store hashes, and give invites expiry and revocation fields. Mark the QA invite separately.
2. Add `POST /api/pilot/redeem` to issue a same-origin HTTPS session cookie. Add `POST /api/pilot/events` for ordered, idempotent milestones and `POST /api/pilot/feedback` for one rating per invite and phase. A repeated submission should keep the same recorded response.
3. Give every tester the same stable site origin and a private code. Walk through redeem → first session → first rating → return visit → optional follow-up rating with the QA code before sending real invites. Count milestones in a private dashboard and exclude QA from the cohort results.

## 4. Add the account backend after the guest beta

1. **Accounts.** Add optional Supabase sign-in. Start with email or GitHub for the coding audience. Keep the guest typing flow available. Use verified session identity for every owner-scoped operation. [Supabase Auth](https://supabase.com/docs/guides/auth)
2. **Attempts and preferences.** Create `attempts` with a stable attempt UUID, owner ID, mode, exercise or language, scoring version, duration, result metrics, and completed time. Add authenticated preferences and pack progress. Use unique owner-and-attempt keys for idempotent sync. Restrict read and write access to the signed-in owner through authorization and database policies. An account’s raw custom snippets can stay on the device as they do today. [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
3. **Local import and score history.** Add a versioned JSON export and a preview of what will be imported. Deduplicate by existing attempt ID and keep the user’s local data during testing. Treat legacy scores as learner history. Label the scope of progress comparisons by mode, language, and exercise.
4. **Cross-device guided checks.** Save the target, stage, matched prompt IDs, and recorded time zone. Use a server-checked transition so that a retry or simultaneous completion advances the stage once. Test a second device, a different local date, and a late follow-up.
5. **Account release.** Test that one signed-in account cannot access another account’s data. Give users export and deletion controls, a clear sync state, and a recovery path for failed writes. Check backups and expiry behavior.

The account-based version is ready when a learner can start locally, sign in, sync a completed attempt, resume an eligible follow-up on a second device, and manage their saved data.

## 5. Improve the interface and add features in order

### Make the current screens more inviting

- Put the typing surface and the primary **Start typing** action first on mobile. Move language and exercise choices into one compact bar. Keep the illustrated guide visible after the typing controls and give it a state-specific message, such as a pair to drill or a follow-up ready today.
- Make the Results page lead with one next action. Place **Practice the most-missed pair** beside the miss count, then show speed and accuracy. Keep recovery detail and the timeline expandable. Show an actual demo result on Why KeyTrail and label it as an example.
- Make the editor easier to read. Refine the active line, gutter, typed and untyped contrast, visible focus, and error underline. Keep the keyboard guide optional and use text as well as color to identify a mismatch. Check touch targets and narrow layouts. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

### Feature priorities after the deployment work

| Order | Feature | How to build it |
| --- | --- | --- |
| 1 | **Progress export and import** | Define a versioned JSON format for summary data and settings. Add an import preview, size and version checks, duplicate protection, and a regular export button on Progress. This makes the first hosted release easier to move to. |
| 2 | **Per-language symbol skill map** | Use the existing first-try pair counts to show which operators have enough observations. Offer a short skill path for brackets, comparisons, arrows, and indentation. Unlock harder drills after accuracy stays consistent across several attempts. [Keybr project](https://github.com/aradzie/keybr.com) |
| 3 | **In-session performance chart** | Record coarse timestamps and cumulative scores by interval. Plot accuracy and speed through the session and mark where corrections clustered. Keep the existing summary and review timeline visible. [Monkeytype settings and live metrics](https://dev.monkeytype.com/settings) · [KeyTopia analytics](https://keytopia.app/typing-analytics) |
| 4 | **Keyboard layout support** | Add Colemak and Dvorak mappings before expanding to international layouts. Keep displayed symbols, fingering, modifier guidance, and physical key highlights in the same layout data. Test shifted symbols for each supported layout. [SpeedCoder keyboard layouts](https://www.speedcoder.net/) |
| 5 | **Shareable challenges** | Generate a link for a fixed prompt and settings so friends can compare the same exercise. Start with a shareable result card and link. Add public leaderboards only when the service can validate comparable results and moderate submissions. [Monkeytype test sharing](https://dev.monkeytype.com/) · [10FastFingers competition](https://10fastfingers.com/typing-test) |

The next implementation milestone is **a reviewed GitHub snapshot and a feedback-enabled Vercel preview**. The editing experience and the most-missed-pair drill are already usable while the hosted backend is being built.

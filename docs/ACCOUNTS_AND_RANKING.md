# KeyTrail accounts and leaderboard

## Where the project stands

| Milestone | Current state |
| --- | --- |
| Cinematic frontend and practice tools | Implemented. The existing design, code drills, Error Lab, and local progress remain the entry points for practice. |
| Accounts and ranked backend | Implemented in Python and SQLite. The account portal, public leaderboard, profile handles, and 30-second ranked tests run locally. |
| Google sign-in | Authorization, callback, and sessions are implemented. Automated checks use a simulated Google response. A Google OAuth client and a real sign-in check are the next step. |
| Hosted preview | The Vercel Flask entry point and Supabase Postgres migration are in the repository. Apply the migration, configure the preview environment, and verify the complete flow on the deployed URL. |
| Public release | Follow the production gates below. Practice history sync is a separate future milestone. |

## 1. Open the local version

From this repository, run `python serve.py`. The default local origin is `http://127.0.0.1:4173`. Use `--port 4174` when port 4173 is already in use. Open `/#account` for the portal and `/#leaderboard` for public standings.

The server adds the account and ranking tables to the SQLite file supplied through `--database`, which defaults to `var/feedback.sqlite3`. Feedback and accounts share the database. Only `dist/` is served publicly. Use a separate database file when testing. Browser practice data is tied to its origin, including the port.

```powershell
python -m unittest discover -s tests -v
python serve.py --port 4174
```

## 2. Enable Google sign-in

1. In Google Cloud, choose the KeyTrail project and configure its Google Auth Platform branding and audience. For an external app in testing, add the Google accounts you want to test with.
2. Create an OAuth client of type **Web application**. Add the exact **Authorized redirect URI** for the origin you will actually open. For the default local server, use `http://127.0.0.1:4173/api/auth/google/callback`. For port 4174, change the port in the URI. The scheme, hostname, port, and path must match. [Google OpenID Connect setup](https://developers.google.com/identity/openid-connect/openid-connect)
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `KEYTRAIL_PUBLIC_ORIGIN` in the environment of the process that runs the server. Keep the secret out of `dist/` and version control.

```powershell
$env:GOOGLE_CLIENT_ID = '<web client ID>'
$env:GOOGLE_CLIENT_SECRET = '<web client secret>'
$env:KEYTRAIL_PUBLIC_ORIGIN = 'http://127.0.0.1:4174'
python serve.py --port 4174
```

4. Open the matching origin in a regular browser window, visit **Account**, and click **Continue with Google**. Confirm that Google returns you to the portal with a leaderboard handle. Complete a ranked test, reload, and confirm that your best score and recent test are still there. Check that signing out returns the portal to its guest state. [Google OAuth browser policy](https://developers.google.com/identity/protocols/oauth2/policies#use-secure-browsers)

KeyTrail exchanges the authorization code on the server and reads the stable account identifier from Google's UserInfo endpoint. If an account has no handle, KeyTrail generates one from the Google first name or assigns a `Player` handle. Existing handles are kept and users can change them in the account portal. KeyTrail requests no email address and discards Google tokens and raw profile fields. Session identifiers are stored as hashes and delivered in HttpOnly cookies. Public standings show handles and scores. [Google server-side authorization](https://developers.google.com/identity/protocols/oauth2/web-server) · [Google UserInfo](https://developers.google.com/identity/openid-connect/openid-connect#obtaininguserprofileinformation)

## 3. Verify ranking rules

The board ranks each handle's best 30-second English test by net WPM, then accuracy, then the earliest matching result. It displays the top 50. The portal also shows a signed-in user's rank outside the top 50 and their five latest scores.

The server issues a random prompt from a fixed English word pool, requires the full 30 seconds to elapse, and computes WPM and accuracy from the submitted typing actions. A successful round can be retried without creating a second score. Clipboard insertion is blocked in the UI. This beta uses client-reported keystrokes, so treat leaderboard results as practice scores. A large public competition would need additional bot detection and moderation.

## 4. Alternative preview on a persistent Python host

1. Review and publish a Git snapshot of the app without SQLite files or secrets.
2. For a single-instance pilot, use a Python host with a persistent volume. Put the SQLite file on that volume. Serve the app behind an HTTPS reverse proxy with upstream request limits and SQLite backups. The standard-library server is for a local or small pilot. Use a production HTTP runtime and operational monitoring for a wider release.
3. Set `KEYTRAIL_PUBLIC_ORIGIN` to the exact public HTTPS origin and configure the Google client ID and secret in the host's private environment. Register `https://<your-preview-host>/api/auth/google/callback` in the Google OAuth client. Make sure the proxy forwards the public `Host` header to the app.
4. Verify `GET /api/health`, anonymous standings, real Google sign-in, account isolation, ranked scores from two test accounts, sign-out, feedback, and persistence through a service restart. Check that the database file is outside the public site and that the auth cookie is marked Secure over HTTPS.
5. Before a public release, add the production callback and OAuth audience settings, privacy and contact information, and a way to remove a public score on request. Confirm backups and recovery with a small pilot.

## 5. Deploy the full Vercel and Supabase preview

The Vercel app serves the existing `dist/` frontend and shares the same API as `python serve.py`. The hosted database contains feedback, accounts, sessions, pending Google sign-ins, and ranked scores. Guest practice history remains in each browser.

Use [the protected KeyTrail Preview](https://keytrail-preview-test.vercel.app/) for testing. Its OAuth callback is `https://keytrail-preview-test.vercel.app/api/auth/google/callback`. Vercel already has `KEYTRAIL_PUBLIC_ORIGIN` set for Preview. After redeploying with the other variables, point the stable hostname at the new Preview deployment before testing login.

1. **Google Cloud.** In the existing Google Cloud project, open the Web application OAuth client. Confirm the preview testers have access on the **Audience** page. Register the redirect URL `https://<stable-preview-host>/api/auth/google/callback`. For local sign-in, register `http://127.0.0.1:4174/api/auth/google/callback` and use that exact origin. The client requests `openid profile` to assign a leaderboard handle. Add the HTTPS callback as soon as the Vercel preview hostname is known. [Google OAuth setup](https://developers.google.com/identity/protocols/oauth2/web-server)
2. **Supabase.** In the existing test project, apply the migrations in `supabase/migrations/` in timestamp order through the SQL Editor or your normal migration process. The migrations use a private `keytrail` schema. Use the **Connect → Transaction pooler** server connection string, and supply the database password through the private Vercel environment. Keep browser roles out of this schema. The adapter disables prepared statements and requires TLS in Vercel. Apply each migration once per database. The preview starts with an empty board unless data has already been added to that schema. [Supabase connections](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. **Vercel.** Link this directory to the existing project. Use a stable preview branch URL or a staging domain. Add these values in the **Preview** environment and redeploy after changes. See [the environment template](../.env.example). [Vercel preview environments](https://vercel.com/docs/deployments/environments)

   | Variable | Value |
   | --- | --- |
   | `KEYTRAIL_PUBLIC_ORIGIN` | The exact HTTPS preview origin registered with Google, without any path |
   | `GOOGLE_CLIENT_ID` | Google Web application client ID |
   | `GOOGLE_CLIENT_SECRET` | Google Web application client secret |
   | `DATABASE_URL` | Supabase transaction-pooler connection string |

   From the repository root, `vercel link --project <existing-project-name>` links the working copy. Run `vercel deploy` for Preview. For a Git-connected project, a preview branch can supply the stable hostname. [Vercel CLI deploy](https://vercel.com/docs/cli/deploy) · [Vercel branch URLs](https://vercel.com/docs/deployments/generated-urls)

4. **Verify the preview.** Open `/api/health` and expect `{"status":"ok"}`. Open `/api/account` and expect `googleEnabled: true`. In a regular browser, sign in, verify the assigned public handle, finish a ranked test, and reload the portal and leaderboard. Check with a second account, then verify the first score after redeploying. Sign out and confirm the portal returns to its guest state.

After running the migration, check that all six tables are present and row-level security is enabled on each:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'keytrail'
order by tablename;
```

Install `requirements.txt` and run `python -m unittest discover -s tests -v` to test the hosted entry point locally. Set `KEYTRAIL_TEST_DATABASE_URL` only for a **fresh, disposable Postgres database** to run the same preview test against the real migrations and adapter. The Google token exchange is simulated in automated tests.

## Feedback inbox

An operator with database access can bind one Google-linked KeyTrail account by inserting its existing `users.id` into `keytrail.feedback_owner`. Verify the owner's account before making the binding. The Preview runtime can read this binding and update feedback moderation timestamps. Browser accounts receive inbox access only if their signed-in KeyTrail account matches the binding.

In **Account → Feedback inbox**, filter by status, topic, or rating and use **Download CSV** to export the matching responses. Mark a response reviewed to clear it from the review queue. **Approve and publish** puts selected opted-in ratings and comments on **Why KeyTrail**. **Unpublish** removes them. Responses submitted before the opt-in field was added remain available in the private inbox.

**Delete selected** moves responses to **Trash**, clears publication, and removes them from CSV exports. **Restore selected** returns them to the inbox for moderation.

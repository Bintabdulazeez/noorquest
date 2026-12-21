# Noor Quest — Islamic learning adventures

A quiz and learning platform that helps children learn Tajweed, Tawheed & Aqeedah, Fiqh, Hadith, Qur'an & Hifdh and Seerah. It has learner, parent and admin areas, server-side scoring, gamification and a scholarly review workflow for content.

**Stack:** React 19 + TypeScript + Vite, Tailwind CSS v4, Radix primitives (shadcn-style components), Framer Motion, Lucide, Recharts, TanStack Query. Supabase provides Postgres, Auth, Row Level Security and Storage. It ships as a PWA.

---

## Quick start (local)

Requirements: Node 20+, Docker (for the local Supabase stack).

```bash
npm install
npx supabase start          # Postgres, Auth, Storage, Mailpit (local email inbox)
npx supabase db reset       # applies supabase/migrations/* and supabase/seed.sql
cp .env.example .env.local  # then paste the anon key printed by `supabase status`
npm run dev                 # http://localhost:5173
```

Local emails (confirmation, password reset) arrive in Mailpit at http://127.0.0.1:54324.

### Create the first administrator

There are no built-in or hard-coded admin accounts, and users cannot promote themselves. To create the first admin:

1. Register a normal account in the app and confirm its email.
2. From a trusted machine, run:

```bash
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SERVICE_ROLE_KEY=<service key> npm run create-admin -- you@example.org
```

The `bootstrap_admin` database function can only be executed with the service-role key. After that, admins grant **admin** or **reviewer** roles from **Admin → Users**. An admin cannot remove their own admin role, so the platform is never left without one.

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | frontend | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | frontend | Anon / publishable key. It is safe to expose because every table is protected by RLS. |
| `SUPABASE_URL` | scripts/tests only | Same URL, used by `create-admin` and the integration tests |
| `SUPABASE_SERVICE_ROLE_KEY` | scripts/tests only | **Never** prefix with `VITE_`, never commit, never ship to the browser |

## Deployment (Vercel + Supabase)

1. Create a Supabase project and set up the database, either way:
   - **No terminal:** open `supabase/setup-all.sql`, copy all of it, paste it into **Supabase → SQL Editor → New query** and click **Run**, once, on a new project. It contains every migration plus the starter content (read *Content accuracy* first).
   - **CLI:** `npx supabase link --project-ref <ref>` then `npx supabase db push --include-seed`.
2. Regenerate `setup-all.sql` with `npm run setup-sql` whenever migrations or seed content change.
3. In **Auth settings**:
   - Keep email confirmation on.
   - Set the Site URL to your domain and add `https://<domain>/auth/callback` and `https://<domain>/reset-password` as redirect URLs.
   - Configure a real SMTP provider. Supabase's built-in mailer is heavily rate-limited.
   - Set a password policy of at least 8 characters with letters and digits, as in `supabase/config.jsonc`.
4. On Vercel, import the repository (framework: Vite), set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and add a SPA rewrite: `vercel.json` already routes all paths to `index.html`.
5. Create your admin with `scripts/create-admin.mjs`, as above.

## Testing

```bash
npm run typecheck
npm test                    # unit + component tests (jsdom)
npm run test:integration    # security & engine tests against the local Supabase stack
npm run test:e2e            # Playwright journeys (needs `supabase start`; starts Vite itself)
```

If Playwright's own browser is not installed, set `PLAYWRIGHT_CHROMIUM_PATH` to a Chromium binary.

**What the tests cover:**
- **Integration** (Supabase, real RLS):
  - Students cannot read answer keys, questions or other users' data, and cannot call admin functions or grant themselves roles.
  - Scores cannot be forged or double-submitted, and points cannot be inflated by retrying.
  - Timers are enforced on the server; practice-mode checking is limited to practice quizzes.
  - Parent linking requires a valid one-time code and is rate-limited.
  - Leaderboards expose nicknames only, and under-13s need parental consent to appear.
  - Content cannot be approved without a reference.
  - The publish guard and bulk import are all-or-nothing.
- **Unit:** quiz state and recovery logic, the CSV importer, the level formula (which mirrors SQL), Arabic rendering, and a check that no answer key reaches the learner. A brand test fails the build if any green colour appears in the UI.
- **E2E:**
  - Registration with real email confirmation via Mailpit.
  - Taking and submitting a quiz, then reviewing the results.
  - Students and parents are blocked from `/admin`.
  - An admin creates a category, which then appears publicly.
  - The question review workflow.
  - Parent–child linking.

## Architecture & security

- **All scoring happens in Postgres.** Learners never receive correct answers before submitting:
  - The `questions`, `answer_options` and `quiz_questions` tables are not readable by learners.
  - Quizzes are served by `SECURITY DEFINER` RPCs that strip answer keys.
  - Each attempt snapshots its questions, so later edits never change history or scores.
- **One submission per attempt.** `submit_attempt` locks the attempt row and is idempotent. Points are ledgered, with a uniqueness constraint per (user, reason, reference), and are awarded only for improvement over the learner's previous best.
- **Roles live in `user_roles`.** They are writable only through admin RPCs, never by the client. The signup trigger can only create *student* or *parent* accounts. Frontend route guards are for UX only; RLS and RPC checks enforce everything.
- **Profile columns.** Users can update only harmless columns of their own profile: name, avatar, age group, timezone, notification preferences and leaderboard visibility.
- **Children's privacy:**
  - Public surfaces show only generated nicknames and avatars.
  - Learners under 13 need guardian consent at sign-up, and only a verified, linked parent can turn on leaderboard visibility for them.
  - Parents can pause, unlink or delete a child's account.
  - Any user can delete their own account and data from Settings.
- **Audit log.** Content, settings and role changes, suspensions and point adjustments are recorded in `audit_logs`, which only admins can read.
- **Rate limits.** Quiz starts per hour, failed link-code attempts and auth requests are all limited.
- **Uploads.** Images and audio only (no SVG), at most 5 MB, admin-only, in the `content-media` bucket.
- **Internal functions** live in a non-exposed `private` schema.

## Content accuracy (important)

The seed contains 20 quizzes and 137 questions across all six categories, using every question type. Each question cites a source: Qur'an surah:ayah, hadith collection and number, Tuhfat al-Atfal, al-Jazariyyah or Ibn Hisham's Sirah. These were written carefully but have **not been reviewed by a qualified scholar**. They are marked *approved* only so that the platform is usable out of the box. **Before going live, have a qualified teacher review every question**, or move them back to *Under review* (Admin → Question bank).

The workflow: *Draft → Under review → Approved → Published* (when its quiz is published) *→ Archived*.
- Only approved or published questions ever reach learners.
- Editing an approved question sends it back to draft for re-review.
- A question cannot leave draft without an explanation and a source reference.
- CSV imports can only be draft or under review.
- Fiqh and Aqeedah quizzes can state their scholarly approach (for example, "follows the Hanafi school").

## Known limitations

- **Notifications are in-app only.** No email or push provider is wired in, so the preferences control in-app notifications.
- **Consent is a declaration.** The guardian-consent checkbox is not verified parental consent in the COPPA/GDPR-K sense. The stronger signal is a parent linking with a one-time code. Consult legal advice for your jurisdiction.
- **No Edge Functions.** None were needed: all privileged logic runs in Postgres functions behind RLS.
- **Content requires scholarly review**, as described above.
- The offline mode caches the app shell and category lists. Taking quizzes needs a connection, and answers are kept locally and re-synced if the connection drops mid-quiz.

## Project layout

```
supabase/migrations/   schema, RLS, quiz engine, gamification, parent & admin RPCs
supabase/content/      seed content (JSON) → scripts/build-seed.mjs → supabase/seed.sql
src/features/          landing, auth, student, quiz, parent, admin
src/components/        UI kit, layout, brand
tests/integration/     security & engine tests (Supabase)
tests/e2e/             Playwright journeys
```

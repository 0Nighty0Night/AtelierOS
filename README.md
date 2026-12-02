# ATELIER OS

A personal web app for digital drawing practice. AI mentor (Gemini / Groq) + skill statistics + gallery + community.

**Version:** 1.1v

## Stack

- Next.js 16 (App Router, `src/app`) + TypeScript (strict)
- Tailwind CSS 4
- Bun (package manager + runtime)
- Supabase: Auth (email + password, Google), Postgres + RLS
- AI: Gemini (`@google/genai`, SDK) or Groq (fetch, OpenAI-compatible API)
- Mail: nodemailer over your own SMTP — registration confirmation and password reset
- i18n: in-house system (PL/EN) — cookie + localStorage, defaults to EN
- Vitest (unit), Playwright (e2e), Prettier

## Tabs

    /stats      skill bars 0-100, rank, streak, radar
    /community  post feed, user search, /community/new, /u/[id]
    /chat       AI mentor, daily activation, STANDBY/OFF status, image upload, groups
    /gallery    artworks saved automatically from chat
    /profile    banner, avatar, bio, bars, artistic profile editor, 24h thought
    /settings   AI provider, models, themes (5 presets + custom), password, reset

The `/` route redirects to `/stats`.

## How the mentor works

1. The user uploads a photo of their artwork through `/chat` (compressed to 1400 px JPEG, max 20 MB).
2. The image is stored in `gallery_items`.
3. The mentor returns a `review` block (header + 6 scores 1-10, academic scale) and a `skill-update` block (absolute values 0-100 — they overwrite the bars, not add points).
4. After the mentor replies, the gallery entry receives `mentor_header` / `mentor_scores`, and the skill bars update automatically.

The same artwork is never scored twice.

## Configuration

Create `.env.local` in the project root:

    NEXT_PUBLIC_SUPABASE_URL=
    NEXT_PUBLIC_SUPABASE_ANON_KEY=
    SUPABASE_SERVICE_ROLE_KEY=
    APP_ENCRYPTION_KEY=
    SMTP_HOST=
    SMTP_PORT=
    SMTP_USER=
    SMTP_PASS=
    MAIL_FROM=

- `NEXT_PUBLIC_*` variables are inlined at startup — restart `bun run dev` after changing them.
- Use `SUPABASE_SERVICE_ROLE_KEY` and `APP_ENCRYPTION_KEY` **server-side only** (`APP_ENCRYPTION_KEY` = 32-byte hex generated with `openssl rand -hex 32`).
- AI provider keys do not live in env — the user provides them in `/settings`; they are encrypted (AES-256-GCM) and stored in `profiles`.
- `SMTP_*` / `MAIL_FROM` configure the auth mails (see below). `SMTP_USER` / `SMTP_PASS` may stay empty for a local catcher with no auth.

## Auth emails

Supabase Auth owns the accounts, but it does **not** send any mail. Its built-in sender is capped (3 messages a day on the free plan) and cannot be branded, so both the confirmation and the password-reset link go through our own SMTP.

Three public endpoints in `src/app/api/auth/`, all `runtime = 'nodejs'` (nodemailer does not run on edge):

| Endpoint | Purpose | Bucket |
|---|---|---|
| `POST /api/auth/register` | create the account + send the confirmation mail | 5 / 10 min per IP |
| `POST /api/auth/resend-confirmation` | send the confirmation mail again | 3 / 10 min per IP |
| `POST /api/auth/forgot-password` | send the password-reset mail | 3 / 10 min per IP |

Registration flow:

1. `/register` posts to `/api/auth/register`.
2. The handler calls `admin.auth.admin.generateLink({ type: 'signup', … })`. This creates the unconfirmed account and returns a `hashed_token`, but sends nothing.
3. `src/lib/mail.ts` sends `${origin}/auth/callback?token_hash=…&type=signup&next=/stats`.
4. `/auth/callback` runs `verifyOtp({ type: 'signup', token_hash })` and redirects to `/stats`.

Resend flow (`/register`, after a successful submit):

- Same `generateLink` call, but the endpoint **never deletes the account** on failure — it may have existed long before the request.
- For a confirmed or unknown address `generateLink` errors; the handler answers `200 {ok:true}` anyway. The endpoint is therefore useless for account enumeration.

Password reset flow:

1. `/forgot-password` posts to `/api/auth/forgot-password`.
2. The handler calls `generateLink({ type: 'recovery', … })` and mails `${origin}/reset-password?token_hash=…&type=recovery`.
3. `/reset-password` runs `verifyOtp({ type: 'recovery', token_hash })` (creates a session), lets the user set a new password via `updateUser`, then signs out globally.

Password change while signed in (`Settings` → `ChangePasswordForm`):

- Requires the current password (`signInWithPassword`) — a stolen session cookie alone is not enough.
- After the change every other session is revoked (`signOut({ scope: 'others' })`).
- Accounts created through Google get a dedicated message: there is no password to change.

Things worth knowing:

- **"Confirm email" must stay enabled** (Supabase → Authentication → Emails). That is what stops unconfirmed accounts from signing in — there is no extra flag in `profiles`.
- The origin is rebuilt from `x-forwarded-host` / `x-forwarded-proto` (`src/lib/request-origin.ts`) instead of `request.url`, so links work behind a proxy, a tunnel, or a LAN address.
- We build links from `hashed_token`, not `properties.action_link` — the latter bounces through `/auth/v1/verify`, comes back with `?code=`, and would fail `exchangeCodeForSession` when opened in a different browser.
- `POST /api/auth/register` deletes the freshly created account if the mail cannot be sent, so the same address can be retried.
- Rate limiting lives in `src/lib/rate-limit.ts` — in memory, per instance. It is a safety brake, not a security boundary; use Vercel Firewall or a shared store if you need real limits.
- The Gemini key typed at registration lives in `sessionStorage` and only survives if the link is opened in the same tab; otherwise it is added later in `/settings`.
- Link lifetime is controlled by Supabase → Authentication → Email OTP Expiration (default 1 hour). The mail templates say "one-time link" rather than promising a duration.

Local development — Mailpit, nothing leaves the machine:

    docker run -d --name mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit

    SMTP_HOST=127.0.0.1
    SMTP_PORT=1025
    SMTP_USER=
    SMTP_PASS=
    MAIL_FROM=Atelier OS <no-reply@atelier.local>

Inbox: `http://localhost:8025`. If you use `supabase start` instead, the bundled Inbucket plays the same role — `SMTP_PORT=2500`, UI on `:54324`.

Production:

- Pick an SMTP provider with your own domain (Resend `smtp.resend.com:587`, Brevo `smtp-relay.brevo.com:587`, Postmark).
- `MAIL_FROM` must sit on a domain with SPF and DKIM records, or mail lands in spam.
- Add the production URL and `http://localhost:3000/**` to Supabase → Authentication → URL Configuration → Redirect URLs — `generateLink` validates `redirectTo` and silently rewrites it to the Site URL otherwise.
- Leave Supabase → Authentication → Emails → SMTP Settings empty. It is no longer used.

## Database

Migrations live in `supabase/migrations/`. Paste each file's contents **in numerical order** (from `0001` to the latest) into Supabase → SQL Editor → Run.

After each migration:

    select pg_notify('pgrst', 'reload schema');

Administrative scripts (separate from migrations):

- `supabase/admin-grant.sql` — grants the admin role to a specific account (replace the UUID placeholder).
- `supabase/admin-revoke.sql` — revokes the role.

## Commands

    bun install          # dependencies
    bun run dev          # dev
    bun run build        # build (worth running before commit)
    bunx tsc --noEmit    # type check
    bun run test         # vitest
    bun run test:e2e     # playwright
    bun run format       # prettier

## Structure

    src/app/                 routes (stats, community, chat, gallery, profile, settings, admin,
                             login, register, forgot-password, reset-password)
    src/app/api/             route handlers: auth/register, auth/resend-confirmation,
                             auth/forgot-password, chat, posts, users/search, users/[id],
                             profile/gemini-key, friends, messages, notifications, thoughts
    src/components/          nav, stat-bar, review-card, gallery-picker, post-card,
                             session-provider, profile-identity, profile-customizer,
                             social-hub, friends-rail, thought-card, thought-editor,
                             change-password-form
    src/lib/                 defaults, profile-client, profile-server, community-client,
                             social-client, thoughts-client, markdown, types, themes,
                             artistic-options, ranks, streak, ban-check, crypto,
                             mail, request-origin, rate-limit
    src/lib/i18n/            in-house i18n system (PL/EN: dictionary + context + server)
    src/lib/supabase/        client + server (SSR) + admin (service_role)
    supabase/migrations/     SQL migrations (0001 → latest, in order)

## TODO

- Persistent gallery storage in Storage/S3 instead of `data:` URLs in Postgres (`gallery_items.data_url`).
- The Gemini key typed at registration could be stored server-side (encrypted) until the account is confirmed, instead of relying on `sessionStorage`.

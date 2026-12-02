# ATELIER OS

A personal web app for digital drawing practice. AI mentor (Gemini / Groq) + skill statistics + gallery + community.

**Version:** 1.0v

## Stack

- Next.js 16 (App Router, `src/app`) + TypeScript (strict)
- Tailwind CSS 4
- Bun (package manager + runtime)
- Supabase: Auth (email + password, Google), Postgres + RLS
- AI: Gemini (`@google/genai`, SDK) or Groq (fetch, OpenAI-compatible API)
- i18n: in-house system (PL/EN) — cookie + localStorage, defaults to EN
- Vitest (unit), Playwright (e2e), Prettier

## Tabs

    /stats      skill bars 0-100, rank, streak, radar
    /community  post feed, user search, /community/new, /u/[id]
    /chat       AI mentor, daily activation, STANDBY/OFF status, image upload, groups
    /gallery    artworks saved automatically from chat
    /profile    banner, avatar, bio, bars, artistic profile editor, 24h thought
    /settings   AI provider, models, themes (5 presets + custom), reset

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

- `NEXT_PUBLIC_*` variables are inlined at startup — restart `bun run dev` after changing them.
- Use `SUPABASE_SERVICE_ROLE_KEY` and `APP_ENCRYPTION_KEY` **server-side only** (`APP_ENCRYPTION_KEY` = 32-byte hex generated with `openssl rand -hex 32`).
- AI provider keys do not live in env — the user provides them in `/settings`; they are encrypted (AES-256-GCM) and stored in `profiles`.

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

    src/app/                 routes (stats, community, chat, gallery, profile, settings, admin)
    src/app/api/             route handlers: chat, posts, users/search, users/[id],
                             profile/gemini-key, friends, messages, notifications, thoughts
    src/components/          nav, stat-bar, review-card, gallery-picker, post-card,
                             session-provider, profile-identity, profile-customizer,
                             social-hub, friends-rail, thought-card, thought-editor
    src/lib/                 defaults, profile-client, profile-server, community-client,
                             social-client, thoughts-client, markdown, types, themes,
                             artistic-options, ranks, streak, ban-check, crypto
    src/lib/i18n/            in-house i18n system (PL/EN: dictionary + context + server)
    src/lib/supabase/        client + server (SSR)
    supabase/migrations/     SQL migrations (0001 → latest, in order)

## TODO

- Persistent gallery storage in Storage/S3 instead of `data:` URLs in Postgres (`gallery_items.data_url`)

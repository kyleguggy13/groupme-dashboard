# GroupMe DataBoard

A private, mobile-first recap of a GroupMe history. The application is a Next.js PWA backed by Supabase Auth and Postgres. Official GroupMe exports are parsed in a browser worker; raw files, message text, and attachment files are never uploaded.

## Local preview

```powershell
npm install
npm run dev
```

The local `.env.local` enables fictional demo data so every screen can be reviewed without a database or private export. Open `http://localhost:3000`. New clones can copy `.env.example` and set `NEXT_PUBLIC_DEMO_MODE=true` for the same preview.

## Production setup

1. Create a Supabase project and apply every SQL file in `supabase/migrations` in filename order with the Supabase CLI or SQL editor.
2. Configure Google OAuth in Google Cloud and Supabase. Add the production origin and `/auth/callback` URL to the appropriate allowlists.
3. Copy `.env.example` into the deployment environment, set `NEXT_PUBLIC_DEMO_MODE=false`, and provide the Supabase URL, publishable key, service-role key, site URL, and `INITIAL_ADMIN_EMAIL`.
4. Deploy the Next.js project to Vercel, visit `/setup` while signed into the configured Google account, and create the first group.
5. Upload an official GroupMe ZIP export or `message.json`, review member exclusions, and publish the first sanitized snapshot.

### Who can get in

Anyone can sign in with Google. A Google account that isn't in the group sees **Request access**. The group owner finds each request under **Settings → Access requests**, picks which GroupMe member the person is, and approves or turns them away. Approval makes them a member linked to that GroupMe member; nothing is granted before that. Admins can still send email-locked invite links, which skip the request.

### Your own Recap

**Recap → You** (`/recap/me`) plays a Recap about the signed-in member: their messages and share of the chat, rank, rhythm, streak, most-liked message, likes and reactions on their messages, who likes them most and who they like most, mentions and replies, and any group awards they won. It opens on the GroupMe member linked to their account; an unlinked account sees how to get linked. Any member can also open anyone else's with the picker, like the People pages. It's built by `get_member_recap` (migration `202612090004_member_recap.sql`).

### Awards

The **Awards** button on Rankings (`/rankings/awards`) lists all 13 awards Recap hands out, what earns each one, and who holds it in the chosen period. The list lives in `lib/awards.ts`, which the personal Recap's awards slide uses too.

### Daily activity

Timeline (under the activity chart) and each member's profile show a grid of small squares, one per day, in week columns like a GitHub contribution graph. Each square is shaded by that day's messages: the days with messages are split into quartiles, so a busy group and a quiet member both use every shade. It follows the period picker (one grid per year, newest first; all time shows the three newest years with the rest behind a toggle) and Timeline's member filter. The counts come from `get_daily_activity` (migration `202612090006_daily_activity.sql`); the layout is in `lib/activity-grid.ts`.

The service-role key is used only by the one-time server-side setup endpoint. It must never use the `NEXT_PUBLIC_` prefix.

## Commands

- `npm run dev` — local development
- `npm run lint` — ESLint and Next.js checks
- `npm test` — parser, sanitization, and period unit tests
- `npm run build` — production build
- `npm run test:e2e` — Playwright mobile and desktop smoke tests (install Playwright browsers first)

## Data and privacy

The browser sends only message IDs, member IDs, timestamps, favorite counts and the member IDs of who favorited, aggregate reaction counts, message length (character and word counts, measured in the browser), allowlisted attachment kinds (image, video, file, location, poll, event — never the attachment itself), mentioned member IDs, the ID of the message being replied to, allowlisted group events, and each member’s GroupMe profile-photo link (only `https://i.groupme.com` URLs, taken from the newest message or `conversation.json`; the photo itself is never uploaded). These extra fields power the Recap; imports made before they existed show a reduced Recap until the export is imported again. The production build excludes local CSV/JSON exports through `.gitignore` and `.vercelignore`. Authenticated dashboard data is network-only and is not cached by the service worker.

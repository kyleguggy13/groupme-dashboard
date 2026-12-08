# GroupMe DataBoard

An invite-only, mobile-first recap of a GroupMe history. The application is a Next.js PWA backed by Supabase Auth and Postgres. Official GroupMe exports are parsed in a browser worker; raw files, message text, and attachment files are never uploaded.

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

### GroupMe account linking (optional)

Members can link their own GroupMe account from **Settings → Link your GroupMe**. The group owner approves each link under **GroupMe link requests** before it changes which member a person's recap uses. Admins can still link accounts by hand in **Group access**.

1. Sign in at [dev.groupme.com](https://dev.groupme.com), open **Applications** and create an application.
2. Set its **Callback URL** to `https://YOUR_DOMAIN/auth/groupme/callback`. GroupMe requires HTTPS, so local `http://localhost` cannot complete the sign-in.
3. Copy the application's client ID into `GROUPME_CLIENT_ID` in the deployment environment. Optionally set `GROUPME_LINK_SECRET` to a long random string; otherwise the service-role key signs the link cookie.
4. Apply `supabase/migrations/202612090002_groupme_link_requests.sql`.

The section stays hidden until `GROUPME_CLIENT_ID` is set. GroupMe only offers implicit sign-in, and its token can read and send messages in all of the member's chats, with no narrower permission. The callback uses the token once, server side, to read the member's GroupMe user ID and name, then drops it. It is never stored, logged or returned to the browser, and the callback redirects straight to a clean URL. Your host's request logs may still record the callback URL with the token, so keep those logs private or turn off query-string logging if your host allows it.

The service-role key is used only server side: by the one-time setup endpoint and, unless `GROUPME_LINK_SECRET` is set, to sign the GroupMe link cookie. It must never use the `NEXT_PUBLIC_` prefix.

## Commands

- `npm run dev` — local development
- `npm run lint` — ESLint and Next.js checks
- `npm test` — parser, sanitization, and period unit tests
- `npm run build` — production build
- `npm run test:e2e` — Playwright mobile and desktop smoke tests (install Playwright browsers first)

## Data and privacy

The browser sends only message IDs, member IDs, timestamps, favorite counts and the member IDs of who favorited, aggregate reaction counts, message length (character and word counts, measured in the browser), allowlisted attachment kinds (image, video, file, location, poll, event — never the attachment itself), mentioned member IDs, the ID of the message being replied to, and allowlisted group events. These extra fields power the Recap; imports made before they existed show a reduced Recap until the export is imported again. The production build excludes local CSV/JSON exports through `.gitignore` and `.vercelignore`. Authenticated dashboard data is network-only and is not cached by the service worker.

# Have a Break

Have a Break is a focused debate practice workspace for solo speeches, group mock debates and motion research.

## Product

- Solo practice with a theme-filtered motion draw and optional custom motions.
- 30-minute prep and 7-minute-20-second speech timers.
- Optional browser speech transcription where supported.
- Authenticated AI judging with structured feedback and scores for matter, manner, method and role.
- Progress summaries, score trends and debate history.
- Motion bank search, single and bulk custom motion entry.

Feature scope: the linked source includes a Mock debate motion picker, but no shared debate-room lifecycle, invitations or real-time room state. The existing Mock debate mode remains intact; adding shared rooms would require a new database and realtime workflow.
- Local browser use without an account, with Supabase sign-in for cloud sync.

## Architecture

- Static HTML, CSS and JavaScript frontend.
- Supabase Auth and the existing Postgres JSONB row for per-user history and custom motions.
- Cloudflare Worker route at /.netlify/functions/judge for authenticated Anthropic judging.
- Netlify function retained for deployments that still use Netlify.

The existing Supabase table and row security policies are unchanged. The browser continues to use debatePracticeV1 and debateBankV1 local-storage keys.

## Supabase setup

1. Keep the existing Supabase project and run supabase/schema.sql only if the debate_user_data table has not already been created.
2. Confirm config.js contains the project URL and public anon key. The anon key is designed for browser use; the table's row-level security policies protect each user's data.
3. In Supabase Authentication URL Configuration, allow the local development origin and the existing production origin for sign-in, verification and password recovery.
4. Email verification follows the Supabase project settings.

No database migration is required.

## Local development

Install the project dependencies with npm install.

For Cloudflare Workers development, copy .dev.vars.example to .dev.vars, fill in your own local values, then run npm run dev. The .dev.vars file is ignored by Git.

For the legacy Netlify function, set the same server environment values in a local .env file and run npm run dev:netlify.

Required Worker values:

- SUPABASE_URL
- SUPABASE_ANON_KEY
- ANTHROPIC_API_KEY

ANTHROPIC_API_KEY must stay in the Worker secret store or a local ignored .dev.vars file. Do not put it in config.js or browser code. ANTHROPIC_MODEL is optional and defaults to claude-sonnet-4-5-20250929.

## Cloudflare Workers deployment

wrangler.toml configures the Worker named debate-practice, serves the static frontend from the project directory, and runs the Worker first for the existing /.netlify/functions/* path. worker.js handles the judging request and sends all other requests to the static asset binding. The asset ignore file keeps deployment configuration and server source out of public static assets.

Before deployment, confirm that debate-practice is the intended existing Worker in the connected Cloudflare account. Set the required values in Workers & Pages > debate-practice > Settings > Variables and Secrets. Keep ANTHROPIC_API_KEY as an encrypted secret. Set SUPABASE_URL and SUPABASE_ANON_KEY as variables or secrets, and add ANTHROPIC_MODEL only if you need a different model.

The Wrangler file does not add a domain, route, or DNS record. Do not run npm run deploy until the existing Worker name and account are confirmed.

## Netlify compatibility

netlify.toml and netlify/functions/judge.js remain available for the repository's earlier Netlify setup. The browser keeps the existing judging URL, so either backend can serve the request without changing the client endpoint.

## Security and behavior notes

- The Anthropic key is read only by the server-side handler.
- The Worker validates the Supabase access token before sending a prompt to Anthropic.
- Judging prompts are limited to 60,000 characters and returned score dimensions are validated from 1 to 10.
- The browser stores anonymous sessions locally. Signing in loads that account's cloud history and custom motions.
- Speech recognition depends on browser support and microphone permission.
- The judging endpoint currently has request size and authentication checks. Add account-level rate limiting before a large public launch.

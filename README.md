# Debate Room

A deployable version of the supplied Debate Practice Room HTML project. The original interface, motion bank, timers, transcript workflow, scorecards and progress tracker are retained.

## Stack
- Static HTML/CSS/JavaScript frontend
- Supabase Auth + Postgres JSONB row for per-user practice history and custom motions
- Netlify Function as a private server-side proxy to Anthropic Messages API

## 1. Configure Supabase
1. Create a Supabase project.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. In **Project Settings → API**, copy the Project URL and anon/public key.
4. Put those values in `config.js` (`supabaseUrl` and `supabaseAnonKey`). The anon key is public by design; the SQL policies restrict access to each signed-in user's row.
5. In **Authentication → URL Configuration**, add your local and production website URLs to the allowed redirect URLs.

## 2. Configure the AI judge
1. Create an Anthropic API key in your Anthropic Console and ensure billing/API access is enabled.
2. In Netlify, open **Site configuration → Environment variables**.
3. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` using the same values as `config.js`.
4. Add `ANTHROPIC_API_KEY` with the secret key as its value. Never put this key in `config.js`, HTML, GitHub, or a browser.
5. Optional: add `ANTHROPIC_MODEL` if you want to select another model available to your account. Default: `claude-sonnet-4-5-20250929`.

## 3. Deploy
1. Push this folder to a new GitHub repository.
2. In Netlify, choose **Add new site → Import an existing project** and connect that repository.
3. Build command: leave blank. Publish directory: `.`. The included `netlify.toml` configures the functions directory.
4. Add the environment variable(s) above, deploy, then test account creation, sign-in, a speech judgement, and a second-device login.

## 4. Local development
Requires Node.js 20+.

```bash
npm install
npx netlify dev
```

Open the local URL printed by Netlify. Supabase configuration is still required for accounts/cloud sync; the AI key can be set in a local `.env` file (do not commit it):

```env
ANTHROPIC_API_KEY=your_secret_key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
```

## Important notes
- Without Supabase configured, the app still works in one browser using local storage.
- Cloud sync stores a user's practice history and custom motions in one row. The app currently loads cloud data when the user signs in; it does not merge conflicting histories from multiple devices.
- Speech transcription uses the browser's speech-recognition support where available. It may not be available in every browser.
- Add rate limiting and abuse protection to the judging function before opening the app to a large public audience. For a public production launch, also add CAPTCHA/email verification and monitor API usage.

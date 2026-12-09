# Team website (Cloudflare)

The `web/` folder turns Forma Takeoff Studio into a normal website for people
without Claude. Everyone signs in with their name and one team passcode, and
sees and edits the same projects. Plans and project data are stored in your
Cloudflare account (D1 database + R2 file storage, both within the free tier
for a small team). AI buttons use your OpenAI key, kept on the server.

## One-time setup

1. Create a free Cloudflare account at https://dash.cloudflare.com/sign-up.
   R2 asks you to turn it on once (Storage & Databases → R2); the free tier
   covers 10 GB.
2. Create an API token: My Profile → API Tokens → Create Token → "Edit
   Cloudflare Workers" template, then add the permissions
   **Account · D1 · Edit** and **Account · Workers R2 Storage · Edit**.
3. In this GitHub repository: Settings → Secrets and variables → Actions →
   New repository secret. Add:
   - `CLOUDFLARE_API_TOKEN`: the token from step 2
   - `CLOUDFLARE_ACCOUNT_ID`: shown on the right of the Cloudflare dashboard home
   - `TEAM_PASSCODE`: the passcode your team will type
   - `SESSION_SECRET`: any long random text (40+ characters)
   - `OPENAI_API_KEY`: optional, turns on the AI buttons
4. Actions tab → "Deploy team website" → Run workflow. The site appears at
   `https://forma-takeoff-studio.<your-subdomain>.workers.dev`.

After that, every merge to `main` that touches `public/`, `web/` or
`server/` redeploys it.

## Notes

- Changing `TEAM_PASSCODE` and re-running the workflow keeps people signed in
  until their 30-day session ends. Change `SESSION_SECRET` too to sign
  everyone out.
- Projects made on the Claude link or the local app are not copied over
  automatically: open them there, click **Backup**, then **Restore backup** on
  the website.
- Local testing: `npx wrangler dev` in `web/` with a `.dev.vars` file holding
  `TEAM_PASSCODE` and `SESSION_SECRET` (never commit it).

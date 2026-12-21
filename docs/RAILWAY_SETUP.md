## Railway variables

Keep all secrets in Railway Variables, never in the repository or browser code.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PlanetScale PostgreSQL connection string |
| `ADMIN_EMAIL` | First administrator email; defaults to the agreed administrator email |
| `ADMIN_SETUP_TOKEN` | One-time secret for creating the first administrator; generate a random 32-byte token |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | Exact OAuth callback URL ending in `/api/auth/google/callback` |
| `OPENAI_API_KEY` | Optional key to activate the website's knowledge-grounded AI assistant |
| `OPENAI_MODEL` | Optional Responses API model; defaults to `gpt-4.1-mini` |

Generate a one-time administrator token on a computer with Node.js:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Copy the output directly into Railway as `ADMIN_SETUP_TOKEN`. Do not paste the token or any password into ChatGPT or GitHub.

After the first deployment with these variables:
1. Open `/admin-setup.html`.
2. Confirm the administrator email, paste the one-time token and create a strong password (at least 12 characters).
3. The token can no longer be used after the first administrator has been created.
4. Sign in at `/admin.html`.

For Google sign-in, create a Google OAuth Web application and register the exact redirect URI configured in Railway. For the current Railway app URL, the callback is https://kin-production-3eac5611.up.railway.app/api/auth/google/callback. If you later switch the production domain, update both Google Cloud Console and GOOGLE_REDIRECT_URI. The client ID and secret belong only in Railway Variables.


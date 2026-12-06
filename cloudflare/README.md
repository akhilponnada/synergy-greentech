# Cloudflare Worker

Serves the built site (`dist/`) on Cloudflare Workers with the same redirects as before.
`api.js` holds the server routes (`/api/*`); `lib.js` has shared helpers (escaping, same-site check, rate limit, email).
Config lives in `../wrangler.jsonc`. Secrets are set on the Worker (`npx wrangler secret put NAME`), never in git.
Every push to the production branch is built and deployed by Cloudflare Workers Builds.

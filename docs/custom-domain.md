# souhailelfahi.com

The site has been served by Cloudflare since 26 December 2026. The code stays here on GitHub.

| What | Where |
|---|---|
| Hosting | Cloudflare Workers, project `souhail-elfahi`, static files only (`wrangler.jsonc`) |
| Publishing | Every push to `main` is built and published by Cloudflare (`npm run build:cloudflare`, then `npx wrangler deploy`) |
| Addresses | `souhailelfahi.com` and `www.souhailelfahi.com`; canonical links name the first |
| Project sites | `/fremtpl2-insurance/` and `/pay-gap-signal-or-noise/` are copied from their own repositories at build time (`tools/companions.mjs`) |
| Old address | `souhail-elfahi.github.io` forwards to the same page here (`tools/forward.mjs`, run by the GitHub Actions workflow) |

## To remember

- A change in one of the two project repositories appears here at the next build of this one. Start one from Cloudflare (Deployments, Retry build) or push here.
- Cloudflare refuses any single file over 25 MiB.
- Don't turn GitHub Pages off: old links depend on it.
- Keep the domain's automatic renewal on.

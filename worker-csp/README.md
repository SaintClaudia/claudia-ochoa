# Site edge handler

Updates the existing Cloudflare Worker named `portfolio-csp` on `claudiaochoa.co/*`. The legacy service name is retained to replace the active deployment safely.

## Current behavior

- Homepage: first-party script, image and connection policy; no old analytics, map, form, or embed permissions. Inline styles remain permitted because image framing is set through DOM style properties.
- Homepage Markdown: describes the generated cloud recreation and identifies the historical archive.
- Archived HTML: preserves nonce-based scripts, Markdown conversion, and the existing external integrations. Adds `X-Robots-Tag: noindex, follow`.
- Non-HTML assets: pass through unchanged.
- `/api/portfolio-chat`, `/mcp`, and their subpaths: return 410 without invoking AI, SDKs, or origin fetches.
- No Workers AI binding or assistant SDK dependencies remain in the active deployment.

Historical assistant modules, tests, and evaluations are retained under `docs/archive/portfolio-backend/` for reference. They are not part of the Worker bundle. Archive poll functionality is provided separately by `../worker/` and is retained.

## Validate and deploy

```sh
npm ci
npm test
npm run deploy
```

Deployment changes production. Coordinate it with the static homepage release; nothing deploys merely by running tests.

`npm run dev` proxies requests to the current live site when running at localhost, so it tests edge behavior against the current live origin, not the unshipped local static files.

Existing Cloudflare Transform Rules supply other security headers. Keep those rules and the existing DNS configuration. See the root README for the coordinated release steps.

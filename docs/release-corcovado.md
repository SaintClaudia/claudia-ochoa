# Corcovado replacement — November 27, 2026

The cloud artwork replaces the professional portfolio as the public homepage. The user's final scope explicitly retains existing archived pages.

## Preserved

All existing case study, blog, About, and Contact routes and assets remain available. The former homepage is preserved at /work/, replacing its redirect. Shared archive navigation now points Work links there. Poll and contact integrations remain intact.

## Changed

Root homepage metadata, favicon, sitemap, and llms.txt describe the generated cloud experience. No visible copy or analytics was added to the homepage. Archive pages are marked noindex, follow. The root README now documents the new architecture.

The edge Worker retains legacy page compatibility but uses a separate first-party policy for the homepage and retires chat/MCP endpoints with 410. Old assistant code is stored here for reference and excluded from active deployment; its relative imports and evaluations are historical, not a maintained runnable package.

## Publication boundary

GitHub Pages publishes commits to main at / with legacy branch deployment. The updated Worker was deployed separately after the static release. Certificate repair rebuilt the existing published source; it did not publish the local redesign. Removing and restoring the custom domain created CNAME-only commits on remote main. These commits were fetched and reconciled before the static release.

## TLS repair completed November 27, 2026

GitHub’s origin certificate had expired November 8 and was stuck in bad_authz. The four apex A records correctly target 185.199.108.153 through 185.199.111.153, and www targets saintclaudia.github.io. GitHub marked the proxied hostnames ineligible for certificate issuance.

With user approval, those five website records were temporarily switched to DNS only. After DNS propagation, removing and restoring the custom domain in GitHub Pages restarted provisioning successfully. The approved replacement covers claudiaochoa.co and www.claudiaochoa.co and expires February 25, 2027. HTTPS validation passed against all four origin IPs for both hostnames.

All five website records are restored to Proxied. Cloudflare encryption changed from automatic mode running Full to explicit Full (strict). GitHub Pages now enforces HTTPS. Verified through Cloudflare: homepage and About return 200; HTTP and www redirect to the canonical HTTPS homepage. Email records and Worker deployments were unchanged.

Future automatic renewal has not yet been observed. Recheck the origin certificate during its renewal window, before February 25; an expired origin certificate would cause Full (strict) to reject requests. Do not downgrade validation to hide a renewal failure. If renewal stalls again, use the documented DNS-only validation procedure with an approved maintenance window. No recurring monitor has been scheduled.

The production-like dist/ package preserves public archive content while excluding documentation, backend source, temporary artifacts, and concept iterations. The branch-based Pages configuration also excludes those directories.

The ignored redesign/corcovado directory is the session concept snapshot. Root files are now authoritative.

## Deployment verified

Static release commit 333aca3 passed Site checks and GitHub Pages deployment. The edge Worker was deployed as version 0166329f-ebc0-46c1-bdbf-ece5f459c92b on November 27, 2026 (local time). All six edge tests passed before deployment.

Live checks confirmed the homepage, cloud image, animation script, /work/, and About return 200. The homepage serves the first-party CSP and its Markdown representation; archived pages retain their legacy CSP and return noindex, follow. Both retired assistant endpoints return 410.

## Performance optimization (local, awaiting publication)

The homepage now loads a 45,486-byte WebP derivative instead of the 1,565,912-byte PNG (97.1% smaller); social previews retain the PNG. CSS computes the original framing before first paint, replacing load-time image resizing. Animation initialization waits for image decode and paint, yields between setup stages, and polls parallel shader compilation where supported. Reduced-motion visitors skip WebGL initialization.

Local Lighthouse checks scored 100 on mobile and desktop, with zero measured blocking time and zero layout shift. Mobile FCP/LCP were 0.8s/1.4s; desktop 0.2s/0.3s. These are local lab results, not a guarantee of hosted PageSpeed scores; full-viewport artwork may still be excluded by Chromium’s LCP heuristics. Native Chrome showed an active animation canvas and no console messages.

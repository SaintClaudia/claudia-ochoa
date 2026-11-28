# claudiaochoa.co — Above the clouds

The new homepage is a full-screen artistic recreation of clouds cascading over Corcovado in Rio de Janeiro. It contains no visible copy, navigation, forms, analytics, or third-party embeds. A WebGL effect animates the generated still image; this is not documentary footage.

**Release state:** prepared locally, not deployed. The live domain still serves the previous release until the static site and Cloudflare Worker are deployed.

## Current site and archive

- `/`: cloud experience.
- `/work/`: preserved former portfolio homepage.
- Existing `/work/*.html`, `/blog/`, `/about.html`, and `/contact.html` remain available at their original URLs.
- Archive pages use `noindex, follow` and are excluded from the sitemap. Their content is historical.
- Shared archive menus link “Work” to `/work/`, not the cloud homepage.
- The former portfolio chat and MCP endpoints return HTTP 410 after the updated Worker is deployed. No assistant or WebMCP tool is advertised on the cloud homepage.

## Source map

| File or directory | Purpose |
| --- | --- |
| `index.html` | Current homepage, accessible image description, canonical/social metadata |
| `assets/corcovado-clouds.png` | Final tree-free generated artwork |
| `assets/cloud.svg` | Homepage favicon |
| `css/corcovado.css` | Full-screen layout |
| `js/corcovado.js` | WebGL motion, rotation framing, lifecycle, static fallback |
| `docs/corcovado-artwork.txt` | Artwork provenance and prompts |
| `work/`, `blog/`, `about.html`, `contact.html` | Retained public archive |
| Other `css/`, `js/`, `images/`, `fonts/` | Assets still required by the archive |
| `_*.html`, `build.py` | Shared archive partials and stamping |
| `worker-csp/` | Cloudflare response headers, Markdown, endpoint retirement |
| `worker/` | Existing poll API used by archived case studies |
| `scripts/package-site.py` | Public-only deployment package in `dist/` |
| `_config.yml` | Excludes documentation, backend source, and local artifacts from GitHub Pages |
| `docs/archive/` | Previous README/backlog and retired assistant source |
| `redesign/`, `tmp/` | Local review artifacts; do not publish |

## Local development

No installation or paid service is needed for the homepage:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open http://localhost:4173/. For a production-like preview that excludes source and notes:

```sh
python3 scripts/package-site.py
python3 -m http.server 4176 --bind 127.0.0.1 --directory dist
```

For a phone on the same Wi-Fi, serve `dist/` with `--bind 0.0.0.0` and open the Mac's local IP and port. Stop that server when finished.

The earlier ports 4174/4175 serve the ignored concept copy under `redesign/corcovado/`. Production edits now belong in the root files listed above; do not continue editing that concept as the source of truth.

## Animation and accessibility

Clouds move downhill while the statue and sky stay fixed. Phone-sized viewports use the longer viewport edge to preserve image scale across rotation. Both the static fallback and WebGL layer use the same crop.

Reduced-motion preferences show the still image. The image also remains visible if WebGL is unavailable or loses its context. Animation pauses in hidden tabs. Rendering resolution is capped to limit GPU work. Alternative text describes the image without adding visible copy.

## Checks

```sh
python3 build.py --check
python3 eval/design-system-check.py
node --check js/corcovado.js
node --test eval/portfolio-nav.test.cjs worker-csp/test/*.test.mjs
python3 scripts/package-site.py
git diff --check
```

Run `python3 build.py` after editing archive partials or shared CSS, then repeat `--check`. The build script does not inject portfolio markup into the cloud homepage.

The `Site checks` workflow validates both the cloud release and preserved archive. Historical assistant evaluations are retired and stored in `docs/archive/portfolio-backend/`.

## Hosting and launch

GitHub Pages currently publishes `main` from the repository root. `CNAME` remains `claudiaochoa.co`. The Pages Jekyll configuration excludes local and backend source; keep that configuration in place. Do not add `.nojekyll` to a root deployment, which would bypass those exclusions.

The optional `dist/` package preserves the homepage and archive but excludes documentation, drafts, backend code, and tools. Deploy only that directory if switching to artifact-based hosting.

A release needs two coordinated actions:
1. Commit/push the reviewed static changes to the Pages source branch and verify the homepage and archived routes.
2. Deploy `worker-csp/` to update the existing `portfolio-csp` Worker, then verify homepage headers, archive responses, and 410 responses for `/api/portfolio-chat` and `/mcp`.

The existing Worker name and route are retained deliberately. Renaming it would create a second service instead of replacing the active one. The updated Worker has no AI binding or assistant SDK dependencies. Keep the poll Worker and its KV data: archived pages still use them.

Archived Contact, polls, analytics, maps, and media embeds retain their existing integrations. The new homepage makes no calls to them. The existing production TLS configuration was repaired November 27: GitHub’s certificate is approved through February 25, 2027, HTTPS is enforced, all website records are proxied again, and Cloudflare uses Full (strict). See `docs/release-corcovado.md` for verification and renewal follow-up. Pushing the static source publishes the cloud homepage through GitHub Pages. The updated Worker was deployed and verified after static release 333aca3; future edge changes still require the separate deployment step above.

## Verification

Desktop Chrome and responsive portrait widths of 320/390px and landscape 844 × 390px were reviewed during development. Rotation framing was checked with a geometry assertion. Actual phone performance has not been independently measured. See `docs/release-corcovado.md` for release notes.

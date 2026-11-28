# Homepage NO_LCP diagnosis — November 27, 2026

Status: preview verified; not published.

## Cause and controlled tests

Reproduced with Lighthouse 13.6.0 and Chrome for Testing headless shell
157.0.8103.38, matching the browser reported by PageSpeed Insights. A newer
local Chrome did not reproduce the failure.

| Variant | Chrome 157 result |
| --- | --- |
| Current homepage | NO_LCP |
| Current homepage with animation script removed | NO_LCP |
| Still image with a temporary 16px inset | Numeric score |
| Full-bleed image displayed in two adjoining visible sections, original animation | Numeric score |

Chromium's `LargestContentfulPaintCalculator::IsEligibleForLcp` rejects an
image record with `is_viewport_covered`. `ComputeEffectiveVisualSize` sets
that flag when the visible image area covers the viewport. This is an LCP
eligibility heuristic, not a failed image request or CSS minification issue.

[Chromium 157 implementation](https://chromium.googlesource.com/chromium/src/+/refs/tags/157.0.8103.38/third_party/blink/renderer/core/paint/timing/largest_contentful_paint_calculator.cc)

## Implementation

Two visible half-height containers display adjoining crops of the same WebP.
The lower image is offset by half the scene height. Both use the existing
responsive framing rules. The browser reuses the same image resource.
The second image has empty alt text to avoid repeating the description.

The original full-screen canvas, JavaScript, WebP, motion, title, and mobile
orientation behavior are unchanged. There is no margin, border, extra text,
or invisible score-triggering element in the finished implementation.

## Verification

Google PageSpeed Insights on the temporary public preview, November 27 at
7:15 PM CST, returned:

| Mode | Performance | LCP | CLS | TBT |
| --- | --- | --- | --- | --- |
| Mobile | 69 | 1.1 s | 0 | 9,290 ms |
| Desktop | 70 | 0.3 s | 0 | 2,450 ms |

[Mobile report](https://pagespeed.web.dev/analysis/https-mandatory-retail-creation-nut-trycloudflare-com-bands-html/0v3obnk8iofnof6shcvzl2?form_factor=mobile)
and [desktop report](https://pagespeed.web.dev/analysis/https-mandatory-retail-creation-nut-trycloudflare-com-bands-html/0v3obnk8iofnof6shcvzl2?form_factor=desktop).

NO_LCP is resolved in both reports. Remaining main-thread cost needs separate
profiling before changing the animation; preserving its appearance is a
requirement. Local Chrome 157 audits scored 100 on both modes, demonstrating
why local scores alone should not be presented as hosted PageSpeed results.
The temporary tunnel is not the production hosting environment, so scores
are not a production guarantee.

Still-frame screenshots of the current implementation and candidate matched
pixel-for-pixel at 1440x900, 390x844, and 844x390 using identical Lighthouse
capture settings. Animation was disabled only in those comparison fixtures
to avoid differences caused by time. The animated preview was also visually
inspected in Chrome. The animation source is unchanged.

`python3 build.py --check` and `git diff --check` pass. The stylesheet cache
hash was regenerated. Temporary test variants and the public tunnel are
outside the repository and must not be deployed.

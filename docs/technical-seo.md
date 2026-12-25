# Technical SEO checks

The canonical site is `https://munusshih.com`, with a trailing slash on content routes. The homepage keeps `/`. Use matching URLs in canonical tags, social URL tags, robots.txt and sitemaps.

Vercel's www and production mirror domain settings must use permanent, path-preserving redirects to the canonical host. `vercel.json` also contains the redirects. Deployment aliases ending in `.vercel.app` receive an `X-Robots-Tag: noindex, follow` header, including immutable production deployment URLs. Preview builds additionally include a robots meta tag. Production's canonical host stays indexable.

The calendar booking utility, decorative pattern sketch and error pages have `noindex` and are excluded from the sitemap. Existing public portfolio pages stay indexable. No future unpublished routes are added. `lastmod` is omitted because the build does not have reliable per-page editorial modification dates.

## Verification

1. Run `npx astro build && node scripts/finalizeVercelRoutes.mjs` to build from the current content sources without running the YAML-writing preparation scripts.
2. Run `npm run test:seo` for canonicalization, Vercel routes, event status and video lifecycle behavior.
3. Run `npm run verify:seo` to check generated HTML, JSON-LD, robots.txt, sitemap membership, local links and media labels. Run `npm run verify:assets` for missing local files. Optionally pass `--baseline /path/to/original/build --output /path/to/report.json` to compare server-rendered text and descriptions against an original build.
4. For a preview build, run `VERCEL_ENV=preview npx astro build && node scripts/finalizeVercelRoutes.mjs` and `npm run verify:seo -- --preview`. Check the adapter copy with `npm run verify:seo -- --preview --dir .vercel/output/static`.
5. Verify deployed canonical pages return HTTP 200, unknown routes return 404, utility pages are noindex, sitemap URLs return 200, and host/slash redirects are permanent and preserve paths and query strings.
6. Check desktop and mobile rendering. Scroll videos into/out of view; deferred video sources must be attached only when visible, playback must pause offscreen and on hidden tabs, and images must load through the Vercel optimization endpoint. A noscript fallback supplies video controls.

The initial pass checked 27 rendered routes and 24 sitemap URLs, preserved their text and descriptions, deferred 163 video elements across all pages, and supplied dimensions to 79 images. Responsive optimization applies to supported, locally available raster images in the shared Media component. Remote images and animated GIFs retain their original sources.

## Identity and content checks

The homepage and About share one Person at `https://munusshih.com/about/#person`. Edit the biography in `src/docs/about/about-munus.md`. Verify individual profile links against About before changing `sameAs` in `src/data/structuredData.js` and the expected profile set in the verifier. The project and research records reference the same contributor. Keep original collaborator credits in the project content.

About uses one canonical URL, `/about/`. The language control above the bio switches between two articles in the same HTML in every build. Edit the Traditional Chinese version in `src/docs/about/about-munus.zh-Hant.md`. Keep the navigation, contact information and CV independent of this control. There is no second language URL to include in the sitemap or hreflang tags. The English introduction uses Munus Shih (he/they). Use 木那斯 in Traditional Chinese.

The optional build variable `ABOUT_PROFILE_ALIAS` adds a second name only to the public JSON-LD on About. Anyone can read that value in the rendered HTML. Leave the variable unset to publish just the preferred name. Keep the additional name out of the repository, shared Person, page text, social previews and image labels.

Research renders each description once. Browsers with `::details-content` support show its first lines in the closed disclosure. Other browsers show the full description when expanded. Check both states with a keyboard. The shared Media component uses file-specific descriptions in `src/data/mediaDescriptions.js` when a component supplies no explicit alternative. An explicit empty alt remains decorative.

Event corrections run after loading either the live sheet or the local YAML. A static build reflects event dates at build time. The old Solidarity AI announcement has a narrowly scoped replacement so later edits to the card take precedence.

## Existing follow-up work

Set `publishPage: false` in a work entry to omit its detail page and sitemap URL. This defaults to `true`. The `archived` field still controls the Work listing, and Archive buttons keep their external destinations. Before restoring a detail page, replace any Data Designer sample material and verify the project's summary, media and credits.

Search Console submission, ownership, field Core Web Vitals and deployed headers need separate verification after an authorized release.

## Retired Lab page

The portfolio no longer queries the missing Lab sheet tab. Its former route, YAML, component and dedicated media live under `archive/lab/`, outside the published site. Requests to `/lab/` use the normal 404 page. Keep Lab out of the sitemap and static assets. Courses such as Critical Computation (Lab) remain part of Teaching.

## Canonical recovery (2026-10-09)

Search Console URL Inspection confirmed https://munusshih.com/ is indexed and is Google’s selected canonical, discovered through the existing non-www sitemaps. The initial www/no-slash rollout was reversed to preserve that established host and sitemap URL shape. Media improvements remain. The successful Google live fetch of the www sitemap did not establish successful sitemap processing.

## Retired URLs (2026-10-09)

Search Console’s 16 missing URL examples include two retired homepage aliases: /Home and /home. Both map permanently to the homepage. The other 14 belong to the separate tech-a.munusshih.com course deployment (student/week pages); there is no confirmed replacement in the portfolio, so no portfolio redirect is invented. True unknown paths retain HTTP 404.

Vercel Build Output API routing is generated by the Astro adapter. `scripts/finalizeVercelRoutes.mjs` prepends alias redirects, host fallbacks, and deployment-host noindex headers to that generated configuration; production build scripts run it after Astro. This avoids relying on vercel.json rules ignored by this adapter output. The exact alias rule precedes slash normalization and supports both slash variants.

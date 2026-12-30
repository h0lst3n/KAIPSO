# KAIPSO website

The [public dashboard](https://kaipso.com/) visualizes reviewed benchmarks from the [KAIPSO repository](https://github.com/h0lst3n/KAIPSO). The v0.2.1 build adds the Engineering Blog and Privacy Policy. The site reads a static JSON export and needs no API key or running incident service.

## Run locally

Install Python 3.12 with uv, Node.js 24 (see [the version file](../.nvmrc)), and pnpm 12.31.0. From the repository root, generate the data and start Vite.

```sh
uv sync --locked --python 3.12
uv run --locked python evaluations/export_dashboard.py --tracked-only
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite. The export reads the top-level epic and release baseline metadata and writes `frontend/public/data/benchmarks.json`. Git ignores this generated file. Regenerate it after baseline changes and before building. The exporter excludes local runner artifacts and nested migration comparisons.

## Build and preview

Run these commands from `frontend/` after generating the data.

```sh
pnpm lint
pnpm build
pnpm preview
```

The build checks TypeScript and creates a static bundle in `dist/`. The preview server serves this bundle locally. From the repository root, run `uv run --locked python frontend/scripts/verify_pages.py` to check the publication boundary.

## GitHub Pages deployment

The [Pages workflow](../.github/workflows/pages.yml) runs on pushes to `main` and supports manual dispatch from `main`. It checks the configured Pages host before building. The build uses Python 3.12 with `uv.lock` and Node.js 24 with `pnpm-lock.yaml`. The deploy job requires a successful build and uses the `github-pages` environment.

1. Verify ownership of `kaipso.com` in GitHub. In the repository's **Settings → Pages**, select **GitHub Actions** as the source and save `kaipso.com` as the custom domain. The workflow uses the repository setting for the domain. [GitHub Pages custom domains](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
2. Configure the apex DNS records for GitHub Pages after saving the domain. Use the published apex A records or an ALIAS/ANAME to `h0lst3n.github.io` where supported. For an optional `www` alias, point its CNAME to `h0lst3n.github.io`. Enable **Enforce HTTPS** after the certificate is ready. [GitHub Pages DNS records](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site#dns-records-for-your-custom-domain)
3. After the workflow is on `main`, check the deployment result and verify the dashboard, `/data/benchmarks.json`, `/robots.txt`, `/sitemap.xml`, and `/kaipso-social.png` over HTTPS. The canonical URL and Open Graph metadata use `https://kaipso.com/`. The Vite base path is `/` for the custom domain.

### Publication boundary

The workflow uses `--tracked-only` to read unchanged, Git-tracked metadata from the top-level epic and release baselines. It exports selected summary fields only. Raw responses, fixtures, nested migration comparisons, and local runs stay outside the published data. The build needs no provider credential and Vite disables environment file loading.

Vite emits an explicit list of public files alongside generated JavaScript, CSS, and fonts. The workflow checks `frontend/dist/` for unexpected files, links, common credential patterns, and mismatched benchmark data before uploading that directory alone. Review source and baseline metadata before publication. Pattern checks cannot identify every sensitive value.

## Reading the results

The dashboard displays manual quality scores and available measurements such as HTTP success, mean latency, and token counts. Missing measurements appear as N/A. A score reflects the six-criterion review of five synthetic incidents. The deterministic runner separately records five checks per case. Its outcomes do not contribute to the quality score. See the [evaluation guide](../evaluations/README.md) for the rubric, validation rules, and limitations.

## Engineering Blog

The [article list](content/articles.json) controls the blog, RSS feed and sitemap. Set `published: true` only for author-approved material with a confirmed publication date. Keep drafts and working notes outside the site. Local builds include approved articles. The deployment check runs separately.

Each entry requires `slug`, `title`, `description`, `author`, `date` (YYYY-MM-DD), `language`, `tags` (an array), `cover`, `coverAlt` and `socialImage`. Store the Markdown body in `content/<slug>/article.md` and its images alongside it. Use lowercase, hyphenated filenames with PNG, JPG or WebP extensions. A matching leading title and an existing cover are displayed once. Raw HTML is disabled.

Use a 1200 × 630 PNG for `socialImage`. Open Graph and Twitter Cards use this file, while the article and blog listing use `cover`. The dashboard uses `/kaipso-social.png` and the blog index uses `/kaipso-blog.png`. The publication check verifies the image URLs, dimensions and metadata.

The [page generator](scripts/pages.ts) builds `blog/index.html`, `blog/<slug>/index.html`, `privacy/index.html`, `rss.xml` and `sitemap.xml`. GitHub Pages serves the directory URLs directly. The dashboard stays at `/`. The blog and privacy text are readable before JavaScript runs.

## Privacy and publication review

**Production analytics requires explicit consent.** The [Privacy Policy](content/privacy.md) identifies Viktor Abramov in Poland as the controller for this personal project. The owner approved the policy and confirmed successful forwarding for `privacy@kaipso.com`. The [publication check](scripts/verify_pages.py) verifies the contact link and social metadata. The deployment workflow runs it with `--publish` and stops before upload if the policy text differs from the approved revision. Update `APPROVED_PRIVACY_SHA256` only after owner approval of a revised policy.

The [analytics switch](src/components/privacy/analytics.ts) controls activation separately from policy approval. The owner confirmed that Enhanced Measurement, Google Signals, user-provided data collection and granular location and device data collection are off, with no linked Google Ads accounts. GA4 retention is two months without resetting on new activity. Standard aggregated reports are outside that limit.

The GA4 account showed acceptance of the Google Data Processing Terms on December 30, 2026. All four account-level sharing options were off (Google products and services, modeling contributions and business insights, technical support, and recommendations for your business). Recheck these settings before activation. Privacy email is forwarded through Porkbun to Gmail.

The browser stores the choice in `kaipso.analytics.v1` until changed or cleared. With consent, `kaipso.analytics.expires` records the fixed 60-day cookie deadline. The tag applies its settings before initialization and uses the same absolute expiry for both cookies because session updates can otherwise extend the session cookie. Withdrawal removes the timestamp and accessible cookies, including on pages where the tag was skipped.

After opt-in, the site queues one `page_view` per eligible page load, one `article_view` on article pages and one `outbound_link` per eligible click. It sends a destination category and host for recognized GitHub and documentation links. It skips URLs with query strings or fragments, suppresses referring URLs and excludes raw link text, incident data and product telemetry. Withdrawal disables the tag and reloads the document if it was active.

The [Mantine theme](src/theme.ts) defines the approved sage shades for light and dark modes. The dashboard loader uses the theme's primary color.

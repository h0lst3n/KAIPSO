# KAIPSO evaluation dashboard

The [public dashboard](https://kaipso.com/) visualizes reviewed benchmarks from the [KAIPSO repository](https://github.com/h0lst3n/KAIPSO). It reads a static JSON export and needs no API key or running incident service. You can also run it locally.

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

## Frontend backlog

- Centralize KAIPSO brand colors in the [Mantine theme](src/theme.ts). Use the theme's primary color for the [loading indicator](src/features/benchmarks/BenchmarkDashboard.tsx) in place of its hard-coded blue and check contrast in both themes.

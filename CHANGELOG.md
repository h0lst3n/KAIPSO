# Changelog

## v0.2.1 — 2026-12-30 — Public Presence Update

- Added the Engineering Blog with static article pages, preview cards, cover images, RSS and a generated sitemap. The first article covers structured outputs and deterministic validation. Only approved articles enter the build.
- Added canonical URLs and explicit Open Graph and Twitter Card metadata for the dashboard, blog, articles and Privacy Policy. The dashboard, blog and first article have distinct 1200 × 630 social previews.
- Shared the responsive navigation across pages and initialized the theme and styles before first paint. Stabilized navigation typography and standardized loading indicators on the Mantine bars style.
- Added the owner-approved Privacy Policy and verified contact `privacy@kaipso.com` with forwarding through Porkbun to Gmail. The Pages workflow checks the approved policy revision before upload.
- Enabled consent-based GA4 analytics with fixed 60-day cookie expiry, referrer suppression and withdrawal controls. Verified that Enhanced Measurement and account-level data sharing are off.
- Synchronized the Python package, API and frontend versions to 0.2.1. The incident investigation contract and historical evaluation records are unchanged.

## v0.2.0 — 2026-12-29

The KAIPSO Engineering Preview introduces structured incident investigations, deterministic validation, and a benchmark dashboard. Clients upgrading from v0.1.1 must update their response parsing for the breaking changes below. The API, Python package, and frontend now report version 0.2.0.

### Dashboard and evaluation

- Prepared the dashboard for GitHub Pages at `kaipso.com` with a locked build, tracked baseline export, publication checks, and search and social metadata. Corrected the release category in the frontend types. See the [deployment guide](frontend/README.md#github-pages-deployment).
- Updated the public product name to KAIPSO, including the API documentation title and evaluation CLI. The [repository](https://github.com/h0lst3n/KAIPSO) includes theme-aware logos and setup instructions for the Engineering Preview.
- Added a local evaluation dashboard and a static export of reviewed epic and release summaries. The [dashboard guide](frontend/README.md) explains how to generate the data, run the frontend, and interpret the measurements.
- Added the E12 evaluation runner and CLI for sequential HTTP execution, five deterministic checks, and local run artifacts. The [evaluation guide](evaluations/README.md#e12-deterministic-evaluation) documents both observed runs and the distinction between deterministic checks and manual quality scores.
- Added runner orchestration and CLI regression coverage and declared `httpx` as a development dependency alongside `httpx2`.

### Execution limits and data protection

- Added a configurable output budget (`LLM_MAX_OUTPUT_TOKENS`, default 4096), OpenAI SDK transport timeout (`OPENAI_TIMEOUT_SECONDS`, default 60), and retry limit (`OPENAI_MAX_RETRIES`, default 0).
- Added a provider-independent asynchronous deadline (`LLM_DEADLINE_SECONDS`, default 90) around generation. Deadline expiry cancels the local operation, and remote inference may continue. Both SDK timeouts and deadline expiry use the existing HTTP 504 `LLM_TIMEOUT` contract.
- The [E11 benchmark](evaluations/README.md#baseline-e11) recorded 139/150 with no timeouts across five cases.

- Added deterministic DLP checks for private-key markers, Bearer headers, and recognized credential assignments. The service checks incident input and final user and system prompts before calling the provider, then checks raw output and the decoded response payload. Matches block input with HTTP 422 or output with HTTP 502 without returning matched values.
- Recorded E10 at 133/150 versus 134/150 for E09. All 11 separate DLP scenarios passed over local HTTP with a mocked provider. See the [E10 evaluation](evaluations/README.md#baseline-e10) for scope and limitations.

### Investigation contract and reasoning

- **Breaking API change.** Investigation results now require a `security_findings` collection. Findings report potential prompt injection, sensitive data exposure, suspicious activity, or other security concerns. Deterministic validation checks finding ID uniqueness and original evidence source references.
- Recorded E09 at 134/150 versus 136/150 for E08. The [E09 benchmark](evaluations/README.md#baseline-e09) documents the B05 detection and the limits of this evaluation.

- **Breaking API change.** Proposed actions now require `execution_mode`, `reversibility`, `rollback_steps`, `estimated_effort`, and `effort_rationale`. Deterministic validation checks execution mode, reversibility, and rollback consistency. Effort remains a qualitative assessment, and human operators retain execution authority.
- Recorded E08 at 136/150 versus 140/150 for E07. The [E08 benchmark](evaluations/README.md#baseline-e08) documents observed safety coverage, reviewer findings, and E12 follow-up.

- **Breaking API change.** Proposed actions now require a non-blank `priority_rationale` and two lists, `inaction_risks` and `missing_context`. Both lists may be empty and accept only non-blank strings. Priority and risk remain context-dependent assessments for human review.
- Recorded E07 at 140/150 versus 142/150 for E06. The [E07 benchmark](evaluations/README.md#baseline-e07) records action distributions, review findings, and E12 follow-up.

- **Breaking API change.** Hypotheses now require a qualitative `confidence` level and a non-blank `confidence_rationale`. The required `supporting_evidence_ids` list may be empty. The investigation validator enforces evidence requirements for each confidence level.
- Recorded E06 at 142/150 versus 138/150 for E05. All 12 E06 hypotheses met the deterministic confidence rules. See the [benchmark results](evaluations/README.md#baseline-e06) for token usage, review findings, and limitations.
- Added deterministic hypothesis evidence polarity validation. An evidence ID that appears in both roles for the same hypothesis causes HTTP 502 with `LLM_INVALID_RESPONSE`. Updated the system prompt to encourage testable hypotheses, careful evidence classification, and separation of incident onset from contributing factors.
- Recorded the E05 benchmark at 138/150 versus 141/150 for the E04 GPT-6 Luna `low` run. Polarity checks passed in all five E05 responses and in four E04 responses when checked retrospectively. See the [E05 evaluation](evaluations/README.md#baseline-e05) for review limitations and the E06 follow-up.
- Changed the default OpenAI model to `gpt-6-luna` with reasoning effort `low`. The adapter omits temperature for active reasoning, forwards it for the literal effort `"none"`, and omits the reasoning parameter when the effort is Python `None`.
- Recorded two GPT-6 Luna migration runs, each scored at 141/150 in a single non-blinded, AI-assisted review. The `low` configuration was selected based on lower observed HTTP latency, fewer output tokens, and complete source citation coverage. See the [evaluation notes](evaluations/README.md#gpt-6-luna-migration) for limitations and follow-up work.
- Added deterministic extraction of leading `HH:MM:SS` timestamps and a structured timeline in the LLM prompt. Sorting preserves the order of tied timestamps, keeps untimed entries last, and leaves the original evidence sources in input order. Time-of-day ordering is limited to the information in the submitted logs.
- **Breaking API change.** Investigation evidence now uses `source_references`, a non-empty list of objects containing `source_id` and `excerpt`. Update clients that read the former `source_ids` list.
- Evidence sources are serialized as structured JSON in the prompt. The validator rejects excerpts that do not occur verbatim in the cited source.
- **Breaking API change.** `POST /api/v1/incidents/analyze` now returns `service`, `environment`, `investigation`, and `evidence_sources`. Clients should read severity and summary from `investigation` and use `investigation.proposed_actions` in place of the old top-level `recommendations` strings.
- Added deterministic evidence source IDs for submitted logs and structured investigation output with evidence, hypotheses, actions, impact, and limitations. Invalid references and duplicate entity IDs return HTTP 502.

## v0.1.1

- Updated the GitHub Actions workflow to pin `setup-uv` v10.4.2, which bundles the SHA-256 checksum for uv 0.13.12 on Linux x86_64. CI continues to require checksum verification.

## v0.1.0

Initial public release.

- Added a FastAPI incident analysis endpoint and a health endpoint that reports application version and environment.
- Added a provider-independent LLM interface and an OpenAI Responses API adapter with strict structured output.
- Added incident prompt construction, schema validation, response integrity checks, and public HTTP error mapping.
- Added a shared OpenAI client lifecycle with startup credential validation and shutdown cleanup.
- Added pytest coverage for request validation, structured output, provider errors, and the application lifecycle. The test suite uses mocked SDK calls.
- Added Python 3.12 CI with uv, setup documentation, a synthetic incident example, and the Apache License 2.0.

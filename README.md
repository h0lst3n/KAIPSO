<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/src/assets/brand/kaipso-logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="frontend/src/assets/brand/kaipso-logo-light.svg">
    <img alt="KAIPSO" src="frontend/src/assets/brand/kaipso-logo-light.svg" width="320">
  </picture>
</p>

<h1 align="center">KAIPSO · Engineering Preview</h1>

<p align="center">
  <a href=".github/workflows/ci.yml"><img alt="Python 3.12" src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&amp;logoColor=white"></a>
  <a href="frontend/README.md"><img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-417E38?logo=nodedotjs&amp;logoColor=white"></a>
  <a href="LICENSE"><img alt="Apache License 2.0" src="https://img.shields.io/badge/License-Apache%202.0-55796E"></a>
</p>

KAIPSO is a self-hosted incident investigation assistant for engineers. Submit a service name, environment, logs, and an optional description. The API returns a structured investigation with evidence linked to the original logs, hypotheses to test, and proposed actions for human review.

The [**v0.2.0 Engineering Preview**](https://github.com/h0lst3n/KAIPSO/releases/tag/v0.2.0) includes the incident analysis API, deterministic evaluation runner, and [public benchmark dashboard](https://kaipso.com/).

The **v0.2.1 Public Presence Update** adds a static [Engineering Blog](frontend/README.md#engineering-blog) and [Privacy Policy](frontend/content/privacy.md) to the website build. The owner has approved the policy and social previews. Production analytics is off by default and requires explicit consent.

[Quick start](#quick-start) · [Architecture](#architecture) · [Example](#synthetic-incident-example) · [Evaluation](#evaluation) · [Dashboard](#evaluation-dashboard) · [Limitations](#limitations-and-security) · [Tests](#development) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Manifesto](MANIFESTO.md)

## Quick start

Install [uv](https://docs.astral.sh/uv/getting-started/installation/) and run these commands from a new checkout.

```sh
git clone https://github.com/h0lst3n/KAIPSO
cd KAIPSO
uv python install 3.12
uv sync --locked --python 3.12
cp .env.example .env
```

Set `OPENAI_API_KEY` in the local `.env` file before starting the API. A missing or blank key prevents startup. Keep credentials out of Git. The tests and the local dashboard can run without a key.

```sh
uv run --locked uvicorn engineering_ops_agent.main:app --reload
```

Open [API docs](http://127.0.0.1:8000/docs) or check [application health](http://127.0.0.1:8000/health). `GET /health` reports status, version, and environment without testing provider connectivity. `POST /api/v1/incidents/analyze` sends incident data to the configured model and may incur charges.

### Model configuration

The defaults are `OPENAI_MODEL=gpt-6-luna` and `OPENAI_REASONING_EFFORT=low`. Choose a model that supports Structured Outputs and the configured reasoning effort.

| Reasoning effort | SDK reasoning parameter | SDK temperature parameter |
|---|---|---|
| Python `None` | Omitted | Forwarded from the LLM request |
| `"none"` | `{"effort": "none"}` | Forwarded from the LLM request |
| `"low"`, `"medium"`, `"high"`, `"xhigh"`, `"max"` | Forwarded as `{"effort": "<value>"}` | Omitted |

For a legacy non-reasoning model, set `openai_reasoning_effort=None` when constructing `Settings` in Python. The environment value `none` selects the literal reasoning effort shown in the table.

### LLM execution limits

| Environment variable | Default | Scope |
|---|---:|---|
| `LLM_MAX_OUTPUT_TOKENS` | 4096 | Output token budget passed through `LLMRequest.max_tokens` |
| `OPENAI_TIMEOUT_SECONDS` | 60 | OpenAI SDK transport timeout in seconds |
| `OPENAI_MAX_RETRIES` | 0 | Maximum SDK retries after the initial attempt |
| `LLM_DEADLINE_SECONDS` | 90 | Application deadline in seconds for the entire asynchronous provider call |

The provider-independent deadline covers the wait for generation, including any SDK retries. Prompt construction and response validation run outside it. A transport timeout or an expired application deadline returns HTTP 504 with `{"code":"LLM_TIMEOUT","message":"LLM provider request timed out"}`. Deadline expiry cancels the local wait. Remote inference may continue after cancellation.

## Architecture

1. **Request and evidence.** FastAPI validates the request. `IncidentService` scans the input for sensitive patterns and assigns each log a stable ID starting at `LOG-001`. The original content and order are preserved.
2. **Prompt construction.** The service serializes evidence and a separate timeline as JSON. It sorts leading `HH:MM:SS` times, keeps ties in input order, and places untimed entries last. It checks the rendered user and system prompts independently before sending them.
3. **Generation.** A provider interface isolates the OpenAI Responses API adapter. FastAPI shares one async client per application lifespan. The adapter requests strict structured output and checks for refusals, incomplete responses, and empty text.
4. **Validation.** The service scans raw output, parses `InvestigationResult`, checks entity IDs and references, and verifies that each excerpt occurs verbatim in its source. It checks evidence polarity, confidence consistency, action safety, and security finding references. The final decoded response is scanned recursively before delivery.

| Area | Implementation |
|---|---|
| API, configuration and lifecycle | [src/engineering_ops_agent](src/engineering_ops_agent/) |
| Prompt and timeline | [agents/incident](src/engineering_ops_agent/agents/incident/) and [timeline service](src/engineering_ops_agent/services/timeline_service.py) |
| Schemas and deterministic checks | [schemas.py](src/engineering_ops_agent/schemas.py) and [services](src/engineering_ops_agent/services/) |
| Provider protocol and OpenAI adapter | [llm](src/engineering_ops_agent/llm/) |
| Evaluation cases, runner and reviewed baselines | [evaluations](evaluations/) |
| Local dashboard | [frontend](frontend/) |
| Regression tests | [tests](tests/) |

### Investigation contract

- **Evidence** links observations to exact excerpts in the returned `evidence_sources`. References must resolve, and each collection has unique IDs.
- **Hypotheses** include a qualitative confidence level and rationale. High and medium require supporting evidence. Low requires evidence of either polarity. `insufficient_evidence` allows both lists to be empty. A single hypothesis cannot cite the same evidence in both roles.
- **Proposed actions** include priority, risks of action and inaction, missing context, verification steps, execution mode, reversibility, rollback steps, and estimated effort. The validator checks compatible safety fields. Human operators decide whether to act.
- **Security findings** report potential prompt injection, sensitive data exposure, suspicious activity, or other concerns. Each finding cites original sources and has its own severity. An empty collection is valid.

## Synthetic incident example

The following request uses fictional data. Running it sends that data to OpenAI using your configured account and may incur charges.

```sh
curl -sS http://127.0.0.1:8000/api/v1/incidents/analyze \
  -H 'Content-Type: application/json' \
  -d '{
    "service": "demo-checkout",
    "environment": "staging",
    "logs": [
      "12:04:11 database connection pool exhausted",
      "12:04:15 POST /checkout returned 503"
    ],
    "description": "Errors increased after a staging deployment."
  }'
```

The `IncidentResponse` contains the investigation and the source records it can cite. The investigation includes severity, summary, impact, evidence, hypotheses, proposed actions, limitations, and security findings. The example is illustrative. Actual assessments depend on the submitted evidence and model.

```json
{
  "service": "demo-checkout",
  "environment": "staging",
  "investigation": {
    "severity": "medium",
    "summary": "A checkout request returned HTTP 503 shortly after a connection pool exhaustion log.",
    "impact": "At least one staging checkout request failed. The overall failure rate is unknown.",
    "evidence": [
      {
        "id": "EVID-001",
        "observation": "The pool exhaustion log preceded the HTTP 503 by four seconds.",
        "source_references": [
          {
            "source_id": "LOG-001",
            "excerpt": "12:04:11 database connection pool exhausted"
          },
          {
            "source_id": "LOG-002",
            "excerpt": "12:04:15 POST /checkout returned 503"
          }
        ]
      }
    ],
    "hypotheses": [
      {
        "id": "HYP-001",
        "statement": "Connection pool exhaustion may have contributed to checkout failures.",
        "rationale": "The timing makes pool exhaustion a plausible contributor.",
        "supporting_evidence_ids": ["EVID-001"],
        "contradicting_evidence_ids": [],
        "missing_evidence": ["Connection pool utilization and checkout error rates around the deployment."],
        "confidence": "low",
        "confidence_rationale": "The sequence supports a possible contribution, with no utilization metrics to establish causality."
      }
    ],
    "proposed_actions": [
      {
        "id": "ACT-001",
        "description": "Review connection pool metrics around the incident.",
        "hypothesis_ids": ["HYP-001"],
        "rationale": "Metrics can show whether pool saturation persisted during checkout failures.",
        "expected_outcome": "Determine whether saturation coincided with elevated checkout errors.",
        "risks": [],
        "preconditions": ["Read access to staging metrics."],
        "verification_steps": ["Compare pool utilization and HTTP 503 rates over the same time window."],
        "action_type": "investigation",
        "priority": "immediate",
        "priority_rationale": "Review pool utilization during triage to inform stabilization decisions.",
        "inaction_risks": ["If saturation persists, its contribution to checkout errors may go undetected."],
        "missing_context": ["Connection pool utilization during the incident."],
        "execution_mode": "read_only",
        "reversibility": "not_applicable",
        "rollback_steps": [],
        "estimated_effort": "low",
        "effort_rationale": "The review uses existing monitoring data and requires read access."
      }
    ],
    "limitations": ["The input contains two log entries and no aggregate metrics."],
    "security_findings": []
  },
  "evidence_sources": [
    {
      "id": "LOG-001",
      "source_type": "log",
      "content": "12:04:11 database connection pool exhausted"
    },
    {
      "id": "LOG-002",
      "source_type": "log",
      "content": "12:04:15 POST /checkout returned 503"
    }
  ]
}
```

## Evaluation

The [evaluation guide](evaluations/README.md) describes the five synthetic incidents, historical baselines, and local run format.

| Method | What it measures |
|---|---|
| Manual investigation quality | Reviewers score evidence grounding, root cause reasoning, severity, actionability, uncertainty handling, and operational safety from 0 to 5 each. The maximum is 30 per case and 150 across five cases. |
| Deterministic checks | The runner checks HTTP success, schema validity, request identity, original source preservation, and investigation integrity. It counts passes, failures, and skipped checks separately. |

A response can pass all five checks while offering a weak explanation or an impractical action. For example, E11 received **139/150** in a single non-blinded, AI-assisted review. A separate E12 run passed **25/25 deterministic checks** across five cases and has no manual score.

With the API running, the following command sends one request per case, sequentially. The runner stores local artifacts under the Git-ignored `evaluations/runs/`. It returns 0 if all checks pass, 1 for failed or skipped checks, and 2 for invalid arguments.

```sh
uv run --locked python -m evaluations.runner --help
uv run --locked python -m evaluations.runner
```

## Evaluation dashboard

The [dashboard at kaipso.com](https://kaipso.com/) displays historical epic and release summaries from a static export. It shows manual scores, HTTP success, latency, and token usage where recorded. It reads reviewed baseline metadata without contacting the incident API. The generated JSON is ignored by Git.

With Node.js 24 and pnpm 12.31.0 installed, run from the repository root after Python setup.

```sh
uv run --locked python evaluations/export_dashboard.py --tracked-only
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

See the [frontend guide](frontend/README.md) for local preview and [GitHub Pages setup](frontend/README.md#github-pages-deployment). The deployment workflow targets the custom domain and publishes only the verified static build.

## Limitations and security

- **Engineering preview.** Use synthetic or redacted data. The API has no application-level authentication or rate limiting. The OpenAI adapter sends incident data with `store=False`. Review provider data handling before using operational data.
- **Pattern-based blocking.** The service checks selected private-key markers, Bearer authorization headers, and recognized credential assignments. It blocks matches without automatic redaction. Placeholders can trigger false positives and unrecognized formats can escape detection. Input or prompt matches return HTTP 422 `SENSITIVE_DATA_DETECTED`. Blocked or invalid model output returns HTTP 502 `LLM_INVALID_RESPONSE`.
- **Semantic review.** Exact quotations and valid references do not establish causality. Confidence and effort are qualitative. Security findings are advisory and cannot establish protection against attacks.
- **Time and context.** The timeline lacks dates and time zones. It cannot resolve chronology across midnight. OpenAI is the only implemented provider. The service has no application-level retries, fallback, or provider routing.
- **Evaluation scope.** Single runs on synthetic scenarios leave variability unmeasured. Local checkout metadata cannot identify a remote server build. The runner does not measure inference cost, and filesystem writes are non-atomic.

## Development

The Python suite mocks external SDK and HTTP interactions. CI runs pytest on Python 3.12.

```sh
uv run --locked pytest
uv run --locked ruff check .
uv run --locked ruff format --check .
```

For frontend checks, generate the dashboard data first and run `pnpm lint` and `pnpm build` inside `frontend/`.

## Roadmap

The next milestone, **v0.3.0 Public MVP**, focuses on a self-hosted incident workflow. Engineers will be able to revisit persistent incidents, append evidence, compare investigation runs, record action outcomes, and verify recovery before manual closure. One read-only observability integration is planned.

The [roadmap](ROADMAP.md) explains the milestone's success criteria and longer-term research. The [manifesto](MANIFESTO.md) sets out the engineering principles behind KAIPSO.

## In Memory of Kai

KAIPSO is named after Kai, my beloved dog, loyal companion, and best friend.

He was strong, brave, and protective, but behind that strength was a gentle and incredibly loyal soul.

The project's logo is based on his silhouette.

His name lives on through something I hope will help engineers understand complex systems, investigate failures, and make safer decisions.

Built in his memory. 🐾

## License

[Apache License 2.0](LICENSE).

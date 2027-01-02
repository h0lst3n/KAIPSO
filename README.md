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

The latest release, [**v0.2.1 Public Presence Update**](https://github.com/h0lst3n/KAIPSO/releases/tag/v0.2.1), adds a static [Engineering Blog](frontend/README.md#engineering-blog) and [Privacy Policy](frontend/content/privacy.md) to the website build. The owner has approved the policy and social previews. Production analytics is off by default and requires explicit consent.

[Quick start](#quick-start) · [PostgreSQL](#postgresql-setup) · [Architecture](#architecture) · [Example](#synthetic-incident-example) · [Evaluation](#evaluation) · [Dashboard](#evaluation-dashboard) · [Limitations](#limitations-and-security) · [Tests](#development) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Manifesto](MANIFESTO.md)

## Quick start

Install [uv](https://docs.astral.sh/uv/getting-started/installation/) and run these commands from a new checkout.

```sh
git clone https://github.com/h0lst3n/KAIPSO
cd KAIPSO
uv python install 3.12
uv sync --locked --python 3.12
(umask 077 && cp -n .env.example .env)
```

Replace the placeholder for `OPENAI_API_KEY` in the repository root’s `.env` file before starting the API. Environment variables override values in that file. A missing or blank key prevents startup. Keep credentials out of Git. The tests and the local dashboard can run without a key.

```sh
uv run --locked uvicorn engineering_ops_agent.main:app --reload
```

Open [API docs](http://127.0.0.1:8000/docs) or check [application health](http://127.0.0.1:8000/health). If port 8000 is in use, append `--port 8001` to the Uvicorn command and use that port in the local URLs. `GET /health` reports status, version, and environment without testing provider connectivity. `POST /api/v1/incidents/analyze` sends incident data to the configured model and may incur charges.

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

## PostgreSQL setup

The development branch includes optional PostgreSQL 17 infrastructure for v0.3.0. The API still processes each investigation in memory. It accepts `DATABASE_URL` but does not open a database connection. The API, health check, and current tests run without PostgreSQL.

### Local development and testing

Install Docker with Compose v2 or later. Run the commands from the repository root. Each service binds to loopback and stores its data in a separate named volume.

| Environment | Compose file | Host port | Database | Administrator | Application role | Volume key |
|---|---|---:|---|---|---|---|
| Development | [compose.yaml](compose.yaml) | 5432 | `kaipso` | `kaipso_admin` | `kaipso_app` | `postgres_data` |
| Testing | [compose.test.yaml](compose.test.yaml) | 5433 | `kaipso_test` | `kaipso_test_admin` | `kaipso_test_app` | `postgres_test_data` |

Development uses the checkout directory name as its default Compose project. Testing uses `kaipso-test`. Keep the same project names across restarts. The actual volume names include the project prefix.

For a fresh installation, generate independent administrator passwords in `.env.postgres`. This command creates the file with owner-only permissions and refuses to overwrite an existing file.

```sh
uv run --locked python - <<'PY'
import os
import secrets

with os.fdopen(os.open(".env.postgres", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
    for name in ("KAIPSO_DEV_DB_PASSWORD", "KAIPSO_TEST_DB_PASSWORD"):
        file.write(f"{name}={secrets.token_hex(32)}\n")
PY
```

Keep `.env` and `.env.postgres` private and outside Git. The application reads `.env`, while Compose reads `.env.postgres` through the explicit flag below. Shell variables take precedence. Avoid printing the resolved Compose configuration because it contains administrator passwords.

```sh
docker compose --env-file .env.postgres -f compose.yaml up -d --wait
docker compose --env-file .env.postgres -f compose.test.yaml up -d --wait
```

The healthchecks use `pg_isready` to check readiness. A healthy service can accept connections, but that check does not verify passwords. The image initializes the administrator and database only when the data directory is empty. Editing `.env.postgres` later does not rotate existing passwords.

### Create application roles

On each fresh database, connect as its administrator using the container's local socket. Generate a different random password for each application role in a password manager. Enter it twice at the hidden `\password` prompts. Run each role creation once.

```sh
docker compose --env-file .env.postgres -f compose.yaml exec postgres psql -X -U kaipso_admin -d kaipso
```

```sql
CREATE ROLE kaipso_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
\password kaipso_app
\q
```

```sh
docker compose --env-file .env.postgres -f compose.test.yaml exec postgres psql -X -U kaipso_test_admin -d kaipso_test
```

```sql
CREATE ROLE kaipso_test_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
\password kaipso_test_app
\q
```

The roles inherit PostgreSQL's default `PUBLIC` privileges, including temporary tables and access to other databases that allow public connections. They cannot create roles or tables in the default `public` schema. No application tables or migrations exist yet.

To check password authentication, use a host installation of `psql` and the published ports. The image trusts local connections inside the container, including its own loopback interface.

```sh
psql -X -h 127.0.0.1 -p 5432 -U kaipso_app -d kaipso -W -c 'SELECT current_user, current_database();'
psql -X -h 127.0.0.1 -p 5433 -U kaipso_test_app -d kaipso_test -W -c 'SELECT current_user, current_database();'
```

### Shutdown and external PostgreSQL

Stop and remove the containers while retaining both named volumes. Use the same startup commands to reopen them.

```sh
docker compose --env-file .env.postgres -f compose.test.yaml down
docker compose --env-file .env.postgres -f compose.yaml down
```

For an external server, skip Compose and set `DATABASE_URL` in the process environment or the root `.env` file. Use a restricted role and percent-encode reserved characters in credentials. For example, use `postgresql://kaipso_app:REPLACE_WITH_APP_PASSWORD@db.example.org:5432/kaipso?sslmode=verify-full` with the server's trusted CA configured. The setting is an optional `SecretStr` and masks its value in logs and JSON serialization. Omit it to keep the default `None`. KAIPSO currently performs no URL validation or connectivity checks.

## Architecture

The current source tree organizes the backend as a modular monolith. One FastAPI application handles each investigation in a single request. The package layout below reflects the refactoring since v0.2.1.

### Package structure

| Layer | Responsibility | Source |
|---|---|---|
| Presentation | Defines the incident endpoint and resolves request dependencies. The application entry point registers the health route and translates errors into HTTP responses. | [API routes](src/engineering_ops_agent/presentation/api/incidents.py) · [Dependencies](src/engineering_ops_agent/presentation/api/dependencies.py) · [Entry point](src/engineering_ops_agent/main.py) |
| Bootstrap | Loads settings, initializes the OpenAI client and provider at startup, and closes the client at shutdown or after provider initialization fails. | [Configuration](src/engineering_ops_agent/bootstrap/config.py) · [Lifespan](src/engineering_ops_agent/bootstrap/lifespan.py) |
| Investigation | Coordinates analysis, builds prompts, and applies deterministic rules for evidence, chronology, and investigation integrity. | [Application service](src/engineering_ops_agent/modules/investigations/application/incident_service.py) · [Prompts](src/engineering_ops_agent/modules/investigations/application/prompts/) · [Domain](src/engineering_ops_agent/modules/investigations/domain/) |
| Infrastructure | Adapts the shared generation contract to the OpenAI Responses API and translates SDK errors. | [OpenAI provider](src/engineering_ops_agent/infrastructure/llm/providers/openai_provider.py) |
| Shared | Defines the LLM protocol, request and response models, provider-independent errors, and sensitive-data checks. | [LLM contracts](src/engineering_ops_agent/shared/llm/) · [DLP checks](src/engineering_ops_agent/shared/security/dlp.py) |

The [backend package](src/engineering_ops_agent/) also contains the [Pydantic models](src/engineering_ops_agent/schemas.py), [reusable field constraints](src/engineering_ops_agent/constrained_types.py), and [sensitive-data exception](src/engineering_ops_agent/exceptions.py). The [evaluation runner](evaluations/runner/), [dashboard](frontend/), and [regression tests](tests/) live outside the backend package.

### Application factory and dependency injection

`create_app(settings)` creates a FastAPI instance, stores its settings in `app.state`, and registers routes and exception handlers. With no argument, it uses cached default settings. Uvicorn imports the default instance as `engineering_ops_agent.main:app`. Tests can create separate applications with different settings.

Each application lifespan owns one SDK client and one provider. For an analysis request, FastAPI uses `Depends(get_incident_service)` to retrieve the settings and provider from the requesting application and construct `IncidentService`. The service accepts both dependencies directly, so it can also run outside FastAPI.

The [LLMProvider protocol](src/engineering_ops_agent/shared/llm/protocols.py) defines one asynchronous operation, `generate(request: LLMRequest) -> LLMResponse`. The investigation service calls this interface. Bootstrap selects the OpenAI adapter, and tests can supply a mock with the same interface.

### Investigation flow

1. **Request and evidence.** FastAPI validates the request. The service scans the input for sensitive patterns and [assigns each log an ID](src/engineering_ops_agent/modules/investigations/domain/evidence.py) starting at `LOG-001` for that request. It preserves the original content and order.
2. **Prompt construction.** The [timeline](src/engineering_ops_agent/modules/investigations/domain/timeline.py) sorts leading `HH:MM:SS` times, keeps ties in input order, and places untimed entries last. The [prompt builder](src/engineering_ops_agent/modules/investigations/application/prompts/prompt.py) serializes sources and timeline entries as separate JSON arrays and reads [system instructions](src/engineering_ops_agent/modules/investigations/application/prompts/agent.md). The service checks each prompt independently before sending it.
3. **Generation.** The service supplies the `InvestigationResult` JSON Schema and token budget. The adapter requests strict structured output and checks for refusals, incomplete responses, and empty text.
4. **Validation.** The service scans raw output and parses `InvestigationResult`. The [validator](src/engineering_ops_agent/modules/investigations/domain/validator.py) checks IDs, references, verbatim excerpts, evidence polarity, confidence consistency, action safety, and security finding references. The service scans the final decoded response recursively before delivery.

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
- **Incident state.** Each request starts a new investigation. Source IDs are scoped to that request. Persistent incidents, investigation history, and action outcomes are planned for v0.3.0.
- **Architecture.** The domain rules run independently of FastAPI and the SDK. The application service still depends on the full bootstrap `Settings` object, and the OpenAI adapter imports `ReasoningEffort` from bootstrap. HTTP, investigation, and structured LLM output share Pydantic models, so model changes can affect multiple contracts. The service reads the system prompt from disk on each analysis.
- **Evaluation scope.** Single runs on synthetic scenarios leave variability unmeasured. Local checkout metadata cannot identify a remote server build. The runner does not measure inference cost, and filesystem writes are non-atomic.

## Development

The Python suite mocks external SDK and HTTP interactions. CI runs pytest on Python 3.12.

```sh
uv run --locked pytest
uv run --locked ruff check .
uv run --locked ruff format --check .
```

For frontend checks, generate the dashboard data first and run `pnpm lint` and `pnpm build` inside `frontend/`.

### CLI and packaging limitations

Start the API with Uvicorn as shown in [Quick start](#quick-start). The [installed console command](pyproject.toml) `engineering-ops-agent` currently [prints a greeting](src/engineering_ops_agent/__init__.py) even with `--help`. A usable application CLI remains technical debt.

The evaluation CLI runs from a repository checkout with development dependencies. The wheel includes the backend and system prompt. For a standalone wheel installation, configure the API through environment variables because the default `.env` path is derived from the installed package location.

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

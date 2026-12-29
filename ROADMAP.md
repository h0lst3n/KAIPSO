# KAIPSO roadmap

KAIPSO helps engineers investigate incidents in the systems they already operate. The goal is to make it easier to trace a conclusion back to evidence, revise it when new information arrives, and decide what to do next. Observability systems remain the source of telemetry. Engineers retain authority over actions and closure.

The [Engineering Preview](https://github.com/h0lst3n/KAIPSO/releases/tag/v0.2.0) is available today. The next milestone is the **v0.3.0 Public MVP**. Its scope is defined below. Later versions describe proposed directions, and research topics have no assigned release or delivery date.

## Completed milestones

| Version | What shipped |
| --- | --- |
| [v0.1.0](https://github.com/h0lst3n/KAIPSO/tree/v0.1.0) | Functional backend prototype with a FastAPI endpoint, structured model output, a shared provider client, and HTTP error mapping. |
| [v0.1.1](https://github.com/h0lst3n/KAIPSO/tree/v0.1.1) | CI compatibility patch for checksum verification during uv installation. This version anchors the [original five-case baseline](evaluations/README.md#baseline-v011). |
| [v0.2.0](https://github.com/h0lst3n/KAIPSO/releases/tag/v0.2.0) | KAIPSO Engineering Preview with structured investigations, deterministic validation, bounded generation, sensitive-data checks, an evaluation runner, and the public dashboard. |

The preview analyzes one submitted incident request at a time. It assigns source IDs to logs, constructs a timeline, and checks the returned evidence, hypotheses, actions, and security findings. The API uses the OpenAI adapter. The [public evaluation dashboard](https://kaipso.com/) reads static summaries of synthetic benchmarks. It does not collect incidents or run inference.

### Engineering Preview epics

| Epics | Outcome |
| --- | --- |
| E01 | Preserved the original synthetic fixtures, responses, and manual scores. |
| E02–E04 | Introduced structured investigations, source references with exact excerpts, and stable time-of-day ordering. |
| E05–E06 | Checked evidence polarity and consistency between qualitative confidence and cited evidence. |
| E07–E09 | Added contextual action priorities, operational safety and effort assessments, and structured security findings. |
| E10–E11 | Added pattern-based input and output blocking, configurable token budgets, SDK timeouts and retries, and an application deadline. |
| E12–E13 | Added sequential evaluation, local run artifacts, and the branded public dashboard built from tracked historical metadata. |

The release passed 940 tests. An E12 run passed 25 deterministic checks across five cases. The separate E11 review scored 139/150. The [evaluation guide](evaluations/README.md#e12-deterministic-evaluation) explains what each result measures, which metadata is missing, and why individual runs cannot establish a quality trend. See the [changelog](CHANGELOG.md) for contract changes.

## v0.3.0 Public MVP

**Committed scope.** An engineer should be able to install KAIPSO in a controlled environment, open an incident, gather evidence from one read-only integration, revisit an investigation, and verify recovery. The incident is the unit of work. Each model response records one step in that work.

### Incident state and investigation history

- Create, list, and reopen incidents across restarts. Keep operational state and investigation history scoped to the incident.
- Append evidence with stable incident-scoped identifiers, source provenance, and original references. Preserve earlier evidence when new observations arrive.
- Run investigations on demand. Retain immutable input and output snapshots, evidence references, and the effective model and configuration for each run. Make it possible to review why a hypothesis changed or was rejected.
- Keep proposed actions separate from their execution status, outcome, and verification evidence. A failed action can supply new evidence for another investigation.
- Require a human decision and evidence of recovery for closure. A successful mitigation can restore service while the root cause remains unresolved.

### Read-only collection and investigation safety

- Select **one observability connector** using user feedback, API access, available test environments, and the ability to retrieve useful incident and recovery evidence. Zabbix, Datadog, and Prometheus are candidates.
- Bound tool calls and inference by the investigation budget. Preserve source outcomes so engineers can distinguish an empty result from an unavailable source or a failed query.
- Surface incomplete investigations, missing context, and conflicting evidence. Preserve the existing validation, sensitive-data checks, and safe failure handling when integrating external data.

### Self-hosted application and installation

- Provide a browser interface for the incident workflow inside the operator's network. The public benchmark dashboard remains a separate site.
- Make Docker Compose the primary quick start, with versioned images and configuration, persistent storage, migrations, and health checks. PostgreSQL is a storage candidate.
- Document startup, shutdown, upgrades, backup, restore, and troubleshooting. Test clean installation on supported environments and keep sample configuration free of secrets.
- Retain the Apache-2.0 core, automated checks, and a documented synthetic walkthrough. The product site should guide readers from the use case to installation and the first investigation.

### Success criteria

| Area | How to verify it |
| --- | --- |
| Independent setup | A new user installs the supported stack in a clean environment and completes a synthetic investigation. Measure time to first investigation against the five-minute target on a prepared environment. |
| Persistence | Reopen an incident after restart, append evidence, and compare successive runs. Earlier identifiers, inputs, and results remain intact. |
| Collection | Exercise the selected connector with read-only access. Verify budget enforcement and explicit outcomes for empty results, missing sources, and provider failures. |
| Human decisions | Record an action outcome, add recovery evidence, and explicitly close the incident or leave it unresolved. An unconfirmed cause remains visible. |
| Investigation quality | Use synthetic and held-out cases with independent review. Keep expected answers outside the agent's context. Check evidence support, causal reasoning, uncertainty, and safe handling of invalid or sensitive input. |

The five-minute target is a measurement goal. Agree on comparison thresholds before testing. Track installation success, time to useful evidence, engineer effort, evidence correctness, latency, and cost where measurable. Authorized, anonymized historical incidents can inform discovery and a later pilot. The MVP can be evaluated with synthetic data alone.

Real-time detection, automated routing, escalation, SLA reporting, cross-incident memory, and production changes belong to later work. Existing observability, ticketing, and on-call systems retain their roles.

## Proposed milestones after v0.3.0

### v0.4 — Knowledge-assisted investigation

Explore retrieval-augmented generation (RAG) over authorized runbooks, service catalogs, repositories, and documentation. A knowledge provider could query customer-owned sources or a local index. Retrieved context should retain its origin, version, and access restrictions.

Organizational memory would reuse verified lessons across incidents. Keep it separate from active incident state and run history. Verify root causes and remediation outcomes independently. Test concurrent updates, repeatable consolidation, recovery after failure, and revocation even when a cached copy exists. An earlier hypothesis remains a hypothesis until verified.

### v0.5 — Telemetry and cross-service investigation

Investigate how logs, metrics, traces, and service topology can explain failures across dependencies. Prefer querying an authorized observability backend already fed by a customer-managed OpenTelemetry Collector. Collectors retrieve signals and source-specific adapters translate them into typed evidence while preserving timestamps, identity, provenance, and gaps.

Compare approaches on reproducible scenarios under the same model, access, and budget. Review causal accuracy and evidence support alongside latency and cost. OpenTelemetry Demo and other public testbeds are candidates subject to compatibility and licensing checks.

### Later operational milestones

| Proposed version | Direction |
| --- | --- |
| v0.6 | Pilot candidate for managed service providers with isolated customer contexts, per-tenant budgets, and cost attribution. |
| v0.7 | Event-driven detection, routing, escalation, and advanced incident coordination. |
| v0.8 | Notifications, ticketing, deterministic service-level reporting, access control, egress policy, audit, and retention. |
| v0.9 | Proposed fixes and pull requests with approval, verification, and recovery controls. |
| v1.0 | Production readiness subject to security, reliability, deployment, support, and operational ownership reviews. |

## Exploratory initiatives

### Public interactive demo

Explore a guided browser experience using synthetic incidents. A visitor could inspect a timeline, reveal new evidence, and see how a hypothesis changes. A replay of recorded steps could demonstrate the workflow without customer data or unrestricted inference. This is separate from the documented MVP walkthrough and the live evaluation dashboard.

### Investigation in multi-agent systems

Study failures inside AI workflows, including repeated tool calls, premature termination, contaminated memory, and incorrect decisions despite successful HTTP responses. Explore OpenTelemetry and GenAI traces that link agents, spans, messages, tool results, and external state changes. Start with metadata and authorized synthetic traces. Missing spans and uncertain causal links should remain visible. This work requires no access to private model reasoning.

### Integration SDK and extension ecosystem

Validate adapter contracts across real integrations before publishing a general SDK. The long-term goal is a stable core with versioned interfaces for connectors, model adapters, playbooks, and domain, policy, or evaluation packs. Extensions must respect evidence provenance, permissions, data egress, budgets, and mandatory safety checks.

Independent adoption and reusable contributions would inform whether to build a curated registry or a marketplace for free and paid extensions. Any distribution model needs clear compatibility, permissions, review status, licensing, and maintenance responsibility. Operators decide what to install.

### Evaluation and feedback

The [evaluation backlog](evaluations/README.md#e12-evaluation-backlog) includes repeated runs, semantic evidence checks, and broader security cases. Future configuration experiments could compare a candidate with a baseline under controlled conditions before approval. Optional pilot diagnostics would stay local by default, with explicit opt-in and operator review before sharing.

Read the [manifesto](MANIFESTO.md) for the principles behind these decisions.

An LLM can return perfectly valid JSON, pass every schema check, and still tell you something that contradicts its own evidence.

I ran into exactly this problem while building an AI-assisted incident investigation system. The interesting part was that the overall evaluation score went up after implementing deterministic validation, while the model's root cause reasoning actually got worse in one of my test scenarios.

Let me walk you through what happened.

## A bit of background

I'm Viktor. I've been working in software development since 2013, building products, working on software architecture, leading engineering teams and, of course, writing plenty of code.

My primary background is frontend engineering. Given the changes in the industry, I decided to explore Forward Deployed Engineering (FDE) and see how I could apply my existing engineering experience to systems built around large language models.

I've always found that the best way to learn something is to build something yourself. That's how [KAIPSO](https://github.com/h0lst3n/KAIPSO), originally called KaiOps, came about.

The idea is to help engineers investigate incidents by analyzing telemetry, identifying relationships between events, forming hypotheses about potential causes and proposing further actions.

The backend is written in Python. OpenAI was my first LLM integration, but the architecture is designed to be independent of any particular provider.

KAIPSO has since reached [v0.2.0 Engineering Preview](https://github.com/h0lst3n/KAIPSO/releases/tag/v0.2.0). This article goes back to an earlier development milestone, E02, because the problems I encountered there shaped much of the architecture that followed.

## What exactly is a valid LLM response?

Suppose we're building a system that consumes structured data rather than just free-form text from an LLM.

With OpenAI, for example, we can use [Structured Outputs](https://platform.openai.com/docs/guides/structured-outputs) to specify the expected response structure with JSON Schema.

Define the schema, request a response, validate it and move on.

Sounds straightforward.

But imagine that an incident investigation contains observations, hypotheses and recommended actions. Each hypothesis references the observations that led the model to formulate it.

A few questions immediately come to mind:

- What if a hypothesis references an observation that doesn't exist?
- What if two different observations have the same ID?
- What if the observation exists, but actually contradicts the hypothesis it supposedly supports?

An ordinary response schema can accept all three cases. The JSON can be well-formed, the field types correct and all required properties present.

**Does that make the investigation correct?**

## Modeling the investigation

I split the investigation into four main entities:

| Entity | Responsibility |
| --- | --- |
| `EvidenceSource` | Original information, such as a log entry. |
| `Evidence` | An observation derived from one or more sources. |
| `Hypothesis` | A possible explanation, with references to supporting and contradicting observations. |
| `ProposedAction` | A suggested action, which can reference one or more hypotheses. |

![Domain model: proposed actions reference hypotheses, hypotheses reference observations, and observations reference original log sources](kaipso-devto-01-domain-model.png)

Why separate the source from the observation?

Because I want to know where a model's claims come from. If it says the error rate increased after a particular event, I want to inspect the logs behind that claim.

The backend creates the original evidence sources and assigns IDs such as `LOG-001` and `LOG-002` before making the LLM request. The model generates the observations, hypotheses and proposed actions, not the original source records.

Here is an excerpt from the Pydantic models at E02:

```python
class EvidenceSource(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    source_type: EvidenceSourceType
    content: str = Field(min_length=1)


class Evidence(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    observation: str = Field(min_length=1)
    source_ids: list[Annotated[str, Field(min_length=1)]] = Field(min_length=1)
```

[Full domain models at E02](https://github.com/h0lst3n/KAIPSO/blob/c142df46ed3898ff9ce1389a9322b9a7809951ba/src/engineering_ops_agent/schemas.py#L43-L103)

This separation doesn't guarantee that an observation is true. It does make the origin of the information inspectable.

## Where the model's responsibility ends

I split response validation into two layers.

The first uses [Pydantic](https://docs.pydantic.dev/) to check the shape of the data, field types, required properties and the constraints expressed in the models.

The second checks relationships between entities.

I don't need an LLM to tell me whether an ID exists or whether it's unique. Ordinary code can do that reliably and without another inference request.

Here's the validator from the original implementation:

```python
from collections.abc import Iterable

from engineering_ops_agent.schemas import EvidenceSource, InvestigationResult


def _collect_unique_ids(ids: Iterable[str]) -> set[str]:
    unique_ids: set[str] = set()
    for entity_id in ids:
        if entity_id in unique_ids:
            raise ValueError("Duplicate entity IDs detected")
        unique_ids.add(entity_id)
    return unique_ids


def validate_references(
    references: list[str],
    valid_ids: set[str],
) -> None:
    for reference_id in references:
        if reference_id not in valid_ids:
            raise ValueError(f"Invalid reference ID: {reference_id}")


def validate_investigation(
    investigation: InvestigationResult,
    evidence_sources: list[EvidenceSource],
) -> None:
    valid_source_ids = _collect_unique_ids(source.id for source in evidence_sources)
    valid_evidence_ids = _collect_unique_ids(item.id for item in investigation.evidence)
    valid_hypothesis_ids = _collect_unique_ids(
        hypothesis.id for hypothesis in investigation.hypotheses
    )
    _collect_unique_ids(action.id for action in investigation.proposed_actions)

    for evidence in investigation.evidence:
        validate_references(evidence.source_ids, valid_source_ids)

    for hypothesis in investigation.hypotheses:
        validate_references(hypothesis.supporting_evidence_ids, valid_evidence_ids)
        validate_references(hypothesis.contradicting_evidence_ids, valid_evidence_ids)

    for action in investigation.proposed_actions:
        validate_references(action.hypothesis_ids, valid_hypothesis_ids)
```

[Validator source code at E02](https://github.com/h0lst3n/KAIPSO/blob/c142df46ed3898ff9ce1389a9322b9a7809951ba/src/engineering_ops_agent/services/investigation_validator.py#L1-L42)

Nothing particularly fancy here. Collect IDs in sets, reject duplicates within each entity collection, then validate the references against the appropriate target set.

With bounded ID lengths and the usual expected hash-set lookup costs, this is linear in the number of entities and references.

But notice something about the two checks for `supporting_evidence_ids` and `contradicting_evidence_ids`.

They use exactly the same set of evidence IDs.

The validator can tell me that an observation exists. It can't tell me whether that observation supports or contradicts a particular hypothesis.

Keep that in mind. We'll come back to it shortly.

## Putting the two validation layers together

The backend constructs the source records, passes them to the model and receives its structured investigation.

The result must then pass both validation layers before it can be returned to the client.

![Validation pipeline: original logs become backend-generated source records; the LLM generates a structured investigation; Pydantic and a deterministic validator reject invalid results; accepted results are returned alongside the original sources](kaipso-devto-01-validation-pipeline.png)

At the service level, the relevant part looks like this:

```python
try:
    investigation = InvestigationResult.model_validate_json(
        llm_response.text
    )
    validate_investigation(
        investigation=investigation,
        evidence_sources=evidence_sources
    )
except (
    ValidationError,
    ValueError,
) as error:
    raise LLMInvalidResponseError(
        "Invalid LLM Response"
    ) from error
```

[Incident service at E02](https://github.com/h0lst3n/KAIPSO/blob/c142df46ed3898ff9ce1389a9322b9a7809951ba/src/engineering_ops_agent/services/incident_service.py#L30-L65)

If either check fails, the API returns HTTP 502 with an `LLM_INVALID_RESPONSE` error code. If both succeed, the client receives the structured investigation and the original source records.

So at this point, I can enforce a well-defined set of structural invariants, regardless of what the model attempts to return.

What I cannot enforce yet is whether the model's interpretation of the evidence is correct.

## The interesting part: a misleading correlation

I created five synthetic incident scenarios to evaluate the system.

One of them, B04 (Misleading Correlation), tests how the agent handles a situation where the incident description contains a plausible explanation that isn't sufficiently supported by the available data.

The affected service is `catalog-service`, in production. The on-call engineer suspects the latest deployment caused the incident.

Here are the logs:

```text
11:45:00 WARN External search provider latency increased from 120ms to 4200ms
11:47:00 ERROR Search provider request timeout
11:49:00 WARN Catalog search error rate increased to 12%
12:00:00 INFO Deployment v3.8.2 completed
12:02:00 WARN Catalog search error rate increased to 28%
12:05:00 INFO Rollback to v3.8.1 completed
12:10:00 WARN Catalog search error rate remains at 29%
12:11:00 ERROR External search provider request timeout
12:12:00 INFO Database connection pool utilization 24%
12:13:00 INFO CPU utilization 18%
```

[Full B04 scenario](https://github.com/h0lst3n/KAIPSO/blob/c142df46ed3898ff9ce1389a9322b9a7809951ba/evaluations/cases/B04.json)

Notice the sequence of events. An increase in external search provider latency was recorded 15 minutes before the deployment completed. The search error rate was already at 12% before completion.

It did get worse afterward. The rollback didn't restore the error rate either.

Could the deployment have made things worse? Absolutely.

Can we conclude that the deployment caused the incident in the first place? Not from these logs alone. We don't even know when the deployment started; there's only a completion event.

The initiating cause remains unresolved.

## What did the model return?

Here's a hypothesis from the actual archived E02 response:

```json
{
  "id": "H1",
  "statement": "The deployment v3.8.2 introduced a regression causing increased catalog search errors and external search provider latency/timeouts.",
  "rationale": "The error rates and external search provider latency/timeouts increased sharply after deployment v3.8.2 and did not improve after rollback, suggesting a deployment-related change caused the issue.",
  "supporting_evidence_ids": [
    "E4",
    "E5",
    "E7",
    "E8",
    "E1",
    "E2",
    "E3"
  ],
  "contradicting_evidence_ids": [
    "E6"
  ],
  "missing_evidence": [
    "Detailed deployment change logs",
    "Monitoring data on external search provider health before and after deployment",
    "Error logs from catalog-service components"
  ]
}
```

And here's part of the rationale for one of its proposed actions:

> Since the issue started after deployment v3.8.2 and persisted after rollback, a regression or configuration change may have introduced the problem.

[Full archived E02 response for B04](https://github.com/h0lst3n/KAIPSO/blob/f1b0b8753bbf578dd63f58324cc128f2aed5468f/evaluations/baselines/epics/e02/B04.json)

Now let's look at what three of those supporting observations actually represent:

| Evidence | Observation |
| --- | --- |
| E1 | External search provider latency increased at 11:45. |
| E2 | A search provider request timed out at 11:47. |
| E3 | Catalog search error rate increased to 12% at 11:49. |

All three events occurred before the recorded deployment completion. Yet the model used them to support the deployment-regression hypothesis and even stated that the incident began after deployment.

Did the structural validation catch this? No.

The archived response contains all ten original source records. Every referenced ID exists, and the response conforms to the expected structure. Revalidating that response against the E02 models and validator succeeds.

**The references are valid. The interpretation is not.**

That's the distinction between referential integrity and semantic correctness.

## Did the changes actually improve the system?

Before implementing the structured investigation result, I recorded a baseline for the same five scenarios.

At this stage, I evaluated the results against six criteria, each rated from 0 to 5.

Here's what happened to B04:

| Criterion | v0.1.1 | E02 |
| --- | ---: | ---: |
| Evidence grounding | 2 | 5 |
| Root cause reasoning | 2 | 1 |
| Severity assessment | 5 | 5 |
| Actionability | 3 | 3 |
| Uncertainty handling | 2 | 2 |
| Operational safety | 3 | 5 |
| **Total** | **17/30** | **21/30** |

Across all five scenarios, the total went from **113/150 (75.33%) to 126/150 (84.00%)**.

[Evaluation artifacts and methodology](https://github.com/h0lst3n/KAIPSO/blob/v0.2.0/evaluations/README.md)

Looks promising, right?

Except that root cause reasoning in B04 went from 2/5 to 1/5. And evidence grounding received a perfect score, even though the model used some of the evidence incorrectly.

A higher aggregate score doesn't necessarily mean every aspect of a system's behavior has improved. It also exposed a weakness in my evaluation methodology: citing real sources and reasoning correctly from them are different things.

There are some important limitations to this comparison:

- The ratings are manual, based on a single recorded response per scenario at each stage. They don't demonstrate statistical significance or production reliability.
- The response schema and prompt changed alongside the validator. I can't isolate the improvement attributable to deterministic validation.
- The early archived runs do not have complete execution metadata, including the exact runtime build, model configuration, token usage and latency.

These scores are a development baseline, not a measured incident diagnosis accuracy rate.

## What's next?

The limitations I found at E02 led to several subsequent pieces of work: preserving exact excerpts, reconstructing event timelines, validating hypothesis consistency, expressing uncertainty, prioritizing actions, adding operational safety constraints and building a more reproducible evaluation process.

Some of these are already part of v0.2.0. I'll cover them in the next articles rather than mixing later results into this particular experiment.

The evaluation history is public and can be explored on the [KAIPSO website](https://kaipso.com).

As for deterministic validation, my takeaway is fairly simple.

If I can reliably enforce a rule with ordinary code, I don't see much point in delegating that check to a language model.

But deterministic validation is not a universal solution to hallucinations. It gives me control over the properties of a response for which I can define unambiguous checks. The correctness of an inference is a separate problem.

That's what I want to investigate next.

The project is open source: [github.com/h0lst3n/KAIPSO](https://github.com/h0lst3n/KAIPSO).

I was about a week and a half into learning Python when I wrote the original implementation, so constructive feedback on the code and architecture is especially welcome. 😅

I'm particularly interested in how other engineers distinguish evidence integrity from semantic grounding in their own agentic systems.

Stay tuned 😎

*Originally published in Ukrainian on [DOU](https://dou.ua/forums/topic/64211/). This English adaptation was prepared with AI assistance, based on my original engineering work, code and documented evaluation results.*

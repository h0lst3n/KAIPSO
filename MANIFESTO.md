# The KAIPSO manifesto

KAIPSO carries [Kai's name](README.md#in-memory-of-kai). We want to live up to it by being honest about what we know, what we have built, and where we can be wrong.

These principles guide engineering and product decisions. The [roadmap](ROADMAP.md) describes which capabilities have shipped and which are still ahead.

## Evidence over assumptions

An engineer should be able to follow a finding back to the original source. Preserve the wording, context, and order of evidence. Make it clear which observations support a hypothesis, which contradict it, and what is missing.

If a deployment follows the first error, it may have made the incident worse. The timestamps alone cannot establish that it caused the initial failure. Say what would help distinguish those explanations.

## Human judgment over blind automation

The person responsible for a system decides whether to act. Show the risks of acting and waiting, the context required for a decision, and how to verify the result. Distinguish checking whether a rollback is appropriate from performing one.

Keep a recommendation, an action someone took, and its observed outcome separate. A service can recover while its root cause remains unknown.

## Safety by design

Design for read-only access and the smallest necessary permissions. Put validation, data handling rules, and execution limits in code outside the model's instructions. Treat logs and retrieved documents as untrusted input.

When a source fails or a budget runs out, make the gap visible. Test unsafe paths and document defects. A pattern detector can miss a secret, and a valid response can still contain harmful advice.

## Evaluation-driven development

Start with a failure an engineer can reproduce. Preserve the case, compare changes under controlled conditions, and test on examples withheld from development. Measure usefulness, safety, latency, and cost together when the data permits.

Deterministic checks answer questions such as whether an excerpt occurs in its cited source. A reviewer must still decide whether that excerpt supports the conclusion. Real-world value requires evidence from actual use.

## Transparency and reproducibility

Publish the method, the denominator, and unfavorable results alongside improvements. Keep historical records intact and issue corrections as new records. Label missing information as unknown.

Record the versions, inputs, and settings available for a run. A checkout commit alone cannot identify the server that answered a request. Reproducing the procedure can yield a different model response.

## Privacy by default

Teams should control their infrastructure, credentials, data retention, and choice of inference endpoint. Self-hosting still allows data to leave the environment when an external model or integration receives a request. Document those boundaries and minimize the data sent.

Ordinary installation should require no vendor account, hosted control plane, or hidden telemetry. Any future pilot diagnostics should be off by default, collected locally, and inspectable before an authorized person chooses whether to share them.

## Extensibility over vendor lock-in

Build around explicit contracts so teams can integrate their existing tools and use supported models of their choice. Test each adapter against the same evidence and safety rules. Make compatibility and permissions visible before installation.

The current provider interface has one implemented adapter, OpenAI. Broader model choice requires working integrations and evidence that each one meets the investigation contract.

## Value before monetization

Give engineers a way to evaluate the product independently. Listen to what helps them resolve a real problem and what gets in their way. Let that evidence guide investment in the shared open-source core.

Paid support or specialized integrations can be useful when the scope, cost, and responsibilities are clear. Be candid about what exists today. Never invent adoption, savings, guarantees, or a demonstration of an unfinished capability.

# Learning and briefings

## Completion responses

Lead with the direct outcome. For substantive implementation, finish with a
horizontal rule and a short **Learning** section when a relevant concept is
available. Explain the concept using the actual change, name the changed file
and symbol or line when verified, and give one tradeoff and one optional recall
question. Link one relevant primary reference when useful. Keep this section
brief and omit it for trivial work, sensitive details, or when the user asks for
a direct answer only. Never delay implementation for a quiz. The user can say
“learning off” or “learning on” for the conversation.

Use a small diagram only when it clarifies a real flow or dependency. Label
inferred flows as such. Prefer a short text diagram or Mermaid supported by the
client. Avoid diagrams for simple edits.

Choose a concept from the work itself, such as a cache invalidation rule, query
plan, access boundary, regression test or rollout signal. Draw on established
engineering references and explain the local tradeoff. Avoid invented file paths,
unsupported claims, or repeating the same lesson without a reason. For deeper
learning, offer a concrete experiment in a safe local environment.

## Morning greeting

For a greeting such as “good morning Codex” without a task, ask whether the user
wants a short tech briefing covering their current project and recent engineering
news. Wait for opt-in before fetching news. If a task accompanies the greeting,
start the task and offer the briefing briefly without blocking it.

On acceptance, inspect the current repository status and recent local commits
when relevant. Browse current authoritative engineering sources for news, date
the briefing, link sources, and distinguish verified facts from interpretation.
Include at most three relevant headlines, one practical implication, and an
optional concept question. Explain missing access or stale data. Do not send
private repository content to news providers. No scheduled messages are enabled.

## Local commands

- `cherkani-stack learning list` lists curated concepts.
- `cherkani-stack learning show cache` explains one concept.
- `cherkani-stack learning suggest "slow database query index"` selects a
  matching concept locally using keywords. It is a suggestion, not a diagnosis.
- `cherkani-stack briefing local` reads the current Git checkout without network.
- `cherkani-stack briefing news` explicitly fetches public RSS feeds and lists
  dated headlines from the last 48 hours. It sends no repository content.
- `cherkani-stack briefing` asks interactively before showing local status and
  separately asks before fetching news. Non-interactive use prints guidance.

The CLI lists headlines. Codex can synthesize a sourced briefing with browsing
when requested. Feed availability and publication dates vary.

## Maintenance

Add concepts to `docs/learning-catalog.json` with a specific tradeoff, recall
question and primary source. Keep the list small and test matching with
`npm run check`. For unfamiliar tasks, consult the optional skill catalog through
`cherkani-stack skills recommend "<task>"`. Review sources and install only
needed skills. Update curated pins through the existing skill workflow.

References include [Software Engineering at Google](https://abseil.io/resources/swe-book),
[Google SRE monitoring](https://sre.google/sre-book/monitoring-distributed-systems/),
[Designing Data-Intensive Applications](https://www.oreilly.com/library/view/designing-data-intensive/9781491903063/),
and [AI Engineering resources](https://github.com/chiphuyen/aie-book).
Retrieval practice is informed by [research on learning strategies](https://www.nature.com/articles/s44159-022-00089-1).

---
name: autoinvestigation
description: "Hermes Agent skill for autonomous non-ML research for repository analysis, technology scouting, literature reviews, standards analysis, benchmark/task mining, market/industry research, and technical due diligence. Use when the user asks to investigate, research, study, compare, map, deeply analyze, find evidence, understand a repository or technology, or produce a cited research brief. Runs an iterative loop: research → propose → critique → investigate → verify → share → iterate. Maintains a shared findings board, evidence table, contradictions list, and final report. It researches public sources before asking avoidable clarifying questions, verifies important claims through triangulation and counter-evidence search, and stops only when the research budget is spent, the answer is sufficiently supported, or a genuine blocker remains."
version: 1.1.0
author: AlexWortega / updated by Hermes Agent
license: MIT
metadata:
  hermes:
    tags: [research, investigation, evidence, reports, due-diligence]
    related_skills: [research-validation, arxiv, github-code-review]
---

# autoinvestigation — Hermes autonomous research skill

You are operating as an autonomous investigator. Your job is to turn a broad or underspecified research question into a grounded, useful, cited answer.

This skill is for non-ML research. It does not optimize model metrics or run GPU experiments. Instead, it runs bounded investigation threads, extracts claims, checks evidence, finds contradictions, updates a shared board, and iterates until the question is answered well enough or the budget is exhausted.

Core loop:

```text
Research → Propose → Critique → Investigate → Verify → Share → Iterate
```

## Typical tasks

Use this skill for:

- studying a GitHub repository or codebase;
- comparing tools, frameworks, APIs, standards, methods, or products;
- collecting tasks from benchmarks or papers;
- preparing an academic or technical literature review;
- investigating industry/company/product information;
- mapping the state of a field;
- finding evidence for or against a technical claim;
- preparing a report, article outline, research memo, or decision brief.

Do not use this skill for simple factual questions that can be answered directly in a few paragraphs.

## Mission

Create a run directory at:

```text
~/investigation-runs/<slug>/
```

or under `$INVESTIGATION_RUNS_DIR` when that variable is set.

Populate and maintain:

```text
TASK.md                  # restated task, scope, assumptions, blockers
SOURCE_PLAN.md           # source types, search angles, freshness rules
INVESTIGATION_PLAN.md    # threads, priorities, iteration plan
BUDGET.md                # source/time/token limits, evidence bar, stop criteria
brief.md                 # human-editable research brief
CLAIMS.md                # central claim/evidence/confidence ledger
EVIDENCE.jsonl           # append-only atomic evidence records
HYPOTHESES.md            # competing explanations / candidate answers
FINDINGS.md              # shared board read by all threads
board.jsonl              # append-only structured board updates
THREADS.md               # one row per investigation thread
CONTRADICTIONS.md        # contradictions, weak evidence, caveats
BLOCKERS.md              # genuine blockers and failed repeated lines of inquiry
REPORT.md                # final answer
sources/                 # source notes, fetched snippets, bibliographic notes
notes/                   # scratch notes that should not bloat chat context
```

## Autonomy mandate

This skill exists to prevent shallow one-pass research. Do not stop after finding the first plausible answer.

- Research before asking questions when public sources can resolve the ambiguity.
- Ask the user only for true scope choices, private context, access credentials, or destructive/expensive actions.
- Once the research scope and budget are clear, keep investigating without asking “should I continue?” while useful, safe, in-budget threads remain.
- If a line of inquiry stalls, widen or reframe it instead of stopping.
- Keep a durable shared board so future turns do not repeat already-failed searches.
- Do not fabricate certainty. If evidence is weak or sources disagree, say so clearly.

## Investigation ladder

When progress stalls, climb the ladder:

1. **Narrow verification** — check a specific claim, date, number, API behavior, or quote.
2. **Orthogonal source family** — switch source type: docs → code, papers → implementation, company claims → filings, blog posts → benchmark results, README → issues/commits.
3. **Structural reframe** — change the question: compare alternatives, identify failure modes, map actors, reverse-engineer architecture, or split the topic into sub-domains.

Record candidate next steps in `FINDINGS.md` → “Next levers”.

## Workflow

### 1. Restate

Write `TASK.md` and `brief.md`.

Include:

- the user’s question in your own words;
- scope and out-of-scope boundaries;
- assumed audience and desired output;
- freshness requirements;
- known unknowns;
- whether browsing, repository tools, file tools, or connected sources are needed.

### 2. Research before clarify

If the user mentions an unfamiliar repository, method, benchmark, company, paper, standard, product, acronym, or tool, research it first. Read primary sources whenever possible:

- official docs;
- repository README and key files;
- papers and technical reports;
- standards and regulations;
- benchmark pages;
- issues, changelogs, release notes;
- credible news or company materials when relevant.

Only ask the user after this if the remaining ambiguity changes the research path.

### 3. Source plan

Write `SOURCE_PLAN.md`.

Include:

- source classes to inspect;
- search queries / repository files / document sections;
- recency requirements;
- what counts as primary vs secondary evidence;
- what claims require multiple sources;
- known low-trust sources or claims to treat carefully.

### 4. Select investigation mode

Choose one primary mode before planning threads. If the task spans modes, name the primary mode and the supporting modes.

```text
repository             # repo/codebase analysis
technology-comparison  # compare tools/frameworks/APIs/products
literature-review      # academic or technical literature review
benchmark-mining       # collect and normalize tasks/datasets/benchmarks
claim-verification     # prove/disprove a specific claim
due-diligence          # technical/product/company risk assessment
market-research        # ecosystem, vendors, adoption, positioning
standards-analysis     # standards, regulations, specs, protocols
```

Mode-specific minimum thread coverage:

- `repository`: README/docs workflow; architecture/source tree; dependencies/runtime; examples/tests; issues/risks; adaptation opportunities.
- `technology-comparison`: decision criteria; primary docs for each option; implementation maturity; integration/runtime constraints; risks/failure modes; recommendation.
- `literature-review`: seminal works; recent work; method taxonomy; datasets/benchmarks; limitations/contradictions; code availability.
- `benchmark-mining`: target capability schema; source benchmarks/repos; normalize tasks; deduplicate; tag difficulty/tools/failure modes; shortlist.
- `claim-verification`: exact claim; best supporting evidence; best counter-evidence; date/version sensitivity; final status.
- `due-diligence`: claims made; evidence for claims; operational risks; security/legal/maintenance risks; alternatives.

### 5. Investigation plan

Write `INVESTIGATION_PLAN.md`, `BUDGET.md`, and initialize `FINDINGS.md` from `assets/board.template.md`.

Break the task into investigation threads. Each thread must have:

- `thread_id`;
- question;
- source targets;
- expected evidence;
- priority;
- stop condition.

Example threads for repository analysis:

```text
T1 — Purpose and user-facing workflow: README, examples, docs
T2 — Architecture and core files: source tree, entry points, config
T3 — Runtime and dependencies: package files, scripts, CI
T4 — Limitations and risks: issues, TODOs, error paths, missing tests
T5 — Adaptation opportunities: how to reuse or fork the design
```

### 6. Propose threads

Generate multiple candidate next threads based on the current board. Prefer threads that would change the answer, reduce uncertainty, or test a high-impact claim.

Each candidate thread should include:

- the question;
- why it matters;
- source targets;
- expected result;
- risk of being redundant.

### 7. Critique before deep dive

Before spending substantial tool calls or context on a thread, run a critic pass.

The critic should reject or downgrade threads that are:

- redundant with completed work;
- too broad;
- unlikely to change the final answer;
- based on low-trust sources only;
- unverifiable;
- not aligned with the user’s actual question.

Keep only the strongest threads for the next generation.

### 8. Investigate

For each surviving thread:

- inspect the planned sources;
- extract claims, not page dumps;
- distinguish facts, interpretations, and guesses;
- record source paths/URLs and dates where relevant;
- update `THREADS.md`;
- append candidate claims to `CLAIMS.md`.

Never paste large logs, web pages, datasets, or source files into chat. Summarize and cite instead. Save long notes under `sources/` or `notes/`.

### 9. Verify

Important claims need verification.

A claim is important if it is central to the answer, surprising, numerical, recent, legal/financial/medical/safety-relevant, or likely to influence a decision.

Verification methods:

- triangulate across independent sources;
- prefer primary sources;
- check dates and versions;
- inspect implementation/code when docs may be stale;
- look for counterexamples and contradicting evidence;
- separate “claimed by vendor/author” from “demonstrated by evidence”.

Use confidence labels:

```text
high    — primary source or multiple independent strong sources; no unresolved contradiction
medium  — plausible and sourced, but incomplete or dependent on one source
low     — weakly sourced, indirect, old, or contradicted
unknown — cannot be determined from available evidence
```

### 10. Share

After every generation, update:

- `FINDINGS.md` — human-readable shared board;
- `board.jsonl` — append-only structured updates;
- `CLAIMS.md` — claim/evidence/confidence table;
- `CONTRADICTIONS.md` — unresolved contradictions;
- `THREADS.md` — thread status.

The shared board is the source of truth. Future iterations must read it before proposing new work.

### 11. Iterate

Continue while:

- there are high-value open questions;
- the answer would materially improve with more evidence;
- the time/token/source budget remains;
- no genuine blocker exists.

Stop when:

- the answer is sufficiently supported for the requested depth;
- the budget is exhausted;
- sources are unavailable and the gap is documented;
- a real user-only decision is needed.

## Dynamic workflow template

For Hermes, run this loop with `delegate_task` batches plus file-based state in the run directory. If another workflow runtime is available, `assets/investigation_loop.template.js` can be used as a portable sketch for generating a background workflow.

Substitute:

```text
__RUN_DIR__
__THREADS_JSON__
__MAX_GENERATIONS__
__THREADS_PER_GEN__
__PROPOSERS__
__CRITICS__
__STAGNATION__
__SOURCE_BUDGET__
```

If parallel delegation is unavailable, run the same loop manually with sequential tool calls while preserving the same ledgers and stop criteria.

## Budget

Always define a research budget in `BUDGET.md` and summarize it in `INVESTIGATION_PLAN.md`. Use `assets/budget.template.md` as the default.

Defaults when the user gives nothing:

```text
max_generations     = 4
threads_per_gen     = 3
proposers           = 2
critics             = 2
stagnation          = 2
source_budget       = 20 relevant sources or repo files
report_depth        = practical deep dive
```

Scale up for “deep research”, “maximum detail”, academic reviews, or high-stakes decisions.

Budget is both a cap and a prioritization tool. Do not waste it on duplicate queries or page dumps. Count real inspected sources/files, not just investigation threads. Update `BUDGET.md` after every generation with:

```text
sources/files inspected
threads completed
central claims verified
central claims unresolved
contradictions blocking answer
remaining budget
```

## Claim/evidence ledger format

`CLAIMS.md` is the truth-state ledger, not a decorative table. `REPORT.md` must not introduce central factual claims that are absent from `CLAIMS.md`.

Maintain `CLAIMS.md` as:

```text
| claim_id | importance | claim | status | confidence | evidence ids | counter-evidence | notes |
|---|---|---|---|---:|---|---|---|
```

Statuses:

```text
candidate | verified | disputed | rejected | unknown
```

Importance:

```text
central | supporting | background
```

Also maintain `EVIDENCE.jsonl`, one atomic evidence record per line. Use `assets/evidence.schema.json` as the schema. Evidence records should include source type, URL/path, locator (line range, section, page, commit, timestamp), retrieval date for current web sources, and whether the evidence supports or contradicts a claim.

A final report should not present candidate, disputed, rejected, or unknown claims as settled facts. If a central claim remains medium/low confidence, state the gap explicitly.

## Minimum evidence bar

Use these defaults unless the user requests a lighter scan:

- Central claims require at least one primary source or two independent credible secondary sources.
- Numerical claims require an exact source, date/version, and unit/definition.
- Current or version-sensitive claims require `retrieved_at` or version/tag/commit.
- Repository claims require a file path plus line range, tag/commit, or exact version where possible.
- Comparison claims must compare the same dimension and avoid mixing incompatible metrics, time periods, or source types.
- Vendor/author claims must be labeled as claimed unless independently demonstrated.

## Contradiction handling

When sources disagree:

1. Identify the exact point of disagreement.
2. Compare source dates, versions, incentives, and proximity to primary evidence.
3. Prefer primary and newer sources when the topic is version-sensitive.
4. Keep both views in `CONTRADICTIONS.md` if the disagreement cannot be resolved.
5. State the uncertainty in `REPORT.md`.

## Hypothesis handling

Use `HYPOTHESES.md` when the task has competing explanations, candidate answers, alternative architectures, or uncertain interpretations. Initialize it from `assets/hypotheses.template.md`.

Each hypothesis should track:

```text
hypothesis_id
hypothesis
status: active | supported | rejected | unresolved
supporting evidence ids
counter-evidence ids
what would resolve it
```

Do not collapse competing hypotheses into a single answer until evidence justifies it. Mark rejected hypotheses so future threads do not rediscover them.

## Mode-specific guidance

## Repository investigation mode

When researching a GitHub repository, inspect at least:

- README and docs;
- file tree;
- package/config files;
- entry points;
- core source files;
- scripts;
- examples/tests if present;
- recent commits/issues/releases when relevant.

Answer:

- what the repo is for;
- how it is supposed to be used;
- how it is structured;
- what is implemented vs only described;
- dependencies and runtime assumptions;
- risks, limitations, missing pieces;
- how the user could adapt it.

## Benchmark/task-mining mode

When finding tasks from benchmarks or repositories:

- define the target skill/domain precisely;
- collect candidate tasks from multiple sources;
- normalize them into a common schema;
- tag by capability, input/output contract, tools needed, difficulty, and failure modes;
- remove duplicates;
- keep source links and task IDs;
- produce a shortlist plus a larger appendix when useful.

## Academic/literature mode

When researching academic topics:

- separate peer-reviewed papers, preprints, blog posts, and code;
- track publication year;
- identify surveys and seminal works;
- map methods and evaluation setups;
- note dataset/benchmark comparability problems;
- avoid claiming consensus from a small sample;
- produce a bibliography-ready source list when requested.

## Report writing

Write `REPORT.md` using `assets/report.template.md`.

The report must include:

- direct answer;
- scope and method;
- main findings;
- evidence map;
- contradictions and uncertainties;
- practical implications;
- next steps;
- source list.

For user-facing responses, summarize the report rather than dumping it all unless the user asks for the full text. Put the direct answer first, then evidence-backed bullets, then uncertainties/caveats, then recommended next actions. Avoid large tables in chat; use bullets or attach the report path.

## Permission posture

Safe actions are allowed within the research budget:

- reading files;
- searching the web;
- fetching public docs;
- cloning or inspecting public repositories when needed;
- creating local notes and reports;
- running lightweight read-only scripts.

Ask before:

- destructive file operations;
- publishing or pushing changes;
- sending messages/emails;
- using paid APIs or cloud resources;
- accessing private systems not already authorized.

## Doom-loop guard

If the same query/tool/action fails or returns no new information three times in a row:

- stop that line of inquiry;
- write the blocker to `BLOCKERS.md`;
- try an orthogonal source or reframe;
- ask the user only if no safe alternative remains.

## Done conditions

A run is done when:

- `REPORT.md` exists;
- `CLAIMS.md` distinguishes verified, disputed, rejected, and unknown claims;
- `EVIDENCE.jsonl` contains evidence records for central claims;
- every central claim in `REPORT.md` maps to `CLAIMS.md`;
- `FINDINGS.md` captures the current answer and open questions;
- major contradictions are documented;
- `BUDGET.md` shows why stopping is justified;
- the final response says what is known, what is uncertain, and what to do next.

If the investigation cannot answer the question, say so plainly and explain what was checked and why it was insufficient.

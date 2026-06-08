# autoinvestigation — Hermes Agent skill

`autoinvestigation` is a Hermes Agent skill for long-form non-ML research: repository analysis, technology scouting, academic/literature reviews, standards analysis, market/industry research, benchmark/task mining, claim verification, and technical due diligence.

It adapts the autonomous research-loop pattern for broad investigation tasks:

```text
research → propose → critique → investigate → verify → share → iterate
```

Instead of ML experiments, metrics, and GPU budgets, this skill works with:

- research questions;
- claims and atomic evidence records;
- source quality and freshness;
- competing hypotheses;
- contradictions;
- confidence levels;
- source/time/token budgets;
- open questions;
- a final cited report.

## Inspiration and attribution

This repository is conceptually inspired by Alex Wortega's `claude-autoresearch-skill`:

- https://github.com/AlexWortega/claude-autoresearch-skill

The original idea was an autonomous ML research loop around experiments, metrics, GPU/data budgets, and verified winners. This repository generalizes that pattern to non-ML investigations and adapts the skill for Hermes Agent's tool model and file-based state.

## Hermes-specific configuration

This repo is structured as a Hermes skill:

```text
SKILL.md                  # Hermes-readable skill definition with YAML frontmatter
assets/                   # templates and schemas used by the skill
scripts/                  # small helper scripts
```

Recommended install path:

```bash
mkdir -p ~/.hermes/skills/research/autoinvestigation
cp -R ./* ~/.hermes/skills/research/autoinvestigation/
```

Or clone directly:

```bash
git clone https://github.com/<owner>/hermes-autoinvestigation-skill ~/.hermes/skills/research/autoinvestigation
```

Hermes orchestration model:

- use `delegate_task` for parallel investigation threads and critic passes;
- use `search_files`, `read_file`, browser/web/search tools, and repository inspection for source gathering;
- use `terminal(background=true, notify_on_complete=true)` only for bounded long-running local checks;
- keep durable state in run-directory files rather than relying on chat context;
- use `cronjob` only when the investigation needs scheduled wakeups or monitoring.

`assets/investigation_loop.template.js` is kept as a portable workflow sketch. In Hermes, treat it as a specification for the loop rather than a required runtime dependency.

## What it does

1. Restates the user's research task and defines boundaries.
2. Performs research before asking avoidable clarifying questions.
3. Selects an investigation mode and builds a source plan.
4. Splits the task into parallel investigation threads.
5. Uses a critic pass before spending time on weak or redundant directions.
6. Maintains a shared findings board on disk.
7. Tracks claims and atomic evidence separately.
8. Verifies important claims through source triangulation and counter-evidence search.
9. Iterates until the source/time/token budget is spent or the question is sufficiently answered.
10. Produces `REPORT.md` with a clear answer, evidence map, uncertainties, and next steps.

## Use

Examples:

```text
Use autoinvestigation to study this repository: https://github.com/org/repo
Use autoinvestigation to research LLM agents for power systems operations
Use autoinvestigation to find agent benchmark tasks relevant to exact output contracts
Use autoinvestigation to compare frameworks for building tool-using agents
Use autoinvestigation to investigate current regulation around X and prepare a cited brief
```

## Run layout

Each run should create:

```text
~/investigation-runs/<slug>/
  TASK.md
  SOURCE_PLAN.md
  INVESTIGATION_PLAN.md
  BUDGET.md
  CLAIMS.md
  EVIDENCE.jsonl
  HYPOTHESES.md
  FINDINGS.md
  board.jsonl
  THREADS.md
  CONTRADICTIONS.md
  BLOCKERS.md
  REPORT.md
  sources/
  notes/
```

## Files

- `SKILL.md` — the main Hermes behavioral specification.
- `assets/investigation_loop.template.js` — portable workflow sketch for propose → critique → investigate → verify → share.
- `assets/brief.template.md` — human-editable research brief.
- `assets/budget.template.md` — research budget, evidence bar, and stop criteria skeleton.
- `assets/board.template.md` — shared findings board skeleton.
- `assets/evidence.schema.json` — JSONL schema for atomic evidence records.
- `assets/hypotheses.template.md` — competing hypotheses ledger skeleton.
- `assets/report.template.md` — final report skeleton.
- `scripts/source_probe.sh` — optional lightweight source URL checker.

## Design note

The skill is claim/evidence-centric: investigation threads are only a way to gather information. The durable truth state lives in `CLAIMS.md`, `EVIDENCE.jsonl`, `CONTRADICTIONS.md`, and `FINDINGS.md`. A final report should not introduce central factual claims that are missing from the claim ledger.

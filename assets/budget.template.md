# BUDGET.md — <slug>

## Limits

- max_generations: <n>
- threads_per_gen: <n>
- source_budget: <max relevant sources/files>
- time_budget: <wall-clock or session budget>
- report_depth: <quick scan | practical deep dive | literature review | due diligence>

## Accounting

- sources/files inspected so far: 0
- threads completed: 0
- central claims verified: 0
- central claims unresolved: 0
- contradictions blocking answer: 0

## Stop criteria

Stop only when one of these is true:

- the answer is sufficiently supported for the requested depth;
- the source/time/token budget is exhausted;
- marginal gain has been low for two consecutive generations after trying an orthogonal or structural reframe;
- a genuine user-only decision, private context, credential, or paid/destructive action is required.

## Evidence bar

- Central claims need at least one primary source or two independent credible secondary sources.
- Numerical/current/version-sensitive claims need source date/version and retrieved_at.
- Repository claims need file path plus line range, tag/commit, or exact version when possible.
- Comparison claims must use the same dimension and avoid mixing incompatible metrics or time periods.

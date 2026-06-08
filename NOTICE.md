# Notice

This Hermes Agent skill is inspired by Alex Wortega's `claude-autoresearch-skill`:

- https://github.com/AlexWortega/claude-autoresearch-skill

The inspiration is the autonomous research-loop pattern: research → propose → critique → experiment/investigate → verify → share → iterate.

This repository adapts that pattern for broader non-ML investigations and Hermes Agent:

- ML experiments become investigation threads;
- metrics and leaderboards become claim/evidence/confidence ledgers;
- GPU/data budgets become source/time/token budgets;
- verified winners become cited, uncertainty-aware reports;
- Claude-specific execution is replaced by Hermes-friendly `delegate_task` orchestration and file-based state.

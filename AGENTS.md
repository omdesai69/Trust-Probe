# TrustProbe agent instructions

- Read [the project requirements](docs/REQUIREMENTS.md) before changing scope or implementation. The owner accepted Stage 1 feasibility within its documented limits and approved [Stage 2 planning](PLANS.md) only. Stop for owner approval before Stage 3, experiments or implementation.
- Use synthetic data and isolated browser contexts. Audit only owned or explicitly authorized test environments within the approved scope. Never bypass authentication, place orders, make payments or scan unauthorized targets. Stop a journey if its authorization or safety boundary is unclear.
- Keep execution local-first, deterministic and free of paid dependencies, mandatory keys and runtime LLMs. Prefer small changes and reuse existing code. Explain new dependencies and scope trade-offs before adopting them.
- Persist only sanitized evidence. Keep credentials, personal data, raw browser state, unrestricted network captures and unsanitized screenshots out of logs, commits, CI artifacts and public reports. Verify redaction before sharing. Label public samples as recorded.
- Ground findings in observable facts. Use the outcome meanings in the requirements and report test limits. Verify changes through the affected entry points with controlled positive, negative and failure fixtures. Record the actual commands and results.
- Preserve meaningful incremental Git history and owner checkpoints. Record actual Codex usage and human decisions without inventing evidence. Seek owner approval before moving beyond the agreed stage, changing scope or publishing artifacts.

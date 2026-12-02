# FitCycle agent instructions

## Project orientation

- Read [README.md](README.md) for setup and current status. Read [SPEC.md](SPEC.md) for product behavior and acceptance criteria.
- Keep the planner and sample coach usable without credentials. Preserve the English interface and the inline workout and exercise flow.
- Keep user approval before changing a workout or sending an explanation request to a model.

## Where to work

- `src/plan.ts` contains plan generation and the exercise library.
- `src/main.tsx` contains the planner, workout log, and app navigation.
- `src/CoachPanel.tsx` and `src/coach.ts` contain the coach UI and recommendation rules.
- `server/health.mjs` normalizes Google Health data. `server/coach.mjs` handles OAuth and optional provider requests.

## Verification and review

- Run `npm test` and `npm run build` for code changes. When changing UI behavior, exercise the relevant flow in a browser.
- After non-trivial code changes and relevant tests, invoke a read-only `code-reviewer` subagent before merging, committing, pushing, or deploying. The reviewer reports findings only.
- Fix critical, high, and medium correctness or security findings, rerun the relevant tests, and request another review. Document any low-severity findings that are accepted.
- Describe live integrations and simulated tests accurately in the documentation.

## Credentials and health data

- Keep secrets in the ignored `.env.local` file. Commit only blank examples in `.env.example`.
- Keep real health records, OAuth tokens, client secrets, and model keys out of commits, logs, and test fixtures. Use synthetic records in tests.
- Use read-only Google Health scopes for Fitbit sync and keep OAuth and model keys on the server.

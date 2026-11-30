# Feature controls review

Sanitized fixture screenshots: [desktop](desktop.png), [mobile](mobile.png). The same web admin page controls native mobile availability. These are browser test captures, not native device acceptance.

Validated locally on 2026-11-30: 64 standard web checks, 5 real API journeys (disposable PostgreSQL/Redis), lint, TypeScript and production test builds. The real API run found and fixed an admin reload race; controls now stay disabled until the authoritative reload completes. Its regression is in tests/features.spec.ts.

The experimental PR integration workflow pins companion backend commit 6cae223b5d0bbdd1e40227ff5ee159e5395b2df7 until that API is merged. Other branches/release verification continue to use main. No production merge or deployment.

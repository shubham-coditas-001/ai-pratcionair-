# Non-Functional: Test Cases

| ID | NFR | Type | Case | Expected |
|---|---|---|---|---|
| NFR-T-01 | NFR-1 | Integration/perf | search today list with 500 visits + check-in API | p95 < 300 ms each |
| NFR-T-02 | NFR-1 | Manual/E2E (Playwright) | guard completes search → check-in | ≤ 4 taps, < 30 s |
| NFR-T-03 | NFR-2 | E2E | guard pages at 800×1280 viewport and 360×640 | no horizontal scroll, buttons ≥ 48 px |
| NFR-T-04 | NFR-3 | Integration | route × role matrix (see AUTH-I-10); also unauthenticated → 401 on every route except login | pass |
| NFR-T-05 | NFR-4 | Unit | `encrypt/decrypt` round-trip; different IV each call; tampered ciphertext throws | pass |
| NFR-T-06 | NFR-4 | Integration | raw DB column `idNumberEnc` ≠ plaintext; API returns masked | pass |
| NFR-T-07 | NFR-4 | Integration | retention job with RETENTION_DAYS=90: 91-day-old visitor ID/photo wiped, 89-day kept | pass |
| NFR-T-08 | NFR-4 | Unit | logger redacts `idNumber`, `password`, tokens | pass |
| NFR-T-09 | NFR-5 | Integration | malformed body / unknown fields / SQL-ish strings | 400, no 500 |
| NFR-T-10 | NFR-5 | Integration | > 100 req/min per user | 429 |
| NFR-T-11 | NFR-5 | Integration | security headers (helmet) present; CORS rejects unknown origin | pass |
| NFR-T-12 | NFR-6 | Unit | `toUtc` / `formatLocal` for Asia/Kolkata incl. day boundaries | pass |
| NFR-T-13 | NFR-6 | Integration | all timestamps in responses are ISO-8601 with `Z` | pass |

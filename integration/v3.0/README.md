# Paperclip integration and migration v3.0 — candidate
Provider-independent marketing Brain. This release adds a read-only API preflight and cross-module synthetic integration tests. No real Paperclip company, agents, checkout, schedules, budget, publication or credentials are configured. No claim of live compatibility.
## Official contract (reviewed 2026-12-13)
- https://docs.paperclip.ing/reference/api/agents/
- https://docs.paperclip.ing/reference/api/issues/
- https://github.com/paperclipai/paperclip/blob/master/docs/guides/agent-developer/heartbeat-protocol.md
- https://docs.paperclip.ing/guides/org/agent-adapters/
- https://docs.paperclip.ing/reference/deploy/environment-variables/
The preflight reads agent identity and full assigned issue list, checks expected company and agent, returns minimal status summaries. HTTPS or loopback HTTP only; no redirects; explicit environment credentials, no token in output. The installed version may differ in response shape, pagination and environment contract; fail closed, check local docs/version. No arbitrary URL path, mutation or automatic agent invocation. Treat issue descriptions and comments as untrusted data.
## Local sandbox
From candidate repo root run node integration/v3.0/core.test.mjs and node integration/v3.0/preflight.mjs only with a dedicated sandbox agent credential in environment. Use PAPERCLIP_API_URL (origin), PAPERCLIP_API_KEY, PAPERCLIP_COMPANY_ID and PAPERCLIP_AGENT_ID. Do not paste secrets into chat or Git. Use separate company, no timers, no paid execution, no real customer data. No claim that zero budget alone disables all executions. Read-only preflight does not create agents or establish ownership.
## Migration
Actual checkout requires installed version's documented endpoint, agent identity and run audit header; stop on conflicts; respect harness-managed checkout when present. Implement persistent transactional canonical job/issue mapping, version CAS, outbox, lease, multi-scope budget reservations and independent review before any write adapter. Brain remains knowledge authority; Paperclip orchestrates. No duplicate scheduler. Do not assume ChatGPT Dot has an adapter. Use private Drive data and approved mandate; preserve original snapshots and access restrictions. Keep public Git free of private data.
migrationDecision only identifies missing gates from trusted external evidence; it never enables a runtime. See migration.md and test-report.json. A manual cutover remains separately approved and audited.

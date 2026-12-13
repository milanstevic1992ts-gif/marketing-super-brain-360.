# Multi-agent orchestration v2.5 — candidate
Provider-independent Brain, not a running scheduler. Keep existing Dot workflows untouched. Paperclip is an optional control plane, not the knowledge authority.

## Boundaries
Git: public-safe contracts, tests, reusable skills. Restricted Drive: brand cards, owner mandate, real work, evidence, approved knowledge, operational journal. One authoritative record per entity. Paperclip: issue, assignment, heartbeat, budget and execution history. Maintain a private one-to-one mapping between campaign/output key and issue ID. Never publish private IDs or credentials.

## Lifecycle
Business objective → brand and audience → offer and reason to choose us → campaign hypothesis → research → channel brief → production → independent review → authorized delivery → measurement → learning staging → reviewed knowledge promotion.
Use existing production/v1.7, content-factory, editorial, SEO and memory-core modules; do not replace them. The generic slot lifecycle in core.mjs is a reference gate, not a second production database. Track learning as a separate task if the publication issue is closed. Source changes require a revision proposal, not duplicate output. Missing analytics are null, not zero.

Roles are logical: coordinator, researcher, producer, independent reviewer, publisher, analyst, memory curator. Map real agents and separate identities privately. Each agent loads START_HERE, approved mandate, current brand knowledge and assigned task. No self-review. No rights inferred from job assignment. Paid operations require explicit current budget authorization even if the orchestrator allows spend.

## Runtime invariants
The pure module expects independently verified context supplied by a trusted runtime; booleans are not authentication, permissions, actual locks or evidence. Persist state with compare-and-swap on version and a unique index on job key; use an authorized single writer until a transactional store exists. Acquire issue ownership and storage lease before acting; both must be valid at the time of external writes. Use the same job key across source revisions. Reconcile existing output and provider results before retrying. Persist delivery intent before the external call; after timeout or crash treat as uncertain, never blindly repeat. Verify exact artifact checksum, source revision, destination and authorization before delivery; provider receipt and memory readback are mandatory. Do not equate synthetic tests with runtime integration.

## Test and migration
Run node orchestration/v2.5/core.test.mjs. Tests use synthetic data only. See paperclip-mapping.md for staged adoption and acceptance.md for release gates. Existing governance, publication permissions, private records and historical DNA snapshot remain unchanged. No external actions, no new schedules and no model charges are enabled by this module.

# Paperclip integration mapping — design only
Official reference (checked 2026-12-13):
- https://docs.paperclip.ing/guides/org/agent-adapters/
- https://github.com/paperclipai/paperclip/blob/master/docs/guides/agent-developer/heartbeat-protocol.md
- https://docs.paperclip.ing/reference/api/agents/

Use the installed version's documentation and actual capabilities before configuring. Supported choices may include Codex/Claude local adapters or HTTP/process for custom runtime. Dot has no verified adapter here; do not automate its UI or assume a ChatGPT subscription authorizes API usage.

At wake, authenticate agent and company, obtain assigned issue and context, checkout using documented API/harness; on conflict stop. Read ancestors and relevant Brain version; verify private access and current mandate. Map issue ID to existing stable output key in private registry; never create a second issue blindly. Record expected state version, run ID and lease in trusted store. Only then execute assigned stage. Update issue and durable journal with artifact references, verified outcomes, blockers and next action. No credentials in issue comments. Map status via core.mjs as a suggested mapping; keep the Brain state authoritative for output lifecycle. Separate analyst/learning issue may remain open after publication is done.

Migration gates: (1) isolated read-only sandbox company, timer disabled, budget zero; (2) fresh agent retrieves pinned Brain and authorized synthetic brand fixture; (3) two agents compete for same synthetic issue, verify exactly one owns it, then separate reviewer; (4) simulated timeout/receipt reconciliation and atomic registry recovery; (5) restore private snapshot in isolated storage and compare records/hashes; (6) owner authorizes a narrow cutover, suspend old scheduler for that exact slot first and verify no overlap; (7) pilot on real draft only, no publication or paid action until separate permission; (8) monitored rollout, rollback by stopping new scheduler, reconciling outstanding writes and restoring previous owner. Never run two publishers for same brand/channel slot. None of these live gates has been performed by this commit.

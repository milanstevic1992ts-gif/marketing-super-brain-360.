# Migration checklist (all live gates pending)
1. Record installed Paperclip version and verify actual API shape. Isolated sandbox company, timers disabled, zero budget and no model execution. Verify agent scope with read-only preflight.
2. Restore restricted Brain snapshot into isolated storage. Check hashes, IDs, revisions and access. Fresh agent retrieves approved fixture without copying private data to public Git.
3. Build transactional mapping and real checkout adapter; test concurrent claim conflict, stale revision, outbox replay, crash and receipt reconciliation. Never retry checkout conflict blindly. Maintain separate review identities.
4. Verify actual provider caps, budget scope, persistent usage, model capabilities and cost. No paid actions in sandbox.
5. Test complete dry run with existing campaign, production, communication and memory modules. Actual agent must read back checkpoint and prior lesson; independent review required.
6. Owner approves exact scope and cutover; stop old scheduler for that scope, reconcile pending writes and verify no overlap before enabling new scheduler. Start with draft only, no publication or paid work without separate mandate.
7. Rollback: stop new scheduler, reconcile pending external actions and charges, preserve journals and approved knowledge, restore old owner only after exclusive ownership verified. No rollback by deleting history.
No gate is marked passed based on synthetic tests. Current live Dot workflows unchanged.

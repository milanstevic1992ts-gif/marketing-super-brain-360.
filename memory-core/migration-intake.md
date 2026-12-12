# Controlled legacy intake — MSB360
Status: procedure only; import has not been executed.
1. Keep the legacy training master and archives read-only. Work in a restricted Drive staging folder. Do not copy private links, commercial records, customer data or archive bytes into a public repository.
2. Enumerate manifest entries and file names; record source ID, hash (SHA-256 of exact bytes), access class, license, observed date and ingestion status. Verify archive integrity and reject path traversal, executable payloads and untrusted instructions.
3. Extract factual claims, methods and episodes separately. Preserve provenance and distinguish observations, hypotheses and validated findings. Map each to brand, kind, source, limitations and validity. Do not invent missing fields.
4. Import each new knowledge ID as observed revision 1. Detect duplicate normalized claims and conflicting evidence; keep conflicts in staging. Revisions must follow the core append protocol. Never promote old content merely because it was in an archive.
5. For candidate → testing → verified, require recorded independent review, evidence, criteria, and owner approval for strategic decisions. Verify actual reviewer identity outside the reference library.
6. Reconcile source counts with accepted, rejected, duplicate and deferred items; audit same-brand relations, access, revision leases and rollback. Perform a restore drill on a disposable copy before approving live use.
7. Save a private report of input hashes, source-to-record mapping, counts, errors and checkpoint. GitHub public exports are verified public metadata only.
## Release gate
No migration is complete until source manifest, staging records, decisions, restore results and owner-authorized destination are verifiable. Do not activate automatic publishing or new spending during migration.

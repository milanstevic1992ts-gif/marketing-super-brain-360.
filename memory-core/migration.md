# Prior Brain migration plan
1. Inventory source archive and manifest read-only. Record ownership, format, source version, license and access classification.
2. In private staging unpack safely; reject path traversal, secrets, personal data without a legitimate basis, and malformed records. Do not copy raw archives into Git.
3. Normalize into immutable IDs and original source references; preserve provenance and timestamps; mark observed. Never invent missing fields.
4. Detect duplicates and conflicts, require documented review before verified status. Record counts and exceptions.
5. Run dry-run and restore validation before import. Keep original untouched. No migration executed in this release.

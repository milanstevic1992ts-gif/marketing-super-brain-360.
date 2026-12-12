# Conversion register (restricted operational storage)
METRICS: source, brand, window_start/end, timezone, metric, value (null when unknown), definition, attribution scope, read timestamp, status, evidence, limitations.
LEADS: opaque lead ID, brand, date, first/last known source, campaign ID, source evidence, service, area, qualification state and reason, appointment state, quote state, outcome, last revision. No contact data needed in marketing intelligence; keep customer contacts in authorized CRM.
EXPERIMENTS: hypothesis, baseline, primary metric, minimum sample, window, change, confounders, result, reviewer and lesson candidate.
Reconcile identity and scope before aggregation. Do not equate contact clicks, events and unique people. Never export private metrics or lead IDs to a public repository.

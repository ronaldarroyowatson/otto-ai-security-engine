# OTTO Wave 2C Draft Scope (Phase 0Q)

## Candidate Scope Objective

Select the smallest safe context-security rollout candidate while preserving non-execution boundaries.

## Safe Operations (Candidate)

1. `context.create` (Draft-only)
2. `context.update` (Draft-only, metadata-first preference)

Rationale:

- reversible/lineage-friendly changes
- no external propagation required
- no ownership transfer dependency
- no lifecycle destructive action dependency

## Deferred Operations

- `context.rename`
- `context.archive`
- `context.restore`
- `context.import`

Deferred until initial create/update rollout demonstrates stable policy and correlation behavior.

## Blocked Operations (Remain Excluded)

- `context.share`
- `context.unshare`
- `context.export`
- `context.delete`
- ownership transfer
- classification changes
- delegation issuance/revocation rollout

Blocked reasons:

- high/critical risk
- external propagation risk
- complex ACL/revocation dependency
- retention/legal policy coupling

## Wave 2C Minimum Safe Recommendation

Recommend smallest safe implementation candidate:

- **Phase 2C-A**: `context.create` only  
  or, if seeded ownership/version persistence is already stable:
- **Phase 2C-A+**: `context.create` + bounded `context.update` (metadata-first)

No share/export/delete operations should enter initial Wave 2C implementation.

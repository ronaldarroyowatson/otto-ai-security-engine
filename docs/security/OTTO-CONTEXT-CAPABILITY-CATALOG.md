# OTTO Context Capability Catalog (Phase 0Q)

## Governance Review Summary

Maestro governance inputs establish:

- immutable context identity + append-only version lineage
- owner-governed authority with maintainer/delegate constraints
- explicit ACL semantics with deny precedence
- classification-bound sharing/export restrictions
- lifecycle-driven mutation boundaries (Draft-centric mutation)

These are sufficient for Otto capability and policy design, but not rollout authorization.

## Context Capability Definitions

| Capability | Scope Boundary | Primary Policy Constraints | Default Approval Class |
|---|---|---|---|
| `context.create` | new context root + Draft v1 only | owner resolved by policy, classification required, digest required | Medium |
| `context.update` | Draft-only metadata/content update; append-only version | stale-base check, owner/delegate write scope, no implicit share/export widening | Medium-High |
| `context.rename` | metadata-only rename within same context root | owner/maintainer write, immutable historical versions | Medium |
| `context.archive` | lifecycle transition to Archived | retention checks, dependency checks, owner/archive grant | High |
| `context.restore` | restore exact archived version into new governed state | owner/restore grant, lineage continuity, revoked-share safety | High |
| `context.delete` | tombstone transition only (no immediate physical purge) | critical policy + hold/retention checks + audit lock | Critical |
| `context.share` | explicit ACL grant to named target(s) | classification compatibility, target scope, revocation path | High |
| `context.unshare` | revoke exact share grant | owner/share governance, immediate access revocation | High |
| `context.export` | destination/version/classification-bound external propagation | destination policy, sanitization, approval gate, digest binding | High/Critical |
| `context.import` | create imported Draft under governed owner | source provenance record, classification reassessment, digest verification | Medium-High |

## Capability Boundary Rules

1. Capabilities never imply each other across risk domains (`write` ≠ `share` ≠ `export` ≠ `delete`).
2. Owner rights remain policy-bounded; owner cannot bypass classification/retention/export controls.
3. Delegation grants are operation-scoped and non-transitive by default.
4. Version-specific scopes are mandatory for update, restore, export, and delete/tombstone operations.
5. All mutable capabilities require grant scope at least:
   - resource/context ID
   - owner principal ID
   - base version
   - operation type
   - correlation ID + digest

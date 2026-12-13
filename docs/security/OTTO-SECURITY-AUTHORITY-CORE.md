# OTTO Security Authority Core (Phase 0B)

## Authority Ownership Decision

Reviewed modules:

- `otto-ai-security-engine`
- `otto-osss`
- `otto-crypto`
- `otto-plugin-contracts`

Chosen ownership location: **`otto-ai-security-engine`**.

Rationale:

- `otto-plugin-contracts` is the canonical contract package and remains contract authority (Phase 0A outcome).
- `otto-ai-security-engine` already owns security decisioning behavior and is the natural runtime authority host.
- `otto-osss` and `otto-crypto` are secure-state and cryptographic components; in Phase 0B they remain downstream integration points, not authority orchestration owners.
- This split prevents schema duplication while preserving clear separation between contract definitions and authority runtime services.

## Implemented Components

Location: `src/authority/`

- `authorization-service.js`
  - `authorize(principal, request)`
  - Produces `allowed`, `denied`, or `conditional` decisions
  - Uses Phase 0A contract validators
  - Supports future policy integration via pluggable evaluator hook

- `capability-grant-service.js`
  - `issueGrant()`
  - `validateGrant()`
  - `revokeGrant()`
  - Supports expiration, scope checks, issuer tracking, revocation metadata

- `approval-artifact-service.js`
  - `issueApproval()`
  - `validateApproval()`
  - Supports nonce uniqueness, expiration, digest verification, issuer validation
  - Includes signature placeholder compatibility for future cryptographic signing

- `audit-service.js`
  - Memory-backed canonical audit event recording
  - Retrieval with correlation/outcome/principal filters
  - Designed for future persistent storage adapter

- `security-authority.js`
  - Unified facade:
    - `authorize()`
    - `issueGrant()`
    - `validateGrant()`
    - `revokeGrant()`
    - `issueApproval()`
    - `validateApproval()`
    - `recordAudit()`
    - `getAuditEvents()`
  - Emits canonical audit events for authority operations

## Contract Consumption and Compliance

Phase 0B services consume Phase 0A contracts through `@otto/plugin-contracts` validators:

- principal validation
- authorization request/decision validation
- capability grant validation
- approval artifact validation
- audit event validation

No duplicate contract schemas are defined in this repository.

## Extension Points

- Authorization policy plug-in via `AuthorizationService` evaluator hook.
- Memory-backed audit can be replaced with persistent adapter in future phase.
- Approval signature placeholder enables seamless future cryptographic signing integration.

## Explicit Non-Goals (Phase 0B Constraints)

Not implemented:

- Secret Authority
- capability enforcement runtime wiring
- plugin/update/filesystem/provider/workflow enforcement logic
- Maestro runtime integration paths

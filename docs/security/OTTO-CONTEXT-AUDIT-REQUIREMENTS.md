# OTTO Context Audit Requirements (Phase 0Q)

## Required Audit Domains

Audit requirements cover:

- mutation events
- sharing/unsharing events
- export events
- delegation issuance/revocation
- ownership changes

## Mandatory Audit Fields

Every context authority event must include:

- event ID
- timestamp
- principal (actor)
- operation type
- context ID
- version reference (base + resulting version where applicable)
- owner principal
- grant ID
- correlation ID
- request digest
- policy references
- approval references (when applicable)
- outcome (`success`, `denied`, `conditional`)

## Mutation Audit Requirements

For `create/update/rename/archive/restore/delete/import`:

- stale-base detection result
- rollback lineage reference
- lifecycle state before/after
- mutation result summary

## Sharing Audit Requirements

For `share/unshare`:

- target principal/team
- granted/revoked permission set
- inheritance/explicit marker
- classification compatibility result
- revocation propagation outcome

## Export Audit Requirements

For `export`:

- destination identity/type
- export class (`unrestricted`, `approval-required`, `prohibited`)
- version + digest
- approval artifact reference
- deny reason when blocked

## Delegation Audit Requirements

For `delegate/delegate.revoke`:

- delegator and delegate
- operation scope
- expiry/revocation metadata
- non-transitive enforcement status

## Ownership Audit Requirements

For ownership transfer/change:

- prior owner
- new owner
- transfer authority reference
- dependent delegation adjustments
- classification/retention gate outcome

## Correlation Completeness Rule

No mutation/share/export/delegation/ownership operation is considered auditable unless grant, correlation, digest, and policy references are all present.

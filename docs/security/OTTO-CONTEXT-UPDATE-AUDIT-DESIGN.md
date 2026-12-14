# OTTO Context Update Audit Design (Phase 0T)

## Required Audit Fields

Every `context.update` decision record must include:

- context ID/resource ID
- owner ID
- modifier principal ID
- grant ID
- request digest
- from version
- to version (if allowed)
- base version requested
- correlation ID
- authority decision reference
- machine ID
- classification
- operation subtype (`metadata`, `content`, `tag`)
- result (`allowed`, `denied`, `conditional`)
- denial reason (when denied)

## Additional Lineage Fields

For allowed updates:

- previous version reference
- resulting version reference
- patch field names
- stale-base check result
- rollback target reference
- authority request/reference IDs
- timestamp

## Denial Audit Requirements

For denied updates:

- no datastore mutation marker
- specific deny reason class:
  - stale base
  - digest mismatch
  - owner mismatch
  - invalid/expired/revoked grant
  - machine mismatch
  - prohibited field patch
  - lifecycle state violation
  - missing approval

## Correlation and Completeness Rule

An update event is not considered compliant unless grant, digest, correlation, version references, and authority decision references are all present.

## Storage/Aggregation Design

- append-only audit persistence;
- correlation query by `correlationId`, `contextId`, `grantId`;
- policy/reporting views for:
  - deny reason distribution;
  - stale-base frequency;
  - high-risk approval ratio;
  - per-owner/per-context update activity.

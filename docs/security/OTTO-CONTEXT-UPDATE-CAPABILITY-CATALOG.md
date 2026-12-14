# OTTO Context Update Capability Catalog (Phase 0T)

## Governance Review Summary

Maestro governance establishes:

- Draft-only update eligibility;
- append-only versioning with strict stale-base controls;
- owner/delegated maintainer write model;
- immutable identity/provenance fields;
- explicit separation for classification, ownership, ACL, and lifecycle operations.

## Primary Capability

## `context.update`

Core authority capability for Draft-context patch updates with:

- exact context ID targeting;
- exact base version + digest checks;
- owner/delegate grant validation;
- machine scope enforcement;
- append-only resulting version;
- full audit + lineage metadata.

## Recommended Sub-Capabilities

To keep risk isolated and rollout bounded:

1. `context.metadata.update`
   - fields: `contextName`, `freshnessTimestamp`, `document.pageNumber`, schema-owned description/tags.
2. `context.content.update`
   - bounded `document.text` patch only.
3. `context.tag.update`
   - tags/labels only when schema-owned and policy-enabled.

These can be mapped to the same authority pipeline with separate policy envelopes and approval thresholds.

## Capability Boundary Rules

1. `context.update` never mutates:
   - `contextId`, `creatorId`, `createdAt`, version/provenance authority fields.
2. `context.update` cannot change owner, ACL/share state, classification, or lifecycle state.
3. Classification changes require separate capability (`context.classification.change`) and approval path.
4. Ownership changes require separate capability (`context.owner.transfer`) and approval path.
5. Lifecycle transitions require separate capability family.

## Operation Categories

### Safe candidate updates

- `contextName` on Draft
- `freshnessTimestamp` on Draft
- `document.pageNumber` on Draft
- bounded `document.text` patch (with medium/high policy)

### Deferred updates

- `vocabulary`
- `layoutHints`
- `sourceId`
- `document.documentId`
- `historicalContext`

### Blocked updates

- classification change
- owner change
- ACL/share mutation
- lifecycle transition mutation
- bulk/import overwrite updates
- direct mutation of non-Draft states

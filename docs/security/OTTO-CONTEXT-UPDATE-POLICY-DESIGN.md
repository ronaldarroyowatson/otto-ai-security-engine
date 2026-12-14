# OTTO Context Update Policy Design (Phase 0T)

## Allowed / Prohibited / Conditional Updates

## Allowed (Draft-only)

- `contextName`
- `freshnessTimestamp` (valid ISO format)
- `document.pageNumber`
- bounded `document.text` patch
- schema-owned description/tags (if enabled)

## Conditional (policy + risk dependent)

- `document.text` when classification and change scope increase sensitivity
- `sourceId`, `vocabulary`, `layoutHints`, `historicalContext` (deferred, high policy)

## Prohibited in `context.update`

- classification mutation
- owner mutation
- ACL/share mutation
- lifecycle transitions
- import/overwrite and bulk update behavior
- mutation of immutable provenance fields

## Ownership Mapping

## Owner rights

- may execute Draft `context.update` within mutable-field boundaries;
- may approve high-risk update requests where policy requires owner approval.

## Maintainer rights

- may execute delegated Draft updates only within delegated scope;
- cannot mutate ownership/classification/ACL/lifecycle;
- cannot exceed delegated field scope.

## Delegate rights

- explicit, operation-scoped, time-bounded grants only;
- non-transitive by default;
- must preserve owner and classification invariants.

## Approval Mapping

| Risk | Update Class | Approval Requirement |
|---|---|---|
| Low | metadata-only bounded Draft edits | grant + audit, no extra human approval |
| Medium | bounded content edits, internal contexts | may require policy approval trigger |
| High | sensitive/source/history-impacting edits | explicit owner/authorized approver approval |
| Critical | classification/owner/ACL/lifecycle/external effects | blocked from `context.update`; separate capability + explicit approval |

## Approval Triggers

- confidential/restricted classification
- source/provenance semantics impact
- cross-project/shared-context impact
- large patch scope or multi-field high-risk patch
- prior denial pattern or policy risk signal

## Versioning Enforcement Design

Every accepted update must enforce:

1. stale-base detection (`baseVersion == latest Draft version`);
2. base digest equality (expected digest matches persisted base);
3. owner/grant/machine scope validation;
4. append-only resulting version creation;
5. immutable-field copy-through;
6. mutation envelope completeness.

## Mutation Envelope Requirements (Design)

Required envelope fields:

- principal
- owner
- context ID/resource ID
- base version
- expected base digest
- requested patch field set
- grant ID
- machine ID
- correlation ID
- requested classification context
- authority references

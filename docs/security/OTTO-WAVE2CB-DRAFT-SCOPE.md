# OTTO Wave 2C-B Draft Scope (Phase 0T)

## Objective

Define the smallest safe update rollout candidate after Wave 2C-A create certification.

## Safe Update Operations (Candidate)

1. `context.metadata.update` for:
   - `contextName`
   - `freshnessTimestamp`
   - `document.pageNumber`
2. bounded `context.content.update` for:
   - single-field `document.text` patch under policy limits

All safe candidates are Draft-only and require exact stale-base + digest controls.

## Deferred Operations

- `vocabulary`
- `layoutHints`
- `sourceId`
- `document.documentId`
- `historicalContext`
- multi-field high-risk content patching

## Blocked Operations

- classification mutation
- owner mutation
- ACL/share mutation
- lifecycle transitions
- bulk update
- import/overwrite update
- direct mutation of Review/Approved/Shared/Archived/Deleted states

## Minimum Recommended Wave 2C-B Scope

Start with metadata-only patch rollout:

- `contextName`
- `freshnessTimestamp`
- `document.pageNumber`

Then optionally add bounded `document.text` patch in a follow-on micro-wave after stability validation.

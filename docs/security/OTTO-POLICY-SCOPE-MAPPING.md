# OTTO Policy Scope Mapping (Phase 0M.5)

## Purpose

Formalize mutation policy boundaries for near-term Wave 2B-adjacent planning without expanding rollout.

## Scope Mappings

## 1) `workflow.draft.update`

- **Policy Family**: draft-mutation/high-observability
- **Capability Target**: reserved (`workflow.draft.write`) for future phase
- **Default Risk Level**: medium-high
- **Approval Baseline**: required by default
- **Required Controls**:
  - mutation envelope
  - grant scope (`resourceId`, `ownerId`, `version`, `operationType`, `machineId`)
  - stale-base protection
  - lineage integrity validation
- **Boundary**:
  - draft metadata/content only
  - no runtime workflow execution authorization in this scope

## 2) `workbench.update`

- **Policy Family**: workbench-mutation/reversible
- **Capability Target**: extend `workbench.session.write` for update variant
- **Default Risk Level**: medium
- **Approval Baseline**: conditional (required for shared/cross-owner update contexts)
- **Required Controls**:
  - ownership validation
  - grant scope checks
  - append-only or reversible update lineage
  - correlation persistence
- **Boundary**:
  - draft/session state mutation only
  - excludes execution and deployment effects

## 3) Future `context.draft.mutation`

- **Policy Family**: context-draft/mutation
- **Capability Target**: reserved (`context.draft.write`) for future phase
- **Default Risk Level**: medium-high (export adjacency risk)
- **Approval Baseline**: required
- **Required Controls**:
  - destination-free draft mutation scope (no export side effects)
  - sensitive-field policy tags
  - stale-base + lineage integrity checks
  - full correlation/audit completeness
- **Boundary**:
  - context draft content changes only
  - excludes context export/propagation controls

## Boundary Guardrails

These mappings do **not** authorize:

- workflow execution controls
- provider execution controls
- plugin/update rollouts
- broad surface expansion

## Readiness Answer

Are policy scopes ready for Wave 2B?

**Yes, at planning level.**  
Scope boundaries and control expectations are formalized, with explicit non-goals to prevent accidental rollout expansion.

# OTTO Zero Trust Rollout Plan (Phase 0G)

## Objective

Plan controlled expansion of Security Authority integration across consumers without broad immediate rollout.

## Rollout Principles

1. Capability-first rollout (not component-by-component bypass).
2. Audit before enforcement escalation.
3. Default deny for unknown capability mappings.
4. Roll forward by wave only after validation gates pass.
5. Preserve rollback path per wave.

## Rollout Waves

## Wave 1 - Core Execution Surfaces

### Capabilities

- `command.execute`
- `provider.invoke`
- `filesystem.read`
- `filesystem.write` (scoped)

### Consumers

- Maestro command ingress paths

### Dependencies

- stable identity mapping
- policy catalog v1
- grant + lease audit baselines

### Risks

- false denials from incomplete scope mapping
- consumer payload/schema drift

### Validation Requirements

- allow/deny/conditional/expired-grant evidence
- no raw credential exposure evidence
- command path regression tests

## Wave 2 - High-Risk Content and Plugin Surfaces

### Capabilities

- `context.export`
- `plugin.install`
- `plugin.activate`
- `filesystem.delete`

### Consumers

- Maestro export paths
- Plugin Host lifecycle paths

### Dependencies

- approval framework expansion (low/medium/high/critical)
- plugin issuer trust metadata
- stronger destination/path policy definitions

### Risks

- over-blocking legitimate export and plugin workflows
- incomplete plugin trust metadata

### Validation Requirements

- high-risk approval flow tests
- plugin trust validation evidence
- export destination policy conformance tests

## Wave 3 - Critical Operational Surfaces

### Capabilities

- `workflow.execute` (elevated workflows)
- `update.install`
- `deployment.execute`

### Consumers

- Update Services
- deployment orchestrators

### Dependencies

- critical approval workflow
- hardware confirmation integration plan
- production rollback and emergency controls

### Risks

- production impact from policy misconfiguration
- rollout sequencing across environment tiers

### Validation Requirements

- staged environment certification
- rollback drill evidence
- critical approval chain verification

## Consumer Requirements

## Maestro

- Capability mapping per ingress route
- Identity propagation (request -> principal) completeness
- Audit correlation continuity across UI/runtime/authority
- Backward-compatible fallback behavior for non-onboarded routes

## Plugin Host

- Plugin issuer/trust metadata normalization
- Install/activate split-policy enforcement
- Integrity verification hooks (signature/checksum provenance)
- Revocation and suspension handling compatibility

## Update Services

- Validation/install phase separation
- Artifact signer verification contracts
- Critical approval and dual-control readiness
- Rollback metadata and post-install attestation reporting

## Exit Criteria for Phase 0G

- Surface catalog ratified
- Policy catalog ratified
- Approval framework mapped to capabilities
- Wave plan agreed with dependencies and validation gates

## Out of Scope (Phase 0G)

- Runtime broad rollout
- Full enforcement expansion across all consumer paths
- Consumer-wide cutover

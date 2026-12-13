# OTTO Cross-Platform Normalization Report (Phase 0D)

## Normalization Scope

The normalization layer provides consistent consumer-facing shapes for:

- identity mapping outputs
- audit provider outputs
- signing provider outputs

Implemented in:

- `src/providers/normalization/provider-normalization-layer.js`

## Identity Normalization

Output contract:

- platform
- normalizedIdentity (`stableId`, `displayName`)
- principal (`principalId`, `issuer`, `type`, `trustSource`)

Platform-specific identity details are hidden behind normalized output.

## Audit Normalization

Output contract:

- semantic event fields (`eventId`, `correlationId`, `what`, `when`, `outcome`, `who`)
- provider metadata (`platform`, `providerName`, `transport`)

Otto semantic audit schema remains stable while provider transport details remain optional metadata.

## Signing Normalization

Output contract:

- `algorithm`
- `keyId`
- `value`
- `readiness` metadata

Readiness metadata allows platform readiness reporting without changing signature-validation call sites.

## Validation Outcome

Cross-platform normalization behavior is covered in tests:

- `test/os-providers.test.js`
- `test/integration-simulation.test.js`

Result: platform details are normalized before consumer visibility.

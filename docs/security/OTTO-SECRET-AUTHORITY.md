# OTTO Secret Authority (Phase 0E)

## Objective

Phase 0E establishes Secret Authority and OS Secret Broker abstractions so consumers can use protected resources without receiving raw credentials.

## Implemented Components

- `src/secret/secret-authority.js`
  - secret registration and metadata ownership
  - secret handle discovery
  - lease issuance with policy constraints
  - mediated usage path with no credential disclosure
- `src/secret/providers/secret-store-provider.js`
  - canonical provider contract
- `src/secret/providers/memory-os-secret-store-provider.js`
  - test/provider baseline implementation with internal credential retention
- `src/secret/providers/os-secret-store-providers.js`
  - Windows/macOS/Linux provider classes with readiness checks and OS alignment metadata
- `src/secret/capability-mediation-service.js`
  - authorization + grant + approval + secret mediation flow
- `src/secret/simulation/secret-mediation-simulation.js`
  - test simulation scenarios for mediated resource access

## Public API Safety Guarantees

- Secret registration accepts raw values only at ingestion time.
- Secret descriptors and handle listings never return secret values.
- Lease and mediation responses expose only:
  - handle identity
  - lease metadata
  - opaque access references
- No public API returns raw credentials.

## Constraint Model

Supported constraints:

- `maxDurationMinutes`
- `usageLimit`
- `allowedMachines`
- `allowedPrincipalIds`
- `approvalLevel` (`low`, `medium`, `high`)

Enforcement occurs at lease issuance and mediated usage time.

## Approval-Level Model

- `low`: no additional artifact required
- `medium` / `high`: valid approval artifact required before lease issuance

Approval artifact verification is delegated to Security Authority approval services.

## Audit Model

Secret authority emits semantic audit events through Security Authority:

- `secret.lease.issued`
- `secret.lease.denied`
- `secret.usage.allowed`
- `secret.usage.denied`

Audit records intentionally exclude secret values.

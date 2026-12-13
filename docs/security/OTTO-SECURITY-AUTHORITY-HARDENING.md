# OTTO Security Authority Hardening (Phase 0B.5)

## Architecture Review Findings

### Ownership and boundaries

- **Contract ownership** remains in `@otto/plugin-contracts` (Phase 0A authority).
- **Authority ownership** remains in `otto-ai-security-engine` (Phase 0B runtime authority).
- Dependency direction is preserved:
  - `otto-ai-security-engine` consumes contracts from `@otto/plugin-contracts`
  - no duplicate contract schemas are introduced locally

### Refactoring outcome

Refactoring was required and completed to strengthen long-term extensibility:

- Introduced provider abstractions for audit and policy.
- Introduced signing/verifier abstractions for approval artifacts.
- Preserved existing facade method surface and contract compatibility.

## Provider Model

### Audit model

- `AuditProvider` abstraction (`src/authority/audit/audit-provider.js`)
- `MemoryAuditProvider` implementation (`src/authority/audit/memory-audit-provider.js`)
- `AuditService` now depends on provider interface, enabling persistence substitution without facade breakage.

### Policy model

- `PolicyProvider` abstraction (`src/authority/policy/policy-provider.js`)
- `InMemoryPolicyProvider` registration/evaluation model
- `createBaselinePolicyProvider()` baseline policy set
- Supported outcomes:
  - `allow`
  - `deny`
  - `conditional`
  - `approval-required` (normalized to conditional decision)

### Signing model

- `ApprovalSigner` abstraction (`src/authority/signing/approval-signer.js`)
- `ApprovalVerifier` abstraction (`src/authority/signing/approval-verifier.js`)
- `DigestApprovalSigner` and `DigestApprovalVerifier` non-cryptographic baseline implementations
- Supports future Otto Crypto integration and key-rotation evolution without API changes.

## Authority Service Hardening

### Authorization

- Policy provider injected and registration supported.
- Conditional outcomes now enforce approval requirements for contract validity.
- Subject mismatch and expiration denial handling retained.

### Capability grants

- Duplicate grant-id protection added.
- Context-time validation support (`context.at`) added.
- Retrieval helper (`getGrant`) added for lifecycle observability.

### Approval artifacts

- Signing and verification integrated through abstractions.
- Issuance now supports signature attachment.
- Validation path enforces issuer trust, nonce presence, digest checks, and signature verification.

### Audit

- Recording/retrieval now routed through provider abstraction.
- Filtering supports correlation, outcome, principal, and event type.

## Extension Strategy

- Audit persistence can be replaced by future DB/event-stream provider.
- Policy providers can be expanded with dynamic policy catalogs.
- Signing/verifier adapters can integrate with `otto-crypto` trust chains and key management in later phases.
- Facade remains stable and suitable for downstream consumer onboarding.

## Explicit Constraints Preserved

Not implemented in Phase 0B.5:

- Maestro integration
- Secret Authority
- broad capability/plugin/filesystem/update/workflow enforcement

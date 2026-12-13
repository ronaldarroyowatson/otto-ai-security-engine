# OTTO Issuer Registry Design (Phase 0C)

## Design Goal

Provide a canonical, authority-side issuer registry to model trusted and revocable issuers before full trust-chain implementation.

## Implementation

File:

- `src/integration/issuer/issuer-registry.js`

Core model fields:

- `issuerId`
- `issuerType` (`authority`, `system`, `plugin`, `future`)
- `status` (`active`, `suspended`, `revoked`)
- `trustLevel` (`low`, `medium`, `high`, `system`)
- `createdAt`
- `revokedAt` (optional)
- `revocationReason` (optional)
- metadata payload

## Registry Operations

- `registerIssuer(metadata)`
- `getIssuer(issuerId)`
- `setIssuerStatus(issuerId, status, options)`
- `isIssuerTrusted(issuerId)`
- `listIssuers(filter)`

## Revocation Readiness

Revocation is first-class:

- issuer status transitions support explicit revoke state
- revocation reason and timestamp capture supported
- trust checks fail for non-active issuers

## Future Trust-Chain Integration

Out of scope in Phase 0C (not implemented):

- certificate chain path validation
- TPM/Secure Enclave-backed attestation chains
- publisher CA pinning workflow

This design intentionally provides the metadata/state foundation for those future integrations.

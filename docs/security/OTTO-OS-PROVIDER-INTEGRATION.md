# OTTO OS Provider Integration (Phase 0D)

## Objective

Connect Security Authority abstractions to operating-system trust facilities without introducing runtime consumer integration or broad enforcement.

## Implemented Provider Architecture

## Identity Providers

Files:

- `src/providers/os/identity/windows-identity-provider.js`
- `src/providers/os/identity/macos-identity-provider.js`
- `src/providers/os/identity/linux-identity-provider.js`

Integration points:

- `src/integration/identity/identity-mapping-provider.js`
- `src/integration/identity/identity-mapping-service.js`

Behavior:

- Windows account + SID mapping to normalized Otto principal
- macOS account normalization
- Linux UID/GID normalization

## Audit Providers

Files:

- `src/providers/os/audit/base-os-audit-provider.js`
- `src/providers/os/audit/windows-eventlog-audit-provider.js`
- `src/providers/os/audit/macos-unified-logging-audit-provider.js`
- `src/providers/os/audit/linux-journald-audit-provider.js`

Integration point:

- `src/authority/audit/audit-provider.js`

Behavior:

- Preserves Otto semantic audit event model
- Adds platform transport metadata
- Probes platform facility availability with simulation fallback on non-matching platforms

## Signing Providers

File:

- `src/providers/os/signing/os-signing-providers.js`

Integration points:

- `src/authority/signing/approval-signer.js`
- `src/authority/signing/approval-verifier.js`

Behavior:

- Windows signing provider readiness checks (DPAPI/certificate-store/TPM probe path)
- macOS signing provider readiness checks (Keychain/Secure Enclave probe path)
- Linux signing provider readiness checks (platform key service probes)
- No full trust-chain implementation in this phase

## Provider Normalization Layer

File:

- `src/providers/normalization/provider-normalization-layer.js`

Normalizes:

- identity outputs
- audit outputs
- signing outputs

Result: consumer behavior remains platform-independent.

## Integrated Provider Bundle

File:

- `src/providers/os/os-provider-integration.js`

Provides:

- current-platform audit provider selection
- current-platform signing provider selection
- SecurityAuthority factory prewired with OS providers

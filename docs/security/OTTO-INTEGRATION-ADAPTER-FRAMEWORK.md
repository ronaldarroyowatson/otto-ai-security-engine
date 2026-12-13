# OTTO Integration Adapter Framework (Phase 0C)

## Purpose

Provide a consumer-facing integration layer so Maestro, plugin host, update services, and future Otto modules can depend on stable adapter contracts instead of internal authority implementation details.

## Framework Components

## 1) Identity Mapping Framework

Files:

- `src/integration/identity/identity-mapping-provider.js`
- `src/integration/identity/default-os-identity-provider.js`
- `src/integration/identity/identity-mapping-service.js`

Responsibilities:

- provider abstraction for identity mapping
- identity normalization
- principal projection into Phase 0A principal contracts
- Windows/macOS/Linux provider slots with non-runtime placeholder implementations

## 2) Security Adapter Contracts

Files:

- `src/integration/adapters/security-adapter-contracts.js`
- `src/integration/adapters/security-authority-adapters.js`

Adapter contracts:

- AuthorizationAdapter
- CapabilityAdapter
- ApprovalAdapter
- AuditAdapter

Authority-backed implementations wrap `SecurityAuthority` without exposing internal service details.

## 3) Issuer Registry Architecture

File:

- `src/integration/issuer/issuer-registry.js`

Capabilities:

- issuer metadata registration
- issuer type/status/trust-level governance
- revocation status transitions
- trust checks for active issuers

## 4) Capability Mapping Framework

File:

- `src/integration/capabilities/capability-mapper.js`

Capabilities:

- consumer operation -> authority capability mapping
- default mapping catalog for Maestro/plugin-host/update-services
- approval-required metadata support

## 5) Consumer Readiness Model

File:

- `src/integration/readiness/consumer-readiness-model.js`

Capabilities:

- consumer-specific integration checklist definition
- readiness assessment (contracts/adapters/operations/audit participation)

## 6) Integration Simulation Harness

File:

- `src/integration/simulation/integration-simulation-environment.js`

Capabilities:

- test-only integration simulation
- request -> decision -> approval -> grant -> audit flow verification
- no Maestro runtime integration required

## Onboarding Flow (Future Consumers)

1. Register identity mapping provider(s) for platform context.
2. Select/initialize capability mappings for consumer operations.
3. Use adapter contracts (authorization/capability/approval/audit) as only authority dependency.
4. Register trusted issuers and validate issuer trust status.
5. Execute simulation and readiness assessment before runtime wiring.

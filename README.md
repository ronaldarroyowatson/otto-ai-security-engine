# otto-ai-security-engine

The security engine enforces policy-based permission checks, approval workflows, and audit records for agent activity. It blocks self-grant attacks, resource mismatch approvals, and action attempts without required permissions.

## Validation status

The engine is verified and working. Automated tests cover allowed execution, denied execution, approval flow enforcement, and privilege-escalation attempts.

## Security Authority Core (Phase 0B)

The authority core is implemented with canonical service boundaries that consume Phase 0A contracts from `@otto/plugin-contracts`.

Documentation:

- `docs/security/OTTO-SECURITY-AUTHORITY-CORE.md`
- `docs/security/OTTO-SECURITY-PHASE0B-REPORT.md`
- `docs/security/OTTO-SECURITY-AUTHORITY-TEST-RESULTS.md`

## Authority Hardening (Phase 0B.5)

Documentation:

- `docs/security/OTTO-SECURITY-AUTHORITY-HARDENING.md`
- `docs/security/OTTO-SECURITY-PHASE0B5-REPORT.md`
- `docs/security/OTTO-SECURITY-HARDENING-TEST-RESULTS.md`
- `docs/security/OTTO-INTEGRATION-READINESS-ASSESSMENT.md`

## Integration Adapter Framework (Phase 0C)

Documentation:

- `docs/security/OTTO-INTEGRATION-ADAPTER-FRAMEWORK.md`
- `docs/security/OTTO-SECURITY-PHASE0C-REPORT.md`
- `docs/security/OTTO-CONSUMER-INTEGRATION-READINESS.md`
- `docs/security/OTTO-CAPABILITY-MAPPING-CATALOG.md`
- `docs/security/OTTO-ISSUER-REGISTRY-DESIGN.md`
- `docs/security/OTTO-PHASE0D-READINESS-ASSESSMENT.md`

## OS Provider Integration (Phase 0D)

Documentation:

- `docs/security/OTTO-OS-PROVIDER-INTEGRATION.md`
- `docs/security/OTTO-SECURITY-PHASE0D-REPORT.md`
- `docs/security/OTTO-OS-PROVIDER-TEST-RESULTS.md`
- `docs/security/OTTO-CROSS-PLATFORM-NORMALIZATION-REPORT.md`
- `docs/security/OTTO-PHASE0E-READINESS-ASSESSMENT.md`

## Secret Authority and Capability Mediation (Phase 0E)

Documentation:

- `docs/security/OTTO-SECRET-AUTHORITY.md`
- `docs/security/OTTO-CAPABILITY-MEDIATION-MODEL.md`
- `docs/security/OTTO-SECRET-HANDLE-CATALOG.md`
- `docs/security/OTTO-SECURITY-PHASE0E-REPORT.md`
- `docs/security/OTTO-SECRET-AUTHORITY-TEST-RESULTS.md`
- `docs/security/OTTO-CAPABILITY-MEDIATION-CERTIFICATION.md`
- `docs/security/OTTO-PHASE0F-READINESS-ASSESSMENT.md`

## Zero Trust Rollout Planning (Phase 0G)

Documentation:

- `docs/security/OTTO-SECURITY-SURFACE-CATALOG.md`
- `docs/security/OTTO-POLICY-CATALOG.md`
- `docs/security/OTTO-ZERO-TRUST-ROLLOUT-PLAN.md`
- `docs/security/OTTO-PHASE0G-REPORT.md`

## Wave 1 Read-Only Rollout (Phase 0H)

Documentation:

- `docs/security/OTTO-WAVE1-IMPLEMENTATION-REPORT.md`
- `docs/security/OTTO-WAVE1-TEST-RESULTS.md`
- `docs/security/OTTO-WAVE1-CERTIFICATION.md`
- `docs/security/OTTO-PHASE0I-READINESS-ASSESSMENT.md`

## Wave 2A Controlled Mutation Rollout (Phase 0J)

Documentation:

- `docs/security/OTTO-WAVE2A-IMPLEMENTATION-REPORT.md`
- `docs/security/OTTO-WAVE2A-TEST-RESULTS.md`
- `docs/security/OTTO-WAVE2A-CERTIFICATION.md`
- `docs/security/OTTO-PHASE0K-READINESS-ASSESSMENT.md`

## Rollback, Correlation, and Policy Hardening (Phase 0M.5)

Documentation:

- `docs/security/OTTO-ROLLBACK-HARDENING-REPORT.md`
- `docs/security/OTTO-CORRELATION-PERSISTENCE-REPORT.md`
- `docs/security/OTTO-POLICY-SCOPE-MAPPING.md`
- `docs/security/OTTO-PHASE0N-READINESS-ASSESSMENT.md`

## Wave 2B Controlled Metadata Mutation Rollout (Phase 0N)

Documentation:

- `docs/security/OTTO-WAVE2B-IMPLEMENTATION-REPORT.md`
- `docs/security/OTTO-WAVE2B-TEST-RESULTS.md`
- `docs/security/OTTO-WAVE2B-CERTIFICATION.md`
- `docs/security/OTTO-PHASE0O-READINESS-ASSESSMENT.md`

## Context Security Capability Design (Phase 0Q)

Documentation:

- `docs/security/OTTO-CONTEXT-CAPABILITY-CATALOG.md`
- `docs/security/OTTO-CONTEXT-POLICY-MAPPING.md`
- `docs/security/OTTO-CONTEXT-AUDIT-REQUIREMENTS.md`
- `docs/security/OTTO-WAVE2C-DRAFT-SCOPE.md`
- `docs/security/OTTO-PHASE0R-READINESS-ASSESSMENT.md`

## Wave 2C-A Context Create Rollout (Phase 0R)

Documentation:

- `OTTO-PHASE0R-SYNCHRONIZATION-SUMMARY.md`
- `docs/security/OTTO-WAVE2CA-IMPLEMENTATION-REPORT.md`
- `docs/security/OTTO-WAVE2CA-TEST-RESULTS.md`
- `docs/security/OTTO-WAVE2CA-CERTIFICATION.md`
- `docs/security/OTTO-PHASE0S-READINESS-ASSESSMENT.md`

## Context Update Security Design (Phase 0T)

Documentation:

- `OTTO-PHASE0T-SYNCHRONIZATION-REPORT.md`
- `docs/security/OTTO-CONTEXT-UPDATE-CAPABILITY-CATALOG.md`
- `docs/security/OTTO-CONTEXT-UPDATE-POLICY-DESIGN.md`
- `docs/security/OTTO-CONTEXT-UPDATE-AUDIT-DESIGN.md`
- `docs/security/OTTO-WAVE2CB-DRAFT-SCOPE.md`
- `docs/security/OTTO-PHASE0U-READINESS-ASSESSMENT.md`

## Wave 2C-B Metadata Context Update Rollout (Phase 0U)

Documentation:

- `OTTO-PHASE0U-SYNCHRONIZATION-SUMMARY.md`
- `docs/security/OTTO-WAVE2CB-IMPLEMENTATION-REPORT.md`
- `docs/security/OTTO-WAVE2CB-TEST-RESULTS.md`
- `docs/security/OTTO-WAVE2CB-CERTIFICATION.md`
- `docs/security/OTTO-PHASE0V-READINESS-ASSESSMENT.md`

## Zero-Trust Capability Audit (Audit-1)

Documentation:

- `OTTO-AUDIT-1-SYNCHRONIZATION-SUMMARY.md`
- `docs/security/OTTO-ZERO-TRUST-CAPABILITY-AUDIT.md`
- `docs/security/OTTO-SECURITY-GAP-ANALYSIS.md`
- `docs/security/OTTO-ROLLOUT-COVERAGE-MATRIX.md`
- `docs/security/OTTO-NEXT-PHASE-RECOMMENDATION.md`

## Execution Security Audit (Audit-2)

Documentation:

- `OTTO-AUDIT-2-SYNCHRONIZATION-SUMMARY.md`
- `docs/security/OTTO-EXECUTION-SECURITY-PREREQUISITES.md`
- `docs/security/OTTO-SECURITY-GAP-REMEDIATION-PLAN.md`
- `docs/security/OTTO-EXECUTION-READINESS-ASSESSMENT.md`
- `docs/security/OTTO-NEXT-WAVE-RECOMMENDATION.md`

## Execution Hardening Gate (Hardening-1)

Documentation:

- `OTTO-HARDENING-GATE-SYNCHRONIZATION-SUMMARY.md`
- `docs/security/OTTO-HARDENING-GATE-ROADMAP.md`
- `docs/security/OTTO-EXECUTION-BLOCKER-MATRIX.md`
- `docs/security/OTTO-EXECUTION-GATE-REQUIREMENTS.md`
- `docs/security/OTTO-HARDENING-PHASE-RECOMMENDATION.md`

## Authenticated Ingress and Dispatch Closure (Hardening-2)

Documentation:

- `OTTO-HARDENING2-SYNCHRONIZATION-SUMMARY.md`
- `docs/security/OTTO-HARDENING2-IMPLEMENTATION-REPORT.md`
- `docs/security/OTTO-HARDENING2-TEST-RESULTS.md`
- `docs/security/OTTO-HARDENING2-CERTIFICATION.md`
- `docs/security/OTTO-HARDENING3-READINESS-ASSESSMENT.md`


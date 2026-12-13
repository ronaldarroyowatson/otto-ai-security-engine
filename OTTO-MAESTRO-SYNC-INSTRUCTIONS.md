# OTTO → Maestro Synchronization Instructions

## Purpose

Provide Maestro consumers with authoritative synchronization targets for Otto security authority phases.

## Repositories and Branches

1. `https://github.com/ronaldarroyowatson/otto-ai-security-engine.git`
   - Branch: `main`
   - Expected head: `516d32be6742b3d30375e748faacf9bc07b00c72`
2. `https://github.com/otto-systems/otto-plugin-contracts.git`
   - Branch: `main`
   - Expected head: `045e9876de7cbca53b7f507dd68174464a21b16d`

## Required Commits to Verify

- Phase 0A: `045e987`
- Phase 0B: `3349185`
- Phase 0B.5: `ab78a43`
- Phase 0C: `bac18db`
- Phase 0D: `1dbaab7`
- Phases 0E/0F/0G/0H/0J/0M.5/0N consolidated publication: `516d32b`

## Required Documentation to Verify (`otto-ai-security-engine`)

- `docs/security/OTTO-WAVE2B-IMPLEMENTATION-REPORT.md`
- `docs/security/OTTO-WAVE2B-TEST-RESULTS.md`
- `docs/security/OTTO-WAVE2B-CERTIFICATION.md`
- `docs/security/OTTO-PHASE0O-READINESS-ASSESSMENT.md`
- `docs/security/OTTO-ROLLBACK-HARDENING-REPORT.md`
- `docs/security/OTTO-CORRELATION-PERSISTENCE-REPORT.md`

## Required Implementation Files to Verify (`otto-ai-security-engine`)

- `src/rollout/wave2b-capabilities.js`
- `src/rollout/wave2b-controlled-metadata-rollout-service.js`
- `src/rollout/wave2a-controlled-mutation-rollout-service.js`
- `src/rollout/correlation-persistence-store.js`
- `src/secret/secret-authority.js`

## Consumer Verification Steps

1. Fetch both repositories and checkout `main`.
2. Confirm HEAD hashes match expected values.
3. Confirm required docs and implementation files exist.
4. Run `npm test` and `npm run build` in `otto-ai-security-engine`.
5. Proceed with Maestro-side synchronization validation.

## Resynchronization Safety

Maestro is safe to resynchronize against the above authoritative branch/commit targets.

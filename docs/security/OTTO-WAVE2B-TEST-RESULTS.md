# OTTO Wave 2B Test Results (Phase 0N)

## Validation Commands

- `npm test`
- `npm run build`

## Wave 2B Test Coverage

Primary Wave 2B suite:

- [wave2b-controlled-metadata-rollout.test.js](D:/OneDrive/Documents/GitHub/otto-ai-security-engine/test/wave2b-controlled-metadata-rollout.test.js)

Validated:

1. Capability + envelope support for workflow/workbench metadata mutation.
2. Workflow draft metadata update protections.
3. Workbench metadata update protections.
4. Rollback guarantees:
   - exact version restoration
   - lineage validation
   - chain integrity protection
5. Negative scenarios:
   - unauthorized principal
   - wrong owner
   - stale-base updates
   - expired grant
   - revoked grant
   - missing approval
   - machine mismatch
6. Audit completeness for:
   - grant IDs
   - correlation IDs
   - rollback lineage
   - digest values
   - authority decision references

## Results Summary

- Full suite: **49/49 passing**
- Build check: **pass**

Wave 2B metadata rollout passed all required validation checks.

# OTTO Security Gap Analysis

## Fully Implemented

1. SecurityAuthority facade and authorization decisions.
2. Capability grant issue/validate/revoke/expiration.
3. Approval artifacts, nonce/digest validation, issuer trust.
4. Principal, OS identity mapping, and machine scope abstractions.
5. Secret handle registration, lease, usage limits, opaque mediation.
6. Read-only rollout and read-only negative testing.
7. Prompt/workbench controlled mutation services.
8. Workflow/workbench metadata mutation services.
9. Context create authority service.
10. Context metadata-only update service for:
    - `contextName`
    - `freshnessTimestamp`
    - `document.pageNumber`
11. Audit event generation and file-backed correlation persistence.
12. Stale-base and rollback lineage support in existing mutation services.

## Partially Implemented

1. **OS/hardware secrets**
   - provider abstractions exist; hardware-backed and production rotation details remain platform-dependent.
2. **Delegate/maintainer authority**
   - implemented in 2C-B service model, but not a universal/persisted external governance subsystem.
3. **Central approval policy**
   - approval artifacts and per-operation enforcement exist, but approval levels are not one fully unified executable catalog across all surfaces.
4. **Rollback**
   - histories and exact restore exist for several mutation services; context update apply/restore remains unimplemented.
5. **Audit durability**
   - file-backed correlation exists; external authority/audit sink guarantees are not established.
6. **Consumer integration**
   - adapters/simulation exist, but production bypass elimination requires consumer repositories and runtime wiring.

## Unimplemented

1. Context content mutation.
2. Context sharing/unsharing.
3. Context export/import.
4. Context delete/archive/restore.
5. Context ownership transfer.
6. ACL mutation rollout.
7. Delegation issuance/revocation rollout.
8. Provider invocation enforcement.
9. Model execution enforcement.
10. Plugin install/activate enforcement.
11. Update/install enforcement.
12. Filesystem operation enforcement.
13. Shell/command execution beyond prior scoped surfaces.
14. Runtime service, memory, and checkpoint enforcement.

## Highest-Priority Gaps

1. Consumer bypass elimination.
2. Persisted delegated principal/owner governance.
3. Distributed grant and revocation propagation.
4. Canonical external audit/correlation sink.
5. Atomic context update rollback/restore.
6. Central approval policy implementation.

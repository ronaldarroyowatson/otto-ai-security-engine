# OTTO Hardening Phase Recommendation

## Explicit Answers

### Which blockers must be fixed first?

Fixed first in this order:

1. authenticated principal resolution and ingress closure;
2. generic dispatch and direct provider/workflow bypass closure;
3. persisted owner/delegate/ACL state;
4. persisted grant/revocation/approval/correlation state;
5. cryptographically verifiable approval;
6. restartable audit/correlation lineage;
7. opaque secret mediation;
8. execution destination/tool/network/process boundaries.

### What is Phase Hardening-2?

**Phase Hardening-2 is authenticated ingress and dispatch closure.**

Its scope is:

- canonical principal resolution;
- route authentication/authorization;
- default-deny dispatch;
- closure of generic bypasses;
- reachability review for direct provider/workflow execution.

### What gates block execution rollout?

Execution rollout is blocked until G1–G7 in `OTTO-EXECUTION-GATE-REQUIREMENTS.md` pass:

- identity and ingress;
- authority persistence;
- approval and audit durability;
- secret mediation;
- execution boundaries;
- surface certification;
- rollout expansion certification.

### When can Provider Security begin?

Provider Security can begin only after:

1. Hardening-2 ingress and dispatch closure pass;
2. Hardening-3 authority persistence passes;
3. Hardening-4 approval and audit durability passes;
4. Hardening-5 secret and execution mediation passes;
5. one provider pilot gate is approved and certified.

Provider Security should begin with a narrow adapter and deny-all defaults, not broad provider/model/tool/workflow expansion.

## Overall Recommendation

Proceed with a staged Hardening-2 implementation planning/approval gate before any provider execution development. No implementation or rollout begins under Hardening-1.

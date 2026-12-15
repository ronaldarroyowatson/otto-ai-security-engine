# OTTO Next Wave Recommendation

## Recommendation

**Do not begin provider/model/tool/workflow execution rollout now.**

Begin an execution-hardening remediation gate first.

## Required Gate: Consumer and Persistence Hardening

1. Close unauthenticated HTTP and generic command dispatch bypasses.
2. Add canonical principal resolution for every execution caller.
3. Persist owner/delegate/maintainer authority data.
4. Implement durable grants, revocations, approvals, and execution audits.
5. Implement a central dispatch gate shared by provider/model/tool/workflow services.
6. Remove direct provider/workbench/workflow execution bypasses.
7. Add opaque secret lease mediation.
8. Add destination, tool/MCP, process, and network boundaries.
9. Add denial-before-dispatch and atomic audit tests.

## Next Candidate After Gate

Only after blocking findings pass:

1. one read-only/low-risk provider invocation adapter;
2. a narrow model execution capability;
3. a narrow tool/MCP capability;
4. workflow execution last.

## Definition of Completion

The next gate is complete only when:

- no direct execution bypass exists;
- unknown principal and missing grant are denied;
- revocation and expiration are enforced;
- approval replay and signature failures are denied;
- audit/correlation persistence survives restart;
- secret values remain opaque to consumers;
- provider/tool destinations are allowlisted;
- all tests prove deny-before-dispatch behavior.

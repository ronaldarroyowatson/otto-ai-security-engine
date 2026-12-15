# OTTO Execution Readiness Assessment

## Surface Readiness

| Surface | Ready? | Decision |
|---|---|---|
| `provider.invoke` | No | Consumer dispatch, identity, grant, secret, destination, audit, and revocation gates are incomplete |
| `model.execute` | No | Provider/model direct execution remains unprotected |
| `tool.execute` | No | Tool/MCP and process boundaries remain inconsistent |
| `workflow.execute` | No | Workflow executor has direct provider/node dispatch paths |

## Blocking Gaps

Execution rollout is blocked by:

1. unauthenticated HTTP/command routes;
2. generic dispatch bypass;
3. direct provider/workflow execution;
4. absent persisted owner/delegate/ACL state;
5. incomplete grant/revocation propagation;
6. insufficient approval durability;
7. insufficient audit/correlation lineage durability;
8. raw credential exposure;
9. missing outbound destination and tool/process boundaries.

## Persistence Decision

**Persistence must occur before execution rollout.**

Minimum persistence scope:

- principal/machine/owner/role mapping;
- capability grants and revocation state;
- approval artifacts and nonce/replay state;
- execution audit records;
- correlation and lineage records;
- rollback/recovery state;
- secret lease and usage state.

## Rollout Decision

- **Provider invoke:** after remediation and one narrow adapter certification.
- **Model execute:** after provider invoke is proven and model/provider policy is added.
- **Tool execute:** after tool/MCP allowlists and process/network boundaries are implemented.
- **Workflow execute:** last, after provider/model/tool gates are stable and workflow state is durable.

## Explicit Answers

- What findings are blocking execution rollout? All Blocking findings in the remediation plan.
- What findings should be fixed first? Authentication/dispatch closure, persisted principal/owner/grant/approval/audit state, provider/workflow bypass removal.
- Is provider invocation security ready? **No.**
- Should persistence occur first? **Yes.**

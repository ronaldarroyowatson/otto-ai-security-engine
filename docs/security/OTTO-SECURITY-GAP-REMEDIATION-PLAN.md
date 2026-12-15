# OTTO Security Gap Remediation Plan

## Classification Legend

- **Blocking:** execution rollout cannot start until resolved.
- **High Priority:** must be resolved before broad execution or public release.
- **Medium Priority:** should follow shortly after the execution baseline.
- **Low Priority:** hardening or future maturity work.

## Blocking Findings

| Finding | Rationale |
|---|---|
| Unauthenticated HTTP/server command surface | No canonical principal is available for execution authorization |
| Generic command dispatch bypass | Execution may bypass all named authority guards |
| Provider/workflow execution bypass | Direct provider calls do not require authority grants |
| Non-persisted/restartable execution authority state | Grant/approval/correlation state cannot survive replay or restart |
| Hash-only/forgeable approval controls | Execution approval is not cryptographically durable |
| Mutable/ordinary audit persistence | Audit evidence cannot prove authority decisions or detect tampering |
| No short-lived provider secret mediation | Credentials can be exposed to provider/process memory |
| No execution-specific grant validation | A grant cannot yet be safely bound to provider/model/tool/workflow dispatch |
| No persisted owner/delegate/ACL state | Execution principal and resource owner cannot be resolved reliably |

## High-Priority Findings

| Finding | Rationale |
|---|---|
| Revocation propagation | Revoked grants must deny active execution immediately |
| Network egress/destination allowlisting | Provider/MCP execution can leave approved resource boundaries |
| Tool/MCP execution gate | Tool execution may bypass declared policy |
| Filesystem containment | Runtime file access can escape lexical/string-prefix boundaries |
| Shell argument/environment control | Allowlisting command names is insufficient |
| Update/plugin signature enforcement | Supply-chain compromise can reach execution/runtime |
| Context cross-owner read/export isolation | Execution context may expose another owner's data |
| Process sandbox/OS isolation | Executed provider/tool processes need stronger boundaries |

## Medium-Priority Findings

| Finding | Rationale |
|---|---|
| Direct prompt/workbench mutation bypasses | Some named guards exist but fallback paths remain |
| Workflow state/process-memory persistence | Runtime lineage and replay controls need durable state |
| Rollback apply for context updates | Recovery must be authority-controlled and append-only |
| Central approval-level catalog | Different surfaces require consistent low/medium/high/critical rules |
| Audit sink retention/recovery | Operational durability and recovery policy need definition |

## Low-Priority Findings

| Finding | Rationale |
|---|---|
| Hardware platform confirmation | Required for future strong user confirmation, not initial gate if approved alternatives exist |
| Advanced audit analytics | Useful but not prerequisite to atomic execution enforcement |
| UI polish/reporting | Not a runtime security prerequisite |

## Remediation Order

1. Close unauthenticated dispatch and generic bypass routes.
2. Add canonical principal resolution and persisted owner/delegate state.
3. Persist grants, revocations, approvals, correlations, and audit state.
4. Replace approval hash controls with cryptographically verifiable durable approvals.
5. Implement a central dispatch gate for provider/model/tool/workflow execution.
6. Add secure secret lease/opaque credential mediation.
7. Add network/filesystem/shell/tool boundaries.
8. Add tamper-evident audit and replay/recovery tests.
9. Certify one narrow execution capability before expansion.

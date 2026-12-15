# OTTO Execution Blocker Matrix

## Blocker Categories

| Category | Blocking Findings | First Remediation |
|---|---|---|
| Ingress | unauthenticated HTTP/server command routes | authenticated principal resolution and route allowlisting |
| Authority | generic dispatch bypass; direct provider/workflow bypass | default-deny central dispatch guard |
| Persistence | non-persisted grant/approval/correlation/owner state | restartable authority state stores |
| Approval | hash-only/forgeable approval controls | cryptographically verifiable durable approval artifacts |
| Secret Management | raw credential exposure; no short-lived lease | OS-backed opaque handles and lease mediation |
| Execution Control | missing resource/destination/tool/process boundaries | allowlists, egress policy, process/sandbox boundaries |
| Audit | mutable ordinary audit persistence | append-only tamper-evident audit/correlation lineage |

## Priority Order

1. **Ingress** — canonical principal identity must exist.
2. **Authority** — every execution route must use the Security Authority.
3. **Persistence** — grants, revocations, approvals, ownership, and correlations must survive restart.
4. **Approval** — execution approval must be cryptographic and replay-resistant.
5. **Secret Management** — credentials must be mediated and opaque.
6. **Audit** — authority and execution decisions must be durably evidenced.
7. **Execution Control** — provider/model/tool/workflow dispatch boundaries must pass policy.

Audit durability can begin alongside persistence but must close before execution dispatch certification.

## Deferred High-Priority Items

These are not accepted into initial provider rollout unless required by the provider boundary:

- filesystem process sandbox beyond execution scope;
- shell argument restriction;
- plugin/update trust gates;
- context cross-owner isolation enhancements;
- hardware confirmation;
- advanced audit analytics.

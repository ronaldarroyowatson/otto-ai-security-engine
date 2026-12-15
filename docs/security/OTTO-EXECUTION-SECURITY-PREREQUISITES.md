# OTTO Execution Security Prerequisites

## Purpose

Define the minimum Security Authority requirements before `provider.invoke`, `model.execute`, `tool.execute`, or `workflow.execute` may begin controlled rollout.

## Blocking Prerequisites

### 1. Mandatory Consumer Gate

Every execution entry point must pass through Otto Authority:

```text
resolved principal
→ authorization decision
→ scoped capability grant
→ machine/resource validation
→ approval where required
→ execution mediation
→ durable audit
```

No direct fallback or generic bypass route may remain.

### 2. Principal and Identity Boundary

Before execution:

- authenticated principal is required;
- HTTP and local UI identities must resolve to canonical Otto principals;
- machine identity must be bound;
- owner/delegate/maintainer authority must be resolved from persisted governance;
- anonymous and unknown-principal execution must be denied.

### 3. Grant and Revocation State

Execution grants must include:

- principal;
- resource/provider/model/tool/workflow ID;
- capability;
- operation scope;
- machine scope;
- issue/expiry time;
- revocation state;
- one-time or usage-limit state where applicable.

Grant validation must occur immediately before dispatch. Revocation must propagate before execution is allowed.

### 4. Approval Durability

Approval artifacts must be:

- principal-bound;
- action/resource/digest-bound;
- nonce-protected;
- issuer-trusted;
- cryptographically verifiable;
- durable and replay-resistant;
- correlated to the grant and execution event.

Hash-only approval is insufficient for authenticated execution.

### 5. Durable Audit and Correlation

Execution audit persistence must include:

- principal and resolved owner;
- machine;
- grant;
- capability;
- approval artifact/reference;
- request/response digest;
- provider/model/tool/workflow resource;
- correlation ID;
- authority decision reference;
- before/after state;
- outcome and denial reason.

Audit must precede dispatch? The authority decision is atomically before execution; audit must be durable before irreversible execution is released.

### 6. Secret Mediation

Execution may not expose raw provider/model credentials to consumers:

- OS or equivalent secure secret store;
- opaque secret handle;
- short-lived lease;
- machine/principal/grant constraints;
- usage limits;
- revocation/rotation support;
- no raw credential logging or process-memory propagation.

### 7. Network and Resource Boundary

Before provider/model/tool execution:

- destination allowlist;
- provider/model allowlist;
- tool/MCP allowlist;
- network egress policy;
- filesystem boundary;
- shell boundary where tool execution includes process access;
- per-execution resource limits.

### 8. Atomic Deny Behavior

Any authorization denial, approval failure, stale grant, revocation, machine mismatch, or audit persistence failure must produce no execution dispatch.

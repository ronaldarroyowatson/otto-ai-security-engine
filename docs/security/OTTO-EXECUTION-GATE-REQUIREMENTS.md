# OTTO Execution Gate Requirements

## Gate G1 - Identity and Ingress

Execution rollout is blocked until:

- all HTTP/local execution routes require canonical principal resolution;
- unknown and anonymous principals are denied;
- machine identity is resolved and bound;
- owner/delegate/maintainer state is available from durable storage;
- generic dispatch bypasses are closed.

## Gate G2 - Authority Persistence

Execution rollout is blocked until:

- grants survive restart;
- grant revocation and expiration are durable;
- grant resource/capability/scope/machine checks are enforced;
- no stale grant can dispatch execution;
- replay state is correlated and durable.

## Gate G3 - Approval and Audit Durability

Execution rollout is blocked until:

- approval artifacts are cryptographically verifiable;
- nonce/replay protection is durable;
- issuer trust is enforced;
- approval digest/action/resource/principal is bound;
- audit persistence survives restart;
- audit includes grant, correlation, machine, digest, operation, authority reference, and result.

## Gate G4 - Secret Mediation

Execution rollout is blocked until:

- secrets are opaque handles;
- provider/model credentials are not returned to callers;
- lease principal/machine/grant constraints are enforced;
- lease expiration/revocation/usage limits work after restart;
- secret access is audited.

## Gate G5 - Execution Boundary

Execution rollout is blocked until:

- provider/model/tool destination allowlists exist;
- network egress policy exists;
- execution scope is resource-bound;
- filesystem and shell boundaries apply to process-bearing tools;
- deny-before-dispatch behavior is atomic.

## Gate G6 - Certification

Before any execution capability is released:

| Surface | Required Certification |
|---|---|
| Provider invocation | unauthorized, revoked, expired, wrong machine, approval failure, destination denial, restart, and audit replay tests |
| Model execution | all provider tests plus model/provider allowlist, credential redaction, context/digest, and output audit tests |
| Tool execution | all provider/model controls plus tool/MCP allowlist, process limits, filesystem/shell/network boundary tests |

## Gate G7 - Rollout Expansion

Broad expansion is blocked until:

- one provider pilot is certified;
- no direct bypass routes remain;
- audit and revocation survive restart;
- negative tests pass in consumer and Otto authority paths;
- independent Maestro validation is complete.

# OTTO Hardening-2 Implementation Report

## Scope

Hardening-2 implementation is limited to:

- canonical principal resolution;
- default-deny named dispatch;
- generic dispatch rejection;
- direct provider/workflow bypass rejection;
- negative denial/audit behavior.

No provider, model, tool, or workflow rollout was added.

## Ingress Inventory

| Route Class | Classification | Result |
|---|---|---|
| named rollout services | Partially authenticated | Already require principal/grant checks for scoped operations |
| integration/adapters | Partially authenticated | Require canonical caller wiring; no HTTP ingress in Otto repository |
| legacy generic `SecurityEngine.executeAction` | Unauthenticated/legacy | Not connected to canonical principal; retained only as legacy library API |
| direct provider/workflow operation prefixes | Unauthenticated where reachable | Rejected by default-deny dispatch guard |
| generic dispatch mode | Unauthenticated bypass | Rejected |

## Principal Resolution

Implemented `CanonicalPrincipalResolver`:

- validates principal ID, issuer, type, and expiry;
- supports OS identity mapping when configured;
- rejects malformed, missing, expired, and revoked principals;
- provides denial reason before dispatch.

## Dispatch Closure

Implemented `DefaultDenyDispatchGuard`:

- named operations must be registered exactly;
- unknown operations deny;
- generic dispatch denies;
- provider/model/tool/workflow direct bypass prefixes deny;
- approval-required/conditional dispatch denies by default;
- handler invocation occurs only after principal resolution and authorization allow.

No provider or execution operation is registered by this phase.

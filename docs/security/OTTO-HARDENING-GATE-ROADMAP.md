# OTTO Hardening Gate Roadmap

## Purpose

Provide the implementation sequence required to close execution-security blockers before provider, model, tool, or workflow execution rollout.

No implementation or rollout authorization is included in this roadmap.

## Planned Hardening Sequence

## Phase Hardening-2: Authenticated Ingress and Dispatch Closure

Primary objective:

- remove unauthenticated HTTP/command ingress;
- close generic dispatch bypass routes;
- require canonical principal resolution on every execution-capable route;
- add a default-deny dispatch boundary.

Exit criteria:

- no execution route can be called without a resolved principal;
- no generic route can dispatch a named authority-guarded operation without the guard;
- direct provider/workflow bypass routes are identified and closed or unreachable.

## Phase Hardening-3: Authority Persistence

Primary objective:

- persist principal/machine/owner/delegate/role mappings;
- persist grants and revocation state;
- bind grants to resource, capability, scope, machine, and expiry;
- persist replay and correlation state.

Exit criteria:

- restart/reload preserves authority state;
- revoked/expired/wrong-resource/wrong-machine grants are denied;
- owner/delegate/maintainer resolution is durable.

## Phase Hardening-4: Approval and Audit Durability

Primary objective:

- implement cryptographically verifiable approval artifacts;
- persist approvals, nonce/replay state, and issuer trust;
- implement append-only, restartable audit/correlation storage;
- establish audit integrity and authority decision references.

Exit criteria:

- approval replay/signature/trust failures deny execution;
- execution events survive restart;
- grant/approval/correlation/authority references are complete.

## Phase Hardening-5: Secret and Execution Mediation

Primary objective:

- implement opaque secret handles and short-lived leases;
- mediate provider/model credentials at dispatch;
- implement network/destination/tool/process boundaries;
- implement final deny-before-dispatch behavior.

Exit criteria:

- consumers never receive raw provider/model credentials;
- revoked/expired leases deny dispatch;
- provider/model/tool destinations are allowlisted;
- filesystem/shell/tool boundaries are closed.

## Phase Hardening-6: Certification and Narrow Provider Pilot

Primary objective:

- certify one narrow provider invocation path;
- prove negative controls and no-bypass behavior;
- perform audit/approval/revocation restart tests.

Exit criteria:

- provider invocation receives a fresh signed authorization path;
- model/tool/workflow surfaces remain blocked unless separately certified.

# OTTO Policy Catalog (Phase 0G)

## Purpose

Define canonical capability policies for Zero Trust rollout waves.

## Policy Fields

Each canonical policy specifies:

- risk level (`low`, `medium`, `high`, `critical`)
- approval requirement
- default constraints
- audit requirements

## Canonical Policies

| Policy ID | Capability | Risk | Approval Requirement | Default Constraints | Required Audit Events |
|---|---|---|---|---|---|
| `policy.command.execute.v1` | `command.execute` | medium | required for elevated targets; optional for scoped internal commands | principal + machine binding, 15m max lease, usage limit | decision, grant issuance/validation, execution allow/deny |
| `policy.workflow.execute.v1` | `workflow.execute` | high | required | step scope, environment scope, bounded lifetime | workflow start/step/end, deny, approval validation |
| `policy.provider.invoke.v1` | `provider.invoke` | medium | conditional by provider trust tier | provider allowlist, operation scope, usage cap | invocation allow/deny, provider id, correlation |
| `policy.context.export.v1` | `context.export` | high | required | destination scope, expiration, principal lock | approval, export allow/deny, destination evidence |
| `policy.plugin.install.v1` | `plugin.install` | high | required | trusted issuer, checksum/signature, machine scope | install request/decision, integrity result |
| `policy.plugin.activate.v1` | `plugin.activate` | medium | required for unsigned/unpinned plugins | plugin trust tier, runtime scope, session limit | activation decision, trust metadata, outcome |
| `policy.filesystem.read.v1` | `filesystem.read` | low | not required by default | sandbox/resource path scope | read allow/deny with path scope |
| `policy.filesystem.write.v1` | `filesystem.write` | medium | conditional (required outside safe scope) | path scope, machine scope, time bound | write allow/deny, scope boundary |
| `policy.filesystem.delete.v1` | `filesystem.delete` | high | required | destructive-action scope, single-use grant default | delete request/approval/outcome |
| `policy.update.install.v1` | `update.install` | critical | required (multi-party recommended) | signer verification, rollout stage gate, rollback metadata | validation result, approval chain, install outcome |

## Expanded Approval Framework

### Level Definitions

- **Low Risk**: reversible or read-only actions with limited blast radius.
- **Medium Risk**: actions that can change runtime behavior in scoped contexts.
- **High Risk**: actions with significant integrity/availability impact.
- **Critical**: actions affecting trust roots, production deployment, or supply chain.

### Capability-to-Approval Mapping

| Capability | Default Approval Level |
|---|---|
| `filesystem.read`, `context.read` | Low |
| `command.execute`, `provider.invoke`, `filesystem.write`, `plugin.activate` | Medium |
| `workflow.execute`, `context.export`, `filesystem.delete`, `plugin.install` | High |
| `update.install`, `deployment.execute` | Critical |

### Future Hardware Confirmation Triggers

Hardware/user-presence confirmation should be required for:

- Critical approvals by default
- High-risk approvals targeting production or trust roots
- Approval escalation (retry after deny, override, emergency mode)

Target mechanisms:

- Windows Hello + TPM-backed key presence
- Touch ID / Secure Enclave confirmation on macOS
- Linux hardware token / platform authenticator integration

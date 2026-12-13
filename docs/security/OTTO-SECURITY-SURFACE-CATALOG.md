# OTTO Security Surface Catalog (Phase 0G)

## Purpose

Define authoritative security-sensitive operation categories for controlled Zero Trust rollout planning.

## Classification Model

Each surface is classified by:

- capability domain
- primary risk theme
- default trust assumptions
- minimum control expectations

## Authoritative Surface Categories

| Category | Canonical Operations | Primary Risk Theme | Minimum Controls |
|---|---|---|---|
| Command Execution | `command.execute` | arbitrary action dispatch | principal binding, grant validation, audit |
| Workflow Execution | `workflow.execute` | chained side-effects | scoped grants, step-level audit, rollback gating |
| Node Execution | `node.execute` | untrusted node behavior | node trust metadata, constrained scope, approval for elevated paths |
| Provider Invocation | `provider.invoke` | external system calls | provider trust validation, capability constraints, deny-by-default |
| Model Invocation | `model.invoke` | prompt/data leakage | context scope limits, export restrictions, invocation audit |
| Context Access | `context.read` | unauthorized context exposure | principal/resource matching, read scope constraints |
| Context Export | `context.export` | data exfiltration | explicit approval, destination restrictions, immutable audit |
| File Access | `filesystem.read`, `filesystem.write`, `filesystem.delete` | host/data integrity compromise | path scoping, machine constraints, elevated approval for destructive actions |
| Update Operations | `update.validate`, `update.install` | supply-chain compromise | signer verification, policy checks, staged approval |
| Plugin Operations | `plugin.install`, `plugin.activate` | untrusted code execution | issuer trust checks, integrity verification, approval gating |
| Deployment Operations | `deployment.execute` | production-impacting change | high/critical approval, environment guards, full traceability |

## Surface Ownership Notes

- Otto Security Authority owns authorization, grants, approvals, and semantic audit.
- OS trust layer provides identity/key/audit primitives where available.
- Consumers (Maestro, Plugin Host, Update Services) integrate via adapters; they do not bypass authority surfaces.

## Rollout Constraint (Phase 0G)

This catalog defines rollout planning scope only.  
No broad runtime enforcement expansion is included in Phase 0G.

# OTTO Rollout Coverage Matrix

## Classification Legend

- **Protected**: authority path implemented and tested/certified.
- **Partial**: some authority primitives or reports exist, but consumer/runtime enforcement is incomplete.
- **Unprotected**: no applicable rollout enforcement.

| Operation/Surface | Otto Classification | Evidence |
|---|---|---|
| command.discovery/list | Protected | Wave 1 read-only rollout |
| context.list/get | Protected | Wave 1 read-only rollout |
| prompt.list/get | Protected | Wave 1 read-only rollout |
| provider.discovery/health | Protected | Wave 1 read-only rollout |
| prompt.draft.create | Protected | Wave 2A |
| prompt.draft.update | Protected | Wave 2A |
| workbench.draft.create | Protected | Wave 2A |
| workbench.update metadata | Protected | Wave 2B |
| workflow.draft.update metadata | Protected | Wave 2B |
| context.create | Protected | Wave 2C-A |
| context.update.metadata | Protected | Wave 2C-B |
| context update rollback | Partial | rollback metadata exists; apply/restore not fully scoped for context |
| document.text update | Unprotected | explicit 2C-B exclusion |
| context.rename/archive/restore/delete | Unprotected | explicit future scope |
| context.share/unshare | Unprotected | explicit future scope |
| context.export/import | Unprotected | explicit future scope |
| ownership transfer | Unprotected | separate capability required |
| ACL mutation | Unprotected | separate capability required |
| delegation issuance/revocation | Unprotected | runtime persistence absent |
| provider.invoke | Unprotected | no execution rollout |
| model invocation/execution | Unprotected | no execution rollout |
| workflow execution | Unprotected | explicitly excluded |
| plugin install/activate | Unprotected | roadmap-only |
| update.install | Unprotected | roadmap-only |
| filesystem read/write/delete | Unprotected | roadmap-only |
| shell/command execution | Partially Protected | authority primitives exist; broad shell execution is unprotected |
| runtime services | Unprotected | no rollout |
| memory/checkpoints | Unprotected | no rollout |

## Coverage Summary

- **Protected operations:** 11 named categories.
- **Partial operations:** rollback, delegate/maintainer authority, and broad shell execution.
- **Unprotected roadmap surfaces:** most mutation/propagation/execution surfaces.

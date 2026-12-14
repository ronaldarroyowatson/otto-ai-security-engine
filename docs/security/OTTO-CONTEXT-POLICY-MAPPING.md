# OTTO Context Policy Mapping (Phase 0Q)

## Ownership Policy Mapping

## Owner Rights

Default owner-authorized operations:

- `context.update` (Draft scope)
- `context.rename`
- `context.archive`
- `context.restore` (policy-gated)
- `context.share` / `context.unshare`
- `context.delegate` / `context.delegate.revoke`

Owner-restricted operations:

- `context.delete` requires critical policy + approval
- `context.export` requires destination/classification policy and approval when required
- classification changes require explicit classification policy control

## Delegate Rights

Delegates receive only explicitly granted operation scopes:

- no ownership transfer
- no implicit export rights from write grants
- no re-delegation unless explicitly permitted
- grant expiry/revocation must be enforceable and auditable

## Maintainer Rights

Maintainers may be granted bounded operational write/curation rights:

- Draft updates
- review-preparation metadata changes

Maintainers do not inherit owner-level destructive or broad propagation rights by default.

## Inherited Rights

Inherited policy (project/team/workflow) may grant constrained Read/Write depending on governance contract, but:

- deny overrides allow
- classification constraints override inherited allow
- share/export/delete/delegate require explicit grants unless separately ratified

## ACL Permission Mapping

| ACL Permission | Authority Capability Mapping | Enforcement Notes |
|---|---|---|
| Read | `context.read` | classification + version + resource scope checks |
| Write | `context.update`, `context.rename`, `context.create` | Draft-only mutation, stale-base/version scope |
| Share | `context.share`, `context.unshare` | explicit target ACL entries + revoke path |
| Export | `context.export` | destination bound + approval + digest/correlation |
| Delete | `context.delete` | tombstone semantics + critical approval/retention gates |

## Approval Classification Mapping

| Operation | Baseline Classification | Approval Requirement |
|---|---|---|
| `context.create` | Medium | conditional by classification/policy |
| `context.update` | Medium-High | required for sensitive scopes/delegated high-risk contexts |
| `context.rename` | Medium | conditional |
| `context.archive` | High | required |
| `context.restore` | High | required |
| `context.delete` | Critical | required (strong control) |
| `context.share` / `context.unshare` | High | required |
| `context.export` | High/Critical | required by destination/classification policy |
| `context.import` | Medium-High | conditional + provenance policy checks |

## Export Governance Design

Three export classes:

1. **Unrestricted Export**  
   Allowed only when classification + destination policy explicitly allow and sanitization requirements are satisfied.
2. **Approval-Required Export**  
   Required for confidential/restricted contexts, external destinations, or broad-scope export requests.
3. **Prohibited Export**  
   Denied when classification policy, legal hold, retention, or destination trust rules prohibit propagation.

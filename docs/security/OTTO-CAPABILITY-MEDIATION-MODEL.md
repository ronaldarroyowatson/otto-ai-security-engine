# OTTO Capability Mediation Model (Phase 0E)

## Design Goal

Authorized use without credential disclosure.

## Flow

1. Consumer submits mediated access request.
2. Capability mapping resolves consumer operation to canonical authority capability.
3. Authorization decision is evaluated by Security Authority.
4. Capability grant is issued for approved or conditional requests.
5. Approval validation is enforced where required.
6. Secret Authority issues a constrained lease bound to:
   - principal
   - machine (optional constraint)
   - capability grant
   - duration and usage limits
7. Resource usage is executed through mediation, returning an opaque access reference.

## Security Properties

- Consumers use secret handles, not raw credentials.
- Grants and leases are independently validated.
- Policy constraints are enforced before and during use.
- Usage is fully auditable without secret material leakage.

## Consumer Patterns

- Maestro provider invocation: `provider.invoke`
- Plugin Host activation/install: `plugin.activate`, `plugin.install`
- Future update/provider services can map operations to canonical capabilities without direct authority implementation coupling.

## Non-Goals (Phase 0E)

- Runtime consumer rollout
- Filesystem/plugin/update enforcement rollout
- Maestro integration changes

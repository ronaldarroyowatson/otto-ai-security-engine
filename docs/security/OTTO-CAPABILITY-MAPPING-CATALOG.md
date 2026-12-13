# OTTO Capability Mapping Catalog (Phase 0C)

## Mapping Methodology

Capability mapping uses a canonical translation model:

Consumer + Operation -> Authority Capability + Approval Requirements

Implemented in:

- `src/integration/capabilities/capability-mapper.js`

## Default Catalog

| Consumer | Operation | Capability | Approval Required |
|---|---|---|---|
| maestro | provider.invoke | provider.invoke | no |
| maestro | context.export | context.export | yes |
| maestro | command.dispatch | command.execute | no |
| maestro | filesystem.read | filesystem.read | no |
| maestro | filesystem.write | filesystem.write | yes |
| plugin-host | plugin.install | plugin.install | yes |
| plugin-host | plugin.activate | plugin.activate | yes |
| update-services | update.validate | update.validate | no |

## Extension Rules

When adding mappings:

1. operation names must be stable and consumer-scoped.
2. capability names must align with authority taxonomy.
3. approval-required metadata must be explicit.
4. catalog changes should be validated through integration simulation tests.

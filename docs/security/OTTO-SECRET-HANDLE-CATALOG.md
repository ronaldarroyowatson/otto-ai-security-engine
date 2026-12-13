# OTTO Secret Handle Catalog (Phase 0E)

## Canonical Handles

| Handle | Purpose | Approval Level | Example Consumer |
|---|---|---|---|
| `raspberrypi-admin` | Mediated Raspberry Pi administration access | low | Maestro provider invocation |
| `github-personal` | Mediated GitHub API access | low | Maestro workflow automation |
| `openai-primary` | Mediated OpenAI provider access | low | Maestro provider invocation |
| `provider-access` | Mediated plugin/provider trust operations | medium | Plugin Host |

## Handle Rules

- Handles are stable identifiers.
- Handles are policy-bearing objects (constraints and ownership).
- Handle metadata is visible for governance and audit.
- Raw secret values are never exposed via handle APIs.

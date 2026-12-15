# OTTO Hardening-2 Certification

## Explicit Answers

### Are unauthenticated routes closed?

**Within the Otto Hardening-2 dispatch framework, yes.**  
The default-deny guard requires a resolved canonical principal and rejects missing, invalid, expired, revoked, and unknown-principal requests.

Consumer HTTP routes in Maestro remain outside Otto Authority assignment and require separate consumer validation/remediation.

### Are dispatch bypasses closed?

**At the Otto guard boundary, yes.**  
Generic dispatch is denied; unknown operations are denied; direct provider/workflow/model/tool prefixes are denied unless separately registered and approved in a future phase.

### Is default-deny active?

**Yes.**  
Only exact registered named operations with resolved principal and allowed authorization decision proceed.

### Is Hardening-3 recommended?

**Yes.**  
Proceed to authority persistence (Hardening-3), including durable principal/owner/delegate, grant/revoke/expiry, approval replay, correlation, and audit state.

## Certification Scope

Certified:

- canonical principal resolution;
- default-deny named dispatch;
- bypass rejection;
- principal/route denial negative tests.

Not certified:

- provider invocation;
- model execution;
- tool execution;
- workflow execution;
- consumer HTTP ingress outside this repository.

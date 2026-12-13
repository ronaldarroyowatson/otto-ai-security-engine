# OTTO Correlation Persistence Report (Phase 0M.5)

## Objective

Harden durability and completeness of correlation records across mutation lifecycle events.

## Implemented Persistence Strategy

Primary code:

- [correlation-persistence-store.js](D:/OneDrive/Documents/GitHub/otto-ai-security-engine/src/rollout/correlation-persistence-store.js)
- [wave2a-controlled-mutation-rollout-service.js](D:/OneDrive/Documents/GitHub/otto-ai-security-engine/src/rollout/wave2a-controlled-mutation-rollout-service.js)

Strategy:

1. Correlation records are appended for:
   - envelope issuance
   - mutation allow/deny outcomes
2. Store supports:
   - memory mode
   - file-backed durable mode (`correlationStoragePath`)
3. Record query supports:
   - correlationId
   - grantId
   - principalId
   - operation

## Correlation Lifecycle

1. Envelope issued (`envelope.issued`)
2. Authority decision + grant events emitted
3. Mutation result recorded (`wave2a.*`)
4. Correlation record persisted with envelope + result context
5. Lifecycle summary available (`getCorrelationLifecycleSummary`)

## Required Correlation Fields Coverage

Correlation records now include:

- principal
- machine
- grant
- digest
- operation
- rollback lineage (when mutation lineage applies)

## Validation Evidence

Test:

- [wave2a-hardening.test.js](D:/OneDrive/Documents/GitHub/otto-ai-security-engine/test/wave2a-hardening.test.js)

Validated:

- file-backed durability survives reload
- lifecycle summaries report first/last timestamps and record counts
- correlation content completeness requirements met

## Durability Answer

Is correlation durable?

**Yes, with file-backed mode enabled.**  
The correlation store now supports durable persistence and filtered retrieval for mutation correlation tracing.

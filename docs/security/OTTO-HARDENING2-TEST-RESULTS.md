# OTTO Hardening-2 Test Results

## Validation

- `npm test`
- `npm run build`

## Test Coverage

Primary suite:

- [hardening2-authenticated-ingress.test.js](D:/OneDrive/Documents/GitHub/otto-ai-security-engine/test/hardening2-authenticated-ingress.test.js)

Validated:

- canonical principal resolution;
- missing principal denial;
- malformed/invalid principal denial;
- expired principal denial;
- revoked principal denial;
- named-operation allow;
- unknown named-operation denial;
- generic dispatch denial;
- direct provider/workflow bypass denial;
- approval-required/conditional named dispatch denial;
- denial audit generation.

## Results

- Full suite: **64/64 passing**
- Build check: **pass**

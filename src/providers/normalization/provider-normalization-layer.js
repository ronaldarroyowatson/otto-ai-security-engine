export class ProviderNormalizationLayer {
  normalizeIdentityResult(result) {
    return {
      platform: result.normalized.platform,
      normalizedIdentity: {
        stableId: result.normalized.stableId,
        displayName: result.normalized.displayName
      },
      principal: {
        principalId: result.principal.principalId,
        issuer: result.principal.issuer,
        type: result.principal.type,
        trustSource: result.principal.trustSource
      }
    };
  }

  normalizeAuditRecord(event) {
    return {
      eventId: event.eventId,
      correlationId: event.correlationId,
      what: event.what,
      when: event.when,
      outcome: event.outcome,
      who: {
        principalId: event.who.principalId,
        issuer: event.who.issuer,
        type: event.who.type
      },
      provider: event.provider
    };
  }

  normalizeSignature(signature) {
    return {
      algorithm: signature.algorithm,
      keyId: signature.keyId,
      value: signature.value,
      readiness: signature.readiness ?? null
    };
  }
}

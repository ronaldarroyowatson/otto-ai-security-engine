const CONSUMER_CHECKLISTS = {
  maestro: {
    requiredContracts: ["principal", "authorization-request", "authorization-decision", "capability-grant", "approval-artifact", "audit-event"],
    requiredAdapters: ["authorization", "capability", "approval", "audit"],
    requiredAuthorityOperations: ["authorize", "issueGrant", "validateGrant", "issueApproval", "validateApproval", "recordAudit"],
    requiredAuditParticipation: ["authorization.decision", "capability.grant.*", "approval.*"]
  },
  "plugin-host": {
    requiredContracts: ["principal", "authorization-request", "authorization-decision", "capability-grant", "approval-artifact", "audit-event"],
    requiredAdapters: ["authorization", "capability", "approval", "audit"],
    requiredAuthorityOperations: ["authorize", "issueGrant", "validateGrant", "issueApproval", "validateApproval"],
    requiredAuditParticipation: ["plugin.install", "plugin.activate", "approval.validated"]
  },
  "update-services": {
    requiredContracts: ["principal", "authorization-request", "authorization-decision", "audit-event"],
    requiredAdapters: ["authorization", "audit"],
    requiredAuthorityOperations: ["authorize", "recordAudit"],
    requiredAuditParticipation: ["update.validate", "authorization.decision"]
  },
  "secret-authority": {
    requiredContracts: ["principal", "capability-grant", "approval-artifact", "audit-event"],
    requiredAdapters: ["capability", "approval", "audit"],
    requiredAuthorityOperations: ["issueGrant", "validateGrant", "issueApproval", "validateApproval", "recordAudit"],
    requiredAuditParticipation: ["secret.access", "approval.validated", "capability.grant.validated"]
  }
};

function computeMissing(requiredValues, presentValues = []) {
  const present = new Set(presentValues);
  return requiredValues.filter((value) => !present.has(value));
}

export class ConsumerReadinessModel {
  getChecklist(consumerName) {
    const key = String(consumerName).toLowerCase();
    const checklist = CONSUMER_CHECKLISTS[key];
    if (!checklist) {
      return null;
    }
    return {
      consumer: key,
      ...checklist
    };
  }

  assess(consumerName, profile) {
    const checklist = this.getChecklist(consumerName);
    if (!checklist) {
      throw new Error(`Unknown consumer '${consumerName}'.`);
    }

    const missingContracts = computeMissing(checklist.requiredContracts, profile.contracts);
    const missingAdapters = computeMissing(checklist.requiredAdapters, profile.adapters);
    const missingOperations = computeMissing(checklist.requiredAuthorityOperations, profile.operations);
    const missingAuditParticipation = computeMissing(
      checklist.requiredAuditParticipation,
      profile.auditParticipation
    );

    return {
      consumer: checklist.consumer,
      ready:
        missingContracts.length === 0 &&
        missingAdapters.length === 0 &&
        missingOperations.length === 0 &&
        missingAuditParticipation.length === 0,
      missingContracts,
      missingAdapters,
      missingOperations,
      missingAuditParticipation
    };
  }
}

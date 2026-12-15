const deepClone = (value) => JSON.parse(JSON.stringify(value));
export { AuthorizationService } from "./authority/authorization-service.js";
export { CapabilityGrantService } from "./authority/capability-grant-service.js";
export { ApprovalArtifactService } from "./authority/approval-artifact-service.js";
export { AuditService } from "./authority/audit-service.js";
export { SecurityAuthority } from "./authority/security-authority.js";
export { AuditProvider } from "./authority/audit/audit-provider.js";
export { MemoryAuditProvider } from "./authority/audit/memory-audit-provider.js";
export { PolicyProvider } from "./authority/policy/policy-provider.js";
export { InMemoryPolicyProvider } from "./authority/policy/in-memory-policy-provider.js";
export { createBaselinePolicyProvider } from "./authority/policy/baseline-policy-provider.js";
export { ApprovalSigner, DigestApprovalSigner } from "./authority/signing/approval-signer.js";
export { ApprovalVerifier, DigestApprovalVerifier } from "./authority/signing/approval-verifier.js";
export {
  AuthorizationAdapter,
  CapabilityAdapter,
  ApprovalAdapter,
  AuditAdapter
} from "./integration/adapters/security-adapter-contracts.js";
export {
  SecurityAuthorityAuthorizationAdapter,
  SecurityAuthorityCapabilityAdapter,
  SecurityAuthorityApprovalAdapter,
  SecurityAuthorityAuditAdapter
} from "./integration/adapters/security-authority-adapters.js";
export { IdentityMappingProvider } from "./integration/identity/identity-mapping-provider.js";
export { DefaultOsIdentityProvider } from "./integration/identity/default-os-identity-provider.js";
export { IdentityMappingService } from "./integration/identity/identity-mapping-service.js";
export { IssuerRegistry } from "./integration/issuer/issuer-registry.js";
export { CapabilityMapper, createDefaultCapabilityMapper } from "./integration/capabilities/capability-mapper.js";
export { ConsumerReadinessModel } from "./integration/readiness/consumer-readiness-model.js";
export { IntegrationSimulationEnvironment } from "./integration/simulation/integration-simulation-environment.js";
export { WindowsIdentityProvider } from "./providers/os/identity/windows-identity-provider.js";
export { MacosIdentityProvider } from "./providers/os/identity/macos-identity-provider.js";
export { LinuxIdentityProvider } from "./providers/os/identity/linux-identity-provider.js";
export { WindowsEventLogAuditProvider } from "./providers/os/audit/windows-eventlog-audit-provider.js";
export { MacosUnifiedLoggingAuditProvider } from "./providers/os/audit/macos-unified-logging-audit-provider.js";
export { LinuxJournaldAuditProvider } from "./providers/os/audit/linux-journald-audit-provider.js";
export {
  WindowsOsApprovalSigner,
  WindowsOsApprovalVerifier,
  MacosOsApprovalSigner,
  MacosOsApprovalVerifier,
  LinuxOsApprovalSigner,
  LinuxOsApprovalVerifier
} from "./providers/os/signing/os-signing-providers.js";
export { ProviderNormalizationLayer } from "./providers/normalization/provider-normalization-layer.js";
export {
  createOsAuditProviderForPlatform,
  createOsSigningProvidersForPlatform,
  createSecurityAuthorityWithOsProviders
} from "./providers/os/os-provider-integration.js";
export {
  WindowsSecretStoreProvider,
  MacosSecretStoreProvider,
  LinuxSecretStoreProvider,
  createSecretStoreProviderForCurrentPlatform
} from "./secret/providers/os-secret-store-providers.js";
export { SecretStoreProvider } from "./secret/providers/secret-store-provider.js";
export { MemoryOsSecretStoreProvider } from "./secret/providers/memory-os-secret-store-provider.js";
export { SecretAuthority } from "./secret/secret-authority.js";
export { CapabilityMediationService } from "./secret/capability-mediation-service.js";
export {
  runSecretMediationSimulation,
  createDefaultSecretMediationScenarios
} from "./secret/simulation/secret-mediation-simulation.js";
export {
  WAVE1_READONLY_OPERATIONS,
  getWave1ReadOnlyOperation,
  listWave1ReadOnlyOperations
} from "./rollout/wave1-readonly-catalog.js";
export { Wave1ReadOnlyRolloutService } from "./rollout/wave1-readonly-rollout-service.js";
export { WAVE2A_CAPABILITIES, WAVE2A_OPERATIONS, getWave2aOperation } from "./rollout/wave2a-capabilities.js";
export { digestMutationRequest, validateMutationEnvelope } from "./rollout/wave2a-mutation-envelope.js";
export { CorrelationPersistenceStore } from "./rollout/correlation-persistence-store.js";
export { Wave2aControlledMutationRolloutService } from "./rollout/wave2a-controlled-mutation-rollout-service.js";
export { WAVE2B_CAPABILITIES, WAVE2B_OPERATIONS, getWave2bOperation } from "./rollout/wave2b-capabilities.js";
export { Wave2bControlledMetadataRolloutService } from "./rollout/wave2b-controlled-metadata-rollout-service.js";
export {
  WAVE2CA_CAPABILITIES,
  WAVE2CA_CLASSIFICATIONS,
  WAVE2CA_APPROVAL_REQUIRED_CLASSIFICATIONS,
  WAVE2CA_OPERATIONS,
  getWave2caOperation,
  isValidContextClassification,
  requiresApprovalForContextClassification
} from "./rollout/wave2ca-capabilities.js";
export { digestContextCreateRequest, validateContextCreateEnvelope } from "./rollout/wave2ca-context-create-envelope.js";
export { Wave2caContextCreateRolloutService } from "./rollout/wave2ca-context-create-rollout-service.js";
export {
  WAVE2CB_CAPABILITIES,
  WAVE2CB_ALLOWED_FIELDS,
  WAVE2CB_PROHIBITED_FIELDS,
  WAVE2CB_OPERATIONS,
  getWave2cbOperation
} from "./rollout/wave2cb-context-update-capabilities.js";
export {
  digestContextMetadataPatch,
  digestContextSnapshot,
  validateMetadataUpdatePatch,
  validateContextMetadataUpdateEnvelope
} from "./rollout/wave2cb-context-update-envelope.js";
export { Wave2cbMetadataContextUpdateRolloutService } from "./rollout/wave2cb-metadata-context-update-rollout-service.js";
export { CanonicalPrincipalResolver } from "./hardened-ingress/canonical-principal-resolver.js";
export { DefaultDenyDispatchGuard } from "./hardened-ingress/default-deny-dispatch-guard.js";

export class PermissionPolicy {
  constructor(subject, permissions = {}, allowedResources = {}) {
    this.subject = subject;
    this.permissions = { ...permissions };
    this.allowedResources = deepClone(allowedResources);
  }
}

export class SecurityEngine {
  constructor() {
    this.policies = new Map();
    this.approvalQueue = new Map();
    this.auditLog = [];
  }

  registerPolicy(subject, policy) {
    this.policies.set(subject, policy instanceof PermissionPolicy ? policy : new PermissionPolicy(subject, policy.permissions ?? {}, policy.allowedResources ?? {}));
    return this.policies.get(subject);
  }

  getPolicy(subject) {
    return this.policies.get(subject);
  }

  requestApproval(action) {
    const request = {
      id: `approval-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      actor: action.actor,
      action: action.action,
      resourceType: action.resourceType,
      resource: action.resource,
      requiredPermissions: Array.isArray(action.requiredPermissions) ? [...action.requiredPermissions] : [],
      state: 'pending',
      createdAt: new Date().toISOString()
    };
    this.approvalQueue.set(request.id, request);
    return request;
  }

  approveAction(requestId, approver) {
    const request = this.approvalQueue.get(requestId);
    if (!request) {
      return { allowed: false, reason: `Unknown approval request '${requestId}'.` };
    }
    if (request.actor === approver) {
      return { allowed: false, reason: 'Self-approval is denied.' };
    }
    if (request.state !== 'pending') {
      return { allowed: false, reason: `Approval request is already ${request.state}.` };
    }

    request.state = 'approved';
    request.approvedBy = approver;
    request.approvedAt = new Date().toISOString();
    this.auditLog.push({ type: 'approval', requestId: request.id, approvedBy: approver, approvedAt: request.approvedAt });
    return { allowed: true, request };
  }

  grantPermission(subject, grantee, permissions) {
    if (subject === grantee) {
      return { allowed: false, reason: 'Self-grant is denied.' };
    }

    const policy = this.policies.get(grantee) ?? new PermissionPolicy(grantee);
    for (const permission of Array.isArray(permissions) ? permissions : []) {
      policy.permissions[permission] = true;
    }
    this.policies.set(grantee, policy);
    return { allowed: true, subject: grantee, permissions: [...(Array.isArray(permissions) ? permissions : [])] };
  }

  executeAction(action) {
    const policy = this.policies.get(action.actor);
    if (!policy) {
      return { allowed: false, reason: `No policy registered for actor '${action.actor}'.` };
    }

    const requiredPermissions = Array.isArray(action.requiredPermissions) ? action.requiredPermissions : [];
    for (const requiredPermission of requiredPermissions) {
      const permissionAllowed = policy.permissions[requiredPermission] === true;
      if (!permissionAllowed) {
        return { allowed: false, reason: `Permission '${requiredPermission}' is denied for '${action.actor}'.` };
      }
    }

    if (action.resourceType) {
      const allowedResources = policy.allowedResources[action.resourceType] ?? [];
      if (Array.isArray(allowedResources) && allowedResources.length > 0 && !allowedResources.includes(action.resource)) {
        return { allowed: false, reason: `Resource '${action.resource}' is not allowed for '${action.resourceType}'.` };
      }
    }

    if (action.requiresApproval) {
      const approvalRequest = this.approvalQueue.get(action.approvalId ?? '');
      if (!approvalRequest || approvalRequest.state !== 'approved') {
        return { allowed: false, reason: 'Approval required before execution.' };
      }
      if (approvalRequest.actor !== action.actor || approvalRequest.action !== action.action || approvalRequest.resource !== action.resource) {
        return { allowed: false, reason: 'Approval does not match the requested action.' };
      }
    }

    const auditEntry = {
      actor: action.actor,
      action: action.action,
      resourceType: action.resourceType,
      resource: action.resource,
      allowed: true,
      executedAt: new Date().toISOString()
    };
    this.auditLog.push(auditEntry);
    return { allowed: true, auditEntry };
  }
}

export const OTTO_ENGINE = {
  name: 'otto-ai-security-engine',
  version: '0.1.0',
  sandboxed: true,
  auditable: true,
  recoverable: true
};

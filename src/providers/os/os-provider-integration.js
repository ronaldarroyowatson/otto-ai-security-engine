import { AuditService } from "../../authority/audit-service.js";
import { SecurityAuthority } from "../../authority/security-authority.js";
import { IdentityMappingService } from "../../integration/identity/identity-mapping-service.js";
import { LinuxJournaldAuditProvider } from "./audit/linux-journald-audit-provider.js";
import { MacosUnifiedLoggingAuditProvider } from "./audit/macos-unified-logging-audit-provider.js";
import { WindowsEventLogAuditProvider } from "./audit/windows-eventlog-audit-provider.js";
import {
  LinuxOsApprovalSigner,
  LinuxOsApprovalVerifier,
  MacosOsApprovalSigner,
  MacosOsApprovalVerifier,
  WindowsOsApprovalSigner,
  WindowsOsApprovalVerifier
} from "./signing/os-signing-providers.js";

export function createOsAuditProviderForPlatform(platform = process.platform) {
  if (platform === "win32") {
    return new WindowsEventLogAuditProvider();
  }
  if (platform === "darwin") {
    return new MacosUnifiedLoggingAuditProvider();
  }
  return new LinuxJournaldAuditProvider();
}

export function createOsSigningProvidersForPlatform(platform = process.platform) {
  if (platform === "win32") {
    return {
      signer: new WindowsOsApprovalSigner(),
      verifier: new WindowsOsApprovalVerifier()
    };
  }
  if (platform === "darwin") {
    return {
      signer: new MacosOsApprovalSigner(),
      verifier: new MacosOsApprovalVerifier()
    };
  }
  return {
    signer: new LinuxOsApprovalSigner(),
    verifier: new LinuxOsApprovalVerifier()
  };
}

export function createSecurityAuthorityWithOsProviders(options = {}) {
  const auditProvider = options.auditProvider ?? createOsAuditProviderForPlatform(options.platform);
  const signing = options.signingProviders ?? createOsSigningProvidersForPlatform(options.platform);

  const authority = new SecurityAuthority({
    auditService: new AuditService({ provider: auditProvider }),
    signer: signing.signer,
    verifier: signing.verifier
  });

  return {
    authority,
    identityMappingService: options.identityMappingService ?? new IdentityMappingService(),
    auditProvider,
    signer: signing.signer,
    verifier: signing.verifier
  };
}

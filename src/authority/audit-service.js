import { ensureValid, validateAuditEvent } from "./common.js";
import { MemoryAuditProvider } from "./audit/memory-audit-provider.js";

export class AuditService {
  constructor(options = {}) {
    this.provider = options.provider ?? new MemoryAuditProvider();
  }

  recordAudit(event) {
    ensureValid(validateAuditEvent(event), "auditEvent");
    return this.provider.append(event);
  }

  getAuditEvents(filter = {}) {
    return this.provider.query(filter);
  }
}

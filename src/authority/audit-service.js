import { ensureValid, validateAuditEvent } from "./common.js";

export class AuditService {
  constructor() {
    this.events = [];
  }

  recordAudit(event) {
    ensureValid(validateAuditEvent(event), "auditEvent");
    const stored = { ...event };
    this.events.push(stored);
    return stored;
  }

  getAuditEvents(filter = {}) {
    return this.events.filter((event) => {
      if (filter.correlationId && event.correlationId !== filter.correlationId) {
        return false;
      }
      if (filter.outcome && event.outcome !== filter.outcome) {
        return false;
      }
      if (filter.principalId && event.who.principalId !== filter.principalId) {
        return false;
      }
      return true;
    }).map((event) => ({ ...event }));
  }
}

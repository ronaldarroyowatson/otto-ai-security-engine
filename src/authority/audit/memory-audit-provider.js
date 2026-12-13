import { AuditProvider } from "./audit-provider.js";

export class MemoryAuditProvider extends AuditProvider {
  constructor() {
    super();
    this.events = [];
  }

  append(event) {
    const stored = { ...event };
    this.events.push(stored);
    return stored;
  }

  query(filter = {}) {
    return this.events
      .filter((event) => {
        if (filter.correlationId && event.correlationId !== filter.correlationId) {
          return false;
        }
        if (filter.outcome && event.outcome !== filter.outcome) {
          return false;
        }
        if (filter.principalId && event.who.principalId !== filter.principalId) {
          return false;
        }
        if (filter.what && event.what !== filter.what) {
          return false;
        }
        return true;
      })
      .map((event) => ({ ...event }));
  }
}

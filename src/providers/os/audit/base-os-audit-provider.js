import { AuditProvider } from "../../../authority/audit/audit-provider.js";

export class BaseOsAuditProvider extends AuditProvider {
  constructor(platform, providerName) {
    super();
    this.platform = platform;
    this.providerName = providerName;
    this.events = [];
  }

  append(event) {
    const transport = this.publishToPlatform(event);
    const stored = {
      ...event,
      provider: {
        platform: this.platform,
        providerName: this.providerName,
        transport
      }
    };
    this.events.push(stored);
    return { ...stored };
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

  publishToPlatform(_event) {
    return {
      status: "simulated",
      reason: "Platform publish not implemented in base provider."
    };
  }
}

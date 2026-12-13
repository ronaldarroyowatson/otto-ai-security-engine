export class AuditProvider {
  append(_event) {
    throw new Error("AuditProvider.append must be implemented by subclasses.");
  }

  query(_filter = {}) {
    throw new Error("AuditProvider.query must be implemented by subclasses.");
  }
}

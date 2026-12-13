import fs from "node:fs";
import path from "node:path";

function ensureDirectoryFor(filePath) {
  const directory = path.dirname(filePath);
  fs.mkdirSync(directory, { recursive: true });
}

export class CorrelationPersistenceStore {
  constructor(options = {}) {
    this.storagePath = options.storagePath ?? null;
    this.records = [];
    if (this.storagePath) {
      this.#loadFromDisk();
    }
  }

  append(record) {
    const stored = {
      ...record,
      recordedAt: record.recordedAt ?? new Date().toISOString()
    };
    this.records.push(stored);
    this.#persistToDisk();
    return { ...stored };
  }

  query(filter = {}) {
    return this.records
      .filter((record) => {
        if (filter.correlationId && record.correlationId !== filter.correlationId) {
          return false;
        }
        if (filter.grantId && record.grantId !== filter.grantId) {
          return false;
        }
        if (filter.principalId && record.principal?.principalId !== filter.principalId) {
          return false;
        }
        if (filter.operation && record.operation !== filter.operation) {
          return false;
        }
        return true;
      })
      .map((record) => ({ ...record, principal: record.principal ? { ...record.principal } : null }));
  }

  getLifecycleSummary() {
    return {
      totalRecords: this.records.length,
      storageMode: this.storagePath ? "file-backed" : "memory",
      firstRecordedAt: this.records[0]?.recordedAt ?? null,
      lastRecordedAt: this.records[this.records.length - 1]?.recordedAt ?? null
    };
  }

  #loadFromDisk() {
    if (!this.storagePath || !fs.existsSync(this.storagePath)) {
      return;
    }
    const raw = fs.readFileSync(this.storagePath, "utf8").trim();
    if (raw.length === 0) {
      return;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      this.records = parsed;
    }
  }

  #persistToDisk() {
    if (!this.storagePath) {
      return;
    }
    ensureDirectoryFor(this.storagePath);
    fs.writeFileSync(this.storagePath, JSON.stringify(this.records, null, 2), "utf8");
  }
}

import { BaseOsAuditProvider } from "./base-os-audit-provider.js";
import { runCommand } from "../common/os-command-utils.js";

export class MacosUnifiedLoggingAuditProvider extends BaseOsAuditProvider {
  constructor() {
    super("macos", "macos-unified-logging");
  }

  publishToPlatform() {
    if (process.platform !== "darwin") {
      return {
        status: "simulated",
        reason: "Platform mismatch (not running on macOS)."
      };
    }

    const probe = runCommand("log", ["config", "--status"]);
    return probe.ok
      ? {
          status: "available",
          reason: "macOS Unified Logging probe succeeded."
        }
      : {
          status: "unavailable",
          reason: probe.stderr || probe.error || "Unified Logging probe failed."
        };
  }
}

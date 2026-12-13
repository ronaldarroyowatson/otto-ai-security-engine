import { BaseOsAuditProvider } from "./base-os-audit-provider.js";
import { runCommand } from "../common/os-command-utils.js";

export class WindowsEventLogAuditProvider extends BaseOsAuditProvider {
  constructor() {
    super("windows", "windows-event-log");
  }

  publishToPlatform() {
    if (process.platform !== "win32") {
      return {
        status: "simulated",
        reason: "Platform mismatch (not running on Windows)."
      };
    }

    const probe = runCommand("wevtutil", ["gl", "Application"]);
    return probe.ok
      ? {
          status: "available",
          reason: "Windows Event Log channel probe succeeded.",
          channel: "Application"
        }
      : {
          status: "unavailable",
          reason: probe.stderr || probe.error || "Windows Event Log probe failed."
        };
  }
}

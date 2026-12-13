import { BaseOsAuditProvider } from "./base-os-audit-provider.js";
import { runCommand } from "../common/os-command-utils.js";

export class LinuxJournaldAuditProvider extends BaseOsAuditProvider {
  constructor() {
    super("linux", "linux-journald");
  }

  publishToPlatform() {
    if (process.platform !== "linux") {
      return {
        status: "simulated",
        reason: "Platform mismatch (not running on Linux)."
      };
    }

    const probe = runCommand("journalctl", ["--version"]);
    return probe.ok
      ? {
          status: "available",
          reason: "journald probe succeeded."
        }
      : {
          status: "unavailable",
          reason: probe.stderr || probe.error || "journald probe failed."
        };
  }
}

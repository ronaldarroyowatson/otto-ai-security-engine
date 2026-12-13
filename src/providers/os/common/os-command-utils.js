import { spawnSync } from "node:child_process";

export function runCommand(command, args = []) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    timeout: 3000
  });

  return {
    ok: result.status === 0,
    status: result.status,
    stdout: (result.stdout ?? "").trim(),
    stderr: (result.stderr ?? "").trim(),
    error: result.error ? String(result.error.message ?? result.error) : null
  };
}

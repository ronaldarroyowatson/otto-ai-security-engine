import test from "node:test";
import assert from "node:assert/strict";
import { IdentityMappingService } from "../src/index.js";

test("identity mapping service normalizes Windows/macOS/Linux identities to Otto principals", () => {
  const service = new IdentityMappingService();

  const windows = service.mapIdentity("windows", {
    sid: "S-1-5-21-1000",
    accountName: "otto-user"
  });
  assert.equal(windows.principal.principalId, "windows:S-1-5-21-1000");

  const macos = service.mapIdentity("macos", {
    uid: 501,
    username: "otto-mac-user"
  });
  assert.equal(macos.principal.principalId, "macos:501");

  const linux = service.mapIdentity("linux", {
    uid: 1001,
    gid: 1001,
    username: "otto-linux-user"
  });
  assert.equal(linux.principal.principalId, "linux:1001");
});

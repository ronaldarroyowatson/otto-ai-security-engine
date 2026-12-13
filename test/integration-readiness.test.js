import test from "node:test";
import assert from "node:assert/strict";
import { SecurityAuthority } from "../src/index.js";

test("security authority exposes readiness snapshot for future consumers", () => {
  const authority = new SecurityAuthority();
  const snapshot = authority.getIntegrationReadinessSnapshot();

  assert.equal(typeof snapshot.maestro.ready, "boolean");
  assert.equal(typeof snapshot.pluginHost.ready, "boolean");
  assert.equal(typeof snapshot.updateServices.ready, "boolean");
  assert.equal(snapshot.secretAuthority.ready, false);
  assert.ok(snapshot.maestro.required.length > 0);
});

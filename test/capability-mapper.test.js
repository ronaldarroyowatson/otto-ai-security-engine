import test from "node:test";
import assert from "node:assert/strict";
import { createDefaultCapabilityMapper } from "../src/index.js";

test("capability mapper resolves canonical mappings for known consumers", () => {
  const mapper = createDefaultCapabilityMapper();

  const providerInvoke = mapper.resolveCapability("maestro", "provider.invoke");
  assert.equal(providerInvoke.capability, "provider.invoke");

  const contextExport = mapper.resolveCapability("maestro", "context.export");
  assert.equal(contextExport.capability, "context.export");
  assert.equal(contextExport.requiresApproval, true);

  const pluginInstall = mapper.resolveCapability("plugin-host", "plugin.install");
  assert.equal(pluginInstall.capability, "plugin.install");
});

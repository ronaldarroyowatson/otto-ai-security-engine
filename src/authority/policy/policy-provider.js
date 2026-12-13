export class PolicyProvider {
  registerPolicy(_policy) {
    throw new Error("PolicyProvider.registerPolicy must be implemented by subclasses.");
  }

  evaluate(_principal, _request) {
    throw new Error("PolicyProvider.evaluate must be implemented by subclasses.");
  }
}

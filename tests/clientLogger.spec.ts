import { afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { ClientLogger } from "../src/clients/clientLogger.js";

void describe("client logger", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  void it("does not write diagnostics when debug mode is disabled", () => {
    const stderrWrite = mock.method(process.stderr, "write", () => true);
    const consoleError = mock.method(console, "error", () => undefined);
    const logger = new ClientLogger("DgtClient", false);

    logger.debug("Request started");
    logger.log("error", "Request failed");

    assert.equal(stderrWrite.mock.callCount(), 0);
    assert.equal(consoleError.mock.callCount(), 0);
  });

  void it("writes debug events and errors to stderr when enabled", () => {
    const stderrWrite = mock.method(process.stderr, "write", () => true);
    const consoleError = mock.method(console, "error", () => undefined);
    const logger = new ClientLogger("DgtClient", true);

    logger.debug("Request started", { requestedDate: "current" });
    logger.log("error", "Request failed", { status: 503 });

    assert.equal(stderrWrite.mock.callCount(), 1);
    assert.equal(consoleError.mock.callCount(), 1);
  });
});

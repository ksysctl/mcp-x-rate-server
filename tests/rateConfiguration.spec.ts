import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadRateConfiguration } from "../src/settings/rateConfiguration.js";
import { RateProvider } from "../src/types/base.js";

void describe("rate configuration", () => {
  void it("applies provider and credential environment overrides", () => {
    const names = [
      "MCP_RATE_CONFIG_PATH",
      "RATE_DEBUG",
      "RATE_PRIMARY_PROVIDER",
      "RATE_FALLBACK_PROVIDER",
      "RATE_FALLBACK_ENABLED",
      "BCCR_API_TOKEN",
      "DGT_BASE_URL",
      "BCCR_BASE_URL",
    ];
    const originalValues = new Map(names.map((name) => [name, process.env[name]]));

    try {
      for (const name of names) {
        process.env[name] = "";
      }

      const defaults = loadRateConfiguration();

      assert.equal(defaults.debug, false);
      assert.equal(defaults.primary, RateProvider.DGT);
      assert.deepEqual(defaults.fallback, {
        enabled: true,
        provider: RateProvider.BCCR,
      });
      assert.equal(defaults.clients.bccr.token, "");

      process.env.RATE_DEBUG = "true";
      process.env.RATE_PRIMARY_PROVIDER = "bccr";
      process.env.RATE_FALLBACK_PROVIDER = "dgt";
      process.env.RATE_FALLBACK_ENABLED = "true";
      process.env.BCCR_API_TOKEN = "test-token";
      process.env.DGT_BASE_URL = "http://127.0.0.1:3000";

      const configuration = loadRateConfiguration();

      assert.equal(configuration.debug, true);
      assert.equal(configuration.primary, RateProvider.BCCR);
      assert.deepEqual(configuration.fallback, {
        enabled: true,
        provider: RateProvider.DGT,
      });
      assert.equal(configuration.clients.bccr.token, "test-token");
      assert.equal(configuration.clients.dgt.baseUrl, "http://127.0.0.1:3000");
    } finally {
      for (const [name, value] of originalValues) {
        if (value === undefined) {
          process.env[name] = "";
        } else {
          process.env[name] = value;
        }
      }
    }
  });
});
